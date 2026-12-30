// Development helper only. The globe itself uses no network or browser driver.
import { chromium } from 'playwright-core';

export async function withGlobe(run, { width = 960, height = 540 } = {}) {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    args: ['--enable-gpu', '--disable-background-timer-throttling']
  });
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(new Error(message.text()));
    });
    await page.route(/^https?:/, route => {
      errors.push(new Error('Unexpected network request ' + route.request().url()));
      return route.abort();
    });
    async function load(query = '') {
      await page.goto(new URL('../index.html?' + query, import.meta.url).href);
      await page.waitForFunction(() => window.globe || document.body.classList.contains('failed'));
      if (!await page.evaluate(() => !!window.globe)) {
        throw errors[0] ?? new Error('Use a WebGL 2 capable browser with hardware acceleration.');
      }
    }
    await run(page, load);
    if (errors.length) throw new AggregateError(errors, 'Browser errors');
  } finally {
    await browser.close();
  }
}
