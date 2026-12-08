import { v7 } from 'uuid';

/** Time-ordered UUIDv7. The database default (uuidv7()) is only a fallback. */
export function newId(): string {
  return v7();
}
