import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  output: 'standalone', // for Docker. Cloudflare takes only the pages, see scripts/pages.mjs.
};

export default config;
