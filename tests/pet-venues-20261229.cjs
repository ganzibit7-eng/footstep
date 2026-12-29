const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const batch=require('../docs/expansion-20261229/batch.json');
const proof=require('../docs/expansion-20261229/proof.json');
const counts=require('../data/public-counts.json');
const records=require('./search-records.cjs')();
const site=fs.readFileSync('sitemap.xml','utf8');
const detail=id=>fs.readFileSync('places/'+id+'/index.html','utf8');

test('venue batch reconciles with public counts, search, page links and original photos',()=>{
 assert.equal(batch.facilities.length,42);
 assert.equal(proof.length,batch.facilities.length);
 assert.equal(new Set(proof.map(v=>v.contentId)).size,proof.length);
 assert.equal(new Set(proof.map(v=>v.photo.sha256)).size,proof.length);
 assert.equal(counts.facilities,batch.baseline.visible+batch.facilities.length);
 assert.equal(records.filter(r=>r.path.startsWith('/places/')).length,counts.facilities);
 assert.equal(counts.courses,batch.baseline.courses);
 for(const v of batch.facilities){
  const e=proof.find(i=>i.id===v.id),path='/places/'+v.id+'/',html=detail(v.id);
  const {photo,officialImage}=e;
  assert.equal(e.address,v.address);
  assert.equal(e.name,v.name);
  assert.ok(v.description.includes(e.condition)&&v.description.includes(e.source)&&v.description.includes(e.checked),v.id);
  assert.ok(e.registration||e.basis,v.id);
  assert.ok(v.lat>33&&v.lat<39&&v.lng>124&&v.lng<132);
  assert.equal(String(officialImage.contentId),e.contentId);
  assert.equal(officialImage.originimgurl.replace(/^http:/,'https:'),photo.original);
  assert.equal(officialImage.cpyrhtDivCd,photo.rightsType);
  assert.ok(photo.noCrop&&['Type1','Type3'].includes(photo.rightsType));
  const bytes=fs.readFileSync('.'+photo.src);
  assert.equal(bytes.length,photo.bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),photo.sha256);
  const entries=records.filter(r=>r.path===path);
  assert.equal(entries.length,1);
  assert.equal(entries[0].name,v.name);
  assert.ok(entries[0].region,v.id);
  if(v.address.startsWith('전남광주통합특별시 '))assert.equal(entries[0].region,'광주');
  if(html.includes('class="raw-value"'))assert.ok(html.includes('detail-editorial.css?v=20261229-notes'));
  assert.equal(entries[0].photo.src,photo.src);
  assert.ok(site.includes(path)&&html.includes(photo.src)&&html.includes('공공누리')&&html.includes('href="https://balzaguk.com'+path+'"'),v.id);
  assert.ok(html.includes(e.source.replaceAll('&','&amp;')),v.id);
 }
});

test('zone, weight and room limitations remain in the rendered record',()=>{
 for(const [id,phrase] of [['4171157','1층과 별관'],['2802732','본관은 반려견 출입이 금지'],['1362194','마운틴콘도 B동'],['136634','8kg 이하'],['2761775','물놀이장'],['3534237','소형견만'],['2857487','10kg 이하']]){
  assert.ok(detail('pet_20261229_kto_'+id).includes(phrase),id);
 }
});

test('only identical notices and already visible correction links are de-duplicated',async()=>{
 const {compactPlaceNotes}=await import('../scripts/detail-editorial.mjs');
 const link='mailto:contact@balzaguk.com?subject=a';
 const tag='<a href="'+link+'" style="font-size:13px">정보 수정 제보 ↗</a>';
 const p='<p style="font-size:12px">동반 자료</p>',q=p.replace('동반','운영');
 assert.equal(compactPlaceNotes(p+q+p+tag,new Map([[link,tag]])),p+q);
 assert.equal(compactPlaceNotes(tag,new Map()),tag);
 const caption='<figcaption>출처와 이용 조건</figcaption>';
 assert.equal(compactPlaceNotes(caption+caption,new Map()),caption+caption);
});
