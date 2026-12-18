const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const FacilityInfo=require('../facility-info.js');
const root=path.resolve(__dirname,'..'),Evidence=require('../place-evidence.js'),Conditions=require('../place-conditions.js'),Photos=require('../place-photos.js');
const records=JSON.parse(fs.readFileSync(path.join(root,'place-evidence.js'),'utf8').match(/const records=(\[[\s\S]*?\]);\r?\n/)[1]);
const transferred=new Set(JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(root,'docs/detail-editorial-20261025/gallery-transfer.json.gz')))).objects.map(x=>'/'+x.key));
const coverage=JSON.parse(fs.readFileSync(path.join(root,'docs/nationwide-expansion-20261020e/summary.json')));
test('Yangji campsite uses the verified GoCamping number for every contact and the call action',()=>{
 const record=records.find(r=>r.id==='gocamping_2080');
 const phone='0507-1370-3130';
 assert.equal(Evidence.camping(record).facts['문의처'],phone);
 assert.equal(Evidence.visit(record).phone,phone);
 assert.equal(Evidence.visit(record).rows.find(r=>r.label==='문의처').value,phone);
 assert.equal(Conditions.get(record).find(r=>r.label==='문의').value,phone);
 const html=fs.readFileSync(path.join(root,'places',record.id,'index.html'),'utf8');
 assert.match(html,/href="tel:050713703130"/);
 assert(html.includes(phone));
 assert(html.includes('한국관광공사 고캠핑 문의처'));
 assert.doesNotMatch(html,/010[- ]?9506[- ]?3130|0507[- ]?1372[- ]?3130/);
});
test('Dongnae Bistro publishes the corrected entrance and evening-only schedule',()=>{
 const id='mfds_20261111_9b209c159c51fd0501';
 const html=fs.readFileSync(path.join(root,'places',id,'index.html'),'utf8');
 assert(html.includes('명륜로 145, 2층 (산성식육점 위). 동래역 4번 출구에서 약 375m.'));
 assert(html.includes('월~토 17:00~24:00 · 브레이크타임 없음 (2026년 12월 2일부터)'));
 assert(html.includes('월~토 23:00'));
 assert(html.includes('매주 일요일'));
 assert(html.includes('https://m.place.naver.com/restaurant/1142664073/home'));
 assert(!/어바웃더슈트|11:30|13:30|리조또|하우스 샐러드/.test(html));
});
test('official visit facts remain identity and description bound, with their own date and source',()=>{
 let visits=0,notes=0;for(const r of records){if(!r.visitInfo)continue;visits++;if(r.visitInfo.petNotes.length)notes++;
  assert.equal(Evidence.visit({...r,address:r.address+' 다른 주소'}),null);assert.equal(Evidence.visit({...r,description:r.description+' 변경'}),null);
  const info=Evidence.visit(r);assert.match(info.checked,/^2026-10-(18|19|20)$/);assert(info.source.startsWith('https://api.visitkorea.or.kr/'));assert(info.rows.length||info.petNotes.length);
  for(const row of info.rows){assert(['문의처','운영시간','쉬는 날','입실 시간','퇴실 시간','주차'].includes(row.label));assert(row.value.trim());}
  const html=Conditions.visitPanel(r);assert(html.includes('방문 전 운영시간·요금·동반 조건'));assert(html.includes('자료 조회 '+Conditions.evidence.visit(r).checked));assert.equal(Conditions.visitPanel({...r,description:'다른 설명'}),'');
 }assert.equal(visits,coverage.officialVisitPlaces);assert.equal(notes,coverage.officialPetNotesPlaces);
});
test('general visit notes never become confirmed breed, weight or indoor permissions',()=>{
 const r=records.find(r=>r.visitInfo&&r.pet),stored=Evidence.get(r),before=stored.visitInfo.petNotes;const rows=Conditions.get(r);
 try{stored.visitInfo.petNotes=['모든 반려견 입장 가능, 50kg, 객실 가능 <script>alert(1)</script>'];assert.deepEqual(Conditions.get(r),rows);const html=Conditions.visitPanel(r);assert(html.includes('&lt;script&gt;'));assert(!html.includes('<script>'));}finally{stored.visitInfo.petNotes=before;}
 const museum=records.find(r=>r.name==='하슬라아트월드');assert(museum);assert.equal(museum.petChecked,'2026-10-18');assert.match(Conditions.panel(museum),/레스토랑, 카페 이용 불가능/);assert.match(Conditions.panel(museum),/이동장/);
});
test('same official photograph at different supplied sizes is not duplicated within a place',()=>{
 for(const r of records){const seen=new Set();for(const p of [r.photo,...r.gallery||[]].filter(Boolean)){const id=p.photoKind?p.original:p.original?.match(/\/(\d+)_image[23]_1\./)?.[1];assert(id);assert(!seen.has(id),r.name+' repeats photo resource '+id);seen.add(id);assert(Photos.deliveryNote(p) ? /^\/assets\/place-delivery\/[A-Za-z0-9_-]+\.webp$/.test(Photos.url(p)) : p.photoKind ? Photos.url(p)===p.src : p.src.startsWith('/assets/place-supplement/') ? transferred.has(p.src) ? Photos.url(p)==='https://balzaguk-place-photos.balzaguk-photo-delivery.workers.dev'+p.src : /^\/assets\/place-supplement\/kto-\d+-[a-f0-9]{12}\.(jpg|png|bmp)$/.test(Photos.url(p)) : Photos.url(p).startsWith('https://balzaguk-place-photos.balzaguk-photo-delivery.workers.dev/'));}}
});
test('published pages expose the checked visit facts without leaking local cache paths',()=>{
 const held=new Set([...require('../data/place-review-holds-20261107.json').ids,...require('../data/pet-access-review-holds-20261111.json').facilities]);
 let count=0,heldWithVisit=0;for(const r of records){if(!r.visitInfo)continue;if(held.has(r.id)||FacilityInfo.isExcluded(r.id)){heldWithVisit++;assert(!fs.existsSync(path.join(root,'places',r.id,'index.html')),r.id+' is unpublished');continue;}const html=fs.readFileSync(path.join(root,'places',r.id,'index.html'),'utf8');assert(html.includes('id="detail-visit"'));const readable=html.replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').replace(/\s+/g,' ');const visit=Conditions.evidence.visit(r);for(const row of visit.rows){if(/^(미확인|정보없음|-)\s*$/.test(row.value.trim()))continue;const value=row.value.trim().replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])).replace(/\s+/g,' ');assert(readable.includes(value),r.name+' visit fact '+row.label);}assert(html.includes(visit.source.replaceAll('&','&amp;')));assert(html.includes(visit.checked));assert(!html.includes('sourceFile'));assert(!html.includes('C:\\Users'));count++;}assert.equal(count+heldWithVisit,coverage.officialVisitPlaces);
});
