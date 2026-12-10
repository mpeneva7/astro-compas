import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { Plugin, ResolvedConfig } from 'vite';

/**
 * Tiny dependency-free PWA plugin: after the build it scans `dist/`, writes
 * `sw.js` from `src/sw.template.js` with the full precache list (every
 * static asset incl. fonts + illustrations), versioned by content hash.
 */
export function pwaPlugin(): Plugin {
  let config: ResolvedConfig;
  return {
    name: 'tsveten-svyat-pwa',
    apply: 'build',
    configResolved(c) {
      config = c;
    },
    closeBundle() {
      const dist = join(config.root, config.build.outDir);
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          const full = join(dir, name);
          if (statSync(full).isDirectory()) walk(full);
          else files.push(relative(dist, full).split(sep).join('/'));
        }
      };
      walk(dist);
      const precache = files.filter((f) => f !== 'sw.js' && !f.endsWith('.gitkeep') && !f.endsWith('.map'));
      const hash = createHash('sha256');
      for (const f of precache.sort()) {
        hash.update(f);
        hash.update(readFileSync(join(dist, f)));
      }
      const tpl = readFileSync(join(config.root, 'src/sw.template.js'), 'utf8');
      hash.update(tpl);
      const version = hash.digest('hex').slice(0, 12);
      const out = tpl
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify(precache.map((f) => (f === 'index.html' ? './' : f)).concat('index.html')));
      writeFileSync(join(dist, 'sw.js'), out);
      config.logger.info(`[pwa] sw.js written: ${precache.length} precached files, version ${version}`);
    },
  };
}
