const {test}=require('node:test');
const assert=require('node:assert/strict');
const search=require('../place-search.js');
const rows=require('./search-records.cjs')();
const byQuery=q=>search.filter(rows,{q});
test('natural Korean area, category and activity searches use existing directory fields',()=>{
  for(const [q,state] of [
    ['서울 카페',{region:'서울',category:'식당카페'}],
    ['반려견 동반 숙소',{category:'숙소'}],
    ['애견동반 카페',{category:'식당카페'}],
    ['30분',{duration:'30'}],['쉬운 코스',{difficulty:'쉬움'}],
    ['배변봉투함',{kind:'bins'}],['서울 30분 이하 쉬운 산책 코스',{region:'서울',duration:'30',difficulty:'쉬움'}]
  ])assert.deepEqual(byQuery(q),search.filter(rows,state),q);
  assert.equal(search.filter(rows,{region:'부산',q:'서울 카페'}).length,0);
  assert(byQuery('미산분교 캠핑장').some(r=>r.name==='미산분교 캠핑장'));
});
test('admission matches direct positive evidence only, never a prohibition, name or conflicting weight',()=>{
  const values=['대형견 동반 가능','대형견 입장 불가','대형견 가능 여부 문의','대형견은 여름에만 동반 가능합니다.','대형견 가능 · 체중 기준 상충','대형견 제외 전 견종 동반 가능','대형견은 출입할 수 없습니다.','미확인','실내 동반 가능','실내 동반 가능하지 않습니다.'];
  const fixtures=values.map(conditions=>({name:'대형견 가능 카페',kind:'facilities',info:'서울 · 식당카페',conditions}));
  for(const q of ['대형견','대형견 동반 가능','대형견 가능 카페'])assert.deepEqual(search.filter(fixtures,{q}),[fixtures[0],fixtures[3]]);
  assert.deepEqual(search.filter(fixtures,{q:'실내 동반'}),[fixtures[8]]);
  assert(!byQuery('대형견 가능').some(t=>/반디빌리지|피나클랜드/.test(t.name)));
});
test('professional searches offer a separate directory link with encoded context',()=>{
  const {professional}=search.searchIntent({q:'서울 강남구 동물병원'});
  const link=new URL(professional.href,'https://balzaguk.com/');
  assert.equal(link.pathname,'/pet-care/');
  assert.deepEqual(Object.fromEntries(link.searchParams),{region:'seoul',kind:'vet',q:'강남구'});
  assert.equal(search.searchIntent({q:'동물약국',region:'부산'}).professional.href,'/pet-care/?region=busan&kind=pharmacy');
});
