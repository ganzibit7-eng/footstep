import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { officialSource, trustLabels } from '../scripts/detail-trust.mjs';
import { sameAreaEntries, nearbyEntries } from '../scripts/place-recommendations.mjs';

const require = createRequire(import.meta.url);
const { facilities, date } = require('../docs/expansion-20261227/batch.json');
const proofs = require('../docs/expansion-20261227/proof.json').facilities;
const conditions = require('../place-conditions.js');
const evidence = require('../place-evidence.js');
const info = require('../facility-info.js');

test('outlet branch, room, dog policy and direct phone match the reviewed operator entry', () => {
  const rows = new Map(facilities.map(row => [row.id, row]));
  assert.equal(rows.size, 199);
  assert.equal(proofs.length, rows.size);
  assert.equal(new Set(proofs.map(p => p.id)).size, rows.size);
  for (const key of ['name','address']) assert.equal(new Set(facilities.map(x=>x[key])).size, rows.size);
  for (const p of proofs) {
    const row = rows.get(p.id);
    assert.equal(p.petFriendly, true);
    assert(!info.isExcluded(row.id));
    assert.equal(row.id, 'sspo_'+p.storeCode+'_'+p.brandNo);
    assert.equal(p.policySource, 'https://www.premiumoutlets.co.kr/rpage/store/brand/category-view/'+p.brandNo+'/'+p.storeCode);
    assert(officialSource(p.policySource));
    assert.equal(conditions.source(row), p.policySource);
    assert.equal(evidence.get(row)?.policySource, p.policySource);
    assert(row.name.startsWith(p.brandKorean.trim()+' ('));
    assert(row.address.endsWith(p.brandArea.trim()+' '+p.brandRoom+'호'));
    assert(row.description.includes('지도는 건물 대표 위치입니다.'));
    const values = Object.fromEntries(conditions.get(row).map(r=>[r.label,r.value]));
    assert.equal(values['문의'],p.phone);
    assert.match(values['필수 준비물'],/1\.5m.*펫모차 또는 이동장/);
    assert.match(values['견종·크기 조건'],/맹견/);
    assert.match(values['허용 구역·제한'],/매장 내부 반려견 동반 가능/);
    assert.match(values['체중 기준'],/미확인/);
    assert.doesNotMatch(row.name,/클랩피자|블루보틀|노티드/);
  }
});

test('a single building pin does not flood nearby suggestions', () => {
  for (const code of ['01','03','05']) {
    const group = facilities.filter(x => x.id.startsWith('sspo_'+code+'_'));
    assert.equal(group.length, {'01':8,'03':171,'05':20}[code]);
    assert.equal(nearbyEntries(group[0],group).length,0);
    assert.equal(sameAreaEntries(group[0],group).length,0);
  }
});

test('Korean source date becomes current at midnight KST and not earlier', () => {
  const now = Date.parse(date+'T00:00:00+09:00');
  assert(conditions.freshness(facilities[0],now).startsWith(date));
  assert(!conditions.freshness(facilities[0],now-1).startsWith(date));
  const labels = instant => trustLabels('retail',[],{dates:[date],now:instant});
  assert(!labels(now).includes('자료 확인일 미상'));
  assert(labels(now-1).includes('자료 확인일 미상'));
});
