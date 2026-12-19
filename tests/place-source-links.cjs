const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Conditions = require('../place-conditions.js');
const Evidence = require('../place-evidence.js');
const {facilities} = require('../docs/expansion-20261204/batch.json');
const parks = require('../docs/expansion-20261204/proof.json').facilities
  .filter(row => row.facilityType === 'public-dog-run');
const places = new Map(facilities.map(row => [row.id, row]));
const script = fs.readFileSync(require.resolve('../place-conditions.js'), 'utf8');

test('dog runs link to their own provincial page and show their operator as text', () => {
  const browser = vm.createContext({URL, CourseInfo: require('../course-info.js')});
  vm.runInContext(script, browser);
  browser.PlaceEvidence = Evidence;
  assert.equal(parks.length, 29);
  for (const {id, source, operator} of parks) {
    const place = places.get(id);
    assert.equal(Evidence.policySource(place), operator, id);
    assert.equal(Conditions.source(place), source, id);
    assert.equal(Conditions.source({...place, address: place.address + ' 다른 지점'}), '', id);
    const html = Conditions.panel(place);
    assert.equal(browser.PlaceConditions.panel(place), html, id);
    assert(html.includes('운영 기관: ' + operator.replaceAll('\uf0a0', '·')), id);
    assert(html.includes('href="' + source + '"'), id);
    assert(!html.includes('href="' + operator + '"'), id);
    const published = fs.readFileSync('places/'+id+'/index.html','utf8');
    assert(!published.includes('href="' + operator + '"'),id);
    const summary = published.match(/<div class="detail-source-links">([\s\S]+?)<\/div>/)[1];
    assert.equal(summary.split('href="'+source+'"').length-1,1,id);
  }
});

test('direct policy URLs keep their original destinations', () => {
  const source = fs.readFileSync(require.resolve('../place-evidence.js'), 'utf8');
  const records = JSON.parse(source.match(/const records=(\[[\s\S]*?\]);\r?\n/)[1]);
  for (const record of records) {
    if (/^https?:\/\//.test(record.policySource)) {
      assert.equal(Conditions.source(record), record.policySource, record.id);
    }
  }
});

test('operator names without an official destination remain text only', () => {
  const browser = vm.createContext({URL, CourseInfo: require('../course-info.js')});
  vm.runInContext(script, browser);
  const place = {description:'공식안내: https://example.invalid/not-an-official-source'};
  for (const policy of ['기관 <담당>', 'javascript:alert(1)', '/local', 'https://who@example.invalid/']) {
    browser.PlaceEvidence = {policySource: () => policy};
    assert.equal(browser.PlaceConditions.source(place), '');
    const html = browser.PlaceConditions.panel(place);
    assert(!html.includes('이번에 대조한 공식 동반 자료'));
    if (policy.startsWith('기관')) assert(html.includes('운영 기관: 기관 &lt;담당&gt;'));
  }
});
