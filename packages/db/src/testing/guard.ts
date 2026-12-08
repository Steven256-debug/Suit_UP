// Refuse to run tests against anything but a throwaway database (plan Review Focus 1).
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
// libpq/pg query parameters that silently override the host or database in the URL.
const OVERRIDE_PARAMS = ['host', 'hostaddr', 'dbname', 'database', 'service'];

export function assertTestDatabaseUrl(url: string, env: { CI?: string } = process.env): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('TEST_DATABASE_URL is not a valid URL');
  }
  for (const name of OVERRIDE_PARAMS) {
    if (parsed.searchParams.has(name)) {
      throw new Error(`Refusing to run tests: URL sets the "${name}" parameter`);
    }
  }
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (!database.endsWith('_test')) {
    throw new Error(`Refusing to run tests: database "${database}" does not end in _test`);
  }
  if (!LOCAL_HOSTS.has(parsed.hostname) && env.CI !== 'true') {
    throw new Error(
      `Refusing to run tests: host "${parsed.hostname}" is not local and CI is not "true"`,
    );
  }
}
