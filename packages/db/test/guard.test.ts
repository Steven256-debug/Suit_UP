import { describe, expect, it } from 'vitest';
import { assertTestDatabaseUrl } from '../src/testing/guard';

describe('assertTestDatabaseUrl', () => {
  it.each([
    ['postgres://u:p@localhost:5433/suitup', 'not a _test db'],
    ['postgres://u:p@ep-x.eu-central-1.aws.neon.tech/suitup_test', 'remote host outside CI'],
    ['postgres://u:p@localhost:5433/suitup_test_backup', 'name only contains _test'],
    ['postgres://u:p@localhost.evil.example/suitup_test', 'host only starts with localhost'],
    ['not a url', 'unparseable'],
  ])('refuses %s (%s)', (url) => {
    expect(() => {
      assertTestDatabaseUrl(url, {});
    }).toThrow();
  });

  it('accepts local _test', () => {
    expect(() => {
      assertTestDatabaseUrl('postgres://u:p@localhost:5433/suitup_test', {});
    }).not.toThrow();
    expect(() => {
      assertTestDatabaseUrl('postgres://u:p@127.0.0.1:5433/suitup_test', {});
    }).not.toThrow();
  });

  it('accepts a non-local host only in CI, and still requires _test', () => {
    const remote = 'postgres://u:p@postgres:5432/suitup_test';
    expect(() => {
      assertTestDatabaseUrl(remote, { CI: 'true' });
    }).not.toThrow();
    expect(() => {
      assertTestDatabaseUrl('postgres://u:p@postgres:5432/suitup', { CI: 'true' });
    }).toThrow();
  });

  it('never echoes the password', () => {
    let msg = '';
    try {
      assertTestDatabaseUrl('postgres://u:Sekr1t@db.example.com/suitup', {});
    } catch (e) {
      msg = String(e);
    }
    expect(msg).not.toContain('Sekr1t');
  });
});

describe('assertTestDatabaseUrl: connection-string overrides', () => {
  it.each([
    'postgres://u:p@localhost:5433/suitup_test?host=ep-prod.eu-central-1.aws.neon.tech',
    'postgres://u:p@localhost:5433/suitup_test?hostaddr=203.0.113.7',
    'postgres://u:p@localhost:5433/suitup_test?dbname=suitup',
    'postgres://u:p@localhost:5433/suitup_test?database=suitup',
  ])('refuses %s', (url) => {
    expect(() => {
      assertTestDatabaseUrl(url, {});
    }).toThrow();
  });
});
