# Security policy

Glim handles wallets, balances and private prompts, so we take reports seriously.

## Reporting a vulnerability

Please **do not open a public issue**. Instead, use GitHub's **Report a vulnerability** button on the repository's **Security** tab (private vulnerability reporting), or send a direct message to [@glimrun](https://x.com/glimrun) asking for a private contact.

Include what you found, how to reproduce it, and the impact you expect. We aim to acknowledge reports within 3 business days.

## Scope

| In scope | Examples |
|---|---|
| Server | Authentication or session bypass, billing manipulation (charging less than used, double credit), leaking a client's IP, wallet, key or content to an upstream or to logs, rate-limit bypass, path traversal in static serving |
| Site | XSS through model output or chat history, key or secret exposure, wallet signature misuse |
| Contracts | Any way to mint, change the tax after launch, steal pending tax, re-enter `distribute`, or block transfers |

Out of scope: social engineering, denial of service by volume, and issues in third-party providers.

## Known limits

- The $GLIM contract is **unaudited** and **not deployed**. Do not send funds to any address claiming to be $GLIM before it is announced.
- In demo mode, a provider key you add in Settings is stored in your browser's `localStorage`. Use live mode for anything beyond personal testing.
- The Sealed tier is not running; no attestation is performed yet.
