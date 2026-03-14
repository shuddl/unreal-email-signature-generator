import fs from 'fs';
import path from 'path';

const SOURCE_ROOTS = ['app', 'components', 'lib'];
const DEPRECATED_SHADOW_PROP_PATTERN = /\bshadow(Color|Offset|Opacity|Radius)\b/;
const ELEVATION_PATTERN = /\belevation\s*:/;

function walkSourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      return walkSourceFiles(entryPath);
    }

    if (!/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      return [];
    }

    return [entryPath];
  });
}

describe('web-safe styling', () => {
  it('does not use deprecated shadow style props in app source', () => {
    const offenders = SOURCE_ROOTS.flatMap((root) =>
      walkSourceFiles(path.join(process.cwd(), root)).flatMap((file) => {
        const contents = fs.readFileSync(file, 'utf8');

        if (!DEPRECATED_SHADOW_PROP_PATTERN.test(contents)) {
          return [];
        }

        return [path.relative(process.cwd(), file)];
      })
    );

    expect(offenders).toEqual([]);
  });

  it('does not use elevation in route or shared component source', () => {
    const offenders = ['app', 'components'].flatMap((root) =>
      walkSourceFiles(path.join(process.cwd(), root)).flatMap((file) => {
        const contents = fs.readFileSync(file, 'utf8');

        if (!ELEVATION_PATTERN.test(contents)) {
          return [];
        }

        return [path.relative(process.cwd(), file)];
      })
    );

    expect(offenders).toEqual([]);
  });
});
