// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {GlimToken} from "../src/GlimToken.sol";
import {IUniswapV2Router02} from "../src/interfaces/IUniswapV2Router02.sol";
import {MockUSDC, MockRouter} from "../test/mocks/Mocks.sol";

/// @notice Local only (anvil). Deploys mock USDC + a mock router, the token, and opens trading.
///   anvil &
///   forge script script/DeployLocal.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --gas-estimate-multiplier 200 \
///     --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
contract DeployLocal is Script {
    function run() external {
        require(block.chainid == 31337, "DeployLocal: anvil only (chain 31337)");
        address pair = address(uint160(uint256(keccak256("glim.local.pair"))));
        address holderCredit = address(uint160(uint256(keccak256("glim.local.holderCredit"))));
        address dev = address(uint160(uint256(keccak256("glim.local.dev"))));

        vm.startBroadcast();
        (, address deployer,) = vm.readCallers(); // the broadcasting account
        MockUSDC usdc = new MockUSDC();
        MockRouter router = new MockRouter(usdc, pair);
        GlimToken token = new GlimToken(
            deployer, IUniswapV2Router02(address(router)), IERC20(address(usdc)), holderCredit, dev, 5_000_000 ether
        );
        token.setPair(pair, true);
        token.setSniperTax(1_000, 60);
        token.transfer(pair, 400_000_000 ether);
        token.enableTrading();
        usdc.mint(deployer, 1_000_000e6);
        vm.stopBroadcast();

        console2.log("USDC             ", address(usdc));
        console2.log("Router (mock)    ", address(router));
        console2.log("Pair (placeholder)", pair);
        console2.log("GLIM token       ", address(token));
        console2.log("Holder Credit    ", holderCredit);
        console2.log("Development      ", dev);
    }
}
