/** Layout checks across the target viewports. Run after `npm run build`. */
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = process.env.SHOTS || './e2e-out';
mkdirSync(OUT, { recursive: true });
const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4182', '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
process.on('exit', () => srv.kill());
await new Promise((r) => setTimeout(r, 2000));
const sizes = [[1024,768],[1180,820],[1280,800],[1366,768],[1440,900],[1920,1080],[768,1024]];
const b = await chromium.launch();
let bad = 0;
for (const [w, h] of sizes) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  await p.goto('http://localhost:4182/');
  await p.getByRole('button', { name: 'Русалка с дълга коса' }).click();
  await p.waitForTimeout(1500);
  const m = await p.evaluate(() => {
    const r = (s) => document.querySelector(s).getBoundingClientRect();
    const paper = r('.paper'), tools = r('.tools'), colors = r('.colors'), top = r('.studio-top');
    const swatches = [...document.querySelectorAll('.swatch')].map((e) => e.getBoundingClientRect());
    const inside = (a, c) => a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top;
    return {
      scroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      paper: [Math.round(paper.width), Math.round(paper.height)],
      overlap: inside(paper, tools) || inside(paper, colors) || inside(paper, top),
      swatchMin: Math.round(Math.min(...swatches.map((s) => s.width))),
      swatchesVisible: swatches.every((s) => s.bottom <= innerHeight && s.right <= innerWidth),
      toolsVisible: [...document.querySelectorAll('.tool')].every((e) => { const q = e.getBoundingClientRect(); return q.bottom <= innerHeight && q.right <= innerWidth; }),
      toolMin: Math.round(Math.min(...[...document.querySelectorAll('.tool,.btn')].map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)))),
    };
  });
  const ok = !m.scroll && !m.overlap && m.paper[0] === m.paper[1] && m.swatchesVisible && m.toolsVisible;
  if (!ok) bad++;
  console.log(ok ? 'PASS' : 'FAIL', `${w}×${h}`, JSON.stringify(m));
  await p.screenshot({ path: `${OUT}/vp-${w}x${h}.png` });
}
await b.close(); srv.kill();
process.exit(bad ? 1 : 0);
