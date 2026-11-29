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
    github: 'https://github.com/',            // your GitHub org, e.g. https://github.com/glim
    email: 'dev@glim.example',                // a real inbox people can write to
    pons: 'https://ponsfamily.com/',          // the $GLIM page on the Pons launchpad once it exists
    chart: '',                                // a DEX chart URL once the pool is live (empty: the on-page simulated chart)
  },
  contracts: {
    chainId: 4663,
    chainName: 'Robinhood Chain',
    glim: '0x0000000000000000000000000000000000000000',   // $GLIM token address after deployment
    explorer: 'https://robinhoodchain.blockscout.com',     // block explorer base URL
  },
}, window.GLIM_CONFIG || {});
