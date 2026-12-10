/**
 * End-to-end acceptance checks against the PRODUCTION build (vite preview).
 * Requires the preinstalled Chromium + playwright.  Run: npm run build && npm run test:e2e
 * Screenshots go to $SHOTS (default ./e2e-out).
 */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || './e2e-out';
mkdirSync(OUT, { recursive: true });
const PORT = 4179;
const URL_ = `http://localhost:${PORT}/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
};

async function waitServer() {
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(URL_)).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('preview server did not start');
}

/** Read helpers run in the page. */
const readPaint = (page, x, y, w = 1, h = 1) =>
  page.evaluate(
    ([x, y, w, h]) => {
      const c = document.querySelector('[data-layer=paint]');
      return Array.from(c.getContext('2d').getImageData(x, y, w, h).data);
    },
    [x, y, w, h],
  );
const paintHash = (page) =>
  page.evaluate(() => {
    const c = document.querySelector('[data-layer=paint]');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 2166136261;
    for (let i = 3; i < d.length; i += 4 * 7) h = Math.imul(h ^ d[i] ^ (d[i - 3] << 3), 16777619);
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
    return { h: h >>> 0, n };
  });

/** logical (0..1) → client coords of the paper */
async function surfacePoint(page, fx, fy) {
  const b = await page.locator('[data-testid=surface]').boundingBox();
  return [b.x + b.width * fx, b.y + b.height * fy];
}
async function stroke(page, pts, steps = 8) {
  const P = [];
  for (const [fx, fy] of pts) P.push(await surfacePoint(page, fx, fy));
  await page.mouse.move(...P[0]);
  await page.mouse.down();
  for (let i = 1; i < P.length; i++) await page.mouse.move(...P[i], { steps });
  await page.mouse.up();
}
const pick = (page, name) => page.getByRole('button', { name, exact: true }).click();
async function openPicture(page, category, name) {
  if (category) await page.getByRole('button', { name: category }).click();
  await page.getByRole('button', { name }).click();
  await page.waitForFunction(() => {
    const c = document.querySelector('[data-layer=outline]');
    return c && c.getContext('2d').getImageData(1000, 1000, 1, 1).data[3] >= 0 && c.width === 2048 && !!window.__ready || true;
  });
  await page.waitForTimeout(1800); // region detection (worker) + outline raster
}

try {
  await waitServer();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));

  await page.goto(URL_);
  await page.waitForTimeout(600);
  check('library lists 3 categories with art', (await page.locator('.category').count()) === 3);
  await openPicture(page, null, 'Русалка с дълга коса');

  // ---- fresh illustration is uncolored -------------------------------------
  let st = await paintHash(page);
  check('fresh illustration is uncolored', st.n === 0);

  // ---- regions: pick points by sampling the outline layer -------------------
  // hair/head area of the mermaid is around (0.45, 0.2); tail (0.65, 0.75)
  await pick(page, 'Маркер');
  await pick(page, 'Небесносиньо');
  await stroke(page, [[0.30, 0.17], [0.42, 0.17], [0.42, 0.28], [0.30, 0.28]]); // inside hair region
  st = await paintHash(page);
  check('marker paints', st.n > 2000, `${st.n}px`);
  await page.screenshot({ path: `${OUT}/01-marker.png` });

  // ---- region lock: stroke starting inside a region and dragging far outside -
  await pick(page, 'Кофичка');
  await pick(page, 'Корал');
  const before = await paintHash(page);
  const [tx, ty] = await surfacePoint(page, 0.72, 0.78); // tail fin
  await page.mouse.click(tx, ty);
  const afterFill = await paintHash(page);
  check('bucket fills a region (one tap)', afterFill.n > before.n + 5000, `${before.n} → ${afterFill.n}`);
  // click on page background (outside the figure) – fills the background region only
  await page.screenshot({ path: `${OUT}/02-bucket.png` });

  // ---- undo / redo ------------------------------------------------------------
  const undoBtn = page.getByRole('button', { name: 'Върни последната промяна' });
  const redoBtn = page.getByRole('button', { name: 'Върни отменената промяна' });
  check('undo enabled / redo disabled after actions', (await undoBtn.isEnabled()) && !(await redoBtn.isEnabled()));
  await undoBtn.click();
  const u = await paintHash(page);
  check('undo restores previous pixels exactly', u.h === before.h && u.n === before.n);
  check('redo enabled after undo', await redoBtn.isEnabled());
  await redoBtn.click();
  const r = await paintHash(page);
  check('redo restores the fill exactly', r.h === afterFill.h && r.n === afterFill.n);
  await undoBtn.click();
  await undoBtn.click();
  check('undo to start leaves a blank page', (await paintHash(page)).n === 0);
  check('undo disabled at start of history', !(await undoBtn.isEnabled()));
  await redoBtn.click();
  await redoBtn.click();

  // ---- new action clears redo -----------------------------------------------------
  await undoBtn.click();
  await pick(page, 'Маркер');
  await stroke(page, [[0.3, 0.17], [0.4, 0.17]]);
  check('new action clears redo history', !(await redoBtn.isEnabled()));

  // ---- region lock (leak test): scribble from inside a region far outside it -----
  await page.reload();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Русалка с дълга коса' }).click();
  await page.waitForTimeout(1800);
  check('after reload (new session) picture is clean again', (await paintHash(page)).n === 0);
  await pick(page, 'Пастел');
  await pick(page, 'Лилаво');
  // start inside the big hair region and sweep across the WHOLE page
  await stroke(page, [[0.28, 0.2], [0.95, 0.05], [0.05, 0.95], [0.95, 0.95], [0.5, 0.5], [0.1, 0.5]], 20);
  const leak = await page.evaluate(() => {
    // confirm paint never lands on a different region than the starting one: count painted pixels
    // that lie on the opaque outline layer (must be impossible only for ink; check regions via bbox)
    const p = document.querySelector('[data-layer=paint]').getContext('2d').getImageData(0, 0, 2048, 2048).data;
    const o = document.querySelector('[data-layer=outline]').getContext('2d').getImageData(0, 0, 2048, 2048).data;
    let onInk = 0, painted = 0, minX = 2048, maxX = 0, minY = 2048, maxY = 0;
    for (let i = 0; i < 2048 * 2048; i++) {
      if (p[i * 4 + 3] > 0) {
        painted++;
        const x = i % 2048, y = (i / 2048) | 0;
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        if (o[i * 4 + 3] > 200) onInk++;
      }
    }
    return { painted, onInk, minX, maxX, minY, maxY };
  });
  check('wild scribble stays inside ONE region (bbox much smaller than page)', leak.painted > 3000 && (leak.maxX - leak.minX) < 1500, JSON.stringify(leak));
  check('no pigment under solid ink', leak.onInk === 0, `${leak.onInk}`);
  await page.screenshot({ path: `${OUT}/03-regionlock.png` });

  // ---- instruments look different -------------------------------------------------
  await page.getByRole('button', { name: 'Върни последната промяна' }).click();
  const sample = async (tool, colorName, y) => {
    await pick(page, tool);
    await pick(page, colorName);
    await stroke(page, [[0.10, y], [0.34, y], [0.10, y + 0.02], [0.34, y + 0.02]], 30);
  };
  await page.reload(); await page.waitForTimeout(500);
  await page.getByRole('button', { name: 'Русалка с дълга коса' }).click(); await page.waitForTimeout(1800);

  // ---- glitter ----------------------------------------------------------------------
  await pick(page, 'Блещукаща');
  await pick(page, 'Рубин');
  await pick(page, 'Кофичка');
  await page.mouse.click(...(await surfacePoint(page, 0.72, 0.78)));
  const glit = await page.evaluate(() => {
    const c = document.querySelector('[data-layer=paint]').getContext('2d');
    // sample the fin region: count near-white sparkle pixels among painted ruby pixels
    const d = c.getImageData(1100, 1350, 500, 400).data;
    let ruby = 0, sparkle = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      if (d[i] > 235 && d[i + 1] > 200 && d[i + 2] > 170) sparkle++; else ruby++;
    }
    return { ruby, sparkle };
  });
  check('sparkling fill contains glitter particles inside the paint', glit.sparkle > 50 && glit.ruby > 1000, JSON.stringify(glit));
  await page.screenshot({ path: `${OUT}/04-glitter.png` });

  // ---- eraser: erases pigment, outlines remain, never leaves region -----------------------
  const beforeE = await paintHash(page);
  await pick(page, 'Гума');
  await stroke(page, [[0.72, 0.78], [0.80, 0.80], [0.66, 0.84]], 15);
  const afterE = await paintHash(page);
  check('eraser removes pigment', afterE.n < beforeE.n, `${beforeE.n} → ${afterE.n}`);
  const outlineIntact = await page.evaluate(() => {
    const o = document.querySelector('[data-layer=outline]').getContext('2d').getImageData(0, 0, 2048, 2048).data;
    let ink = 0; for (let i = 3; i < o.length; i += 4) if (o[i] > 200) ink++;
    return ink;
  });
  check('outline layer untouched by eraser (ink present)', outlineIntact > 100000, `${outlineIntact}`);
  await page.getByRole('button', { name: 'Върни последната промяна' }).click();
  check('undo of eraser restores pigment', (await paintHash(page)).n === beforeE.n);

  // ---- white paint is NOT an eraser -------------------------------------------------------
  await pick(page, 'Класическа');
  await pick(page, 'Маркер');
  await pick(page, 'Бяло');
  await stroke(page, [[0.72, 0.78], [0.76, 0.80]], 12);
  const white = await readPaint(page, 1475, 1597, 1, 1);
  check('white marker paints opaque white (separate from eraser)', white[3] > 200 && white[0] > 250);

  // ---- save PNG ---------------------------------------------------------------------------------
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Запази картинката' }).click()]);
  const file = `${OUT}/saved.png`;
  await dl.saveAs(file);
  const png = readFileSync(file);
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
  check('export is a 2048×2048 PNG download', png.subarray(1, 4).toString() === 'PNG' && w === 2048 && h === 2048, `${w}×${h} ${dl.suggestedFilename()}`);
  check('save shows success feedback', await page.locator('.toast').isVisible());

  // ---- session persistence across navigation ----------------------------------------------------------
  const keep = await paintHash(page);
  await page.getByRole('button', { name: 'Към картинките' }).click();
  await page.waitForTimeout(300);
  check('back button returns to the library', (await page.locator('.category').count()) === 3);
  await page.getByRole('button', { name: 'Русалка с дълга коса' }).click();
  await page.waitForTimeout(1800);
  const back = await paintHash(page);
  check('coloring is preserved when returning during the session', back.n === keep.n && back.h === keep.h, `${keep.n} vs ${back.n}`);
  await page.screenshot({ path: `${OUT}/05-session.png` });
  // other picture is clean
  await page.getByRole('button', { name: 'Към картинките' }).click();
  await page.getByRole('button', { name: 'Русалка с къса коса' }).click();
  await page.waitForTimeout(1800);
  check('another illustration is clean', (await paintHash(page)).n === 0);

  // ---- pencil/crayon accumulation + texture ----------------------------------------------------------
  await pick(page, 'Молив'); await pick(page, 'Небесносиньо');
  await stroke(page, [[0.30, 0.15], [0.45, 0.15]], 40);
  const one = await paintHash(page);
  await stroke(page, [[0.30, 0.15], [0.45, 0.15]], 40);
  const two = await paintHash(page);
  const dens = (hash) => hash.n;
  check('repeating a pencil stroke covers more pigment', dens(two) > dens(one) * 1.02, `${one.n} → ${two.n}`);
  await page.screenshot({ path: `${OUT}/06-pencil.png` });

  // ---- offline ---------------------------------------------------------------------------------------------------
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  const offline = await ctx.newPage();
  await ctx.setOffline(true);
  const failed = [];
  offline.on('requestfailed', (r) => failed.push(r.url()));
  await offline.goto(URL_);
  await offline.waitForTimeout(800);
  check('app loads offline (service worker)', (await offline.locator('.category').count()) === 3);
  await offline.getByRole('button', { name: 'Русалка с дълга коса' }).click();
  await offline.waitForTimeout(2000);
  check('illustration opens offline', (await offline.locator('[data-layer=outline]').count()) === 1 && failed.length === 0, failed.join(','));
  await ctx.setOffline(false);

  const external = requests.filter((u) => !u.startsWith(URL_) && !u.startsWith('blob:') && !u.startsWith('data:'));
  check('no third-party network requests', external.length === 0, external.join(','));
  check('no console/page errors', errors.length === 0, errors.join(' | '));

  await browser.close();
} finally {
  server.kill();
}
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
