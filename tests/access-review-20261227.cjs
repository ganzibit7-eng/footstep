const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const batch = require('../docs/expansion-20261227-review/batch.json');
const evidence = require('../docs/expansion-20261227-review/proof.json');
const counts = require('../data/public-counts.json');
const {isExcluded} = require('../facility-info.js');
const search = require('./search-records.cjs')();
const paths = new Map(search.map(row => [row.path, row]));
const sitemap = fs.readFileSync('sitemap.xml','utf8');
const detail = path => fs.readFileSync('.' + path + 'index.html','utf8');

test('reviewed additions and withdrawals reconcile with publication and discovery', () => {
  assert.equal(counts.courses, batch.baseline.courses + batch.courses.length);
  assert.equal(require('../docs/expansion-20261229/batch.json').baseline.visible, batch.baseline.visible + batch.facilities.length - batch.withdrawn.length);
  assert.equal(paths.size, search.length);
  for (const [folder, total] of [['courses', counts.courses], ['places', counts.facilities]]) {
    assert.equal(search.filter(r => r.path.startsWith('/' + folder + '/')).length, total);
  }
  for (const row of batch.withdrawn) {
    const path = '/places/' + row.id + '/';
    assert.ok(isExcluded(row.id) && !paths.has(path), row.id);
    assert.ok(!sitemap.includes(path) && !fs.existsSync('.' + path + 'index.html'), row.id);
    assert.match(row.source, /^https:\/\//);
    assert.ok(row.reason && row.previous);
  }
});

test('every new photo matches the place, tourism record, licence and indexed file', () => {
  const rows = [...batch.courses, ...batch.facilities];
  assert.equal(evidence.length, rows.length);
  assert.equal(new Set(evidence.map(e => e.photo.original)).size, rows.length);
  for (const row of rows) {
    const e = evidence.find(item => item.id === row.id);
    const path = (e.access ? '/courses/' : '/places/') + row.id + '/';
    const html = detail(path);
    const {photo, officialImage} = e;
    assert.equal(paths.get(path)?.name, row.name, row.id);
    assert.equal(paths.get(path)?.photo?.src, photo.src, row.id);
    assert.equal(String(officialImage.contentId), e.contentId);
    assert.ok(row.id.endsWith('_' + e.contentId));
    assert.equal(officialImage.originimgurl.replace(/^http:/, 'https:'), photo.original);
    assert.equal(officialImage.cpyrhtDivCd, photo.rightsType);
    assert.ok(['Type1','Type3'].includes(photo.rightsType));
    const sha = createHash('sha256').update(fs.readFileSync('.' + photo.src)).digest('hex');
    assert.equal(sha, photo.assetSha256 || photo.sha256);
    if (photo.rightsType === 'Type3') {
      assert.equal(sha, photo.sourceSha256 || photo.sha256);
      assert.equal(photo.noCrop, true);
    }
    assert.ok(html.includes(photo.src) && html.includes('공공누리') && sitemap.includes(path), row.id);
    assert.ok(row.description.includes(e.source), row.id);
    if (e.access) {
      assert.equal(row.path, null);
      assert.equal(row.distance, '');
      assert.ok(e.access.conditions.동반구분 && e.walkSource);
    } else {
      assert.equal(row.address, e.address);
      assert.ok(row.description.includes(e.condition));
    }
  }
});

test('dog restrictions survive rendering on both existing and new walks', () => {
  assert.match(detail('/courses/c296/'), /고덕수변생태공원은 반려견 출입 금지/);
  assert.match(detail('/courses/walk_20261227_kto_2902649/'), /놀이마당 A/);
  for (const path of ['/places/kto_new_20261020_128101/', '/courses/walk_20261227_kto_128101/']) {
    const html = detail(path);
    assert.match(html, /출렁다리/);
    assert.match(html, /입마개.{0,8}필수/);
  }
});
