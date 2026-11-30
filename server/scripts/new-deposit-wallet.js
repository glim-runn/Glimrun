#!/usr/bin/env node
// Creates the deposit wallet: a new 24-word seed phrase and the account xpub (m/44'/60'/0') the server needs.
// Run it on a computer you trust, write the seed phrase on paper, and give the server ONLY the xpub.
//
//   node scripts/new-deposit-wallet.js                 make a new seed phrase and print its xpub
//   MNEMONIC="word1 ..." node scripts/new-deposit-wallet.js   print the xpub of an existing seed phrase
//   ... --out xpub.txt                                  also save the xpub (only the xpub) to a file, easy to copy
//
// Deposit address for user N = m/44'/60'/0'/0/N, the same path wallets such as MetaMask use for account N.
// Index 0 is never given to a user; sweep-deposits.js uses it as the gas wallet.
import { generateMnemonic, english, mnemonicToAccount, HDKey } from 'viem/accounts';
import { mnemonicToSeedSync, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import fs from 'node:fs';
import { deriveDepositAddress } from '../src/auth.js';

const given = process.env.MNEMONIC?.trim().replace(/\s+/g, ' ');
if (given && !validateMnemonic(given, wordlist)) { console.error('MNEMONIC is not a valid BIP-39 seed phrase.'); process.exit(1); }
const mnemonic = given || generateMnemonic(english, 256);
const xpub = HDKey.fromMasterSeed(mnemonicToSeedSync(mnemonic)).derive("m/44'/60'/0'").publicExtendedKey;

// Self-check: the server's derivation from the xpub must match the wallet derivation from the seed.
for (const i of [0, 1, 2, 7]) {
  if (deriveDepositAddress(xpub, i) !== mnemonicToAccount(mnemonic, { addressIndex: i }).address) {
    console.error('Derivation mismatch at index', i, '- do not use this output.'); process.exit(1);
  }
}

if (!given) {
  console.log('\nSEED PHRASE (write it on paper, never paste it into a website, chat or server):\n');
  console.log('  ' + mnemonic.split(' ').map((w, i) => `${String(i + 1).padStart(2)}. ${w}`).reduce((a, w, i) => a + w.padEnd(18) + ((i + 1) % 4 ? '' : '\n  '), ''));
}
console.log('\nDEPOSIT_XPUB (put this in the server settings):\n\n  ' + xpub);
console.log('\nGas wallet, index 0 (send a little HYPE here so sweeps can pay gas):\n\n  ' + mnemonicToAccount(mnemonic, { addressIndex: 0 }).address);
console.log('\nFirst user deposit address, index 1:\n\n  ' + deriveDepositAddress(xpub, 1) + '\n');
const outArg = process.argv.indexOf('--out');
if (outArg > 0 && process.argv[outArg + 1]) {
  fs.writeFileSync(process.argv[outArg + 1], xpub + '\n');
  console.log(`The xpub (and nothing else) is also saved in ${process.argv[outArg + 1]}: open it, select all, copy.\n`);
}
