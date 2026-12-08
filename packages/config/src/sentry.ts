// Sentry PII scrubbing (CLAUDE.md: personal data is never logged or sent to analytics).
// Pure and dependency-free so it can be unit-tested and shared by both apps.
import type { AppName } from './security-headers';

// Structural subset of Sentry's event types. No index signatures, so Sentry's own
// ErrorEvent/TransactionEvent interfaces are assignable to it.
export interface SentryLikeEvent {
  event_id?: string | undefined;
  user?: Record<string, unknown> | undefined;
  request?:
    | {
        url?: string | undefined;
        query_string?: unknown;
        cookies?: unknown;
        data?: unknown;
        headers?: Record<string, string> | undefined;
      }
    | undefined;
}

const SENSITIVE_HEADERS = new Set([
  'authorization',
  'cookie',
  'set-cookie',
  'x-paystack-signature',
  'x-vercel-protection-bypass',
]);

const SCRUBBED = '[scrubbed]';

function scrubUrl(url: string): string {
  const q = url.indexOf('?');
  if (q === -1) return url;
  const hash = url.indexOf('#', q);
  return `${url.slice(0, q)}?${SCRUBBED}${hash === -1 ? '' : url.slice(hash)}`;
}

export function scrubEvent<E extends SentryLikeEvent>(event: E): E {
  if (event.user !== undefined) {
    const id = event.user.id;
    if (typeof id === 'string' || typeof id === 'number') event.user = { id };
    else delete event.user;
  }

  const req = event.request;
  if (req !== undefined) {
    delete req.cookies;
    delete req.data;
    if (typeof req.url === 'string') req.url = scrubUrl(req.url);
    if (req.query_string !== undefined) req.query_string = SCRUBBED;
    if (req.headers !== undefined) {
      req.headers = Object.fromEntries(
        Object.entries(req.headers).filter(([name]) => !SENSITIVE_HEADERS.has(name.toLowerCase())),
      );
    }
  }
  return event;
}

export function sentryBaseOptions(
  app: AppName,
  env: Record<string, string | undefined> = process.env,
) {
  return {
    sendDefaultPii: false,
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    tracesSampleRate: 0.1,
    environment: env.VERCEL_ENV ?? 'development',
    initialScope: { tags: { app } },
  } as const;
}
