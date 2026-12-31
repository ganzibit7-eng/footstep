const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const rows=require('./search-records.cjs')();
const {filter}=require('../place-search.js');
const read=path=>readFileSync('.'+path+'index.html','utf8');
const district=/^\/(places|courses)\/regions\/([a-z]+)\/areas\/([\w-]+)\/(?:[a-z]+\/)?(?:page\/\d+\/)?$/;
const paths=new Set([...readFileSync('sitemap.xml','utf8').matchAll(/<loc>https:\/\/balzaguk.com([^<]+)<\/loc>/g)].map(m=>m[1]));
test('district pages preserve every listed destination, scoped navigation, metadata and photo credit',()=>{
 const catalog=new Set(rows.filter(r=>r.kind==='facilities').map(r=>r.path));
 let count=0,cards=0,interactive=0,nav=0;
 for(const url of paths){
  const area=district.exec(url);if(!area||area[1]!=='places')continue;
  const page=read(url);
  assert(page.includes('rel="canonical" href="https://balzaguk.com'+url+'"'),url);
  assert(page.includes('name="robots" content="index,follow'),url);
  assert.equal(page.split('src="/area-choices.js?v=1"').length,2,url);
  const lead=page.match(/<div class="area-lead">([\s\S]*?)<\/div>/)?.[1];
  assert(lead,url);
  for(const [,p] of lead.matchAll(/href="([^"]+)"/g)){
   assert(paths.has(p)&&p!==url,url);
   assert.deepEqual(district.exec(p).slice(2),area.slice(2),url);
   nav++;
  }
  const list=page.match(/<ul id="hub-results">([\s\S]*?)<\/ul>/)?.[1];
  const elements=[...list.matchAll(/<li\b[^>]*data-card-source="([^"]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  assert.equal(elements.length,list.split('<li ').length-1,url);
  assert(elements.length,url);
  for(const [,path,html] of elements){
   assert(catalog.has(path),url);
   assert(html.includes('class="premium-card-cta listing-detail-link" href="'+path+'"'),url);
   assert(html.includes('class="premium-card-title"'),url);
   if(html.includes('<img '))assert(html.includes('premium-card-credits'),url);
  }
  count++;cards+=elements.length;if(elements.length>1)interactive++;
 }
 assert(count>500&&cards>9000&&nav>500);
 console.log({districtPages:count,interactive,cards,nav});
});
test('promoted links point to a published hub in the same province and district as the address',()=>{
 let courses=0,venues=0;
 for(const r of rows){
  if(!['courses','facilities'].includes(r.kind))continue;
  const page=read(r.path);
  const match=page.match(/(?:class="vt-district"|class="district-stop"><a) href="([^"]+)"/);
  if(!match)continue;
  const to=match[1],area=district.exec(to);
  assert(area&&paths.has(to),r.path);
  const label=Buffer.from(area[3],'base64url').toString('utf8');
  assert(r.info.includes(label),r.path+' '+label);
  const pos=page.indexOf(match[0]);
  assert(pos>page.indexOf('id="detail-conditions"')&&pos<page.indexOf('id="detail-sources"'),r.path);
  if(r.kind==='courses'){assert(to.endsWith('/cafes/'));courses++;}
  else venues++;
 }
 assert(courses>10&&venues>3000);console.log({courses,venues});
});
test('official restrictions are prioritised while the name is still searchable',()=>{
 const row=rows.find(x=>x.name==='스타필드 코엑스몰');
 assert(row.facts[0].value.includes('원칙 금지'));
 assert(filter(rows,{q:row.name}).includes(row));
 for(const q of ['반려견 동반 가능','대형견 가능','실내 동반 가능','반려견 동반 스타필드'])assert(!filter(rows,{q}).includes(row),q);
 assert(!filter(rows,{pet:'known'}).includes(row));
 for(const name of ['동기간','김유정역 폐역']){
  const r=rows.find(x=>x.name===name);
  assert.equal(r.visit.outdoor,1);assert(!r.visit.indoor);
  assert(read(r.path).includes(r.facts[0].value));
 }
});
test('home does not load the new directory interface',()=>{
 const html=read('/');
 assert(!/area-choices|vt-district|visit-tools/.test(html));
});
test('unconfirmed restaurant inquiry asks rather than inferring access',()=>{
 const {inquiryText}=require('../visit-tools.js');
 const text=inquiryText('그루그루','dining',true,false);
 assert(text.includes('그루그루')&&text.includes('이용할 수 있나요?')&&text.includes('체중'));
 for(const args of [['park',true,false],['dining',false,false],['dining',true,true]])assert.equal(inquiryText('매장',...args),'');
});
