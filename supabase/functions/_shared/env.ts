export class MissingEnvError extends Error {
  readonly keys: string[];

  constructor(keys: string[]) {
    super(`Missing required environment variables: ${keys.join(', ')}`);
    this.name = 'MissingEnvError';
    this.keys = keys;
  }
}

type RequiredKeys<T extends readonly string[]> = {
  [K in T[number]]: string;
};

export function getRequiredEnv<T extends readonly string[]>(keys: T): RequiredKeys<T> {
  const missing: string[] = [];
  const values: Record<string, string> = {};

  for (const key of keys) {
    const value = Deno.env.get(key);
    if (!value || value.trim().length === 0) {
      missing.push(key);
      continue;
    }
    values[key] = value;
  }

  if (missing.length > 0) {
    throw new MissingEnvError(missing);
  }

  return values as RequiredKeys<T>;
}

export function isMissingEnvError(error: unknown): error is MissingEnvError {
  return error instanceof MissingEnvError;
}
