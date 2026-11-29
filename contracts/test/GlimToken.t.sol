// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {GlimToken} from "../src/GlimToken.sol";
import {IUniswapV2Router02} from "../src/interfaces/IUniswapV2Router02.sol";
import {MockUSDC, MockRouter, ReentrantRouter, IDistribute} from "./mocks/Mocks.sol";

contract GlimTokenTest is Test {
    GlimToken token;
    MockUSDC usdc;
    MockRouter router;

    address owner = makeAddr("owner");
    address pair = makeAddr("pair");
    address credit = makeAddr("holderCredit");
    address dev = makeAddr("dev");
    address alice = makeAddr("alice");
    address bob = makeAddr("bob");

    uint256 constant CAP = 5_000_000 ether;

    event TaxCollected(address indexed from, address indexed to, bool isBuy, uint256 burned, uint256 toCredit, uint256 toDev);
    event Distributed(address indexed caller, uint256 tokensSold, uint256 usdcToHolderCredit, uint256 usdcToDev);

    function setUp() public {
        usdc = new MockUSDC();
        router = new MockRouter(usdc, pair);
        token = new GlimToken(owner, IUniswapV2Router02(address(router)), IERC20(address(usdc)), credit, dev, CAP);
        vm.startPrank(owner);
        token.setPair(pair, true);
        token.transfer(pair, 400_000_000 ether); // seed "liquidity" (owner is exempt: untaxed)
        token.transfer(alice, 10_000_000 ether);
        vm.stopPrank();
    }

    function _launch() internal {
        vm.prank(owner);
        token.enableTrading();
    }

    function _buy(address who, uint256 amount) internal {
        vm.prank(pair);
        token.transfer(who, amount);
    }

    function _sell(address who, uint256 amount) internal {
        vm.prank(who);
        token.transfer(pair, amount);
    }

    // ------------------------------------------------------------- supply

    function test_FixedSupplyMintedToOwner() public view {
        assertEq(token.totalSupply(), 1_000_000_000 ether);
        assertEq(token.decimals(), 18);
        assertEq(token.balanceOf(owner) + token.balanceOf(pair) + token.balanceOf(alice), 1_000_000_000 ether);
    }

    function test_NoMintFunctionExists() public {
        // no selector for mint(address,uint256) is reachable
        (bool ok,) = address(token).call(abi.encodeWithSignature("mint(address,uint256)", alice, 1));
        assertFalse(ok);
    }

    function test_TaxRatesAreConstants() public view {
        assertEq(token.BURN_BPS(), 25);
        assertEq(token.CREDIT_BPS(), 75);
        assertEq(token.DEV_BPS(), 200);
        assertEq(token.TOTAL_TAX_BPS(), 300);
    }

    // ------------------------------------------------------------- untaxed paths

    function test_WalletToWalletIsUntaxed() public {
        _launch();
        vm.prank(alice);
        token.transfer(bob, 1_000 ether);
        assertEq(token.balanceOf(bob), 1_000 ether);
        assertEq(token.pendingCredit() + token.pendingDev(), 0);
    }

    function test_WalletToWalletWorksBeforeLaunch() public {
        vm.prank(alice);
        token.transfer(bob, 5 ether);
        assertEq(token.balanceOf(bob), 5 ether);
    }

    function test_PairTradesBlockedBeforeLaunch() public {
        vm.expectRevert(GlimToken.TradingNotEnabled.selector);
        _buy(bob, 1 ether);
        vm.expectRevert(GlimToken.TradingNotEnabled.selector);
        _sell(alice, 1 ether);
    }

    function test_ExemptAddressIsUntaxed() public {
        vm.prank(owner);
        token.setExempt(bob, true);
        _launch();
        _buy(bob, 1_000 ether);
        assertEq(token.balanceOf(bob), 1_000 ether);
    }

    // ------------------------------------------------------------- tax split

    function test_BuyTaxSplitExact() public {
        _launch();
        uint256 amount = 123_456.789 ether;
        uint256 supplyBefore = token.totalSupply();
        uint256 burn = amount * 25 / 10_000;
        uint256 cr = amount * 75 / 10_000;
        uint256 dv = amount * 200 / 10_000;

        vm.expectEmit(true, true, false, true, address(token));
        emit TaxCollected(pair, bob, true, burn, cr, dv);
        _buy(bob, amount);

        assertEq(token.balanceOf(bob), amount - burn - cr - dv);
        assertEq(token.totalSupply(), supplyBefore - burn);
        assertEq(token.pendingCredit(), cr);
        assertEq(token.pendingDev(), dv);
        assertEq(token.balanceOf(address(token)), cr + dv);
    }

    function test_SellTaxSplitExact() public {
        _launch();
        uint256 amount = 1_000_000 ether;
        uint256 pairBefore = token.balanceOf(pair);
        _sell(alice, amount);
        assertEq(token.balanceOf(pair) - pairBefore, amount * 97 / 100);
        assertEq(token.pendingCredit(), amount * 75 / 10_000);
        assertEq(token.pendingDev(), amount * 200 / 10_000);
    }

    function testFuzz_SplitConservesValue(uint256 amount, bool isBuy) public {
        _launch();
        amount = bound(amount, 0, 9_000_000 ether);
        address trader = isBuy ? bob : alice;
        uint256 supplyBefore = token.totalSupply();
        uint256 traderBefore = token.balanceOf(trader);
        uint256 pairBefore = token.balanceOf(pair);

        if (isBuy) _buy(bob, amount);
        else _sell(alice, amount);

        uint256 burn = amount * 25 / 10_000;
        uint256 cr = amount * 75 / 10_000;
        uint256 dv = amount * 200 / 10_000;
        uint256 net = amount - burn - cr - dv;

        // each part floored on its own; total tax never above 3%
        assertLe(burn + cr + dv, amount * 300 / 10_000);
        assertEq(token.pendingCredit(), cr);
        assertEq(token.pendingDev(), dv);
        assertEq(supplyBefore - token.totalSupply(), burn);
        if (isBuy) {
            assertEq(token.balanceOf(bob) - traderBefore, net);
            assertEq(pairBefore - token.balanceOf(pair), amount);
        } else {
            assertEq(traderBefore - token.balanceOf(alice), amount);
            assertEq(token.balanceOf(pair) - pairBefore, net);
        }
        // nothing is created or lost: balances still sum to the supply
        assertEq(
            token.balanceOf(owner) + token.balanceOf(pair) + token.balanceOf(alice) + token.balanceOf(bob)
                + token.balanceOf(address(token)),
            token.totalSupply()
        );
    }

    // ------------------------------------------------------------- anti-sniper

    function test_SniperTaxDecaysLinearly() public {
        vm.prank(owner);
        token.setSniperTax(2_000, 100); // 20% over 100 s
        _launch();
        assertEq(token.currentSniperBps(), 2_000);
        vm.warp(block.timestamp + 25);
        assertEq(token.currentSniperBps(), 1_500);
        vm.warp(block.timestamp + 25);
        assertEq(token.currentSniperBps(), 1_000);
        vm.warp(block.timestamp + 50);
        assertEq(token.currentSniperBps(), 0);
        vm.warp(block.timestamp + 1_000);
        assertEq(token.currentSniperBps(), 0);
    }

    function test_SniperTaxBurnedOnBuysOnly() public {
        vm.prank(owner);
        token.setSniperTax(2_000, 100);
        _launch();
        uint256 amount = 10_000 ether;
        uint256 supplyBefore = token.totalSupply();
        _buy(bob, amount); // at t=0: +20% burned
        uint256 sniper = amount * 2_000 / 10_000;
        uint256 burn = amount * 25 / 10_000;
        assertEq(token.balanceOf(bob), amount - burn - amount * 75 / 10_000 - amount * 200 / 10_000 - sniper);
        assertEq(supplyBefore - token.totalSupply(), burn + sniper);

        // sells in the window pay only the normal 3%
        uint256 pairBefore = token.balanceOf(pair);
        _sell(alice, amount);
        assertEq(token.balanceOf(pair) - pairBefore, amount * 97 / 100);
    }

    function test_SniperTaxCapped() public {
        vm.startPrank(owner);
        vm.expectRevert(GlimToken.SniperTaxTooHigh.selector);
        token.setSniperTax(2_501, 60);
        vm.expectRevert(GlimToken.SniperTaxTooHigh.selector);
        token.setSniperTax(1_000, 121);
        vm.stopPrank();
    }

    // ------------------------------------------------------------- immutability after launch

    function test_ConfigFrozenAfterLaunch() public {
        _launch();
        vm.startPrank(owner);
        vm.expectRevert(GlimToken.AlreadyLaunched.selector);
        token.setPair(bob, true);
        vm.expectRevert(GlimToken.AlreadyLaunched.selector);
        token.setExempt(bob, true);
        vm.expectRevert(GlimToken.AlreadyLaunched.selector);
        token.setSniperTax(0, 0);
        vm.expectRevert(GlimToken.AlreadyLaunched.selector);
        token.enableTrading();
        vm.stopPrank();
        assertEq(token.launchBlock(), block.number);
    }

    function test_OnlyOwnerConfigures() public {
        vm.startPrank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        token.setPair(bob, true);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        token.enableTrading();
        vm.stopPrank();
    }

    function test_RenounceLeavesNoAdmin() public {
        _launch();
        vm.prank(owner);
        token.renounceOwnership();
        assertEq(token.owner(), address(0));
        vm.prank(owner);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, owner));
        token.setPair(bob, true);
        // trading keeps working
        _buy(bob, 100 ether);
        assertGt(token.balanceOf(bob), 0);
    }

    function test_ConstructorRejectsZeroAddresses() public {
        vm.expectRevert(GlimToken.ZeroAddress.selector);
        new GlimToken(owner, IUniswapV2Router02(address(router)), IERC20(address(usdc)), address(0), dev, CAP);
    }

    // ------------------------------------------------------------- distribute

    function test_DistributeSendsUsdcToWallets() public {
        _launch();
        _sell(alice, 1_000_000 ether); // pending: 7,500 credit + 20,000 dev tokens
        uint256 cr = token.pendingCredit();
        uint256 dv = token.pendingDev();
        uint256 expCredit = cr * router.rate() / 1e18;
        uint256 expDev = dv * router.rate() / 1e18;

        vm.expectEmit(true, false, false, true, address(token));
        emit Distributed(bob, cr + dv, expCredit, expDev);
        vm.prank(bob); // permissionless
        token.distribute(0);

        assertEq(usdc.balanceOf(credit), expCredit);
        assertEq(usdc.balanceOf(dev), expDev);
        assertEq(token.pendingCredit() + token.pendingDev(), 0);
        assertEq(token.balanceOf(address(token)), 0);
        assertEq(usdc.balanceOf(address(token)), 0);
    }

    function test_DistributeSwapIsUntaxed() public {
        _launch();
        _sell(alice, 1_000_000 ether);
        uint256 pending = token.pendingCredit() + token.pendingDev();
        uint256 pairBefore = token.balanceOf(pair);
        uint256 supplyBefore = token.totalSupply();
        token.distribute(0);
        assertEq(token.balanceOf(pair) - pairBefore, pending); // no tax on the contract's own sale
        assertEq(token.totalSupply(), supplyBefore);
    }

    function test_DistributeRespectsCap() public {
        _launch();
        vm.prank(owner);
        token.transfer(alice, 300_000_000 ether);
        _sell(alice, 300_000_000 ether); // 9,000,000 tokens pending > 5,000,000 cap
        uint256 pendingBefore = token.pendingCredit() + token.pendingDev();
        token.distribute(0);
        assertEq(pendingBefore - (token.pendingCredit() + token.pendingDev()), CAP);
        // buckets keep their 75:200 ratio within rounding
        assertApproxEqAbs(token.pendingCredit() * 200, token.pendingDev() * 75, 1e6);
    }

    function test_DistributeSlippageFloor() public {
        _launch();
        _sell(alice, 1_000_000 ether);
        vm.expectRevert(bytes("INSUFFICIENT_OUTPUT_AMOUNT"));
        token.distribute(type(uint128).max);
    }

    function test_DistributeNothingPending() public {
        _launch();
        vm.expectRevert(GlimToken.NothingToDistribute.selector);
        token.distribute(0);
    }

    function test_DistributeCannotReenter() public {
        ReentrantRouter evil = new ReentrantRouter(usdc, pair);
        GlimToken t = new GlimToken(owner, IUniswapV2Router02(address(evil)), IERC20(address(usdc)), credit, dev, CAP);
        evil.setTarget(IDistribute(address(t)));
        vm.startPrank(owner);
        t.setPair(pair, true);
        t.transfer(alice, 1_000_000 ether);
        t.enableTrading();
        vm.stopPrank();
        vm.prank(alice);
        t.transfer(pair, 1_000_000 ether);
        vm.expectRevert(ReentrancyGuard.ReentrancyGuardReentrantCall.selector);
        t.distribute(0);
        // state rolled back: tax still pending
        assertGt(t.pendingCredit(), 0);
    }
}
