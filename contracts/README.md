# $GLIM contracts

> **Unaudited.** This code has tests but has not been reviewed by an independent auditor.
> Do not deploy it to a public network, or put real money near it, until it has been audited and the
> decisions in "Before any real deployment" are made. Nothing here has been deployed anywhere.

## What it is

`src/GlimToken.sol` is a fixed-supply ERC-20 (OpenZeppelin 5.1.0) with a tax on swaps.

| | |
|---|---|
| Name / symbol | Glim / GLIM, 18 decimals |
| Supply | 1,000,000,000 GLIM, minted once to the owner in the constructor. There is no mint function. |
| Swap tax | 3% on every buy from and sell to a registered pair: **0.25% burned, 0.75% Holder Credit, 2% development** |
| Wallet to wallet | Never taxed |
| Tax rates | `constant`s. Nobody can change them, before or after launch. |
| Anti-sniper | Optional extra **buy** tax, set before launch, capped at 25% and 120 seconds, falling linearly to 0. Burned in full. |
| Admin | Before launch the owner may set pairs, exemptions and the anti-sniper tax, then call `enableTrading()` once. After launch all of it is frozen. `renounceOwnership()` removes the owner entirely. |

### How a taxed swap works

On a buy (`from` is a pair) or a sell (`to` is a pair) where the trader is not exempt:

1. `burned = amount × 25 / 10,000` (+ the anti-sniper part on buys) is burned immediately, so `totalSupply` falls.
2. `toCredit = amount × 75 / 10,000` and `toDev = amount × 200 / 10,000` move into the token contract and are counted in `pendingCredit` / `pendingDev`.
3. The trader or the pair receives the rest. Each part is floored on its own, so rounding always favours the trader and the tax never exceeds 3% (+ anti-sniper).
4. `TaxCollected(from, to, isBuy, burned, toCredit, toDev)` is emitted.

Before `enableTrading()`, any non-exempt swap through a pair reverts with `TradingNotEnabled`, so the owner (exempt by default) can seed liquidity first.

### Why the burn share is burned directly, not bought back

The site copy says "bought back and burned". Buying back would mean selling the tax tokens for USDC and then buying GLIM back
with that USDC: a round trip that pays the pool fee twice and moves the price twice, only to end with the same tokens
burned. Burning the 0.25% token share at the moment of the swap has the same supply effect, costs no extra gas or fees,
and cannot be front-run. If you want the copy to match the mechanism exactly, change "bought back and burned" to "burned".

### Distribution to Holder Credit and development

`distribute(uint256 minUsdcOut)` is **permissionless**. It sells the pending tax tokens through the router for USDC and
sends each bucket's USDC **straight to its wallet**: the credit share to `holderCreditWallet`, the development share to
`devWallet`. Swapping straight to the wallets is required because a Uniswap V2 pair refuses to send output to either of
its own tokens (`INVALID_TO`), so the token contract cannot receive the USDC itself.

- At most `distributeCap` tokens are sold per call, and the buckets keep their 75 : 200 ratio.
- `minUsdcOut` is the slippage floor for the whole call. **A caller who passes 0 can be sandwiched**; the cap limits how much
  one sandwich can take. The server's keeper should quote the price off-chain and pass a floor (e.g. 1% below the quote).
- Guards: `nonReentrant`, and a swap lock so the contract's own sale through the pair is never taxed.
- `Distributed(caller, tokensSold, usdcToHolderCredit, usdcToDev)` is emitted.

### What the server reads (see `../API.md`, Chain section)

- **Holder Credit pool:** the USDC that arrives at `HOLDER_CREDIT_WALLET` each hour. `Distributed.usdcToHolderCredit` gives
  the exact amount per call; USDC `Transfer(to = HOLDER_CREDIT_WALLET)` logs give the same number from the USDC side.
- **Holder balances:** `Transfer` events of the GLIM token (snapshot every 5 minutes, average per hour).
- **Tax activity:** `TaxCollected` for burned / credit / dev per swap; `totalSupply()` for the burn total.
- Exclude the pair, the token contract, the dev wallet and the Holder Credit wallet from the holder set.

## Assumptions

- **Router.** The token launches on Montra (montramarkets.xyz), the launchpad on Elysium; its router and pool type are not confirmed yet. The token talks to a
  **Uniswap V2 compatible router** (`swapExactTokensForTokensSupportingFeeOnTransferTokens`) and a V2-style pair. If Montra
  is different, only `_swapToUsdc` and the interface in `src/interfaces/` need to change. Router, USDC and both wallets are
  constructor parameters and `immutable`.
- **Montra fees.** The site shows an estimated 1% Montra fee. Montra's real fee is charged by the launchpad, outside this contract; check it before launch.
- **Liquidity lock.** "Liquidity locked for good" is not done by this contract. After adding liquidity, send the LP tokens
  to `0x000000000000000000000000000000000000dEaD` or a time-lock contract, or use the launchpad's built-in lock.
- **Frozen pairs.** Pairs and exemptions cannot change after launch. If a second pool or a new router appears later, it
  will not be taxed. This is the price of "fixed for good".
- **Stray tokens.** GLIM sent to the token contract by mistake is not counted in `pendingCredit` / `pendingDev` and cannot be recovered.

## Layout

```
src/GlimToken.sol                    the token
src/interfaces/IUniswapV2Router02.sol  the router subset it calls
test/GlimToken.t.sol                 23 tests incl. a 1,000-run fuzz of the split
test/mocks/Mocks.sol                 MockUSDC (6 decimals), MockRouter, ReentrantRouter
script/DeployLocal.s.sol             anvil only: mocks + token + launch
script/Deploy.s.sol                  real network: token only, refuses without CONFIRM_MAINNET=yes
```

## Build and test

Requires [Foundry](https://book.getfoundry.sh) (tested with forge 1.3.5) and Node for the pinned OpenZeppelin package.

```bash
cd contracts
npm install            # @openzeppelin/contracts 5.1.0 (exact)
forge test -vv
```

`lib/forge-std` is vendored at v1.9.4.

## Deploy locally (anvil)

```bash
anvil &
forge script script/DeployLocal.s.sol --rpc-url http://127.0.0.1:8545 --broadcast --gas-estimate-multiplier 200 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

That key is anvil's public test account 0. It deploys mock USDC, a mock router, the token, registers a placeholder
pair, sets a 10% / 60 s anti-sniper tax and enables trading. (`--gas-estimate-multiplier` is needed because Foundry
under-estimates `enableTrading()` by a few hundred gas.)

## Deploy to a real network (owner's decision, not done)

1. Get the audit done and make the decisions below.
2. Set `OWNER`, `ROUTER`, `USDC`, `HOLDER_CREDIT_WALLET`, `DEV_WALLET`, optionally `PAIR`, `DISTRIBUTE_CAP` (whole tokens),
   `SNIPER_BPS`, `SNIPER_WINDOW`, and `CONFIRM_MAINNET=yes`. Use a hardware wallet or an encrypted keystore (`--account`),
   never a plain private key in an env file.
3. `forge script script/Deploy.s.sol --rpc-url $RPC_URL --account <keystore> --broadcast --gas-estimate-multiplier 150`
4. Create the pool on the launchpad, add liquidity from the owner, lock or burn the LP tokens.
5. `setPair(pool, true)`, any exemptions, `setSniperTax(...)`, then `enableTrading()`. Consider `renounceOwnership()` after.
6. Give the server `GLIM_TOKEN_ADDRESS`, `GLIM_PAIR_ADDRESS`, `HOLDER_CREDIT_WALLET`, and run a keeper that calls `distribute` with a quoted floor.

## Before any real deployment, the owner must decide

- Which chain, router and USDC address to use, and whether Montra's router is Uniswap V2 compatible.
- Who holds `HOLDER_CREDIT_WALLET` and `DEV_WALLET` (a multisig is strongly advised) and how the server is allowed to spend from the Holder Credit wallet.
- The anti-sniper settings (or none), and `DISTRIBUTE_CAP`.
- How liquidity is locked and for how long.
- Whether to renounce ownership after launch.
- Legal review of a taxed token and of paying holders platform credit, in every country you serve.

## Audit checklist

- [ ] `_update`: every path (mint, burn, in-swap, wallet to wallet, exempt, buy, sell, pre-launch) and that balances always sum to `totalSupply`.
- [ ] Rounding: tax parts floored separately; no path takes more than 3% + anti-sniper.
- [ ] Anti-sniper: decay math at `elapsed = 0`, `window - 1`, `window`; caps enforced; cannot be set after launch.
- [ ] `distribute`: CEI order, `nonReentrant`, swap lock, cap split, slippage floor split across two swaps, behaviour with a fee-on-transfer or malicious router, `INVALID_TO` avoidance.
- [ ] Ownership: only pre-launch setters, single `enableTrading`, renounce.
- [ ] MEV: sandwich exposure of `distribute(0)`; keeper design.
- [ ] Interaction with the real Montra router and pool (fees, pool fee-on-transfer support, deadline handling).
- [ ] Events are sufficient for the server's indexer.
- [ ] Deployment scripts: env validation, `CONFIRM_MAINNET` guard, no secrets in env files.
