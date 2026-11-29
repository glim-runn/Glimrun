/* Glim site configuration — the one file an owner edits before going live.
 *
 * api: ''          Demo mode. Everything runs in this browser; nothing is sent to a Glim server.
 * api: '/'         Live mode, with the Glim server on the same origin (the Docker image sets this).
 * api: 'https://…' Live mode, with the Glim server on another origin (it must allow this origin with credentials).
 */
window.GLIM_CONFIG = Object.assign({
  api: '',
  links: {
    x: 'https://x.com/glimrun',               // X profile: @glimrun
    github: 'https://github.com/glim-runn/Glimrun',   // source repository
    email: 'dev@glim.example',                // a real inbox people can write to
    montra: 'https://montramarkets.xyz',     // Montra, the token launchpad on Elysium (set the $GLIM page URL once it exists)
    chart: '',                                // a DEX chart URL once the pool is live (empty: the on-page simulated chart)
  },
  deposits: {                                             // where users send USDC to top up
    chainName: 'HyperEVM',                                 // moves to Elysium once its mainnet is live
    chainId: 999,
    usdc: '0xb88339CB7199b77E23DB6E890353E22632Ba630f',    // native USDC on HyperEVM (Circle)
    explorer: 'https://hyperscan.com',
  },
  contracts: {
    chainId: 99901,                                        // Elysium mainnet (testnet: 99801); gas is paid in HYPE
    chainName: 'Elysium',
    glim: '0x0000000000000000000000000000000000000000',   // $GLIM token address after deployment
    explorer: '',                                          // Elysium block explorer base URL, once known
  },
}, window.GLIM_CONFIG || {});
