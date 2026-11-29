# Contributing to Glim

Thanks for helping. This guide covers setup, conventions and the checks a change must pass.

## Setup

```bash
# the site (demo mode)
python3 -m http.server 8765

# the server
cd server && npm ci && npm test

# the contracts (needs Foundry: https://book.getfoundry.sh)
cd contracts && npm install && forge test
```

## Where things live

| Change | Edit |
|---|---|
| A model or a price | `data.js` only. The site and the server both read it |
| Links, mode, contract address | `config.js` |
| Shared behaviour (nav, wallet, billing, chat engine) | `site.js` |
| An animated illustration | `scenes.js`, or a page-local scene passed to `Glim.mount` |
| The design system | Tokens at the top of `styles.css`, shared components in `app.css` |
| An API route | `server/src/app.js`, and update `API.md` in the same change |
| The token | `contracts/src/GlimToken.sol`, with tests in `contracts/test/` |

## Conventions

- **No build step for the site.** Plain HTML, CSS and ES2020 JavaScript. Pin every external script to an exact version.
- **Colours come from tokens.** Never write a literal colour in a component rule.
- **Every page works at 390px** with no horizontal scroll.
- **Never fake a feature.** If something needs a provider or a backend that is not there, say so in the interface.
- **Privacy is a test, not a promise.** A change to the request path must keep `server/test/chat.test.js` privacy assertions passing: no client header, wallet or Glim key may reach an upstream.
- **No content in logs.** Never log a prompt, a reply or a generated file.

## Checks before a pull request

- [ ] `cd server && npm test` passes
- [ ] `cd contracts && forge test` passes (if contracts changed)
- [ ] Every page you touched loads with no console errors at 1440px and 390px
- [ ] `API.md` matches any route you changed
- [ ] Screenshots attached for visible changes

## Commit messages

Short imperative subject (`Add music jobs to the Playground`), a blank line, then what changed and why.
