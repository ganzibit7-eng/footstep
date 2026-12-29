import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewedFacts} from '../scripts/reviewed-pet-facts.mjs';
import {cardFacts} from '../scripts/place-card.mjs';
import {editorialDetail,courseRouteLabel,setRelatedIndex} from '../scripts/detail-editorial.mjs';
import {trustLabels} from '../scripts/detail-trust.mjs';
import CourseInfo from '../course-info.js';
import Conditions from '../place-conditions.js';
import Search from '../place-search.js';

const batch=JSON.parse(readFileSync('docs/expansion-20261229/batch.json','utf8')).facilities;
const facts=item=>cardFacts(item,{table:'facilities'});
function detail(r){
 const description=CourseInfo.cleanDescription(r.description);
 return editorialDetail('<html><head><link rel="canonical" href="https://balzaguk.com/places/'+r.id+'/"></head><body><article class="card"><p class="meta">'+r.category+'</p><h1>'+r.name+'</h1><p><strong>위치·분류</strong><br>'+r.address+' · '+r.category+'</p>'+Conditions.panel(r)+'<p>'+description+'</p></article></body></html>');
}
test('the same identity-bound short conditions reach each venue card and detail lead without losing the source',()=>{
 assert.equal(batch.length,42);
 for(const row of batch){
  const summary=facts(row),html=detail(row);
  assert.deepEqual(summary,reviewedFacts(row));
  assert.ok(summary.length>0&&summary.length<=3);
  const lead=html.match(/class="detail-essentials"[^>]*>([\s\S]*?)<\/div>/)?.[1]||'';
  for(const {value} of summary){
   assert.notEqual(value,'상세 확인');
   assert.ok(lead.includes(value),row.name);
  }
  assert.ok(html.includes(CourseInfo.cleanDescription(row.description)),row.name);
  for(const key of ['id','address','name','description'])assert.equal(reviewedFacts({...row,[key]:row[key]+' 변경'}),null);
 }
});
test('registration alone does not promise inside access, and explicit exclusions, room and weight limits remain searchable',()=>{
 for(const row of batch.filter(r=>r.description.startsWith('식약처에'))){
  assert.equal(Search.companionKnown({kind:'facilities',facts:facts(row)}),false);
 }
 for(const [name,limit] of [['하이원리조트','B동 펫룸만 · 8kg 이하 최대 2마리'],['구루미','2층 출입 제한'],['카페 귤꽃다락','본관 출입 금지'],['포안캠핑장','물놀이장 출입 금지']]){
  const row=batch.find(r=>r.name===name);
  assert.equal(Search.companionKnown({kind:'facilities',facts:facts(row)}),true);
  assert.ok(facts(row).some(f=>f.value.includes(limit)));
  if(name==='하이원리조트')assert.doesNotMatch(detail(row),/견종·체중 기준/);
 }
});
test('conflicting limits require confirmation, with neither limit promoted as a verified rule',()=>{
 const row={id:'pub1788410826322_158_i7gfy0',name:'반디빌리지',address:'경기도 가평군 설악면 묵안로 287',category:'숙소',lat:37.64534721,lng:127.507243,description:'경기도 가평군 설악면 묵안로 287 · 운영: 매일 15:00~11:00 · 주의: 최대 3마리'};
 const html=detail(row);
 assert.match(html,/동반 안내 상충 · 재확인 필요/);
 assert.match(html,/10kg 미만과 12kg 미만/);
 assert.equal(Search.companionKnown({kind:'facilities',facts:facts(row)}),false);
 assert.equal(reviewedFacts({...row,petRows:[{value:'12kg 미만의 소형견'}]}),null);
});
test('public business registration is not a same-day opening check',()=>{
 assert.deepEqual(trustLabels('professional',[],{links:['https://www.data.go.kr/']}),['공공 등록 출처','당일 영업 미확인']);
});
test('route label uses the current official source and geometry while keeping duration and difficulty',()=>{
 const named=(id,cotid)=>({id,name:id,description:'공식안내: https://korean.visitkorea.or.kr/detail/ms_detail.do?cotid='+cotid});
 const full=named('c361','cbc679cc-4dae-4f9a-887c-b650912a100e');
 const part=named('c394','ae491430-3bfe-4156-88ba-88bb17477423');
 const proposed=named('c369','02e24733-9e25-4f84-9d19-09c68a7a75f5');
 const mismatch={...full,description:part.description};
 const position={id:'c33',name:'남산공원',description:'공식안내: https://gil.seoul.go.kr/trail/view.do?key=2405200007&sc_trailSn=140 · 공식소요: 150분',distance:'7.4km',diff:'쉬움'};
 const items=[full,part,proposed,mismatch,position],type={table:'courses',folder:'courses'};
 assert.deepEqual(items.map(courseRouteLabel),['공식 GPX','공식 GPX 선택 구간','제안 경로','위치 안내','위치 안내']);
 setRelatedIndex([],[{items,type}]);
 const after=cardFacts(position,type);
 assert.equal(after[0].label,'위치 안내 · 등록 거리');
 assert.equal(after.find(r=>r.label==='등록 난이도').value,'쉬움');
 assert.equal(after.find(r=>r.label==='공식 안내 시간').value,'150분');
 assert.equal(cardFacts(proposed,type)[0].value,'제안 경로');
 assert.equal(cardFacts(mismatch,type)[0].value,'위치 안내');
});
