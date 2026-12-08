import * as Sentry from '@sentry/nextjs';
import { sentryBaseOptions } from '@suitup/config/sentry';

export function register(): void {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const dsn = process.env.SENTRY_DSN;
  Sentry.init({
    ...sentryBaseOptions('admin'),
    ...(dsn ? { dsn } : {}),
    enabled: Boolean(dsn), // off in local dev and CI, where no DSN is set
    // Same-origin tunnel (plan D9) so the browser CSP stays connect-src 'self'.
    integrations: [Sentry.serveTunnelIntegration({ path: '/monitoring' })],
  });
}

export const onRequestError = Sentry.captureRequestError;
