import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@suitup/core',
    '@suitup/db',
    '@suitup/ui',
    '@suitup/config',
    '@suitup/validation',
  ],
  poweredByHeader: false,
  reactStrictMode: true,
};

export default nextConfig;
