import { withSentryConfig } from '@sentry/nextjs/config';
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

const uploadSourceMaps = Boolean(process.env.SENTRY_AUTH_TOKEN);

export default withSentryConfig(nextConfig, {
  // org, project and authToken come from SENTRY_ORG, SENTRY_PROJECT, SENTRY_AUTH_TOKEN.
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: { upload: uploadSourceMaps },
});
