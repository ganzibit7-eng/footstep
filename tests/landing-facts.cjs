const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const Search=require('../place-search.js');
const examples=[
 ['kto_new_20261111_2667888','김유정역 폐역','강원특별자치도 춘천시 신동면 김유정로 1435','공원관광',/기차 내부 동반 불가.*야외 공원과 산책로.*맹견은 입마개 필수/],
 ['kto_new_20261020_2011963','동기간','경기도 가평군 가평읍 보납로 459-158','식당카페',/야외 방갈로.*동반 가능.*실내 온돌룸.*문의/],
 ['kto_1c9a8770-2bbd-4b23-8b87-00ba2388dba4','스타필드 코엑스몰','서울특별시 강남구 영동대로 513 (삼성동)','쇼핑',/동반 출입 원칙 금지.*부득이한 경우.*캐리어.*목줄 착용 후 보호자가 직접 안고/]
];
for(const [id,name,address,category,expected] of examples)test(name+' has matching, branch-specific visitor facts and preserves its original record',async()=>{
 const {landingReview,reviewedFacts}=await import('../scripts/reviewed-pet-facts.mjs');
 const {visitRules}=await import('../scripts/visit-rules.mjs');
 const {editorialDetail,text}=await import('../scripts/detail-editorial.mjs');
 const html=fs.readFileSync('places/'+id+'/index.html','utf8');
 const raw=html.match(/class="detail-original"><summary>등록 안내 원문<\/summary><div>([\s\S]*?)<\/div><\/details>/)[1];
 const item={id,name,address,category,description:text(raw)};
 const review=landingReview(item),facts=reviewedFacts(item);
 assert(review);assert.deepEqual(review.facts,facts);
 for(const key of ['id','name','address','category','description']){
  assert.equal(reviewedFacts({...item,[key]:item[key]+' 변경'}),null,key);
 }
 const conditions=facts.map(r=>r.value).join(' · ');
 assert.match(conditions,expected);
 const row={kind:'facilities',name,info:address+' · '+category,facts,conditions,...visitRules(item)};
 assert.equal(Search.filter([row],{q:'실내 동반 가능'}).length,0);
 assert.equal(Search.filter([row],{q:'대형견 가능'}).length,0);
 assert.equal(Search.filter([row],{q:name}).length,1);
 if(review.restricted)assert.deepEqual(visitRules(item),{});
 else assert.equal(row.visit.outdoor,1);
 const head=html.split('<body')[0];
 const page=editorialDetail(head+'<body><main><article class="card"><p class="meta">'+category+'</p><h1>'+name+'</h1><p><strong>위치·분류</strong><br>'+row.info+'</p>'+raw+'</article></main></body></html>');
 assert(page.includes(raw));assert(page.includes('href="'+review.url+'"'));assert(page.includes('2026-12-31'));
 assert.match(page.match(/<meta name="description" content="([^"]+)"/)[1],expected);
 assert(page.match(/class="detail-arrival-summary">([\s\S]*?)<\/p>/)[1].includes(facts[0].value));
 if(review.restricted){
  assert(!page.split('<body')[0].includes('전 견종 동반 가능'));
  assert(!page.split('<body')[0].includes('애견동반 쇼핑'));
  assert(page.includes('운영사 FAQ를 우선'));
  assert(page.includes('https://starfield.co.kr/coexmall/service/faq.do'));
 }
});
test('station facts accept the original source suffix and non-rendered whitespace',async()=>{
 const {reviewedFacts}=await import('../scripts/reviewed-pet-facts.mjs');
 const station=require('../docs/expansion-20261111/batch.json').places.find(r=>r.id===examples[0][0]);
 assert.match(reviewedFacts(station)[0].value,/기차 내부 동반 불가/);
});
