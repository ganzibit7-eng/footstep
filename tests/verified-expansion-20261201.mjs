import { describe,test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = new URL('../', import.meta.url);
const bytes = path => readFileSync(new URL(path.replace(/^\//, ''), root));
const read = path => bytes(path).toString('utf8');
const json = path => JSON.parse(read(path));
const sha = data => createHash('sha256').update(data).digest('hex');
const esc = value => String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll("'",'&#39;');
for(const release of ['20261201','20261204']) describe('검증된 코스와 장소 '+release,()=>{
const batch = json('docs/expansion-'+release+'/batch.json');
const proof = json('docs/expansion-'+release+'/proof.json');
const walks = json('docs/verified-course-expansion-'+release+'/batch.json');
const info = require('../course-info.js');
const courseAccess = require('../course-pet-access.js');
const coursePhotos = require('../course-photos.js');
const addresses = require('../course-addresses.js');
const conditions = require('../place-conditions.js');
const placePhotos = require('../place-photos.js');
const discover = JSON.parse(read('discover.html').match(/id="place-data">([^<]+)<\/script>/)[1]);
const allSearch = json(discover.src);
const search = new Map(allSearch.map(r => [r.path,r]));
const courseProof = byId(walks.evidence);
const placeProof = byId(proof.facilities);
const photoProof = byId(proof.photos);
const laterPhotos = byId(json('docs/verified-photos-20261229/proof.json'));
const site = 'https://balzaguk.com';
const sitemap = new Set([...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname));

function byId(rows) {
  const map = new Map(rows.map(row => [row.id,row]));
  assert.equal(map.size, rows.length, 'each record must be bound to one ID');
  return map;
}
function detail(row,kind) {
  const path = '/' + (kind === 'courses' ? 'courses' : 'places') + '/' + row.id + '/';
  assert(sitemap.has(path), 'missing sitemap entry '+path);
  const record = search.get(path);
  assert.equal(record?.name,row.name,path);
  assert.equal(record.kind,kind,path);
  const html = read(path+'index.html');
  assert(html.includes('<link rel="canonical" href="'+site+path+'">'),path);
  assert.match(html,/<meta name="robots" content="index,\s*follow\b/i,path);
  assert(html.includes('<h1>'+esc(row.name)+'</h1>'),path);
  const own = html.split('data-related-template=')[0];
  const source = info.sourceURL(row.description);
  assert(source && own.includes(esc(source)), 'missing official source '+path);
  assert.equal(info.checkedDate(row.description),batch.date,path);
  return {own,record,source};
}

test('release is a one-to-one expansion of the verified course and facility manifests', () => {
  const counts = release==='20261201'?json('docs/expansion-20261204/batch.json').baseline:json('docs/expansion-20261227/batch.json').baseline;
  assert.equal(proof.checked,batch.date);
  assert.equal(walks.checked,batch.date);
  assert.equal(walks.publicBefore,batch.baseline.courses);
  assert.equal(walks.publicAfter,batch.baseline.courses+batch.courses.length);
  assert.equal(counts.courses,walks.publicAfter);
  assert.equal(counts.facilities,batch.baseline.facilities+batch.facilities.length);
  if (release==='20261204') {
    // The withdrawn cafe is still in the DB snapshot but excluded from publication.
    assert.equal(counts.visible,counts.facilities-1);
    const next=json('docs/expansion-20261227/batch.json');
    const published=json('docs/expansion-20261227-review/batch.json').baseline;
    assert.equal(published.visible,counts.visible+next.facilities.length);
    assert.equal(published.courses,counts.courses+next.courses.length);
  }
  assert.deepEqual(batch.courses,walks.courses);
  assert.deepEqual(new Set(courseProof.keys()),new Set(byId(batch.courses).keys()));
  assert.deepEqual(new Set(placeProof.keys()),new Set(byId(batch.facilities).keys()));
  for(const id of photoProof.keys()) assert(placeProof.has(id),id);
  for(const row of [...batch.facilities,...batch.courses]) {
    assert.equal(row.status,'approved',row.id);
    assert(Number.isFinite(row.lat)&&row.lat>=32&&row.lat<=39&&Number.isFinite(row.lng)&&row.lng>=124&&row.lng<=132,row.id);
  }
});

test('national search, category partitions and regional listing pages actually link every new detail', () => {
  assert.equal(discover.count,allSearch.length);
  assert.equal(search.size,allSearch.length);
  const placeCategories = new Map(batch.facilities.map(row => ['/places/'+row.id+'/',row.category]));
  const paths = new Set();
  for(const p of discover.parts) {
    const {indices,rows} = json(p.src);
    assert.equal(rows.length,p.count,p.src);
    assert.equal(indices.length,rows.length,p.src);
    rows.forEach((r,i) => {
      assert.equal(r.kind,p.kind,r.path);
      if(placeCategories.has(r.path)) assert.equal(placeCategories.get(r.path),p.category,r.path);
      assert.equal(allSearch[indices[i]]?.path,r.path,r.path);
      assert.deepEqual(r,allSearch[indices[i]],r.path);
      assert(!paths.has(r.path),r.path);
      paths.add(r.path);
    });
  }
  assert.equal(paths.size,allSearch.length);
  const linked = new Set();
  for(const path of sitemap) {
    if(!/^\/(?:courses|places)\/regions\/[a-z-]+\/(?:page\/\d+\/)?$/.test(path))continue;
    for(const match of read(path+'index.html').matchAll(/<a\b[^>]*?href="(\/(?:courses|places)\/[^/"]+\/)"/g))linked.add(match[1]);
  }
  const missing = [];
  for(const [kind,rows] of [['courses',batch.courses],['places',batch.facilities]]) {
    for(const row of rows) {
      const url='/'+kind+'/'+row.id+'/';
      if(!search.get(url)?.region || !paths.has(url) || !linked.has(url))missing.push(url);
      const abbreviatedCity = row.address?.match(/^(서울|울산)시\s/)?.[1];
      if(abbreviatedCity)assert.equal(search.get(url)?.region,abbreviatedCity,row.address);
    }
  }
  assert.deepEqual(missing,[],'unavailable in regional search or public regional lists: '+missing.join(', '));
});

test('each walk publishes its verified access policy, own photo and only the supported geometry', () => {
  for(const row of batch.courses) {
    const e=courseProof.get(row.id), {own,record,source}=detail(row,'courses');
    assert.equal(source,e.source,row.id);
    assert(e.routeSource.startsWith('https://')&&e.scope.trim(),row.id);
    assert.deepEqual(courseAccess.get(row)?.conditions,e.conditions,row.id);
    const serialized = {...row, lat: Number(row.lat.toPrecision(15)), lng: Number(row.lng.toPrecision(15))};
    assert.deepEqual(courseAccess.get(serialized)?.conditions, e.conditions, row.id);
    assert.equal(courseAccess.get({...serialized, lat: serialized.lat + 0.000001}), null, row.id);
    assert.equal(courseAccess.get({...row,name:row.name+' 다른 곳'}),null,row.id);
    assert(addresses.get(row)?.address,row.id);
    assert(own.includes(esc(e.conditions['동반 관련 상세정보'])),row.id);
    const display=coursePhotos.get(row);
    assert.equal(display.datasetContentId,e.contentId,row.id);
    assert.equal(coursePhotos.get({...row,name:row.name+' 다른 곳'}),null,row.id);
    assert(['Type1','Type3'].includes(display.rightsType)&&display.noCrop,row.id);
    assert.equal(display.original,e.photo.original,row.id);
    assert.equal(sha(bytes(display.src)),e.photo.assetSha256,row.id);
    assert.equal(display.rightsType,e.photo.rightsType,row.id);
    if(display.rightsType==='Type3')assert.equal(e.photo.assetSha256,e.photo.sourceSha256,row.id);
    assert(own.includes(display.src)&&own.includes(esc(display.licenseUrl)),row.id);
    assert.equal(record.photo?.src,display.src,row.id);
    assert.equal(record.photo.original,display.original,row.id);
    const route=own.match(/id="detail-route-data">([^<]+)/);
    if(e.coordinates.kind==='mapped-pedestrian-way') {
      assert(row.path?.length>=3&&e.coordinates.nodes.length===row.path.length,row.id);
      assert.equal(row.distance,(e.coordinates.meters/1000).toFixed(2)+'km',row.id);
      const data=JSON.parse(route[1]);
      assert.equal(data.proposed,true,row.id);
      assert.equal(data.source,'https://www.openstreetmap.org/way/'+e.coordinates.wayId,row.id);
      assert.deepEqual(data.parts,[row.path],row.id);
    }else{
      assert.equal(e.coordinates.kind,'source-location',row.id);
      assert.deepEqual(e.coordinates.point,[row.lat,row.lng],row.id);
      assert.equal(row.path,null,row.id);
      assert.equal(row.distance,'',row.id);
      assert.equal(route,null,row.id);
      assert(own.includes('정확한 경로 미확인'),row.id);
    }
  }
});

test('venue detail and search keep each policy and licensed photograph bound to the correct branch', () => {
  const failures=[];
  for(const row of batch.facilities) {
    try{
      const e=placeProof.get(row.id), {own,record,source}=detail(row,'facilities');
      assert.equal(e.name,row.name);
      const accepted=[e.source,e.gocamping,e.foodRegistry,e.branchUrl,...(e.dogEvidence||[]).map(x=>x.url)];
      assert(accepted.includes(source),'official URL differs from stored evidence');
      assert(e.dogEvidence?.length||e.policy||e.dogPolicy||e.scope||e.policyExcerpt,'missing dog-specific evidence');
      const conditionsText=conditions.get(row)[0].value;
      assert(conditionsText && !/^미확인/.test(conditionsText),'missing access conditions');
      assert(own.includes(esc(conditionsText)),'access conditions absent from detail');
      for (const [label, field] of [['견종·크기 조건', '동반가능동물'], ['필수 준비물', '동반시 필요사항']]) {
        const prefix = field + ': ';
        const fact = row.description.split(' · ').find(part => part.startsWith(prefix));
        if (fact) assert.equal(conditions.get(row).find(item => item.label === label)?.value, fact.slice(prefix.length));
      }
      const photo=placePhotos.get(row), ePhoto=photoProof.get(row.id) || laterPhotos.get(row.id);
      if(!ePhoto){
        assert.equal(photo,null,'unproven photograph on venue');
        assert(!record.photo,'unproven photograph in search');
        continue;
      }
      assert(photo,'licensed image missing from runtime photo binding');
      assert.equal(placePhotos.get({...row,name:row.name+' 다른 지점'}),null);
      const official=ePhoto.officialImage;
      assert.equal(String(official.contentId),ePhoto.contentId);
      assert.equal(official.cpyrhtDivCd,photo.rightsType);
      assert.equal(official.originimgurl.replace(/^http:/,'https:'),photo.original);
      assert.equal(official.imgname,photo.title);
      assert(['Type1','Type3'].includes(photo.rightsType)&&photo.noCrop);
      assert.equal(photo.src,ePhoto.photo.src);
      assert.equal(sha(bytes(photo.src)),ePhoto.photo.sha256);
      assert(own.includes(placePhotos.url(photo))&&own.includes(esc(photo.licenseUrl)));
      assert.equal(record.photo?.original,photo.original);
      assert.equal(record.photo?.src,placePhotos.url(photo));
    }catch(error){failures.push(row.id+' ('+row.name+'): '+error.message);}
  }
  assert.deepEqual(failures,[]);
});

});
