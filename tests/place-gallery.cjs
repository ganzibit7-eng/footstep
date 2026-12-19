const verifySource=require('./helpers/place-photo-source.cjs');
const verifyOriginal=require('./helpers/photo-original.cjs');
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),Evidence=require('../place-evidence.js'),Photos=require('../place-photos.js'),Conditions=require('../place-conditions.js');
const records=JSON.parse(fs.readFileSync(path.join(root,'place-evidence.js'),'utf8').match(/const records=(\[[\s\S]*?\]);\r?\n/)[1]);
const coverage=JSON.parse(fs.readFileSync(path.join(root,'docs/nationwide-expansion-20261020e/summary.json')));
const additions=[...require('../docs/place-enrichment-20261113/verification.json').photos,...require('../docs/place-enrichment-followup-20261113/verification.json').photos];
test('all additional images preserve original file hash, source, rights, dimensions and identity',()=>{
 let count=0,places=0;for(const r of records){const photos=Photos.gallery(r);if(photos.length)places++;
  assert.equal(Photos.gallery({...r,address:r.address+' 다른 장소'}).length,0);
  const seen=new Set([r.photo?.sha256]);for(const p of photos){count++;assert(!seen.has(p.sha256),r.name+' duplicate picture');seen.add(p.sha256);assert(p.width>=150&&p.height>=150);assert(p.noCrop);verifySource(p);verifyOriginal(p);}
  if(photos.length){assert(Photos.figure(r).includes('place-photo-gallery'));assert(!Photos.figure(r,{compact:true}).includes('place-photo-gallery'),'map/list renders only one photo');assert(Photos.figure(r).includes('loading="lazy"'));}
 }assert.equal(count,coverage.galleryPhotos+additions.reduce((total,row)=>total+row.photos.length-1,0));assert.equal(places,coverage.galleryPlaces+additions.filter(row=>row.photos.length>1).length);
});
test('supplementary official pet notes remain identity-bound, escaped and qualified',()=>{
 let notes=0;
 for(const r of records){
  if(!r.tourNotes)continue;
  notes++;
  const changed={...r,description:r.description+' changed'};
  assert.deepEqual(Evidence.notes(r),r.tourNotes);
  assert.equal(Evidence.notes(changed),null);
  assert.equal(Conditions.evidence.notes(changed),null);
  const published=Conditions.evidence.notes(r);
  if(r.id==='kto_98af05fe-90f1-44ec-8505-65eea292533f'){
   assert.equal(published.checked,'2026-12-18');
   assert.equal(published.source,'https://www.hessegarden.com');
   assert.match(published.excerpt,/카페 헤세.*레스토랑 헤세.*네이처독/);
  }else assert.deepEqual(published,r.tourNotes);
  const html=Conditions.panel(r).match(/<details class="place-official-notes">[\s\S]*?<\/details>/)?.[0];
  assert(html,r.name);
  assert(html.includes('공식 소개의 동반 안내 더 보기'));
  assert(html.includes('당일 운영·허용 범위를 보장하지 않습니다'));
  assert(html.includes('자료 대조 '+published.checked));
  assert(html.includes('href="'+published.source.replaceAll('&','&amp;')+'"'));
 }
 assert.equal(notes,coverage.tourNotes);const conflict=records.find(r=>r.caution?.checked==='2026-10-18');assert(conflict);assert.match(Conditions.summary(conflict),/재확인/);assert.match(Conditions.panel(conflict),/role="note"/);
});
test('published details group gallery and core actions before deep information and maintain mobile controls',()=>{
 const hold=new Set(require('../data/pet-access-review-holds-20261111.json').facilities);const r=records.find(r=>r.gallery?.length>=2&&!hold.has(r.id)),html=fs.readFileSync(path.join(root,'places',r.id,'index.html'),'utf8');assert(html.includes('class="detail-gallery-controls"'));assert(html.includes('class="detail-overview"'));assert(html.indexOf('class="detail-actions-primary"')<html.indexOf('class="detail-sections"'));assert(html.indexOf('class="detail-gallery"')<html.indexOf('class="detail-sections"'));assert.equal((html.slice(html.indexOf('<article'),html.indexOf('</article>')).match(/class="detail-slide"/g)||[]).length,1+r.gallery.length);assert.equal((html.match(/data-place-save=/g)||[]).length,1);assert(html.includes('place-naver-link'));assert(!html.includes('undefined'));assert(html.includes('place-detail.css?v=20261018-gallery'));
});
