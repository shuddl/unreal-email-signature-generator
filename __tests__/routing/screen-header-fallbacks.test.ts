import fs from 'fs';
import path from 'path';

const APP_DIR = path.join(process.cwd(), 'app');

function walkScreenFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return walkScreenFiles(entryPath);
    }

    return /\.(tsx|ts)$/.test(entry.name) ? [entryPath] : [];
  });
}

describe('ScreenHeader route continuity', () => {
  it('requires explicit fallbackHref on back-enabled app headers', () => {
    const violations = walkScreenFiles(APP_DIR).flatMap((filePath) => {
      const source = fs.readFileSync(filePath, 'utf8');
      const headers = source.match(/<ScreenHeader\b[\s\S]*?\/>/g) ?? [];

      return headers
        .filter((header) => /\bshowBack(?:\b|=)/.test(header))
        .filter((header) => !/showBack=\{false\}/.test(header))
        .filter((header) => !/\bfallbackHref=/.test(header))
        .map(() => path.relative(process.cwd(), filePath));
    });

    expect([...new Set(violations)].sort()).toEqual([]);
  });
});
