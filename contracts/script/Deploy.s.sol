// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {GlimToken} from "../src/GlimToken.sol";
import {IUniswapV2Router02} from "../src/interfaces/IUniswapV2Router02.sol";

/// @notice Real-network deployment. Deploys the token only; it does NOT add liquidity or enable trading.
///         Refuses to run unless CONFIRM_MAINNET=yes is set, so a stray command cannot deploy.
///
///   Required env: OWNER, ROUTER, USDG, HOLDER_CREDIT_WALLET, DEV_WALLET, CONFIRM_MAINNET=yes
///   Optional env: PAIR (registered now if set), DISTRIBUTE_CAP (tokens, default 5,000,000),
///                 SNIPER_BPS (default 0), SNIPER_WINDOW (seconds, default 0)
///
///   forge script script/Deploy.s.sol --rpc-url $RPC_URL --account <keystore> --broadcast --gas-estimate-multiplier 150
contract Deploy is Script {
    function run() external {
        string memory confirm = vm.envOr("CONFIRM_MAINNET", string(""));
        require(
            keccak256(bytes(confirm)) == keccak256(bytes("yes")),
            "Deploy: refusing to run. Set CONFIRM_MAINNET=yes after reading contracts/README.md."
        );

        address owner = vm.envAddress("OWNER");
        address router = vm.envAddress("ROUTER");
        address usdg = vm.envAddress("USDG");
        address holderCredit = vm.envAddress("HOLDER_CREDIT_WALLET");
        address dev = vm.envAddress("DEV_WALLET");
        address pair = vm.envOr("PAIR", address(0));
        uint256 cap = vm.envOr("DISTRIBUTE_CAP", uint256(5_000_000)) * 1 ether;
        uint256 sniperBps = vm.envOr("SNIPER_BPS", uint256(0));
        uint256 sniperWindow = vm.envOr("SNIPER_WINDOW", uint256(0));

        console2.log("Chain id", block.chainid);
        vm.startBroadcast();
        GlimToken token =
            new GlimToken(owner, IUniswapV2Router02(router), IERC20(usdg), holderCredit, dev, cap);
        // These calls only work when the broadcaster is OWNER; otherwise run them later from OWNER.
        (, address broadcaster,) = vm.readCallers();
        if (broadcaster == owner) {
            if (pair != address(0)) token.setPair(pair, true);
            if (sniperBps > 0) token.setSniperTax(sniperBps, sniperWindow);
        }
        vm.stopBroadcast();

        console2.log("GLIM token", address(token));
        console2.log("Next: create the pool, add liquidity, lock or burn the LP tokens, setPair, then enableTrading().");
    }
}
