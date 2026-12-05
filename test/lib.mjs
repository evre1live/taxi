// Общие помощники проверок: запуск Chrome без видеокарты (программная отрисовка) и снимки.
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require('/opt/npm-tools/node_modules/playwright'); }
export const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const URL0 = 'file://' + join(root, 'public/index.html');
export async function launch() {
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  return pw.chromium.launch({ executablePath: exe, headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
}
export async function open(browser, { w = 1672, h = 941, dpr = 1, url = URL0, touch = false, query = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', m => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${t}`); });
  page.on('pageerror', e => logs.push('[pageerror] ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await page.goto(url + query);
  page.logs = logs;
  return page;
}
export async function frames(page, n = 3, timeout = 60000) {
  const f0 = await page.evaluate(() => window.__frames || 0);
  await page.waitForFunction(([a, k]) => (window.__frames || 0) >= a + k, [f0, n], { timeout });
}
