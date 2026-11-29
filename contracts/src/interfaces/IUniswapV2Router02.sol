// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @notice The subset of the Uniswap V2 router that GlimToken uses.
/// @dev ASSUMPTION: the launchpad (Pons) on Robinhood Chain exposes a Uniswap V2 compatible router.
///      If it does not, only `GlimToken._swapToUsdg` needs to change.
interface IUniswapV2Router02 {
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256 amountIn,
        uint256 amountOutMin,
        address[] calldata path,
        address to,
        uint256 deadline
    ) external;
}
