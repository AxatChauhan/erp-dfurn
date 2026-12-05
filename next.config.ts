import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  serverExternalPackages: ['playwright-core', '@sparticuz/chromium'],
  outputFileTracingIncludes: {
    '/api/lead-engine/jobs': [
      './node_modules/@sparticuz/chromium/**/*',
      './node_modules/modern-tar/**/*',
      './node_modules/playwright-core/**/*',
    ],
  },
  allowedDevOrigins: [
    '192.168.0.10',
    '192.168.0.*',
    '192.168.*.*',
    'localhost',
    '127.0.0.1',
    '100.68.*.*',
  ],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    qualities: [75, 80, 85],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'mwvbjdifhphfpvrnqqhs.supabase.co',
      },
    ],
  },
};

export default nextConfig;
