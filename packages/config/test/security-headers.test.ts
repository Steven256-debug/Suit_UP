import { describe, expect, it } from 'vitest';
import { buildCsp, generateNonce, securityHeaders } from '../src/security-headers';

function directive(csp: string, name: string): string {
  const found = csp
    .split(';')
    .map((d) => d.trim())
    .find((d) => d === name || d.startsWith(`${name} `));
  if (found === undefined) throw new Error(`missing directive ${name}`);
  return found;
}

describe('buildCsp', () => {
  it('puts the nonce in script-src and never unsafe-inline', () => {
    const csp = buildCsp({ app: 'web', nonce: 'abc', dev: false });
    expect(directive(csp, 'script-src')).toContain("'nonce-abc'");
    expect(directive(csp, 'script-src')).toContain("'strict-dynamic'");
    expect(directive(csp, 'style-src')).toContain("'nonce-abc'");
    expect(csp).not.toContain("'unsafe-inline'");
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it('adds unsafe-eval to script-src only in dev', () => {
    const csp = buildCsp({ app: 'web', nonce: 'abc', dev: true });
    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
  });

  it('has the baseline directives', () => {
    const csp = buildCsp({ app: 'admin', nonce: 'n', dev: false });
    expect(directive(csp, 'default-src')).toBe("default-src 'self'");
    expect(directive(csp, 'img-src')).toBe("img-src 'self' data: blob:");
    expect(directive(csp, 'font-src')).toBe("font-src 'self'");
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self'");
    expect(directive(csp, 'frame-src')).toBe("frame-src 'none'");
    expect(directive(csp, 'base-uri')).toBe("base-uri 'self'");
    expect(directive(csp, 'form-action')).toBe("form-action 'self'");
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(directive(csp, 'upgrade-insecure-requests')).toBe('upgrade-insecure-requests');
  });

  it('keeps Paystack out unless asked', () => {
    expect(buildCsp({ app: 'web', nonce: 'n', dev: false })).not.toContain('paystack');
  });

  it('allows exactly the Paystack hosts when asked', () => {
    const csp = buildCsp({ app: 'web', nonce: 'n', dev: false, allowPaystack: true });
    expect(directive(csp, 'script-src')).toContain('https://js.paystack.co');
    expect(directive(csp, 'frame-src')).toBe('frame-src https://checkout.paystack.com');
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self' https://api.paystack.co");
    expect(csp.match(/paystack/g)).toHaveLength(3);
  });

  it('refuses Paystack on admin', () => {
    expect(() => buildCsp({ app: 'admin', nonce: 'n', dev: false, allowPaystack: true })).toThrow();
  });

  it('admin CSP has no third-party host', () => {
    expect(buildCsp({ app: 'admin', nonce: 'n', dev: false })).not.toMatch(/https?:\/\//);
  });

  it('frame-ancestors none on both apps', () => {
    for (const app of ['web', 'admin'] as const) {
      expect(directive(buildCsp({ app, nonce: 'n', dev: false }), 'frame-ancestors')).toBe(
        "frame-ancestors 'none'",
      );
    }
  });
});

describe('securityHeaders', () => {
  it('camera only on admin /pos', () => {
    expect(
      securityHeaders({ app: 'admin', pathname: '/pos/sell', indexable: false })[
        'Permissions-Policy'
      ],
    ).toContain('camera=(self)');
    expect(
      securityHeaders({ app: 'admin', pathname: '/pos', indexable: false })['Permissions-Policy'],
    ).toContain('camera=(self)');
    expect(
      securityHeaders({ app: 'admin', pathname: '/products', indexable: false })[
        'Permissions-Policy'
      ],
    ).toContain('camera=()');
    expect(
      securityHeaders({ app: 'admin', pathname: '/possible', indexable: false })[
        'Permissions-Policy'
      ],
    ).toContain('camera=()');
    expect(
      securityHeaders({ app: 'web', pathname: '/pos', indexable: true })['Permissions-Policy'],
    ).toContain('camera=()');
  });

  it('noindex unless indexable; admin always noindex', () => {
    expect(securityHeaders({ app: 'web', pathname: '/', indexable: false })['X-Robots-Tag']).toBe(
      'noindex, nofollow',
    );
    expect(securityHeaders({ app: 'web', pathname: '/', indexable: true })).not.toHaveProperty(
      'X-Robots-Tag',
    );
    expect(securityHeaders({ app: 'admin', pathname: '/', indexable: true })['X-Robots-Tag']).toBe(
      'noindex, nofollow',
    );
  });

  it('sets the fixed headers exactly', () => {
    const h = securityHeaders({ app: 'web', pathname: '/', indexable: false });
    expect(h['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains; preload');
    expect(h['X-Content-Type-Options']).toBe('nosniff');
    expect(h['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(h['X-Frame-Options']).toBe('DENY');
  });
});

describe('generateNonce', () => {
  it('nonces are unique and 24 base64 chars', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const n = generateNonce();
      expect(n).toMatch(/^[A-Za-z0-9+/]{22}==$/);
      seen.add(n);
    }
    expect(seen.size).toBe(200);
  });
});
