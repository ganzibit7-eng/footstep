import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { officialCourseFile } from '../scripts/course-download.mjs';

const get = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const review = JSON.parse(get('scripts/course-downloads.json'));
const pattern = /<a class="detail-button" data-official-gpx-download href="([^"]+)"/g;

test('public course file links bind to the approved source and complete ordered geometry', () => {
  let courses = 0, downloads = 0, held = 0;
  const directory=JSON.parse(get('discover.html').match(/id="place-data">([\s\S]*?)<\/script>/)[1]);
  const published=[];
  for (const entry of readdirSync(new URL('../courses/', import.meta.url))) {
    const file = 'courses/' + entry + '/index.html';
    if (!existsSync(new URL('../' + file, import.meta.url))) continue;
    const html = get(file);
    if (!html.includes('data-detail-kind="course"')) continue;
    courses++;
    assert.equal(officialCourseFile(html), html, entry + ' idempotence');
    const links = [...html.matchAll(pattern)];
    const row = review.routes[entry];
    if (row?.download) {
      assert.equal(links.length, 1, entry);
      const actual = links[0][1].replaceAll('&amp;', '&');
      const link = new URL(actual);
      assert.equal(actual, row.download);
      assert.equal(link.origin, 'https://www.durunubi.kr');
      assert.equal(link.searchParams.get('course_id'), new URL(row.source).searchParams.get('crs_idx'));
      assert.match(link.searchParams.get('filePath'), /\.gpx$/i);
      assert.match(row.fileSha256, /^[a-f\d]{64}$/);
      downloads++;
      published.push('/courses/'+entry+'/');
    } else {
      assert.equal(links.length, 0, entry);
      if (row?.difference) {
        assert.ok(html.includes('data-official-route-file="1"') && html.includes(review.checked), entry);
        held++;
      }
    }
  }
  assert.equal(courses, JSON.parse(get('data/public-counts.json')).courses);
  assert.equal(downloads, Object.values(review.routes).filter(row => row.download).length);
  assert.equal(held, Object.values(review.routes).filter(row => row.difference).length);
  assert.ok(downloads > 0);
  assert.deepEqual(directory.officialGpx.slice().sort(),published.sort(),'the GPX filter lists only enabled, verified downloads');
});

test('removed, revised, partial, proposed or differently bound tracks do not retain a stale link', () => {
  const base = get('courses/c361/index.html');
  const old = '<script type="application/json" id="detail-route-data">';
  const match = base.match(/<script type="application\/json" id="detail-route-data">([\s\S]*?)<\/script>/);
  const data = JSON.parse(match[1]);
  assert.ok(officialCourseFile(base).includes('data-official-gpx-download'));
  const changed = [
    { ...data, parts: data.parts.map(segment => segment.slice(1)) },
    { ...data, parts: data.parts.map(segment => segment.toReversed()) },
    { ...data, segment: 'selected trail' }, { ...data, proposed: true },
    { ...data, source: data.source.replace('1203', '2259') },
    { ...data, provider: 'another provider' },
  ];
  for (const route of changed) {
    assert.ok(!officialCourseFile(base.replace(match[1], JSON.stringify(route))).includes('data-official-route-file'));
  }
  assert.ok(!officialCourseFile(base.replace(match[0], '')).includes('data-official-route-file'));
  assert.ok(!officialCourseFile(base.replace(match[0], old + '{</script>')).includes('data-official-route-file'));
  assert.ok(!officialCourseFile(base.replace('/courses/c361/"', '/courses/c362/"')).includes('data-official-route-file'));
});
