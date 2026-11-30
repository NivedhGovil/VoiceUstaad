import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * `docker compose up` must start on a fresh clone: the image has to hold every
 * module the server imports. A module added later and not copied would only
 * show up as a crash when the container starts, so it is checked here.
 */
describe('the Docker image', () => {
  const dockerfile = readFileSync(new URL('../Dockerfile', import.meta.url), 'utf8');
  const ignore = (() => {
    try {
      return readFileSync(new URL('../.dockerignore', import.meta.url), 'utf8');
    } catch {
      return '';
    }
  })();

  it('copies every server module the server imports', () => {
    const dir = new URL('.', import.meta.url);
    const modules = readdirSync(dir).filter((f) => f.endsWith('.mjs'));
    const imported = new Set<string>(['serve.mjs']);
    for (const file of modules) {
      for (const m of readFileSync(new URL(file, dir), 'utf8').matchAll(/from '\.\/([a-z]+\.mjs)'/g)) imported.add(m[1]);
    }
    const copiesAll = /COPY server\/\*\.mjs \.\/server\//.test(dockerfile);
    for (const file of imported) {
      expect(modules, `${file} exists`).toContain(file);
      expect(copiesAll || dockerfile.includes(`server/${file}`), `${file} is copied into the image`).toBe(true);
      expect(ignore.split('\n').map((l) => l.trim())).not.toContain(`server/${file}`);
    }
  });

  it('builds the app and starts the server', () => {
    expect(dockerfile).toMatch(/RUN npm run build/);
    expect(dockerfile).toMatch(/CMD \[?"?node"?,? ?"?server\/serve\.mjs/);
  });
});
