import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import readSearch from './search-records.cjs';
import HomeExplore from '../home-explore.js';
import {professionalPage} from '../scripts/generate-professional-pages.mjs';
import {refineWalkDirectory} from '../scripts/walk-directory.mjs';

const records=readSearch();
const courses=records.filter(r=>r.kind==='courses');
const read=file=>readFileSync(file,'utf8');
const site='https://balzaguk.com';

test('combined province keeps Gwangju districts separate from Jeonnam cities and counties',()=>{
  for(const district of ['동구','서구','남구','북구','광산구']){
    assert.equal(HomeExplore.regionKey(null,{address:'전남광주통합특별시 '+district+' 도로'}),'gwangju');
  }
  assert.equal(HomeExplore.regionKey(null,{address:'전남광주통합특별시'}),'');
  assert.equal(HomeExplore.regionKey(null,{address:'전남광주통합특별시 미상'}),'');
  assert.equal(HomeExplore.regionKey(null,{address:'경기도 광주시'}),'gyeonggi');
  const observed=new Set();
  for(const row of records){
    const district=row.info?.match(/^전남광주통합특별시\s+([가-힣]+[구시군])(?:\s|$)/)?.[1];
    if(!district)continue;
    const target=['동구','서구','남구','북구','광산구'].includes(district)?'광주':'전남';
    assert.equal(row.region,target,row.path+' '+district);
    observed.add(row.kind+' '+target);
  }
  for(const kind of ['courses','facilities'])for(const region of ['광주','전남'])assert(observed.has(kind+' '+region));
});

test('course titles omit unknown metrics, orphan delimiters and duplicate metric placeholders',()=>{
  assert.equal(courses.length,JSON.parse(read('data/public-counts.json')).courses);
  for(const course of courses){
    const page=read('.'+course.path+'index.html');
    const title=page.match(/<title>([^<]+)<\/title>/)?.[1];
    assert(title,course.path);
    assert(!title.replace(course.name,'').includes('미확인'),course.path+' '+title);
    assert.doesNotMatch(title,/\(\s*\)|·\s*(?:·|\||\))|\(\s*·|\b(?:undefined|null)\b/,course.path);
    assert(page.includes('rel="canonical" href="'+site+course.path+'"'),course.path);
  }
});

test('every populated course region leads to a canonical directory or an exact region-filtered search',()=>{
  const page=read('dog-walks/index.html');
  const grid=page.match(/<nav class="walk-region-grid"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert(grid);
  const links=[...grid.matchAll(/<a href="([^"]+)"><span>([^<]+)<\/span>/g)];
  const byRegion=new Map(links.map(([,href,label])=>[label,href.replaceAll('&amp;','&')]));
  assert.equal(links.length,byRegion.size);
  const populated=new Set(courses.map(c=>c.region).filter(Boolean));
  for(const label of populated){
    const region=HomeExplore.regions.find(r=>r.label===label);
    assert(region,label);
    const path='/courses/regions/'+region.key+'/';
    const file='.'+path+'index.html';
    const html=existsSync(file)?read(file):'';
    const published=html.includes('rel="canonical" href="'+site+path+'"')&&!/content="[^"]*noindex|http-equiv="refresh"/.test(html);
    assert.equal(byRegion.get(label),published?path:'/discover.html?kind=courses&region='+encodeURIComponent(label),label);
  }
  const example=refineWalkDirectory(page,JSON.parse(read('data/public-counts.json')),[{key:'jeonnam',label:'전남',filter:true}]);
  assert(example.includes('href="/discover.html?kind=courses&amp;region='+encodeURIComponent('전남')+'"'));
});

test('compact professional map links preserve exact Kakao and Naver destinations including delimiters',()=>{
  const manifest={checked:'2026-12-29',kinds:[{label:'동물병원',source:'https://example.com/',note:'확인'}]};
  for(const name of ['강아지 동물병원','강남 A&B / 동물,병원 #2? 30% + "동물"']){
    const row=['pc-seoul-0123456789abcdef',name,'서울 강남구','', '강남구',[0]];
    const page=professionalPage(row,{id:'seoul',label:'서울'},manifest,[null,null,37.5,127.1]);
    const links=[...page.matchAll(/href="(https:\/\/map\.(?:kakao|naver)\.com\/[^"]+)"/g)].map(m=>m[1]);
    assert.equal(links.length,2);
    assert(links.every(h=>h.includes('동물')));
    assert.deepEqual(links.map(h=>new URL(h).href),[
      'https://map.kakao.com/link/map/'+encodeURIComponent(name)+',37.5,127.1',
      'https://map.naver.com/p/search/'+encodeURIComponent(name+' 강남구')
    ]);
  }
});
