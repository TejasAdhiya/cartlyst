import type { NextConfig } from 'next';

const frontendBuild = process.env.CARTLYST_TARGET === 'vercel';
const workspaceUrl = process.env.RETAIL_WORKSPACE_URL || 'https://cart-list-retail.tejass777.chatgpt.site/workspace';
const customerUrl = new URL('/customer', workspaceUrl).toString();

const nextConfig: NextConfig = {
  // Vercel hosts the frontend. Cloudflare-only route.ts handlers remain in the
  // existing Vinext build and are not compiled into the Next.js deployment.
  pageExtensions: frontendBuild ? ['tsx'] : ['tsx', 'ts', 'jsx', 'js'],
  async redirects() {
    return frontendBuild
      ? [
          { source: '/workspace', destination: workspaceUrl, permanent: false },
          { source: '/customer', destination: customerUrl, permanent: false },
        ]
      : [];
  },
};

export default nextConfig;
