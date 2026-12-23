import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({ args: ['--no-sandbox'] });
try {
  for (const width of [390, 1366]) {
    const mobile = width < 760;
    const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://**/*', route => route.abort());
    await page.goto('http://127.0.0.1:8765/#atlas');
    await page.locator('#vr-startup').waitFor({ state: 'hidden', timeout: 30000 });

    if (mobile) await page.locator('[data-vr-mobile-filters]').click();
    await page.locator('[data-vr-filter-all]').click();
    for (const id of ['robberies', 'collection', 'weapons', 'style', 'collectibles', 'secrets']) {
      await page.locator('[data-atlas-group-select="' + id + '"]').uncheck();
    }
    assert(await page.locator('[data-atlas-group-select="hideouts"]').isChecked());
    const expected = await page.evaluate(() => [...GUIDE.gangs, ...(GUIDE.hideoutExtras || [])].filter(g => g.map).length);
    assert(expected >= 41);
    const pins = page.locator('[data-atlas-pin^="gang:"]');
    await page.waitForFunction(n => document.querySelectorAll('[data-atlas-pin^="gang:"]').length === n, expected);

    if (mobile) {
      await page.locator('[data-vr-filter-close]').click();
      await page.locator('[data-vr-mobile-search]').click();
    }
    await page.locator('#search').fill('Kingpin Bowling');
    await page.locator('[data-atlas-search="gang:kingpin"]').click();
    const card = page.locator('.atlas-card-host');
    await card.waitFor();
    assert.equal(await card.locator('[data-gang-all], [data-mission^="extra-"]').count(), 0);
    const pin = page.locator('[data-atlas-pin="gang:kingpin"]');
    const pinStyle = async () => (await pin.getAttribute('class')).split(/\s+/).filter(c => c !== 'is-selected').sort().join(' ');
    const originalClass = await pinStyle();
    await card.locator('.vr-hideout-stealth').click();
    const loot = card.locator('.vr-loot-check');
    const total = await loot.count();
    assert(total > 0);
    for (let i = 0; i < total; i++) await loot.nth(i).click();
    await page.waitForFunction(() => {
      const save = JSON.parse(localStorage.getItem('vice-route-v1'));
      return save?.missions['personal:stealth:kingpin'] && save?.items.gutterball === 'done';
    });
    assert.equal(await pinStyle(), originalClass, 'Completed hideout changed its pin');
    assert(!(await pin.getAttribute('class')).match(/is-found|is-partial|is-stealth/));

    await page.reload();
    await page.locator('#vr-startup').waitFor({ state: 'hidden', timeout: 30000 });
    if (mobile) await page.locator('[data-vr-mobile-filters]').click();
    for (const status of ['Не найдено', 'Найдено', 'Все']) {
      const button = page.locator('[data-find-status="' + status + '"]');
      if (mobile && !(await button.isVisible())) await page.locator('[data-vr-mobile-filters]').click();
      await button.click();
      await page.waitForFunction(n => document.querySelectorAll('[data-atlas-pin^="gang:"]').length === n, expected);
      assert(await pin.count(), 'Completed hideout missing with filter ' + status);
      assert(!(await pin.getAttribute('class')).match(/is-found|is-partial|is-stealth/));
    }
    assert.equal(await pins.count(), expected);
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Passed hideout map at width ' + width);
  }
} finally {
  await browser.close();
}
