import * as Sentry from '@sentry/nextjs';
import { sentryBaseOptions } from '@suitup/config/sentry';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  ...sentryBaseOptions('admin', { VERCEL_ENV: process.env.NEXT_PUBLIC_VERCEL_ENV }),
  ...(dsn ? { dsn } : {}),
  enabled: Boolean(dsn),
  tunnel: { path: '/monitoring' },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
