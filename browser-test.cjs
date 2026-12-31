// Run against the offline files, with no college account or external data.
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const engines = require('playwright');
const entry = pathToFileURL(path.resolve(__dirname, 'dist/index.html')).href;
const trial = pathToFileURL(path.resolve(__dirname, 'RoomShift-Trial.html')).href;
const axe = require.resolve('axe-core/axe.min.js');

async function checkPage(page, label) {
  await page.evaluate(() => document.fonts.ready);
  const problems = await page.evaluate(async () => {
    const results = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
    });
    return results.violations.map(rule => [rule.id, rule.nodes.slice(0,4).map(node => [node.target, node.failureSummary])]);
  });
  const width = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(label, 'horizontal overflow', width, 'axe', JSON.stringify(problems));
  if (problems.length || width > 1) process.exitCode = 1;
}

async function checkRendering(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('header').evaluate(e => getComputedStyle(e).backgroundColor), 'rgb(12, 51, 53)');
  assert.equal(await page.locator('.grounds').evaluate(e => e.complete && e.naturalWidth > 0), true);
}

async function checkFlow(browser, name, width) {
  const page = await browser.newPage({ viewport: { width, height: 820 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(5000);
  const button = label => page.getByRole('button', { name: label, exact: typeof label === 'string' });
  const click = label => button(label).click();
  const expectText = async text => assert.match(await page.locator('main').innerText(), text);
  const scan = state => checkPage(page, name + ' ' + width + ' ' + state);
  try {
    // Smoke-test the original file:// download without injecting a scanner.
    // WebKit restricts stylesheet inspection across separate local files.
    await page.goto(entry);
    await expectText(/North Hall lift outage/);
    await checkRendering(page);
    await click('Review room changes');
    await expectText(/52 students would change rooms/);
    assert.deepEqual(errors, []);
    console.log(name, width, 'local multi-file smoke passed');

    // Model the hosted site with same-origin assets from this exact checkout.
    // No outside network is needed and normal browser checks stay enabled.
    const origin = 'https://roomshift.test/';
    await page.route(origin + '**', route => {
      const file = new URL(route.request().url()).pathname.slice(1) || 'index.html';
      if (!/^[a-zA-Z0-9_.-]+$/.test(file)) return route.abort();
      return route.fulfill({ path: path.join(__dirname, 'dist', file) });
    });
    await page.goto(origin);
    await checkRendering(page);
    await page.addScriptTag({ path: axe });
    await expectText(/North Hall lift outage/);
    await scan('outage');
    await click('Show me');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'solve');
    await click('Hide guide');
    assert.ok(await button('Show guide').isVisible());
    await click('Show guide');
    const scene = page.locator('#scene');
    await scene.evaluate(node => node.scrollIntoView({block:'center'}));
    const box = await scene.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+35,y+12,{steps:4});
    await page.mouse.up();
    assert.ok((await scene.boundingBox()).x > box.x + 10);
    await click('Centre map');
    await click('Build a campus');
    await scan('campus editor');
    await page.locator('#school').fill('Meadow School');
    await page.locator('#placeName').fill('Oak Hall');
    await page.locator('#hasLift').check();
    await page.locator('[data-point="A"]').focus();
    await page.keyboard.press('ArrowLeft');
    await page.locator('#placeList').selectOption('south');
    await page.locator('#peer').selectOption('lobby');
    await click('Add path');
    const file = page.waitForEvent('download');
    await click('Save map');
    const savedMap = await (await file).path();
    await page.locator('#school').fill('Another');
    await page.locator('#campusFile').setInputFiles(savedMap);
    await page.waitForFunction(() => document.querySelector('#school').value === 'Meadow School');
    await click('Test campus');
    await click('Start simulation');
    await expectText(/Oak Hall/);
    await scan('custom campus');
    await page.reload();
    await page.addScriptTag({ path: axe });
    await expectText(/Oak Hall/);
    await click('Student view');
    await click('Directions to class');
    assert.match(await page.locator('dialog').innerText(), /Oak Hall/);
    await page.keyboard.press('Escape');
    await click('Staff desk');
    await click('Reset demo');
    await click('Return to demo');
    await expectText(/North Hall lift outage/);
    console.log(name, width, 'guide, drag, custom path, save, upload and reset passed');
    await click('Expand map');
    await page.keyboard.press('=');
    await page.keyboard.press('ArrowRight');
    assert.ok(await button('Pan left').isVisible());
    await page.keyboard.press('Home');
    await page.keyboard.press('Escape');
    assert.ok(await button('Expand map').isVisible());
    await click('Scenario');
    await click(/Normal operations/);
    await click('Apply scenario');
    await click('Student view');
    await expectText(/Room confirmed/);
    await scan('student');
    if (width < 900) {
      await click('Show campus map');
      assert.ok(await page.locator('#scene').evaluate(el => el.clientWidth > 0));
      await click('Hide campus map');
    }
    await click('Report a barrier');
    await scan('report');
    await page.getByRole('radio', { name: 'Lift out of service' }).check();
    await page.getByLabel('How long does the trip take?').fill('4');
    await click('Send to staff desk');
    await click('Open staff desk');
    await expectText(/1 student report/);
    assert.equal(await page.locator('.trail').count(), 0);
    await click('Review reports');
    assert.match(await page.locator('dialog').innerText(), /13 min/);
    await click('Verify');
    await click('Review room changes');
    await expectText(/52 students would change rooms/);
    await scan('preview');
    await click('Student view');
    await expectText(/Digital · Room A/);
    await click('Staff desk');
    await click('Review room changes');
    await click('Approve');
    await click('Undo approval');
    assert.match(await page.locator('dialog').innerText(), /Cannot undo/);
    await page.keyboard.press('Escape');
    await click('Student view');
    await expectText(/Digital · Room B/);
    await click('Directions to class');
    assert.match(await page.locator('dialog').innerText(), /South entrance → Commons/);
    await page.keyboard.press('Escape');
    await click('Staff desk');
    await click('Scenario');
    await click(/Limited capacity/);
    await click('Apply scenario');
    await expectText(/No valid move/);
    assert.equal(await button('Approve').count(), 0);
    await scan('no plan');
    await page.goto(trial);
    await expectText(/Room confirmed/);
    await checkRendering(page);
    await page.addScriptTag({ path: axe });
    await scan('standalone student');
    await click('Report a barrier');
    await click('Send to staff desk');
    assert.ok(await page.getByRole('radio', {name:'Lift out of service'}).isVisible());
    await page.getByRole('radio', {name:'Lift out of service'}).check();
    await page.getByRole('checkbox', {name:/know the time/}).check();
    await click('Send to staff desk');
    await click('Open staff desk');
    await click('Review reports');
    await click('Verify');
    await click('Review room changes');
    await click('Approve');
    await click('Student view');
    await expectText(/Digital · Room B/);
    await click('New session');
    await click('Start fresh');
    await expectText(/Digital · Room A/);
    await expectText(/Room confirmed/);
    assert.equal(await button('View report status').count(), 0);
    await page.reload();
    await expectText(/Room confirmed/);
    console.log(name, width, 'standalone file and reset passed');
    assert.deepEqual(errors, []);
    console.log(name, width, 'functional checks passed');
  } finally {
    await page.close();
  }
}

async function run() {
  for (const name of ['chromium', 'firefox', 'webkit']) {
    let browser;
    try {
      browser = await engines[name].launch();
      console.log(name, browser.version());
      for (const width of [1280, 320]) {
        try {
          await checkFlow(browser, name, width);
        } catch (error) {
          console.error(name, width, error);
          process.exitCode = 1;
        }
      }
    } catch (error) {
      console.error(name, error);
      process.exitCode = 1;
    } finally {
      await browser?.close();
    }
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
