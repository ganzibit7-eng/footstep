const verifySource=require('./helpers/place-photo-source.cjs');
const verifyOriginal=require('./helpers/photo-original.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),Evidence=require('../place-evidence.js'),Photos=require('../place-photos.js'),Conditions=require('../place-conditions.js');
const coverage=JSON.parse(fs.readFileSync(path.join(root,'docs/nationwide-expansion-20261020e/summary.json'),'utf8'));
const script=fs.readFileSync(path.join(root,'place-evidence.js'),'utf8'),records=JSON.parse(script.match(/const records=(\[[\s\S]*?\]);\r?\n/)[1]);
const previousReview = require('../docs/place-enrichment-20261113/verification.json');
const nextReview = require('../docs/place-enrichment-followup-20261113/verification.json');
const followup = {conditions:[...previousReview.conditions,...nextReview.conditions],holds:[...previousReview.holds,...nextReview.holds],photos:[...previousReview.photos,...nextReview.photos]};
const followupSources=new Map(followup.conditions.map(row=>[row.id,row.source]));
const batches=['20261201','20261204','20261227'].map(date=>require('../docs/expansion-'+date+'/proof.json'));
const reviewedPlaces=[...require('../docs/expansion-20261227-review/proof.json'),...require('../docs/expansion-20261229/proof.json')].filter(e=>!e.access);
batches.push({
 photos:reviewedPlaces.map(e=>({id:e.id,source:e.photo.source,photo:e.photo})),
 facilities:reviewedPlaces.map(e=>({id:e.id,policySource:e.source}))
});
const decemberProof={photos:batches.flatMap(x=>x.photos),facilities:batches.flatMap(x=>x.facilities)};
const decemberPhotos=new Map(decemberProof.photos.map(row=>[row.id,row]));
const verifiedPhotos=require('../docs/verified-photos-20261229/proof.json');
for(const row of verifiedPhotos){
 assert(!decemberPhotos.has(row.id));
 decemberPhotos.set(row.id,{source:row.source??undefined,photo:row.photo});
}
const departmentBranches=decemberProof.facilities.filter(row=>row.branchCode&&row.source==='https://home.ehyundai.com/newPortal/VH/PE000000_V.do');
const decemberPolicies=new Map();
for(const row of decemberProof.facilities){
 const source=row.operator||row.policyUrl||row.branchUrl||row.policySource||(row.gocamping&&row.source!==row.gocamping?row.source:null);
 if(source)decemberPolicies.set(row.id,source);
}
test('all enriched identities are public records; photographs are intact with rights, origin and dimensions',()=>{
 let photos=0,pets=0;const ids=new Set();
 for(const r of records){assert(!ids.has(r.id));ids.add(r.id);assert.equal(Evidence.get(r).id,r.id);
  if(decemberPolicies.has(r.id)){
   assert.equal(Evidence.policySource(r),decemberPolicies.get(r.id),r.id);
   assert.equal(Evidence.policySource({...r,description:r.description+' 변경'}),null);
  }
  if(decemberPhotos.has(r.id)){const proof=decemberPhotos.get(r.id);assert.equal(r.source,proof.source);assert.equal(r.photo?.sha256,proof.photo.sha256);}else if(decemberPolicies.has(r.id)){assert(!r.photo,r.id);}else if(r.photo?.photoKind==='commons-photo'&&r.source===r.photo.source)verifySource(r.photo);else if(r.id==='kto_951e2041-3348-4244-b468-827205d00296')assert.equal(r.source,require('../docs/verified-walks-20261111/batch.json').facilityCorrection.source);else if(followupSources.has(r.id))assert.equal(r.source,followupSources.get(r.id));else assert.match(r.source,/^https:\/\/(api\.visitkorea\.or\.kr|gocamping\.or\.kr)\//);
  for(const change of [{name:r.name+' 다른 지점'},{address:r.address+' 다른 주소'},{lat:r.lat+0.01},{lng:r.lng+0.01},{lat:null}])assert.equal(Evidence.get({...r,...change}),null);
  if(r.pet){
   pets++;
   const changed={...r,description:r.description+' 변경'};
   assert.deepEqual(Evidence.conditions(r),r.pet);
   assert.equal(Evidence.conditions(changed),null);
   assert.equal(Conditions.evidence.conditions(changed),null);
   // The operator corrected only the two terrace names in the tourism office's pet rules.
   const expected=r.id==='kto_98af05fe-90f1-44ec-8505-65eea292533f'
    ? {...r.pet,etcAcmpyInfo:r.pet.etcAcmpyInfo.replace('그릴휘바, 카페휘바','레스토랑 헤세, 카페 헤세')}
    : r.id==='kto_new_20261020b_754052'
    ? {
      "acmpyTypeCd": "하단 산책로(탄성매트 구간)는 슬링백 또는 반려견 유모차 이용 시 동반 가능",
      "acmpyPsblCpam": "구간별 현장 안내 확인",
      "acmpyNeedMtr": "하단 탄성매트 구간은 슬링백 또는 반려견 유모차(안내견 예외)",
      "etcAcmpyInfo": "하단 탄성매트 구간은 목줄만 착용한 상태로는 이용할 수 없습니다. 안내견은 예외입니다. 그 밖의 구간은 현장 안내와 송파구청 공원녹지과에 확인해 주세요."
    }
    : r.pet;
   assert.deepEqual(Conditions.evidence.conditions(r),expected,r.name);
   const rows=Conditions.get(r).map(x=>x.value).join('\n');
   for(const key of ['acmpyTypeCd','acmpyPsblCpam','acmpyNeedMtr','etcAcmpyInfo','relaPosesFclty','relaAcdntRiskMtr','relaFrnshPrdlst','relaPurcPrdlst','relaRntlPrdlst']){
    const value=expected[key];
    if(value&&value.trim()&&!/<|&/.test(value))assert(rows.includes(value.trim()),r.name+' missing '+key);
   }
  }
  if(r.photo){photos++;const p=Photos.get(r);assert(p.noCrop);assert(p.width>=150&&p.height>=150);verifySource(p);assert(p.source&&p.author);verifyOriginal(p);const html=Photos.figure(r);assert.match(html,/object-fit:contain/);assert.match(html,/이용 조건/);assert(!html.includes('undefined'));}
 }
 const added=require('../docs/expansion-20261111/batch.json');
 const newPhotos=require('../docs/expansion-20261112/proof.json').photos.length;
 const followupIds=new Set([...followup.conditions,...followup.photos].map(row=>row.id));
 const decemberIds=new Set([...decemberPhotos.keys(),...decemberPolicies.keys()]);
 for(const id of decemberIds)assert(ids.has(id),id);
 const priorRows=verifiedPhotos.filter(r=>!r.newRecord&&!decemberPolicies.has(r.id)).length;
 assert.equal(records.length,coverage.records+added.photographedPlaces+newPhotos+followupIds.size+decemberIds.size-priorRows);
 assert.equal(photos,coverage.photoPlaces+added.photographedPlaces+newPhotos+followup.photos.length+decemberPhotos.size);
 assert.equal(pets,coverage.petRecords+added.places.filter(row=>row.id.startsWith('kto_new_')).length+followup.conditions.length+departmentBranches.length);
 console.log({reviewed:coverage.publicFacilities,matched:records.length,photos,petRecords:pets,photoUnresolved:coverage.publicFacilities-photos});
});
test('each reviewed department store shows the carrier, size and assistance-dog rules for its own branch',()=>{
 const batch=require('../docs/expansion-20261201/batch.json');
 assert.equal(departmentBranches.length,14);
 for(const branch of departmentBranches){
  const place=batch.facilities.find(row=>row.id===branch.id);
  assert.equal(Evidence.policySource(place),branch.branchUrl);
  const rows=new Map(Conditions.get(place).map(row=>[row.label,row.value]));
  assert.match(rows.get('허용 구역·제한'),/실내 쇼핑 공간.*식당과 카페.*퍼피워킹견은 모든 시설/);
  assert.match(rows.get('견종·크기 조건'),/체고 60cm 또는 체중 20kg을 초과.*맹견/);
  assert.match(rows.get('필수 준비물'),/예방접종과 동물등록.*덮개를 닫은.*유모차나 이동장/);
  for(const label of ['견종·크기 조건','필수 준비물','실내·객실 출입','체중 기준'])assert(!rows.get(label)?.includes('미확인'),branch.id+' '+label);
  assert.equal(Evidence.conditions({...place,name:place.name+' 다른 지점'}),null);
  assert.equal(Evidence.conditions({...place,description:'변경된 원문'}),null);
 }
});
test('current camping conditions remain bound to identity; conflicting guidance cannot become confirmed permission',()=>{
 const camps=records.filter(r=>r.camping);assert.equal(camps.length,968);assert.equal(records.filter(r=>r.caution).length,coverage.cautions);
 for(const r of camps){assert.equal(Evidence.camping({...r,description:r.description+' changed'}),null);assert.equal(Evidence.camping({...r,address:r.address+' elsewhere'}),null);assert.equal(r.camping.id,r.id);assert.match(r.camping.source,/^https:\/\/gocamping\.or\.kr\/bsite\/camp\/info\/read\.do\?c_no=\d+$/);assert(Conditions.get(r).some(row=>row.value.includes(r.camping.facts['문의처'])||!r.camping.facts['문의처']));}
 for(const r of records.filter(r=>r.caution)){assert.match(Conditions.summary(r),/재확인|출입 불가/);assert.match(Conditions.get(r)[1].value,/미확정/);assert.match(Conditions.panel(r),/role="note"/);assert.equal(Evidence.caution({...r,description:'changed'}),null);}
 const punta=records.find(r=>r.name==='푼타하우스');assert(punta);assert.equal(Evidence.caution(punta),null);
 const generic=camps.find(r=>!r.pet&&!r.caution&&r.camping.facts['반려동물 출입']==='가능');assert.match(Conditions.get(generic)[1].value,/미확인/);assert(Conditions.get(generic).some(r=>r.label==='실내·객실 출입'&&r.value.includes('미확인')));
});
test('small-dog restriction, extra conditions and unknowns do not imply permission',()=>{
 const small=Conditions.get({description:'한국관광공사 고캠핑 반려동물 출입 안내: 소형견만 가능 · 문의처: 010-1234-5678'});assert.match(small[1].value,/소형견만 가능/);assert.equal(small[3].value,'010-1234-5678');assert(small.some(x=>x.label==='실내·객실 출입'&&x.value.includes('미확인')));
 const complex=Conditions.get({description:'일부 구역 동반 가능 · 동반가능동물: 10kg 미만 소형견 · 동반 관련 상세정보: 실내 불가, 테라스만 가능 · 동반시 필요사항: 이동장 · 구비시설: 안전문 · 사고 대비사항: 응급키트 · 비치 품목: 물그릇 · 구매 품목: 간식 · 렌탈 품목: 유모차'});for(const value of ['10kg 미만','실내 불가','테라스만 가능','안전문','응급키트','물그릇','간식','유모차'])assert(complex.some(x=>x.value.includes(value)),value);
 assert(Conditions.get({description:'카페'}).every(x=>x.value.includes('미확인')));assert(!Conditions.panel({description:'동반 가능 <script>alert(1)</script> · 동반 관련 상세정보: <img onerror=x>'}).includes('<script>'));
});
test('map panels use the full evidence registry even when it arrives after the conditions script',()=>{
 const browser=vm.createContext({URL});
 vm.runInContext(fs.readFileSync(path.join(root,'place-conditions.js'),'utf8'),browser);
 const map=browser.PlaceConditions, conflict=records.find(r=>r.caution), camp=records.find(r=>r.id==='gocamping_2080');
 const bistro=JSON.parse(script.match(/const operatorRecords\s*=\s*(\[[\s\S]*?\]);\r?\n/)[1]).find(r=>r.name==='동래이층');
 const garden=records.find(r=>r.id==='kto_98af05fe-90f1-44ec-8505-65eea292533f');
 assert.equal(map.visitPanel(bistro),'');
 assert.match(map.panel(garden),/레스토랑 헤세, 카페 헤세/);
 browser.PlaceEvidence=Evidence;
 for(const method of Object.keys(Evidence)){
  const record=[bistro,...records].find(r=>Evidence[method](r));
  assert(record,method);
  assert.equal(map.evidence[method](record),Evidence[method](record),method);
 }
 assert.match(map.panel(conflict),/role="note"/);
 assert.match(map.panel(bistro),/월~토 17:00~24:00/);
 assert.match(map.panel(camp),/0507-1370-3130/);
 assert.doesNotMatch(map.panel(garden),/카페휘바|그릴휘바|연중무휴|031-877-5111/);
 for(const r of [conflict,bistro,camp,garden]){
  assert.equal(map.panel(r),Conditions.panel(r));
  assert.equal(map.visitPanel({...r,address:r.address+' 다른 주소'}),'');
 }
});
test('home loads photo registry only on place demand; database and auth state do not depend on photo loading',async()=>{
 const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert(!/<script[^>]*src=["'][^"']*place-evidence\.js/.test(html));assert(html.includes('PlacePhotos.load().then('));assert(html.includes('.catch(()=>{});'));
 let appends=0;const context={Promise,document:{createElement(){return {remove(){}};},head:{append(script){appends++;context.PlaceEvidence=Evidence;script.onload();}}}};vm.createContext(context);vm.runInContext(fs.readFileSync(path.join(root,'place-photos.js'),'utf8'),context);await Promise.all([context.PlacePhotos.load(),context.PlacePhotos.load()]);assert.equal(appends,1);assert.equal(context.PlacePhotos.get(records.find(r=>r.photo)).src,Photos.get(records.find(r=>r.photo)).src);
});
