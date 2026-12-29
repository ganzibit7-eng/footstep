import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {extractVisitRules,visitRules} from '../scripts/visit-rules.mjs';

const from=(...values)=>extractVisitRules(values.map(value=>({label:'세부 출입 조건',value}))).visit||{};
test('weight is a single dog limit, with strict and inclusive bounds distinguished',()=>{
 assert.equal(from('7㎏ 미만 동반 가능').kg,-7);
 assert.equal(from('10.5 KG 이하','10.5kg 이내').kg,10.5);
 for(const text of ['케이지 포함 10kg 이하 동반 가능','케이스 포함 무게 10kg 이하','두 마리 합산 15kg 이하','5~10kg 미만','5kg 이하 동반 불가','5kg 미만은 무료','5kg 이하 동반 가능, 10kg부터 별도 문의','실내는 10kg 이하 반려견만 입장할 수 있습니다.']){
  assert.equal(from(text).kg,undefined,text);
 }
 assert.equal(from('소형견(10kg미만)까지 가능','12kg 미만의 소형견').kg,undefined);
 assert.deepEqual(from('동반 안내 상충','5kg 이하 동반 가능'),{});
});
test('dog count does not conflate individual quotas, conditional maxima or partial numbers',()=>{
 assert.equal(from('객실당 최대 두 마리까지 가능합니다.').dogs,2);
 assert.equal(from('사이트당 최대 3마리').dogs,3);
 for(const text of ['1인 당 최대 두 마리','보호자 1명당 최대 한 마리','객실당 2마리, 풀빌라 3마리까지','10마리까지','최대 2마리, 다른 구역은 별도 문의','1~2마리까지','3마리까지 무료']){
  assert.equal(from(text).dogs,undefined,text);
 }
});
test('area permission requires an explicit dog rule without contrary or tentative wording',()=>{
 assert.deepEqual(from('야외 테라스에서만 동반 가능. 실내 동반 불가'),{terrace:1,outdoor:1});
 assert.deepEqual(from('실내 좌석 동반 가능','실내 동반 불가'),{});
 assert.deepEqual(from('실내 좌석 동반 가능 여부는 문의하세요.'),{});
 assert.deepEqual(from('야외 정원과 돔 텐트가 있습니다.'),{});
 assert.deepEqual(from('실내 좌석','동반 가능'),{});
 assert.deepEqual(from('테라스에서 동반 가능','테라스 동반 금지'),{});
 assert.deepEqual(from('실내·외 전체 동반 가능'),{indoor:1,outdoor:1});
 assert.deepEqual(extractVisitRules([{label:'구비시설',value:'실내 좌석 동반 가능'}]),{});
});
test('required carriers exclude alternatives, optional equipment and possession alone',()=>{
 for(const x of ['이동가방 필수','실내 이동장 이용 필수','이동장 또는 이동가방으로만 실내 동반 가능'])assert.equal(from(x).carrier,1,x);
 for(const x of ['이동장','유모차 혹은 이동장 필수','목줄 또는 이동장 필수','이동장 필수는 아님','안거나 이동장 필수','이동장 및 유모차 이용 또는 목줄 착용 후 안고 이동 가능 · 이동장 이용 필수'])assert.equal(from(x).carrier,undefined,x);
});
test('published restrictions apply to the correct room, area, and occupancy',()=>{
 const batch=JSON.parse(readFileSync('docs/expansion-20261229/batch.json','utf8')).facilities;
 const byName=name=>visitRules(batch.find(r=>r.name===name)).visit||{};
 assert.deepEqual(byName('하이원리조트'),{kg:8,dogs:2});
 assert.deepEqual(byName('남이섬 설리조트'),{kg:9});
 assert.deepEqual(byName('댕그라미'),{indoor:1});
 assert.deepEqual(byName('체크이스트'),{terrace:1,outdoor:1});
 assert.deepEqual(byName('메이플탑'),{});
 assert.deepEqual(byName('하얀여울'),{});
});
