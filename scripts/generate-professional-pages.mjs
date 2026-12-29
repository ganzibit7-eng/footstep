import {verifiedProfessional} from './professional-verified.mjs';
import {professionalCard} from './listing-editorial.mjs';
import {editorialDetail} from './detail-editorial.mjs';
import {shortSnippet} from './search-snippet.mjs';
import {readFile,writeFile,mkdir,readdir,rm} from 'node:fs/promises';import path from 'node:path';
import {SITE,searchHead} from './search-head.mjs';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Keep Hangul in UTF-8. URL parsers encode it on navigation, just like the old links.
// Delimiters, whitespace and all other input still go through encodeURIComponent.
const mapLabel=value=>String(value).split(/([가-힣]+)/u).map((part,i)=>i%2?part:encodeURIComponent(part)).join('');
export function professionalPage(row,region,manifest,mapRow,proof,titleLocation){
 const id=row[0];if(!/^pc-[a-z-]+-[a-f0-9]{16}$/.test(id)||!mapRow||!Number.isFinite(mapRow[2])||!Number.isFinite(mapRow[3]))throw Error('Unlocated or invalid professional page');
 const name=row[1],address=proof?.address||row[2],labels=row[5].map(i=>manifest.kinds[i].label),url=SITE+'/pet-care/places/'+id+'/',title=`${name} · ${titleLocation||region.label} ${labels.join('·')} | 발자국`,description=shortSnippet(`${name}의 주소와 공개 연락처, ${labels.join('·')} 등록 정보를 확인하세요. ${address}. 실제 영업·예약·이용 조건은 업소에 확인해 주세요.`);
 const note=proof?.note||'공개 인허가 자료의 등록 위치입니다. 실제 출입구·영업시간은 방문 전 확인해 주세요.',building=proof?.method?.includes('building');
 const phone=String(row[3]||'').trim(),safePhone=/^\+?[0-9()\s-]{8,30}$/.test(phone)&&phone.replace(/\D/g,'').length>=8;
 const schema={'@context':'https://schema.org','@graph':[{'@type':'Place','@id':url+'#place',name,url,address,geo:{'@type':'GeoCoordinates',latitude:mapRow[2],longitude:mapRow[3]},description:note,...(safePhone?{telephone:phone}:{})},{'@type':'BreadcrumbList',itemListElement:[{ '@type':'ListItem',position:1,name:'발자국',item:SITE+'/'},{'@type':'ListItem',position:2,name:'반려동물 전문업소',item:SITE+'/pet-care/'},{'@type':'ListItem',position:3,name:region.label+' 전문업소',item:SITE+'/pet-care/'+region.id+'/'},{'@type':'ListItem',position:4,name,item:url}]}]};
 const facts=[['주소',address],['업종',labels.join(' · ')],['연락처',safePhone?phone:'공개 연락처 미등록']];
 return editorialDetail(searchHead(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><link rel="canonical" href="${url}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:image" content="${SITE}/assets/share-cover-20261017.jpg"><link rel="stylesheet" href="/pet-care.css?v=20261022-located"><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'Place',name,url,address,geo:schema['@graph'][0].geo,...(safePhone?{telephone:phone}:{})}).replace(/</g,'\\u003c')}</script></head><body><a class="care-skip" href="#care-main">본문으로 이동</a><header class="care-header"><a class="care-brand" href="/">발자국</a></header><main id="care-main" class="care-main"><article class="care-detail"><a class="care-back" href="/pet-care/${region.id}/">← ${esc(region.label)}에서 더 찾아보기</a><p class="care-kicker">${esc(labels.join(' · '))}</p><h1>${esc(name)}</h1><span class="care-state">공공자료상 정상 영업</span><dl class="care-facts">${facts.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="care-note">${esc(note)}${proof?' · '+esc(proof.checked)+' 위치 보완':''}</p><div class="care-actions">${safePhone?`<a class="care-primary" href="tel:${phone.replace(/[^0-9+]/g,'')}">전화로 문의하기</a>`:''}<a class="care-secondary" href="https://map.kakao.com/link/map/${mapLabel(name)},${mapRow[2]},${mapRow[3]}" target="_blank" rel="noopener noreferrer">${building?'건물 참고 위치 보기':'지도에서 위치 보기'} ↗</a><a class="care-secondary" href="https://map.naver.com/p/search/${mapLabel(name+' '+row[4])}" target="_blank" rel="noopener noreferrer">네이버에서 확인 ↗</a></div><section class="care-visit"><h2>방문 전에 확인해 주세요</h2>${row[5].map(i=>`<p>${esc(manifest.kinds[i].note)}</p>`).join('')}<p>자료 확인 ${manifest.checked} · 실제 운영은 업소에 확인해 주세요.</p></section><div class="care-sources">${row[5].map(i=>`<a class="care-source" href="${esc(manifest.kinds[i].source)}" target="_blank" rel="noopener noreferrer">${esc(manifest.kinds[i].label)} 공식 자료 ↗</a>`).join('')}${proof?`<a class="care-source" href="${esc(proof.source)}" target="_blank" rel="noopener noreferrer">공개 위치 근거 ↗</a>`:''}</div></article></main><footer class="care-footer"><nav><a href="/privacy/">개인정보처리방침</a><a href="/terms/">이용약관</a><a href="mailto:contact@balzaguk.com">문의하기</a></nav></footer><script defer src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.js"></script><script defer src="/traffic.js?v=20261018-compliance"></script></body></html>`));
}
// The same few icons otherwise repeat up to 100 times in a single directory.
// Each list uses its own local definitions. Keep the labelled image wrapper.
export function compactProfessionalIcons(cards){
 const symbols=new Map();
 const output=cards.replace(/<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="([^"]+)"\/><\/svg>/g,(_,d)=>{
  if(!symbols.has(d))symbols.set(d,'pc-icon-'+symbols.size);
  return '<svg aria-hidden="true"><use href="#'+symbols.get(d)+'"/></svg>';
 });
 if(!symbols.size)return cards;
 const definitions=[...symbols].map(([d,id])=>'<symbol id="'+id+'" viewBox="0 0 24 24"><path d="'+d+'"/></symbol>').join('');
 return '<svg aria-hidden="true" width="0" height="0" style="position:absolute">'+definitions+'</svg>'+output;
}
export async function generateProfessionalPages(root,manifest){
 if(manifest.visibility!=='located-only')throw Error('Publish located records before generating individual pages');
 const map=JSON.parse(await readFile(path.join(root,'data/pet-care/map-index.json'),'utf8')),byId=new Map(map.rows.map(r=>[r[0],r])),entries=[],keep=new Set(),dir=path.join(root,'pet-care/places');await mkdir(dir,{recursive:true});
 for(const region of manifest.regions){const data=JSON.parse(await readFile(path.join(root,region.file),'utf8'));
  const titleCounts=new Map();
  const titleKey=row=>row[1]+'|'+row[5].join(',');
  for(const row of data.rows)titleCounts.set(titleKey(row),(titleCounts.get(titleKey(row))||0)+1);
  for(const row of data.rows){const id=row[0],proof=map.locationEvidence?.[id];
   // Distinguish existing same-name businesses using their published address,
   // rather than claiming an unverified branch name or changing their URL.
   let titleLocation;
   if(titleCounts.get(titleKey(row))>1){
    const address=String(proof?.address||row[2]).trim().replace(/\s+/g,' '),parts=address.split(' ');
    const others=data.rows.filter(other=>titleKey(other)===titleKey(row)).map(other=>String(map.locationEvidence?.[other[0]]?.address||other[2]).trim().replace(/\s+/g,' '));
    let length=4;
    while(length<parts.length&&others.some(other=>other!==address&&other.split(' ').slice(0,length).join(' ')===parts.slice(0,length).join(' ')))length++;
    titleLocation=parts.slice(0,length).join(' ');
   }
   const html=verifiedProfessional(professionalPage(row,region,manifest,byId.get(id),proof,titleLocation),id);keep.add(id);await mkdir(path.join(dir,id),{recursive:true});await writeFile(path.join(dir,id,'index.html'),html);entries.push({url:SITE+'/pet-care/places/'+id+'/',lastmod:manifest.visibilityChecked||manifest.checked});}}
 for(const entry of await readdir(dir,{withFileTypes:true})){if(entry.isDirectory()&&/^pc-[a-z-]+-[a-f0-9]{16}$/.test(entry.name)&&!keep.has(entry.name)){const target=path.resolve(dir,entry.name);if(path.dirname(target)!==path.resolve(dir))throw Error('Unsafe obsolete page path');await rm(target,{recursive:true});}}
 if(entries.length!==manifest.total)throw Error('Professional sitemap count mismatch');
 for(const region of manifest.regions){
  const rows=JSON.parse(await readFile(path.join(root,region.file),'utf8')).rows,total=Math.ceil(rows.length/100),base='/pet-care/'+region.id+'/all/';
  for(let page=1;page<=total;page++){
   const url=SITE+base+page+'/',title=region.label+' 반려동물 전문업소 전체 목록 '+page+' | 발자국',selected=rows.slice((page-1)*100,page*100);
   const html=searchHead(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(region.label)}의 위치가 확인된 동물병원·미용·돌봄·약국·이동 전문업소를 찾아보세요. ${page}/${total}페이지."><link rel="canonical" href="${url}"><link rel="stylesheet" href="/pet-care.css?v=20261022-located"><script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'CollectionPage',name:title,url})}</script></head><body><header class="care-header"><a class="care-brand" href="/">발자국</a><a href="/pet-care/${region.id}/">지역·업종 검색</a></header><main class="care-main"><section class="care-intro"><h1>${esc(region.label)} 반려동물 전문업소</h1><p>${(page-1)*100+1}–${Math.min(rows.length,page*100)} / ${rows.length.toLocaleString('ko-KR')}곳 · ${page}/${total}페이지</p><p class="care-note">지도 위치가 확인된 공개 업소입니다. 실제 영업·이용 조건은 상세 정보와 업소에 확인해 주세요.</p></section><div class="care-list">${compactProfessionalIcons(selected.map(r=>professionalCard(r,r[5].map(i=>manifest.kinds[i].label))).join(''))}</div><nav class="care-pagination" aria-label="전체 목록 페이지">${page>1?`<a href="${base}${page-1}/">← 이전</a>`:''}<span>${page}/${total}</span>${page<total?`<a href="${base}${page+1}/">다음 →</a>`:''}</nav></main></body></html>`);
   const folder=path.join(root,base,String(page));await mkdir(folder,{recursive:true});await writeFile(path.join(folder,'index.html'),html);entries.push({url,lastmod:manifest.visibilityChecked||manifest.checked});
  }
  const folder=path.resolve(root,'.'+base);for(const entry of await readdir(folder,{withFileTypes:true})){if(!entry.isDirectory()||!/^\d+$/.test(entry.name)||Number(entry.name)<=total)continue;const target=path.resolve(folder,entry.name);if(path.dirname(target)!==folder)throw Error('Unsafe obsolete catalog path');await rm(target,{recursive:true});}
 }
 return entries;
}
