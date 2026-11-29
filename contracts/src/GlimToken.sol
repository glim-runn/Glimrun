// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IUniswapV2Router02} from "./interfaces/IUniswapV2Router02.sol";

/// @title $GLIM
/// @notice Fixed-supply ERC-20 with a 3% tax on swaps through registered AMM pairs.
///         Of every taxed swap: 0.25% is burned, 0.75% funds Holder Credit, 2% funds development.
///         Wallet-to-wallet transfers are never taxed. The rates are constants: nobody can change them.
/// @dev UNAUDITED. See README.md before any deployment.
contract GlimToken is ERC20, Ownable, ReentrancyGuard {
    // ------------------------------------------------------------------ constants
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000 ether; // 18 decimals, minted once
    uint256 public constant BPS = 10_000;
    uint256 public constant BURN_BPS = 25; //   0.25%
    uint256 public constant CREDIT_BPS = 75; // 0.75%  Holder Credit
    uint256 public constant DEV_BPS = 200; //   2.00%  development
    uint256 public constant TOTAL_TAX_BPS = BURN_BPS + CREDIT_BPS + DEV_BPS; // 3%

    uint256 public constant MAX_SNIPER_BPS = 2_500; // anti-sniper buy tax cap: 25%
    uint256 public constant MAX_SNIPER_WINDOW = 120; // seconds

    // ------------------------------------------------------------------ immutables
    IUniswapV2Router02 public immutable router;
    IERC20 public immutable usdg;
    address public immutable holderCreditWallet;
    address public immutable devWallet;
    /// @notice Most tokens one `distribute()` call may sell, to limit what a sandwich can extract.
    uint256 public immutable distributeCap;

    // ------------------------------------------------------------------ state
    mapping(address => bool) public isPair;
    mapping(address => bool) public isExempt;

    uint256 public sniperTaxBps; // extra buy tax at launch, decays linearly to 0
    uint256 public sniperWindow; // seconds
    uint256 public launchedAt; // 0 until trading is enabled
    uint256 public launchBlock;

    /// @notice Tax tokens held by this contract, waiting to be sold for USDG.
    uint256 public pendingCredit;
    uint256 public pendingDev;

    bool private _inSwap;

    // ------------------------------------------------------------------ events
    event PairSet(address indexed pair, bool enabled);
    event ExemptSet(address indexed account, bool exempt);
    event SniperTaxSet(uint256 bps, uint256 window);
    event TradingEnabled(uint256 timestamp, uint256 blockNumber);
    /// @notice One per taxed swap. `burned` includes any anti-sniper tax (which is burned in full).
    event TaxCollected(
        address indexed from, address indexed to, bool isBuy, uint256 burned, uint256 toCredit, uint256 toDev
    );
    /// @notice One per distribute(). USDG amounts use the USDG token's decimals.
    event Distributed(
        address indexed caller, uint256 tokensSold, uint256 usdgToHolderCredit, uint256 usdgToDev
    );

    // ------------------------------------------------------------------ errors
    error TradingNotEnabled();
    error AlreadyLaunched();
    error ZeroAddress();
    error SniperTaxTooHigh();
    error NothingToDistribute();

    modifier beforeLaunch() {
        if (launchedAt != 0) revert AlreadyLaunched();
        _;
    }

    modifier lockSwap() {
        _inSwap = true;
        _;
        _inSwap = false;
    }

    constructor(
        address owner_,
        IUniswapV2Router02 router_,
        IERC20 usdg_,
        address holderCreditWallet_,
        address devWallet_,
        uint256 distributeCap_
    ) ERC20("Glim", "GLIM") Ownable(owner_) {
        if (
            address(router_) == address(0) || address(usdg_) == address(0) || holderCreditWallet_ == address(0)
                || devWallet_ == address(0)
        ) revert ZeroAddress();
        router = router_;
        usdg = usdg_;
        holderCreditWallet = holderCreditWallet_;
        devWallet = devWallet_;
        distributeCap = distributeCap_;

        isExempt[owner_] = true;
        isExempt[address(this)] = true;
        emit ExemptSet(owner_, true);
        emit ExemptSet(address(this), true);

        _mint(owner_, TOTAL_SUPPLY); // the only mint, ever
    }

    // ------------------------------------------------------------------ owner, before launch only

    function setPair(address pair, bool enabled) external onlyOwner beforeLaunch {
        if (pair == address(0)) revert ZeroAddress();
        isPair[pair] = enabled;
        emit PairSet(pair, enabled);
    }

    function setExempt(address account, bool exempt) external onlyOwner beforeLaunch {
        isExempt[account] = exempt;
        emit ExemptSet(account, exempt);
    }

    function setSniperTax(uint256 bps, uint256 window) external onlyOwner beforeLaunch {
        if (bps > MAX_SNIPER_BPS || window > MAX_SNIPER_WINDOW) revert SniperTaxTooHigh();
        sniperTaxBps = bps;
        sniperWindow = window;
        emit SniperTaxSet(bps, window);
    }

    /// @notice Opens trading through pairs. Can be called once; afterwards pairs, exemptions and
    ///         the anti-sniper settings are frozen.
    function enableTrading() external onlyOwner beforeLaunch {
        launchedAt = block.timestamp;
        launchBlock = block.number;
        emit TradingEnabled(block.timestamp, block.number);
    }

    // ------------------------------------------------------------------ views

    /// @notice The anti-sniper buy tax right now, in basis points. Falls linearly to 0 over the window.
    function currentSniperBps() public view returns (uint256) {
        if (launchedAt == 0 || sniperWindow == 0) return 0;
        uint256 elapsed = block.timestamp - launchedAt;
        if (elapsed >= sniperWindow) return 0;
        return (sniperTaxBps * (sniperWindow - elapsed)) / sniperWindow;
    }

    /// @notice Splits a swap amount into its tax parts. Each part is floored on its own, so the
    ///         rounding remainder always stays with the trader.
    function taxParts(uint256 amount, bool isBuy)
        public
        view
        returns (uint256 burned, uint256 toCredit, uint256 toDev, uint256 sniper)
    {
        burned = (amount * BURN_BPS) / BPS;
        toCredit = (amount * CREDIT_BPS) / BPS;
        toDev = (amount * DEV_BPS) / BPS;
        sniper = isBuy ? (amount * currentSniperBps()) / BPS : 0;
    }

    // ------------------------------------------------------------------ transfers

    function _update(address from, address to, uint256 value) internal override {
        // Mint, burn, and the contract's own swaps pass through untouched.
        if (from == address(0) || to == address(0) || _inSwap) {
            super._update(from, to, value);
            return;
        }

        bool isBuy = isPair[from] && !isExempt[to];
        bool isSell = isPair[to] && !isExempt[from];

        if (!isBuy && !isSell) {
            super._update(from, to, value); // wallet to wallet, or an exempt party: free
            return;
        }
        if (launchedAt == 0) revert TradingNotEnabled();

        (uint256 burned, uint256 toCredit, uint256 toDev, uint256 sniper) = taxParts(value, isBuy);
        uint256 burnTotal = burned + sniper;

        super._update(from, address(0), burnTotal); // burned now; lowers totalSupply
        super._update(from, address(this), toCredit + toDev);
        pendingCredit += toCredit;
        pendingDev += toDev;
        super._update(from, to, value - burnTotal - toCredit - toDev);

        emit TaxCollected(from, to, isBuy, burnTotal, toCredit, toDev);
    }

    // ------------------------------------------------------------------ distribution

    /// @notice Sells pending tax tokens for USDG and pays Holder Credit and development.
    ///         Anyone may call it. Sells at most `distributeCap` tokens per call.
    /// @dev Each bucket is swapped straight to its wallet: a Uniswap V2 pair refuses to send output
    ///      to either of its own tokens (`INVALID_TO`), so the token contract cannot receive the USDG.
    /// @param minUsdgOut Slippage floor for both swaps together; callers should quote it off-chain.
    function distribute(uint256 minUsdgOut) external nonReentrant lockSwap {
        uint256 credit = pendingCredit;
        uint256 dev = pendingDev;
        uint256 total = credit + dev;
        if (total == 0) revert NothingToDistribute();

        if (total > distributeCap) {
            // sell a proportional slice of each bucket
            credit = (credit * distributeCap) / total;
            dev = distributeCap - credit;
            total = distributeCap;
        }
        // effects before interactions
        pendingCredit -= credit;
        pendingDev -= dev;

        uint256 minCredit = (minUsdgOut * credit) / total;
        uint256 toCredit = credit > 0 ? _swapToUsdg(credit, minCredit, holderCreditWallet) : 0;
        uint256 toDev = dev > 0 ? _swapToUsdg(dev, minUsdgOut - minCredit, devWallet) : 0;

        emit Distributed(msg.sender, total, toCredit, toDev);
    }

    function _swapToUsdg(uint256 amount, uint256 minOut, address to) private returns (uint256 received) {
        address[] memory path = new address[](2);
        path[0] = address(this);
        path[1] = address(usdg);
        _approve(address(this), address(router), amount);
        uint256 before = usdg.balanceOf(to);
        router.swapExactTokensForTokensSupportingFeeOnTransferTokens(amount, minOut, path, to, block.timestamp);
        received = usdg.balanceOf(to) - before;
    }
}
