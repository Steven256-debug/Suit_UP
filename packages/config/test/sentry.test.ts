import { describe, expect, it } from 'vitest';
import { scrubEvent, sentryBaseOptions, type SentryLikeEvent } from '../src/sentry';

function dirtyEvent(): SentryLikeEvent {
  return {
    event_id: 'e1',
    user: {
      id: 'staff_123',
      email: 'owner@example.com',
      ip_address: '102.176.0.9',
      username: 'Ama',
    },
    request: {
      url: 'https://suitupgh.com/track?phone=0244123456&code=123456',
      query_string: 'phone=0244123456&code=123456',
      cookies: { session: 'sess-SECRET-cookie' },
      data: { measurements: { chest: 102 }, note: 'private-note' },
      headers: {
        authorization: 'Bearer AUTH-SECRET',
        cookie: 'session=sess-SECRET-cookie',
        'x-paystack-signature': 'SIG-SECRET',
        'x-vercel-protection-bypass': 'BYPASS-SECRET',
        'user-agent': 'Mozilla/5.0',
      },
    },
  };
}

describe('scrubEvent', () => {
  it('removes every personal or secret value', () => {
    const out = JSON.stringify(scrubEvent(dirtyEvent()));
    for (const leaked of [
      'owner@example.com',
      '102.176.0.9',
      'Ama',
      '0244123456',
      '123456',
      'sess-SECRET-cookie',
      'private-note',
      'chest',
      'AUTH-SECRET',
      'SIG-SECRET',
      'BYPASS-SECRET',
    ]) {
      expect(out).not.toContain(leaked);
    }
  });

  it('keeps user.id, the path and harmless headers', () => {
    const e = scrubEvent(dirtyEvent());
    expect(e.user).toEqual({ id: 'staff_123' });
    expect(e.request?.url).toBe('https://suitupgh.com/track?[scrubbed]');
    expect(e.request?.query_string).toBe('[scrubbed]');
    expect(e.request?.headers?.['user-agent']).toBe('Mozilla/5.0');
  });

  it('matches sensitive header names case-insensitively', () => {
    const input: SentryLikeEvent = { request: { headers: { Authorization: 'X', Cookie: 'Y' } } };
    const e = scrubEvent(input);
    expect(e.request?.headers).toEqual({});
  });

  it('leaves an event without request or user alone', () => {
    expect(scrubEvent({ event_id: 'e2' })).toEqual({ event_id: 'e2' });
  });

  it('drops user entirely when it has no id', () => {
    expect(scrubEvent({ user: { email: 'a@b.c' } })).not.toHaveProperty('user');
  });
});

describe('sentryBaseOptions', () => {
  it('never sends default PII and scrubs every event', () => {
    const o = sentryBaseOptions('web', { VERCEL_ENV: 'preview' });
    expect(o.sendDefaultPii).toBe(false);
    expect(o.beforeSend).toBe(scrubEvent);
    expect(o.beforeSendTransaction).toBe(scrubEvent);
    expect(o.tracesSampleRate).toBe(0.1);
    expect(o.environment).toBe('preview');
  });

  it('defaults environment to development and tags the app', () => {
    const o = sentryBaseOptions('admin', {});
    expect(o.environment).toBe('development');
    expect(o.initialScope).toEqual({ tags: { app: 'admin' } });
  });
});
