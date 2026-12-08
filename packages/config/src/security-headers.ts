// Pure builders for the CSP and security headers (Tech req § 7.1).
// Wired into each app's proxy.ts; kept framework-free so they are unit-testable.

export type AppName = 'web' | 'admin';

const PAYSTACK = {
  script: 'https://js.paystack.co',
  frame: 'https://checkout.paystack.com',
  connect: 'https://api.paystack.co',
} as const;

/** Base64 of 16 random bytes: 24 characters, unique per request. */
export function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

export function buildCsp(o: {
  app: AppName;
  nonce: string;
  dev: boolean;
  allowPaystack?: boolean;
}): string {
  const paystack = o.allowPaystack === true;
  if (paystack && o.app === 'admin') {
    throw new Error('Paystack hosts are never allowed in the admin CSP');
  }

  const script = ["'self'", `'nonce-${o.nonce}'`, "'strict-dynamic'"];
  if (o.dev) script.push("'unsafe-eval'");
  if (paystack) script.push(PAYSTACK.script);

  const directives: string[] = [
    "default-src 'self'",
    `script-src ${script.join(' ')}`,
    `style-src 'self' 'nonce-${o.nonce}'`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    paystack ? `connect-src 'self' ${PAYSTACK.connect}` : "connect-src 'self'",
    paystack ? `frame-src ${PAYSTACK.frame}` : "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ];
  return directives.join('; ');
}

function isPosPath(pathname: string): boolean {
  return pathname === '/pos' || pathname.startsWith('/pos/');
}

export function securityHeaders(o: {
  app: AppName;
  pathname: string;
  indexable: boolean;
}): Record<string, string> {
  const camera = o.app === 'admin' && isPosPath(o.pathname) ? 'camera=(self)' : 'camera=()';
  const headers: Record<string, string> = {
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': [
      camera,
      'microphone=()',
      'geolocation=()',
      'payment=()',
      'usb=()',
      'browsing-topics=()',
    ].join(', '),
  };
  if (o.app === 'admin' || !o.indexable) {
    headers['X-Robots-Tag'] = 'noindex, nofollow';
  }
  return headers;
}
