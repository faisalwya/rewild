// Loads index.html and every page in versions/ in a headless phone-sized browser
// and reports JavaScript errors and broken "Open vNN" links. Run before pushing:
//   node tools/check.js
// Needs Playwright once: npm i --no-save playwright && npx playwright install chromium
const {chromium} = require('playwright');
const fs = require('fs'), path = require('path'), {pathToFileURL, fileURLToPath} = require('url');

const root = path.join(__dirname, '..');
const three = path.join(root, 'vendor/three-r128.min.js');
const pages = ['index.html', ...fs.readdirSync(path.join(root, 'versions')).filter(f => f.endsWith('.html')).sort().map(f => 'versions/' + f)];

(async () => {
  const browser = await chromium.launch();
  let failed = 0;
  for (const rel of pages) {
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    // Old versions load three.js from the CDN: serve the local copy so the check works offline. Skip web fonts.
    await page.route(/cdnjs\.cloudflare\.com\/.*three/, r => r.fulfill({path: three, contentType: 'text/javascript'}));
    await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await page.goto(pathToFileURL(path.join(root, rel)).href);
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => ({
      three: !!window.THREE,
      canvas: !!document.querySelector('canvas'),
      overlay: (document.getElementById('err') || {}).textContent || '',
      links: [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith('file:')),
    }));
    const usesThree = /three/i.test(fs.readFileSync(path.join(root, rel), 'utf8').match(/<script[^>]*src=[^>]*>/g)?.join('') || '');
    if (usesThree && !info.three) errs.push('three.js did not load');
    if (!info.canvas) errs.push('no canvas on the page');
    if (info.overlay) errs.push('error overlay: ' + info.overlay);
    for (const h of info.links) if (!fs.existsSync(fileURLToPath(h))) errs.push('broken link: ' + path.relative(root, fileURLToPath(h)));

    // A few rule checks on the latest version only (needs the window.__rw hook)
    if (rel === 'index.html') {
      // Failed plantings (tapping water) with the energy limit off must not push energy past its cap
      await page.evaluate(() => document.querySelector('[data-rule=energy][data-v=off]').click());
      const box = await page.locator('canvas').boundingBox();
      for (let i = 0; i < 5; i++) { await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(60); }
      await page.evaluate(() => document.querySelector('[data-rule=energy][data-v=on]').click());
      const r = await page.evaluate(async () => {
        const w = window.__rw, out = [];
        if (!w) return ['window.__rw missing'];
        for (let z = 8; z < 16 && !w.items.some(i => i.kind === 'oak'); z += 0.7) w.plant(0, z, 'oak', 'instant');
        const oak = w.items.find(i => i.kind === 'oak');
        const raf = window.requestAnimationFrame;
        window.requestAnimationFrame = cb => raf(t => cb(t + 600000)); // pretend the app was away for 10 minutes
        await new Promise(res => setTimeout(res, 1200));
        window.requestAnimationFrame = raf;
        if (oak.age > 5) out.push('time jumped after the app was in the background: oak age ' + oak.age.toFixed(0));
        if (w.energy > w.TUNE.energyMax) out.push('energy above its cap: ' + w.energy);
        // Hands: carry rocks one at a time to the first seep until it is sealed; planting on a log is refused
        const seep = w.SEEPS[0];
        for (let k = 0; k < w.TUNE.hands.sealStones; k++) {
          const rock = w.items.find(i => i.kind === 'rock');
          w.handsTap(rock.x, rock.z);
          if (!w.held || w.held.kind !== 'rock') { out.push('Hands did not pick up a rock'); break; }
          w.handsTap(seep.x, seep.z);
        }
        // Habitat map labels every square and finds the river
        w.computeHabitat();
        const total = Object.values(w.habCounts).reduce((a, b) => a + b, 0);
        if (total !== w.habitat.length) out.push('habitat map counts ' + total + ' of ' + w.habitat.length + ' squares');
        if (!w.habCounts.water) out.push('habitat map found no water');
        if (!/Species:/.test(w.logText())) out.push('playtest log is empty');
        // Habitat recipes: three grown willows beside a water square form a Willow bank
        let wc = w.habitat.findIndex((l, c) => l === 'water' && c % 16 > 2 && c % 16 < 13 && c > 16 * 6);
        const hx = -16 + (wc % 16 + .5) * 2, hz = -24 + (Math.floor(wc / 16) + .5) * 2;
        let wn = 0;
        for (let dz = -3; dz <= 3 && wn < 3; dz += 1.5) for (const dx of [-1.6, 1.6, -2.4, 2.4]) if (wn < 3 && w.plant(hx + dx, hz + dz, 'willow', 'instant').ok) wn++;
        w.computeHabitat(); w.findHabitats();
        if (!w.habFound.willowbank.ok) out.push('three willows by the water did not form a Willow bank: ' + JSON.stringify(w.habFound.willowbank.have));
        if (!/Willow bank formed/.test(w.logText())) out.push('Willow bank forming was not logged');
        if (!seep.sealed) out.push('seep not sealed after ' + w.TUNE.hands.sealStones + ' stones');
        if (w.held) out.push('still holding something after sealing');
        const log = w.items.find(i => i.kind === 'log');
        if (w.plant(log.x, log.z, 'flowers', 'user').ok) out.push('planting on a log should be refused');
        return out;
      });
      errs.push(...r);
      // Saving: the valley comes back after a reload with the same things in it
      const before = await page.evaluate(() => { const w = window.__rw; w.saveValley(); return {n: w.items.length, sealed: w.SEEPS.filter(s => s.sealed).length, willows: w.items.filter(i => i.kind === 'willow').length}; });
      await page.reload(); await page.waitForTimeout(1500);
      const after = await page.evaluate(() => { const w = window.__rw; return {n: w.items.length, sealed: w.SEEPS.filter(s => s.sealed).length, willows: w.items.filter(i => i.kind === 'willow').length, err: (document.getElementById('err') || {}).textContent || ''}; });
      if (JSON.stringify(before) !== JSON.stringify({n: after.n, sealed: after.sealed, willows: after.willows})) errs.push('valley not restored after reload: ' + JSON.stringify(before) + ' vs ' + JSON.stringify(after));
      if (after.err) errs.push('error overlay after reload: ' + after.err);
      // Time away: an hour away passes one game day and shows the summary card
      const away = await page.evaluate(() => { const w = window.__rw, d0 = w.day, ok = w.awayFor(3600e3); return {ok, days: w.day - d0, card: !document.getElementById('away').hidden, err: (document.getElementById('err') || {}).textContent || ''}; });
      if (!away.ok || away.days !== 1 || !away.card) errs.push('time away did not catch up one day: ' + JSON.stringify(away));
      if (away.err) errs.push('error overlay after catching up: ' + away.err);
    }
    console.log((errs.length ? 'FAIL ' : 'ok   ') + rel + (errs.length ? '\n     ' + [...new Set(errs)].join('\n     ') : ''));
    failed += errs.length ? 1 : 0;
    await page.close();
  }
  await browser.close();
  console.log(failed ? `\n${failed} page(s) failed` : '\nAll pages ok');
  process.exit(failed ? 1 : 0);
})();
