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
    montra: 'https://montramarkets.xyz/token/0x31b4edb749cd4694c66c10bb133cdce6c14a80f4', // $GLIM on Montra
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
    glim: '0x31b4edb749cd4694c66c10bb133cdce6c14a80f4',   // $GLIM on Elysium (launched on Montra, pair GLIM/HYPE)
    explorer: '',                                          // Elysium block explorer base URL, once known
  },
}, window.GLIM_CONFIG || {});
