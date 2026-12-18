const assert=require('node:assert/strict');
const fs=require('node:fs');
const test=require('node:test');
const conditions=require('../place-conditions');
const photos=require('../place-photos');
const evidence=conditions.evidence;
const id='kto_98af05fe-90f1-44ec-8505-65eea292533f';
test('헤세의 정원 운영자 정정과 원본 사진 유지',()=>{
 const source=fs.readFileSync(require.resolve('../place-evidence'),'utf8');
 const start=source.indexOf('{"id":"'+id+'"');
 const original=JSON.parse(source.slice(start,source.indexOf('},{"id":',start)+1));
 const corrected=evidence.correct(original);
 assert.notEqual(corrected.description,original.description);
 assert.equal(evidence.correct({...original,id:'other'}).description,original.description);
 assert.equal(evidence.correct({...original,description:'다른 안내'}).description,'다른 안내');
 assert.deepEqual(photos.get(corrected),photos.get(original));
 for(const place of [original,corrected]){
  const rendered=conditions.panel(place)+conditions.visitPanel(place);
  for(const expected of ['레스토랑 헤세, 카페 헤세 야외테라스에서 동반식사 가능','031-877-5122','031-877-5177','19:30','20:30','20:00','18:00','19:00','호국로550번길 107','https://www.hessegarden.com'])assert.ok(rendered.includes(expected),expected);
  assert.doesNotMatch(rendered,/카페휘바|그릴휘바|031-877-5111|cafehyvaa/);
 }
 const closures='카페 헤세·레스토랑 헤세: 설날 및 추석 전날과 당일 휴무 · 네이처독: 매월 첫째 주 월요일 및 설날·추석 전날과 당일 휴무';
 assert.equal(evidence.visit(corrected).rows.find(row=>row.label==='쉬는 날').value,closures);
 const page=fs.readFileSync(require.resolve('../places/'+id+'/index.html'),'utf8');
 assert.ok(page.includes(closures));
 assert.doesNotMatch(page,/연중무휴/);
});
