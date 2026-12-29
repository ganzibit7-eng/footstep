const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const visit=require('../visit-tools.js');
const search=require('../place-search.js');
const rows=require('./search-records.cjs')(),places=rows.filter(x=>x.kind==='facilities');
const read=p=>fs.readFileSync(p,'utf8');

test('combined trip constraints require independent positive evidence including boundaries',()=>{
 const item={kind:'facilities',visit:{kg:-10,dogs:2,terrace:1,carrier:1}};
 assert(visit.matches(item,{weight:9.9,dogs:2,area:'terrace',carrier:true}));
 for(const bad of [{weight:10},{weight:11},{weight:12},{weight:-2},{dogs:3},{dogs:1.5},{area:'indoor'},{area:'constructor'}])assert(!visit.matches(item,bad));
 assert(!visit.matches({kind:'facilities'},{dogs:1}));
 assert(!visit.matches({kind:'facilities'},{weight:1}));
 assert(!visit.matches({kind:'facilities'},{carrier:true}));
 assert(!visit.matches({kind:'courses',visit:item.visit},{weight:7}));
 assert.deepEqual(visit.criteria(item.visit),['10kg 미만','최대 2마리','테라스','이동장 필요']);
});
test('high confidence filters respect the shared source, conflict and unverified values',()=>{
 const high=places.find(x=>x.name==='하이원리조트'),conflict=places.find(x=>x.name==='반디빌리지');
 assert(visit.matches(high,{weight:8,dogs:2}));
 assert(!visit.matches(high,{weight:8.01,dogs:2}));
 assert(!visit.matches(high,{weight:7,dogs:3}));
 assert(!visit.matches(high,{area:'indoor'}),'named room is not unrestricted indoor access');
 for(const kg of [9,10,11,12])assert(!visit.matches(conflict,{weight:kg}));
 for(const name of ['하이원리조트','구루미','귤꽃다락'])assert(search.filter(places,{pet:'known',q:name}).some(r=>r.name.includes(name)));
 assert(!search.filter(places,{pet:'known'}).includes(conflict));
});
test('large dog intent keeps the explicit site and summer exceptions outside blanket bans',()=>{
 const results=search.filter(places,{q:'대형견 가능'}).map(x=>x.name);
 for(const name of ['죽화경','답다니수국밭','메이즈랜드','롯데월드타워&롯데월드몰','피나클랜드 수목원','반디빌리지'])assert(!results.includes(name),name);
 for(const name of ['미산분교 캠핑장','풀내음','개떼놀이터 인천점'])assert(results.includes(name),name);
 const blocked=['대형견 동반 가능 여부는 미확인','대형견 출입 불가','대형견 가능하지 않습니다','대형견 전용 사이트 운영 중단','대형견은 동반할 수 없습니다.'];
 for(const conditions of blocked)assert.equal(search.filter([{name:'대형견 가능',kind:'facilities',conditions}],{q:'대형견 가능'}).length,0,conditions);
});
test('comparisons and opt-in history accept only bounded same-site detail IDs',()=>{
 const valid=places.slice(0,10).map(x=>x.path);
 const unsafe=['//elsewhere.com/','/places/../../secret/','https://balzaguk.com/places/a/','/places/x/?private=1','/courses/c1/',false,null,...valid,...valid];
 assert.deepEqual(visit.paths(unsafe,3),valid.slice(0,3));
 assert.deepEqual(visit.paths(unsafe,8),valid.slice(0,8));
 assert.deepEqual(visit.paths({places:valid},3),[]);
 const script=read('visit-tools.js');
 assert(!script.includes('localStorage'));
 assert(!script.includes('fetch('));
 assert(script.includes("read('remember')===true"));
 assert(script.includes('new Date(Date.now()+9*3600000)'));
});
test('discover and every published venue can use visit tools, never home',()=>{
 const page=read('discover.html'),tag='/visit-tools.js?v=v7';
 assert(page.indexOf(tag)>0 && page.indexOf(tag)<page.indexOf('/place-search.js?'));
 assert(!read('index.html').includes('visit-tools'));
 assert(read('sw.js').includes(tag));
 for(const item of places){
  const html=read('.'+item.path+'index.html');
  assert.equal(html.split(tag).length,2,item.path);
  assert(html.includes('id="detail-conditions"'),item.path);
  assert(html.includes('rel="canonical" href="https://balzaguk.com'+item.path+'"'),item.path);
 }
});

test('home and generated preview use the photo script URL cached by the service worker',async()=>{
 const {refineControlAssets}=await import('../scripts/publish-control-polish.mjs');
 const sw=read('sw.js');
 for(const file of ['index.html','hero-park-preview.html']){
  const html=read(file), url=html.match(/src="(\/place-photos\.js\?v=[\w-]+)"/)?.[1];
  assert(url && sw.includes(url),file);
  const rebuilt=refineControlAssets(html.replace(url,'/place-photos.js?v=old'));
  assert(rebuilt.includes('src="'+url+'"'),file);
 }
});
