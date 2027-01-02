import { chromium } from 'playwright';
import { AxeBuilder } from '@axe-core/playwright';
import { PAGES, href } from '../src/explore/pages.ts';

const base = process.env.BASE_URL || 'http://127.0.0.1:4322/';
const pages = [
  '/',
  '/blog/',
  '/blog/before-4-0/',
  '/blog/refining-my-site-with-claude/',
  '/blog/minimum-spanning-tree/',
  '/projects/',
  '/projects/cuda-knn/',
  '/projects/pigy/',
  '/projects/liuxi/',
  '/research/',
  '/research/ieee-access-iout-ddos/',
  '/feed/',
  '/zh/',
  '/ja/',
  '/ko/',
  '/zh/blog/minimum-spanning-tree/',
  '/ja/blog/minimum-spanning-tree/',
  '/ko/blog/minimum-spanning-tree/',
  '/zh/blog/before-4-0/',
  '/ja/blog/before-4-0/',
  '/ko/blog/before-4-0/',
  '/zh/blog/refining-my-site-with-claude/',
  '/ja/blog/refining-my-site-with-claude/',
  '/ko/blog/refining-my-site-with-claude/',
  '/zh/projects/cuda-knn/',
  '/ja/research/ieee-access-iout-ddos/',
  '/ko/projects/cuda-knn/',
  '/ko/research/ieee-access-iout-ddos/',
  '/zh/projects/pigy/',
  '/ja/projects/pigy/',
  '/ko/projects/pigy/',
  '/zh/projects/liuxi/',
  '/ja/projects/liuxi/',
  '/ko/projects/liuxi/',
  '/zh/feed/',
  '/ja/feed/',
  '/ko/feed/',
  ...['/explore/', ...PAGES.map((page) => href(page.id))].flatMap((path) => ['', '/zh', '/ja', '/ko'].map((locale) => locale + path)),
];
/** Pages looked at at the same time. */
const LANES = 4;

const browser = await chromium.launch();
let violations = 0;

for (const theme of ['light', 'dark']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const firstUrl = new URL(base);
  firstUrl.searchParams.set('intro', 'off');
  await page.goto(firstUrl.href, { waitUntil: 'networkidle' });
  await page.evaluate((t) => localStorage.setItem('theme', t), theme);
  await page.close();

  const queue = [...pages];
  await Promise.all(Array.from({ length: LANES }, async () => {
    const tab = await context.newPage();
    for (let path = queue.shift(); path; path = queue.shift()) await look(tab, path);
  }));
  async function look(page, path) {
    const pageUrl = new URL(path, base);
    pageUrl.searchParams.set('intro', 'off');
    await page.goto(pageUrl.href, { waitUntil: 'networkidle' });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    if (results.violations.length) {
      console.log(`\n${theme} ${path}: ${results.violations.length} violation(s)`);
      for (const v of results.violations) {
        console.log(`  [${v.impact}] ${v.id}: ${v.help}`);
        for (const node of v.nodes.slice(0, 3)) console.log(`    ${node.target.join(' ')}`);
      }
      violations += results.violations.length;
    }
  }
  await context.close();
}

await browser.close();
console.log(`\nAxe WCAG A/AA: ${violations ? `${violations} violation group(s)` : 'clean'} across ${pages.length * 2} page/theme combinations.`);
process.exitCode = violations ? 1 : 0;
