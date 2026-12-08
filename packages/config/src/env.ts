// Server environment, validated once. Errors name variables, never their values.
import { z } from 'zod';

const postgresUrl = z
  .string()
  .refine((v) => /^postgres(ql)?:\/\/[^\s]+$/.test(v), { error: 'must be a postgres:// URL' });

const schema = z.object({
  DATABASE_URL: postgresUrl,
  DATABASE_URL_UNPOOLED: postgresUrl.optional(),
  SENTRY_DSN: z.url().optional(),
  ALLOW_INDEXING: z.string().optional(),
});

export interface ServerEnv {
  DATABASE_URL: string;
  DATABASE_URL_UNPOOLED: string | undefined;
  SENTRY_DSN: string | undefined;
  ALLOW_INDEXING: boolean;
}

export class EnvError extends Error {
  override name = 'EnvError';
  readonly variables: readonly string[];

  constructor(variables: readonly string[]) {
    super(`Missing or invalid environment variables: ${variables.join(', ')}`);
    this.variables = variables;
  }
}

type Source = Record<string, string | undefined>;

let cached: ServerEnv | undefined;

/**
 * Parse server env. With no argument, reads process.env once and caches the result.
 * Empty strings count as unset.
 */
export function serverEnv(source?: Source): ServerEnv {
  if (source === undefined && cached !== undefined) return cached;
  const raw = source ?? process.env;

  const input: Record<string, string> = {};
  for (const key of Object.keys(schema.shape)) {
    const value = raw[key];
    if (value !== undefined && value !== '') input[key] = value;
  }

  const result = schema.safeParse(input);
  if (!result.success) {
    // Only the variable names leave this function: issue messages could quote input.
    const names = [...new Set(result.error.issues.map((i) => String(i.path[0])))].sort();
    throw new EnvError(names);
  }

  const env: ServerEnv = {
    DATABASE_URL: result.data.DATABASE_URL,
    DATABASE_URL_UNPOOLED: result.data.DATABASE_URL_UNPOOLED,
    SENTRY_DSN: result.data.SENTRY_DSN,
    ALLOW_INDEXING: result.data.ALLOW_INDEXING === 'true',
  };
  if (source === undefined) cached = env;
  return env;
}
