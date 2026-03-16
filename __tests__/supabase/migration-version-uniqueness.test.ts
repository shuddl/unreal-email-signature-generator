import { readdirSync } from 'fs';
import path from 'path';

describe('supabase migration versions', () => {
  it('uses unique timestamp prefixes for every migration file', () => {
    const migrationDir = path.join(__dirname, '..', '..', 'supabase', 'migrations');
    const files = readdirSync(migrationDir).filter((file) => file.endsWith('.sql')).sort();
    const seen = new Map<string, string>();
    const duplicates: string[] = [];

    for (const file of files) {
      const [prefix] = file.split('_', 1);
      const existing = seen.get(prefix);

      if (existing) {
        duplicates.push(`${prefix}: ${existing}, ${file}`);
        continue;
      }

      seen.set(prefix, file);
    }

    expect(duplicates).toEqual([]);
  });
});
