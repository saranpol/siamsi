// node tools/render_og.mjs <base-url> <outdir> [mode]  — mode: og (default) | samples <no,no,...> <name>
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire('/Users/changnum/POL/paeverr/package.json');
const { chromium } = require('playwright');
const [,, base, out, mode = 'og', list = '', name = ''] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(base + '/?nc=1', { waitUntil: 'load' });
await page.evaluate(() => window.SIAMSI.fontsReady());
const save = async (expr, file) => {
  const data = await page.evaluate(expr);
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
};
fs.mkdirSync(out, { recursive: true });
if (mode === 'og') {
  const n = await page.evaluate(() => window.BANK.length);
  await save(`window.SIAMSI.drawHomeOG().toDataURL('image/jpeg',0.88)`, `${out}/home.jpg`);
  for (let i = 1; i <= n; i++) await save(`window.SIAMSI.drawWide(${i}, '').toDataURL('image/jpeg',0.88)`, `${out}/${i}.jpg`);
  console.log('og', n + 1);
} else {
  for (const no of list.split(',')) {
    await save(`window.SIAMSI.drawStory(${no}, ${JSON.stringify(name)}).toDataURL('image/jpeg',0.9)`, `${out}/story-${no}.jpg`);
    await save(`window.SIAMSI.drawWide(${no}, ${JSON.stringify(name)}).toDataURL('image/jpeg',0.9)`, `${out}/wide-${no}.jpg`);
  }
  console.log('samples', list);
}
await browser.close();
