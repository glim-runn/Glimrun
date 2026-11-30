// Deposit network configuration: separate from the token chain, falling back to it when unset.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HDKey } from 'viem/accounts';
import { mnemonicToSeedSync } from '@scure/bip39';
import { loadConfig } from '../src/config.js';

const XPUB = HDKey.fromMasterSeed(mnemonicToSeedSync('test test test test test test test test test test test junk')).derive("m/44'/60'/0'").publicExtendedKey;

test('deposits fall back to the main chain settings', () => {
  const cfg = loadConfig({ SESSION_SECRET: 's', RPC_URL: 'https://rpc.elysium.example', USDC_ADDRESS: '0x1111111111111111111111111111111111111111', DEPOSIT_XPUB: XPUB });
  assert.equal(cfg.deposit.rpcUrl, 'https://rpc.elysium.example');
  assert.equal(cfg.deposit.chainId, 99901);
  assert.equal(cfg.deposit.usdc, '0x1111111111111111111111111111111111111111');
  assert.equal(cfg.features.deposits, true);
});

test('deposits can run on HyperEVM while the token chain is unset', () => {
  const cfg = loadConfig({
    SESSION_SECRET: 's', DEPOSIT_XPUB: XPUB,
    DEPOSIT_CHAIN_ID: '999', DEPOSIT_CHAIN_NAME: 'HyperEVM', DEPOSIT_RPC_URL: 'https://rpc.hyperliquid.xyz/evm',
    DEPOSIT_USDC_ADDRESS: '0xb88339CB7199b77E23DB6E890353E22632Ba630f',
  });
  assert.equal(cfg.chain.rpcUrl, null);
  assert.deepEqual([cfg.deposit.chainId, cfg.deposit.chainName, cfg.deposit.rpcUrl], [999, 'HyperEVM', 'https://rpc.hyperliquid.xyz/evm']);
  assert.equal(cfg.deposit.usdcDecimals, 6);
  assert.equal(cfg.features.deposits, true);
  assert.equal(cfg.features.holderCredit, false);
});

test('deposits stay off without an xpub', () => {
  const cfg = loadConfig({ SESSION_SECRET: 's', DEPOSIT_RPC_URL: 'https://rpc.hyperliquid.xyz/evm', DEPOSIT_USDC_ADDRESS: '0xb88339CB7199b77E23DB6E890353E22632Ba630f' });
  assert.equal(cfg.features.deposits, false);
});
