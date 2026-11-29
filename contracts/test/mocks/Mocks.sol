// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @notice USDC stand-in with 6 decimals and open minting (tests only).
contract MockUSDC is ERC20 {
    constructor() ERC20("Mock USDC", "USDC") {}

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// @notice Uniswap V2 router stand-in: pulls the input token into `pair` and mints USDC at a fixed rate.
contract MockRouter {
    MockUSDC public immutable usdc;
    address public immutable pair;
    /// micro-USDC paid per 1e18 input tokens (3200 = $0.0032 per token)
    uint256 public rate = 3200;

    constructor(MockUSDC usdc_, address pair_) {
        usdc = usdc_;
        pair = pair_;
    }

    function setRate(uint256 r) external {
        rate = r;
    }

    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external virtual {
        require(deadline >= block.timestamp, "EXPIRED");
        require(path.length == 2 && path[1] == address(usdc), "PATH");
        require(to != path[0] && to != path[1], "INVALID_TO"); // same check as a real V2 pair
        uint256 pairBefore = IERC20(path[0]).balanceOf(pair);
        IERC20(path[0]).transferFrom(msg.sender, pair, amountIn);
        uint256 got = IERC20(path[0]).balanceOf(pair) - pairBefore;
        uint256 out = (got * rate) / 1e18;
        require(out >= amountOutMin, "INSUFFICIENT_OUTPUT_AMOUNT");
        usdc.mint(to, out);
    }
}

interface IDistribute {
    function distribute(uint256 minUsdcOut) external;
}

/// @notice A hostile router that tries to re-enter distribute() mid-swap.
contract ReentrantRouter is MockRouter {
    IDistribute public target;

    constructor(MockUSDC usdc_, address pair_) MockRouter(usdc_, pair_) {}

    function setTarget(IDistribute t) external {
        target = t;
    }

    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external override {
        target.distribute(0); // must revert
        amountIn; amountOutMin; path; to; deadline;
    }
}
