#!/usr/bin/env node
// Moves USDC from users' deposit addresses to the treasury. Dry run by default; pass --execute to send.
// Needs the deposit seed phrase, so run it on a computer you trust, never on the web server.
//
//   MNEMONIC="..." TREASURY=0x... DEPOSIT_RPC_URL=https://rpc.hyperliquid.xyz/evm DEPOSIT_CHAIN_ID=999 \
//   DEPOSIT_USDC_ADDRESS=0xb88339CB7199b77E23DB6E890353E22632Ba630f node scripts/sweep-deposits.js --max-index 500 [--execute]
//
// For each deposit address (index 1..max) holding at least MIN_USDC (default 1), the script tops up gas from the
// gas wallet (index 0) if needed, then transfers the whole USDC balance to TREASURY.
import { createPublicClient, createWalletClient, http, defineChain, parseAbi, getAddress, formatUnits } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';

const args = process.argv.slice(2);
const flag = n => args.includes(n), opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const need = k => { const v = process.env[k]; if (!v) { console.error(`Set ${k}.`); process.exit(1); } return v; };

const MNEMONIC = need('MNEMONIC').trim().replace(/\s+/g, ' ');
const TREASURY = getAddress(need('TREASURY'));
const RPC = need('DEPOSIT_RPC_URL'), CHAIN_ID = Number(need('DEPOSIT_CHAIN_ID')), USDC = getAddress(need('DEPOSIT_USDC_ADDRESS'));
const DEC = Number(process.env.DEPOSIT_USDC_DECIMALS || 6), MIN = Number(process.env.MIN_USDC || 1);
const MAX = Number(opt('--max-index', 200)), EXECUTE = flag('--execute');

const chain = defineChain({ id: CHAIN_ID, name: 'deposit-network', nativeCurrency: { name: 'native', symbol: 'NATIVE', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } });
const pub = createPublicClient({ chain, transport: http(RPC) });
const abi = parseAbi(['function balanceOf(address) view returns (uint256)', 'function transfer(address,uint256) returns (bool)']);
const gasAcct = mnemonicToAccount(MNEMONIC, { addressIndex: 0 });
const gasWallet = createWalletClient({ account: gasAcct, chain, transport: http(RPC) });

if ((await pub.getChainId()) !== CHAIN_ID) { console.error('RPC chain id does not match DEPOSIT_CHAIN_ID.'); process.exit(1); }
console.log(`${EXECUTE ? 'EXECUTE' : 'DRY RUN'} · chain ${CHAIN_ID} · treasury ${TREASURY} · gas wallet ${gasAcct.address} · indices 1..${MAX}`);

let total = 0n, moved = 0;
for (let i = 1; i <= MAX; i++) {
  const acct = mnemonicToAccount(MNEMONIC, { addressIndex: i });
  const bal = await pub.readContract({ address: USDC, abi, functionName: 'balanceOf', args: [acct.address] });
  if (Number(formatUnits(bal, DEC)) < MIN) continue;
  const gas = await pub.estimateContractGas({ address: USDC, abi, functionName: 'transfer', args: [TREASURY, bal], account: acct.address });
  const price = await pub.getGasPrice();
  const fee = (gas * price * 13n) / 10n; // 30% headroom
  const native = await pub.getBalance({ address: acct.address });
  console.log(`#${i} ${acct.address}  ${formatUnits(bal, DEC)} USDC  gas needed ${formatUnits(fee, 18)}  has ${formatUnits(native, 18)}`);
  total += bal;
  if (!EXECUTE) continue;
  if (native < fee) {
    const h = await gasWallet.sendTransaction({ to: acct.address, value: fee - native });
    await pub.waitForTransactionReceipt({ hash: h });
    console.log(`   topped up gas: ${h}`);
  }
  const w = createWalletClient({ account: acct, chain, transport: http(RPC) });
  const tx = await w.writeContract({ address: USDC, abi, functionName: 'transfer', args: [TREASURY, bal] });
  const r = await pub.waitForTransactionReceipt({ hash: tx });
  console.log(`   swept: ${tx} (${r.status})`); moved++;
}
console.log(`\n${EXECUTE ? 'Moved' : 'Would move'} ${formatUnits(total, DEC)} USDC${EXECUTE ? ` from ${moved} address(es)` : ''}.`);
