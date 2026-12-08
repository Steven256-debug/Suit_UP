import { NextResponse, type NextRequest } from 'next/server';
import { buildCsp, generateNonce, securityHeaders } from '@suitup/config/security-headers';

const APP = 'web' as const;

export function proxy(request: NextRequest): NextResponse {
  const nonce = generateNonce();
  const csp = buildCsp({ app: APP, nonce, dev: process.env.NODE_ENV === 'development' });

  // Next.js reads the nonce from the request's CSP header and applies it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  const headers = securityHeaders({
    app: APP,
    pathname: request.nextUrl.pathname,
    indexable: process.env.ALLOW_INDEXING === 'true',
  });
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
