import {petHighlights,registryIntroduction,hasSpecificPetCondition} from './pet-highlights.mjs';
import Conditions from '../place-conditions.js';
import {curationEvidence} from './place-curation.mjs';
import {cardRecord,renderPlaceCard,setCourseStatus} from './place-card.mjs';
import CourseInfo from '../course-info.js';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {CONTROL_VERSION} from './publish-control-polish.mjs';
import {trustLabels,trustHTML} from './detail-trust.mjs';
import {landingReview,reviewedDetailFacts} from './reviewed-pet-facts.mjs';
import {detailReliability,cardReliability} from './detail-reliability.mjs';
import {officialCourseFile} from './course-download.mjs';
const placePhotos=createRequire(import.meta.url)('../place-photos.js');
const Presentation=createRequire(import.meta.url)('../place-presentation.js');
const Media=createRequire(import.meta.url)('../card-media.js');
export const detailPhotoURL=src=>placePhotos.url(src);

export const DETAIL_VERSION=CONTROL_VERSION;
export const DETAIL_SCRIPT_VERSION='20261110-return';
export const detailScriptVersion=html=>html.includes('data-pedestrian-review="1"')?'20261113-pedestrian':html.includes('id="detail-route-data"')?'20261110-return':/data-detail-kind="(?:dining|stay|camping|park|retail|place)"/.test(html)?'20261220-visit':DETAIL_SCRIPT_VERSION;
export const detailScriptAsset=html=>(html.includes('id="detail-route-data"')?'route-experience.js':'detail-editorial.js')+'?v='+detailScriptVersion(html);
export function routeAssets(html){
 html=officialCourseFile(html);
 if(!html.includes('id="detail-route-data"'))return html;
 html=routeClarity(html);
 html=html.replace(/\/route-experience\.css\?v=[\w-]+/g,'/route-experience.css?v=20261106-route-tiles');
 if(!html.includes('/route-experience.css?'))html=html.replace('</head>','<link rel="stylesheet" href="/route-experience.css?v=20261106-route-tiles"></head>');
 if(!html.includes('/route-geometry.js?'))html=html.replace(/(<script defer src="\/detail-editorial\.js)/,'<script defer src="/route-geometry.js?v=20261113-pedestrian"></script>$1');
 return html.replace(/(?:detail-editorial|route-experience)\.js\?v=[\w-]+/g,detailScriptAsset(html));
}
export function routeClarity(html){
 if(!html.includes('id="detail-route-data"')||html.includes('data-route-clarity="1"')||html.includes('data-pedestrian-review="1"'))return html;
 const visible=html.match(/<section[^>]+id="detail-about"[^>]*>([\s\S]*?)<\/section>/)?.[1]||'',values=[...new Set([...visible.matchAll(/공식 전체 안내 거리(?:는|:)?\s*(\d+(?:\.\d+)?)\s*km/g)].map(m=>m[1]))];
 let registered='';
 html=html.replace(/(<aside class="detail-course-metrics"[^>]*>)([\s\S]*?)(<\/aside>)/,(all,open,body,end)=>{if(values.length===1){if(html.includes('class="detail-route-endpoints"'))body=body.replace(/<div class="detail-feature[^"]*"><span>등록 참고 거리<\/span>[\s\S]*?<\/div>/,part=>{registered=part;return '';});body=body.replace(/(<div class="detail-feature[^"]*"><span>GPX 제공 구간 측정 거리<\/span>[\s\S]*?<\/div>)/,'$1<div class="detail-feature"><span>공식 전체 안내 거리</span><strong>'+values[0]+'km</strong></div>');body=body.replace(/<p class="detail-caption">[\s\S]*?<\/p>/,'<p class="detail-caption">GPX 측정 거리는 제공된 좌표 구간의 길이이며, 공식 전체 안내 거리는 원문 안내값입니다. 차이의 원인은 이 자료만으로 확정할 수 없습니다. 시간·난이도는 등록 참고 정보이며 현장 통행 검증이 아닙니다.</p>');}return open+'<p class="detail-route-label">공식 GPX 제공 구간</p>'+body+end;});
 return html.replace(/(<section class="detail-section" id="detail-route">)([\s\S]*?)(<\/section>)/,(all,open,body,end)=>{let coordinates='';body=body.replace(/<dl class="detail-route-endpoints">[\s\S]*?<\/dl>/,dl=>{coordinates=dl;return '';});return open.replace('>',' data-route-clarity="1">')+body+(coordinates?'<details class="detail-route-technical"><summary>출발·도착 좌표 확인</summary>'+coordinates+registered+'</details>':'')+end;});
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const text=s=>String(s||'').replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g,c=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&nbsp;':' '}[c])).trim();

// These fragments come from our own generators. Keep raw nodes intact, notably
// licenses, inline disclosures, JSON-LD and source links. No DOM reserialization.
export function fragments(html){
 const out=[];let depth=0,start=0,last=0;
 const tokens=/<\/?([a-z][\w:-]*)\b[^>]*>|<!--[\s\S]*?-->/gi;
 const voids=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
 for(const m of html.matchAll(tokens)){
  if(!m[1])continue;const tag=m[1].toLowerCase(),close=m[0][1]==='/';
  if(depth===0&&!close){if(m.index>last&&html.slice(last,m.index).trim())out.push(html.slice(last,m.index));start=m.index;}
  if(!voids.has(tag)&&!m[0].endsWith('/>'))depth+=close?-1:1;
  if(depth===0){out.push(html.slice(start,m.index+m[0].length));last=m.index+m[0].length;}
 }
 if(html.slice(last).trim())out.push(html.slice(last));return out;
}
const inside=h=>h.slice(h.indexOf('>')+1,h.lastIndexOf('</'));
const rows=h=>[...String(h).matchAll(/<dt\b[^>]*>([\s\S]*?)<\/dt>\s*<dd\b[^>]*>([\s\S]*?)<\/dd>/g)].map(m=>({label:text(m[1]),value:text(m[2])}));
const unknown=v=>!v||/^(?:미확인|정보\s*없음|공개 연락처 미등록|등록된 .*없|-)\s*(?:[·.]|$)/.test(v);
const dl=(data,cls='detail-facts')=>'<dl class="'+cls+'">'+data.map(r=>'<div><dt>'+esc(r.label)+'</dt><dd>'+esc(r.value).replaceAll('\n','<br>')+'</dd></div>').join('')+'</dl>';
const section=(id,title,content)=>'<section class="detail-section" id="'+id+'"><h2>'+title+'</h2>'+content+'</section>';
export function addressHTML(value,name='',label=''){
 const a=Media.addressParts(value,name);
 return '<div class="detail-address-block"><p class="detail-address">'+(label?'<span>'+esc(label)+'</span><br>':'')+esc(a.display)+'</p>'+(a.detail?'<p class="detail-address-extra"><span>상세 위치 안내</span> '+esc(a.detail)+'</p>':'')+(a.original!==a.display?'<details class="detail-address-source"><summary>등록 위치 원문</summary><p>'+esc(a.original)+'</p></details>':'')+'</div>';
}
function structured(value){
 const data=Presentation.structure(value);
 if(data.kind==='schedules')return '<div class="detail-schedules">'+data.parts.map(p=>'<section><h3>'+esc(p.label)+'</h3><dl><div><dt>입실</dt><dd>'+esc(p.checkin)+'</dd></div><div><dt>퇴실</dt><dd>'+esc(p.checkout)+'</dd></div></dl></section>').join('')+'</div>';
 if(data.kind==='text')return '<p>'+esc(value).replaceAll('\n','<br>')+'</p>';
 if(data.kind==='sites')return '<div class="detail-site-rules">'+data.parts.map(p=>p.kind==='site'?'<div class="detail-site-row"><strong>'+esc(p.label)+'</strong><p>'+esc(p.body)+'</p></div>':'<p class="detail-rule-'+p.kind+'">'+esc(p.raw.trim())+'</p>').join('')+'</div>';
 return '<ul class="detail-rule-list">'+data.parts.filter(p=>p.raw.trim()).map(p=>'<li>'+esc(p.raw.trim().replace(/^\/\s*/,''))+'</li>').join('')+'</ul>';
}
const facilityList=row=>/구비시설|주요시설/.test(row.label)&&Presentation.facilityItems(row.value);
const facilityHTML=data=>'<ul class="detail-facility-list">'+data.items.map(item=>'<li>'+esc(item)+'</li>').join('')+'</ul>';
const guidance=data=>data.length?'<ul class="detail-guidance">'+data.map(r=>'<li><span>'+esc(r.label)+'</span> '+(facilityList(r)?facilityHTML(facilityList(r)):structured(r.value))+'</li>').join('')+'</ul>':'';
const feature=(row,style='')=>row?'<div class="detail-feature '+style+'"><span>'+esc(row.label)+'</span> '+(facilityList(row)?facilityHTML(facilityList(row)):Presentation.structure(row.value).kind==='text'?'<strong class="'+(row.value.length>70?'detail-feature-long':'')+'">'+esc(row.value).replaceAll('\n','<br>')+'</strong>':structured(row.value))+'</div>':'';
export function mapEntryAction(action){
 if(!/class="[^"]*\bplace-map\b/.test(action))return action;
 return action.replace(/href="(https:\/\/balzaguk\.com\/\?facility=[^"#]+)"/,'href="$1#map"');
}
function actionBar(toolbar,directions,call,address){
 // Keep floor and unit numbers, dropping only the catalogue category at the end.
 address=address.replace(/ · (?:식당카페|식당·카페|숙소|캠핑|공원관광|공원·관광|쇼핑)$/, '');
 const actions=[...toolbar.matchAll(/<(a|button)\b[^>]*>[\s\S]*?<\/\1>/g)].map(m=>m[0]);
 const primary=actions.filter(a=>/class="[^"]*place-map|data-place-save=/.test(a)),secondary=actions.filter(a=>!primary.includes(a));
 return '<div class="detail-toolbar"><div class="detail-actions-primary">'+primary.map(mapEntryAction).join('')+directions+call+'</div><details class="detail-actions-secondary"><summary>공유·다른 지도</summary><div>'+secondary.join('')+'<button type="button" class="detail-button" data-detail-share>공유</button>'+(address?'<button type="button" class="detail-button" data-copy-address="'+esc(address)+'">주소 복사</button>':'')+'</div></details></div>';
}
function petPresentation(kind,pet,visit,facilities,caution,missing,booking){
 const scope=pet.find(r=>/허용 구역/.test(r.label)),size=pet.find(r=>/견종·크기/.test(r.label)),rest=pet.filter(r=>r!==scope&&r!==size);
 const hours=visit.find(r=>r.label==='운영시간'),checkin=visit.find(r=>r.label==='입실 시간'),checkout=visit.find(r=>r.label==='퇴실 시간');
 const times=visit.filter(r=>r!==hours&&(kind!=='stay'||r!==checkin&&r!==checkout));
 const unconfirmed=missing.length?'<p class="detail-unconfirmed"><strong>방문 전 문의</strong> <span>'+esc(missing.join(' · '))+' 항목은 미확인입니다.</span></p>':'';
 let primary='',secondary='';
 if(kind==='stay'){
  primary=feature(size,'detail-feature-size')+feature(scope,'detail-feature-scope')+guidance(rest);
  secondary=(checkin||checkout?'<div class="detail-checkin">'+feature(checkin)+feature(checkout)+'</div>':'')+feature(hours,'detail-feature-hours')+guidance(times)+guidance(facilities);
 }else if(kind==='camping'){
  primary=feature(size,'detail-feature-access')+feature(scope,'detail-feature-scope')+guidance(rest);
  const site=facilities.find(r=>r.label==='캠핑장 유형'),main=facilities.find(r=>r.label==='주요시설');
  secondary=feature(site,'detail-feature-site')+feature(main,'detail-feature-facilities')+guidance(facilities.filter(r=>r!==site&&r!==main))+guidance(visit);
 }else if(kind==='park'){
  primary=feature(scope,'detail-feature-access')+feature(size,'detail-feature-scope')+guidance(rest.filter(r=>!/구비시설/.test(r.label)));
  secondary=feature(hours,'detail-feature-hours')+guidance(times)+guidance([...rest.filter(r=>/구비시설/.test(r.label)),...facilities]);
 }else{
  primary=feature(scope,'detail-feature-access')+feature(size,'detail-feature-scope')+guidance(rest);
  secondary=feature(hours,'detail-feature-hours')+guidance(times)+guidance(facilities);
 }
 return section('detail-conditions',config[kind].conditions,caution+primary+unconfirmed)+(secondary?section('detail-visit',config[kind].visit,secondary):'<aside class="detail-visit-empty" id="detail-visit"><strong>방문 정보 확인</strong><p>'+esc(kind==='park'?'운영시간·시설 자료는 미확인입니다. 방문 전에 관리기관의 안내를 확인해 주세요.':kind==='camping'?'운영시간·시설 자료는 미확인입니다. 예약 전에 캠핑장에 문의해 주세요.':kind==='stay'?'입퇴실·주차 자료는 미확인입니다. 예약 전에 숙소에 문의해 주세요.':'운영시간·주차 자료는 미확인입니다. 방문 전에 업소에 문의해 주세요.')+'</p></aside>');
}
function courseMetrics(nodes,route){
 const raw=text(nodes.join('')),parts=raw.split(/\s*·\s*/),data=[];
 if(route)data.push({label:route.proposed?'지도 보행 구간 거리':'GPX 제공 구간 측정 거리',value:routeDistance(route).toFixed(2)+'km'});
 for(const part of parts){let m;if((m=part.match(/^거리\s+(.+)/))&&!route?.proposed)data.push({label:route?'등록 참고 거리':'등록 거리 · 경로 미확인',value:m[1]});else if((m=part.match(/^((?:평지 예상|공식 안내) 시간)\s+(.+)/)))data.push({label:m[1]+' · 참고',value:m[2]});else if((m=part.match(/^난이도\s+(.+)/)))data.push({label:'등록 난이도',value:m[1]});}
 return '<aside class="detail-course-metrics" aria-label="산책코스 핵심 정보">'+data.map(r=>feature(r)).join('')+'<p class="detail-caption">'+(route?.proposed?'표시한 보행 구간의 좌표를 합산한 거리입니다. 시간과 난이도는 참고 정보입니다.':route?'측정 거리는 제공된 GPX 구간의 좌표를 합산한 값입니다. 예상 시간·난이도는 등록 참고 정보이며 현장 통행 검증이 아닙니다.':'거리·예상 시간·난이도는 등록 참고 정보입니다. 경로 전체나 실제 통행 가능 여부를 검증한 값이 아닙니다.')+'</p></aside>';
}
export function routeDistance(route){
 const rad=n=>n*Math.PI/180;let km=0;
 for(const part of route.parts)for(let i=1;i<part.length;i++){const a=part[i-1],b=part[i],h=Math.sin(rad(b[0]-a[0])/2)**2+Math.cos(rad(a[0]))*Math.cos(rad(b[0]))*Math.sin(rad(b[1]-a[1])/2)**2;km+=6371.0088*2*Math.asin(Math.min(1,Math.sqrt(h)));}
 return km;
}

// Professional records have no reusable photographs or verified opening hours.
// Keep their concise public register, rather than repeating a tourism template
// and the same disclaimer several times across 17,000+ business pages.
function professionalDetail(html,article){
 const nodes=fragments(article[1]),find=re=>nodes.find(n=>re.test(n))||'';
 const kicker=find(/class="care-kicker"/),originalH1=find(/^<h1/),name=text(originalH1);
 const heading=/^[-.\s]*$/.test(name)?'<h1>업소명 미확인 <small>등록명: '+esc(name)+'</small></h1>':originalH1;
 const facts=find(/class="care-facts"/),address=rows(facts).find(r=>r.label==='주소')?.value||'';
 const back=find(/class="care-back"/).replace('class="care-back"','class="care-back" data-detail-back');
 const visit=find(/class="care-visit"/).replace('class="care-visit"','class="detail-section" id="detail-visit"');
 let actions=find(/class="care-actions"/).replace('class="care-actions"','class="detail-toolbar detail-contact-actions"');
 const phone=rows(facts).find(r=>r.label==='연락처')?.value||'';
 if(/^\+?[0-9()\s-]{8,30}$/.test(phone))actions=actions.replace(/(<a class="care-primary"[^>]*>)[\s\S]*?(<\/a>)/,'$1<span>전화로 문의하기</span><strong>'+esc(phone)+'<\/strong>$2');
 actions=actions.replace('</div>','<button type="button" class="detail-button" data-detail-share>공유</button>'+(address?'<button type="button" class="detail-button" data-copy-address="'+esc(address)+'">주소 복사</button>':'')+'</div>');
 const note=find(/class="care-note"/),sources=find(/class="care-sources"/),state=find(/class="care-state"/);
 const trust=trustHTML(trustLabels('professional',[],{links:[...sources.matchAll(/href="([^"]+)"/g)].map(m=>text(m[1])),dates:text(sources).match(/\d{4}-\d{2}-\d{2}/g)||[]}));
 const next=back+'<header class="detail-heading" data-detail-experience="quality11">'+kicker+heading+trust+'</header>'+actions+'<p class="detail-action-status" data-detail-status role="status" aria-live="polite"></p><div class="detail-content">'+section('detail-conditions','위치와 공개 등록 정보',facts+state+note)+visit+section('detail-sources','자료 출처',sources)+'</div>';
 html=html.replace(article[0],'<article class="detail-article" data-detail-template="editorial-v3" data-detail-kind="professional">'+next+'</article>');
 return html.replace('<body>','<body class="editorial-detail">').replace('</head>','<link rel="stylesheet" href="/detail-editorial.css?v='+DETAIL_VERSION+'"></head>').replace('</body>','<script defer src="/detail-editorial.js?v='+DETAIL_SCRIPT_VERSION+'"></script></body>');
}
const config={
 dining:{label:'식당·카페',conditions:'함께 머무를 수 있는 곳',visit:'이용 시간과 방문 정보',missing:['체중·견종 기준','허용 구역','목줄·이동장 조건']},
 stay:{label:'반려견 동반 숙소',conditions:'반려견과 숙박하기',visit:'체크인과 예약 준비',missing:['허용 객실·공용 공간','동반 마릿수','추가요금']},
 camping:{label:'반려견 동반 캠핑',conditions:'반려견과 캠핑하기',visit:'운영과 캠핑 준비',missing:['허용 사이트·숙박 시설','동반 마릿수','추가요금']},
 park:{label:'공원·관광지',conditions:'입장 구역과 이용 수칙',visit:'운영과 공원 시설',missing:['출입 가능 구역','목줄·입마개 기준']},
 retail:{label:'반려견 동반 쇼핑',conditions:'출입과 이용 조건',visit:'운영시간과 매장 정보',missing:['세부 출입 조건']},
 amenity:{label:'반려생활 편의시설',conditions:'사용·수거 안내',visit:'이용 위치',missing:[]},
 place:{label:'반려생활 장소',conditions:'반려견 동반 안내',visit:'방문 정보',missing:['세부 출입 조건']},
 course:{label:'산책코스',conditions:'코스와 산책 준비',visit:'출발 전 확인',missing:[]},
 professional:{label:'반려동물 전문업소',conditions:'공개 등록 정보',visit:'문의와 방문 준비',missing:[]}
};

export function essentialFacts(kind,pet,visit,facilities,{caution=false}={}){
 const rules=Presentation.cardSummary(pet,{kind,caution});if(caution)return rules;
 const precise=petHighlights(pet,{kind});
 const operations=Presentation.cardSummary([...visit,...facilities],{kind:'professional'});
 const preferred=[...precise,...rules.filter(r=>!precise.some(p=>p.value===r.value))].sort((a,b)=>{
  const rank=r=>kind==='stay'?(/견종|체중|크기/.test(r.label)?0:1):/허용 구역|사이트/.test(r.label)?0:1;
  return rank(a)-rank(b);
 });
 const longRule=pet.find(r=>String(r.value).length>54&&!Presentation.unknown(r.value)&&!/^(?:고캠핑 공식 안내:|공식 관광 소개의|공식 허용 조건 기준)/.test(r.value));
 const critical=rules.find(r=>r.derived==='full-rule'||r.derived==='sites')||(longRule?{label:'추가 동반 수칙',value:'상세 확인',source:longRule.source||longRule.value,derived:'full-rule'}:null);
 const selected=critical?[preferred.find(r=>r!==critical),critical].filter(Boolean):preferred.slice(0,2);
 const time=operations.find(r=>/운영시간|입실|이용 시간/.test(r.label)),useful=time||operations[0];
 if(useful)selected.push(useful);else for(const r of preferred)if(!selected.includes(r))selected.push(r);
 return [...new Map(selected.map(r=>[r.label+'\n'+r.value,r])).values()].slice(0,3);
}

// Tourism prose may arrive in an upstream field named etcAcmpyInfo. Split by
// complete sentences, never reinterpret menu/nearby sightseeing as access rules.
export function separateProse(value){
 const sentences=String(value).split(/(?<=[.!?])\s+|\n+/);
 const rules=[],intro=[];
 for(const sentence of sentences){const s=sentence.trim();if(!s)continue;(/반려|동반|애완|애견|강아지|입장|출입|목줄|이동장|켄넬|케이지|리드줄|입마개|견종|체중|예방접종|배설|배변|마릿수|대형견|소형견|중형견|도사견|로트와일러|핏불|맹견|\d\s*(?:kg|㎏)|불가|금지|제한|필수/i.test(s)?rules:intro).push(s);}
 return {rules:rules.join(' '),intro:intro.join(' ')};
}

function photoCredit(credit){
 credit=credit.replace(/^\s*<details[^>]*>\s*<summary[^>]*>[\s\S]*?<\/summary>\s*<div>([\s\S]*)<\/div>\s*<\/details>\s*$/,'$1');
 const previousCredit=credit.match(/<details class="detail-photo-credit"><summary[^>]*>[\s\S]*?<\/summary><div>([\s\S]*)<\/div><\/details>/);return previousCredit?previousCredit[1]:credit;
}
function photoFigure(image,credit,index,{reference=true}={}){
 image=image.replace(/src="([^"]+)"/,(_,src)=>'src="'+esc(detailPhotoURL(text(src)))+'"');
 image=image.replace(/\sstyle="[^"]*"/g,'').replace(/loading="(?:eager|lazy)"/,'loading="'+(index?'lazy':'eager')+'"');
 if(!index&&!image.includes('fetchpriority='))image=image.replace('<img ','<img fetchpriority="high" ');
 const links=[...credit.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)].slice(0,2).map((m,i)=>i===0?m[0].replace(/\(\s*관광정보 제공기관\s*\)/g,'').replace(/\s*·\s*촬영자 미표기/g,'').replace(/\s*·\s*(?:사진 원문|원본)(?=<\/a>)/g,''):m[0]).join(' · ');
 return '<figure class="detail-slide" id="detail-photo-'+(index+1)+'">'+image+'<figcaption><div class="detail-credit-line">'+links+'</div>'+(reference?'<a class="detail-credit-reference" href="#detail-gallery-sources">사진 '+(index+1)+' · 전체 이용 안내</a>':'')+'</figcaption></figure>';
}
export function gallery(nodes,kind){
 const photos=[];
 for(const n of nodes){
  if(/^<figure/.test(n)){const img=n.match(/<img\b[^>]*>/)?.[0],credit=n.match(/<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/)?.[1];if(img)photos.push({img,credit:credit||''});}
  if(/class="place-photo-gallery"/.test(n))for(const m of n.matchAll(/<div>\s*(<img\b[^>]*>)\s*<p>([\s\S]*?)<\/p>\s*<\/div>/g))photos.push({img:m[1],credit:m[2]});
 }
 if(!photos.length)return '<p class="detail-photo-empty">확인된 재사용 가능 사진이 아직 없습니다. 아래의 장소 정보로 방문을 준비해 주세요.</p>';
 const credits=new Map();photos.forEach((p,i)=>{p.credit=Media.photoContext(photoCredit(p.credit),kind);const key=p.credit.replace(/\r\n/g,'\n');if(!credits.has(key))credits.set(key,{credit:p.credit,images:[]});credits.get(key).images.push(i+1);});
 const warning='촬영 당시 제공 사진으로 현재 모습·동반 허용 구역을 보장하지 않습니다.';
 const repeated=[...credits.values()].filter(c=>c.credit.includes(warning));
 if(repeated.length>1)for(const c of repeated)c.credit=c.credit.replaceAll('<br>'+warning,'').replaceAll(warning,'');
 const attribution='<details class="detail-gallery-sources" id="detail-gallery-sources"><summary>사진 출처·촬영·이용 안내 · '+photos.length+'장</summary><div>'+(repeated.length>1?'<p class="detail-caption">'+warning+'</p>':'')+[...credits.values()].map(c=>'<section><h3>사진 '+c.images.join(', ')+'</h3>'+c.credit+'</section>').join('')+'</div></details>';
 return '<section class="detail-gallery" aria-label="장소 사진"><div class="detail-gallery-track" tabindex="0" aria-label="사진을 좌우로 넘겨 보세요">'+photos.map((p,i)=>photoFigure(p.img,p.credit,i,{reference:photos.length>1})).join('')+'</div>'+(photos.length>1?'<div class="detail-gallery-controls"><span data-gallery-position aria-live="polite">1 / '+photos.length+'</span><div><button type="button" data-gallery-step="-1" aria-label="이전 사진" disabled>←</button><button type="button" data-gallery-step="1" aria-label="다음 사진">→</button></div></div>':'')+attribution+'</section>';
}

let routeRecords;
function routes(){if(!routeRecords){const s=readFileSync(new URL('../course-routes.js',import.meta.url),'utf8'),a=s.indexOf('const routes=')+13,b=s.indexOf(';',a);routeRecords=JSON.parse(s.slice(a,b));}return routeRecords;}
let proposalRecords;
function proposalRecord(id){
 if(!proposalRecords){
  const source=readFileSync(new URL('../course-expansion-20261017.js',import.meta.url),'utf8');
  proposalRecords=JSON.parse(source.match(/const records=(\{[^\n]*\});/)[1]);
 }
 return routes()[id]||proposalRecords[id];
}
function proposedRoute(id,html){
 const record=proposalRecord(id);
 if(!record?.proposed||!record.source)return false;
 return [...html.matchAll(/href="([^"]+)"/g)].some(match=>text(match[1])===record.source);
}
export function verifiedRoute(id,html){
 return verifiedGpx(id,source=>[...html.matchAll(/href="([^"]+)"/g)].some(m=>text(m[1])===source));
}
function verifiedGpx(id,matchesSource){
 const r=routes()[id];if(!r||r.proposed||r.geometryProvider!=='두루누비 공식 GPX'||!r.geometryURL)return null;
 if(!r.source||!matchesSource(r.source))return null;
 const parts=r.parts||[r.path];if(!parts.length||parts.some(p=>!Array.isArray(p)||p.length<2||p.length>50000||p.some(v=>!Array.isArray(v)||v.length!==2||!Number.isFinite(v[0])||!Number.isFinite(v[1])||v[0]<32||v[0]>40||v[1]<123||v[1]>133)))return null;
 return {parts,source:r.geometryURL,provider:r.geometryProvider,segment:r.segment?.parent||null};
}
// The same source used to emit the detail link, including first-time builds.
export function courseRouteLabel(item){
 const source=CourseInfo.sourceURL(item.description);
 const gpx=verifiedGpx(item.id,expected=>source===expected);
 if(gpx)return gpx.segment?'공식 GPX 선택 구간':'공식 GPX';
 const proposal=proposalRecord(item.id);
 return source&&proposal?.proposed&&proposal.source===source?'제안 경로':'위치 안내';
}

function pedestrianRoute(id,html){
 const record=proposalRecord(id);
 if(!record?.pedestrianReview||!proposedRoute(id,html)||!/^https:\/\/www\.openstreetmap\.org\/way\/\d+$/.test(record.geometryURL))return null;
 const path=record.path;
 if(!Array.isArray(path)||path.length<2||path.length>500||path.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||p[0]<32||p[0]>40||p[1]<123||p[1]>133))return null;
 return {parts:[path],source:record.geometryURL,provider:record.geometryProvider,proposed:true};
}

function courseSection(id,html,link){
 const reviewed=pedestrianRoute(id,html);
 if(reviewed){
  const data=JSON.stringify(reviewed).replaceAll('<','\\u003c');
  return section('detail-route','공개 보행로 기반 제안 경로','<p class="detail-verification">점선은 공개 지도에서 확인한 보행 구간입니다. 당일 출입과 통제는 현장 안내를 확인해 주세요.</p><div class="detail-route-map" data-route-map data-pedestrian-review="1"><button class="detail-button" type="button" data-route-load>경로 지도 불러오기</button><p data-route-status role="status">필요할 때 지도를 불러옵니다.</p></div><script type="application/json" id="detail-route-data">'+data+'</script><p class="detail-caption"><a href="'+esc(reviewed.source)+'" target="_blank" rel="noopener noreferrer">보행로 원본 ↗</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap 기여자 · ODbL 1.0</a></p>');
 }
 const r=verifiedRoute(id,html),proposed=proposedRoute(id,html);
 return section('detail-route',r?'공식 GPX'+(r.segment?' 선택 구간':' 경로'):(proposed?'제안 경로 안내':'산책 위치 안내'),r?'<p class="detail-verification">'+(r.segment?esc(r.segment)+'의 일부 구간입니다. ':'')+'공식 GPX 자료 기준 · 현장 답사 확인과 다릅니다.</p>'+dl([{label:'GPX 출발 좌표',value:r.parts[0][0].map(n=>n.toFixed(5)).join(', ')},{label:'GPX 도착 좌표',value:r.parts.at(-1).at(-1).map(n=>n.toFixed(5)).join(', ')}],'detail-route-endpoints')+'<div class="detail-route-map" data-route-map><button class="detail-button" type="button" data-route-load>경로 지도 불러오기</button><p data-route-status role="status">필요할 때 지도를 불러옵니다.</p></div><script type="application/json" id="detail-route-data">'+JSON.stringify(r).replaceAll('<','\\u003c')+'</script><p class="detail-caption"><a href="'+esc(r.source)+'" target="_blank" rel="noopener noreferrer">'+esc(r.provider)+' 원문 ↗</a> · 출발 S / 도착 E. 단절된 구간은 연결하지 않습니다.</p>':'<p class="detail-caution"><strong>정확한 경로 미확인</strong><br>'+(proposed?'등록된 제안 동선입니다.':'장소의 등록 위치 안내입니다.')+' 실제 걸을 수 있는 검증 경로로 표시하지 않습니다. 출입구·통제 구역은 운영기관에 확인해 주세요.</p><a class="detail-text-link" href="'+esc(link)+'">발자국 지도에서 등록 위치 확인 ↗</a>');
}

export function buildRelatedIndex(pages){
 const out=new Map();
 for(const [url,html] of pages){
  const canonical=html.match(/rel="canonical" href="https:\/\/balzaguk.com([^"?#]+)"/)?.[1];
  if(canonical!==url)continue;
  // Only the owning article may supply a title. Never inherit a related photo.
  const article=html.match(/<article\b[^>]*>([\s\S]*?)<\/article>/)?.[1]||'';
  const name=text(article.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1]);
  if(name)out.set(url,{url,name,category:'장소·산책 안내',area:'',address:'',photo:null,credit:'',facts:[],intro:'위치와 이용 안내를 살펴보세요.'});
 }
 return out;
}
let sharedRelatedIndex;
export function setRelatedIndex(pages,groups=[]){
 sharedRelatedIndex=buildRelatedIndex(pages);
 for(const group of groups)for(const item of group.items){
  if(group.type.table==='courses')setCourseStatus(item,courseRouteLabel(item));
  const record=cardRecord(item,group.type);
  if(group.type.table==='facilities'){
   const known=Conditions.get(item).some(hasSpecificPetCondition);
   record.connectionNote=record.facts.some(r=>r.label==='체중 기준 상충')?'예약 전 체중 기준 재확인':curationEvidence(item).eligible?'사진·구체 조건 자료 있음':known?'일부 동반 조건 자료 있음':'세부 동반 조건 미확인';
  }
  sharedRelatedIndex.set(record.url,record);
 }
}
export function relatedCards(html,index){
 if(!index)return html;
 // Balance sections and lists before replacing nodes; source links inside a
 // figure must never be treated as the recommended destination or its name.
 const main=html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/);if(!main)return html;
 const next=fragments(main[1]).map(node=>{
  if(!/^<section class="card"/.test(node))return node;
  const children=fragments(inside(node)),heading=children.find(n=>/^<h2/.test(n))||'';
  if(/같은 지역에서 함께 보기|비슷한 장소 함께 보기/.test(heading))return '<details class="detail-region-links"><summary>다른 장소도 둘러보기</summary><p>지역·분류별 탐색 링크입니다. 가까운 추천 목록은 아닙니다.</p>'+node+'</details>';
  if(!/함께 보기|주변|근처|3km 이내|다른 장소 탐색/.test(text(heading)))return node;
  const companions=/3km 이내 애견동반 장소/.test(text(heading));
  const basis=companions?'<p class="detail-connection-basis">출발·등록 좌표 기준 직선 거리이며 실제 도보 거리·이동시간이나 코스 전체 경로가 아닙니다. 같은 시·군·구 → 사진·구체 조건 자료 → 거리 순으로 표시합니다. 인접 행정구역이 포함될 수 있으니 실제 출입구·동반 조건은 방문 전에 확인하세요.</p>':'';
  return node.slice(0,node.indexOf('>')+1).replace('class="card"','class="card detail-related" data-related-template="premium5"'+(companions?' id="detail-companions"':''))+children.map(child=>{
   if(companions&&/^<p\b/.test(child))return basis;
   if(!/^<ul\b/.test(child))return child;
   return '<ul class="premium-card-grid">'+fragments(inside(child)).map(li=>{
    const destination=[...li.matchAll(/<a\b[^>]*href="([^"#]+)"/g)].map(m=>m[1].replace(/^https:\/\/balzaguk.com/,'' )).find(url=>index?.has(url));
    const record=index?.get(destination);if(!record)return '';
    const distance=text(li).match(/직선(?:\s*거리)?\s*[\d.]+\s*(?:km|m)/i)?.[0]||'';
    return renderPlaceCard(record,{related:true,context:[distance,record.connectionNote].filter(Boolean).join(' · ')});
   }).join('')+'</ul>';
  }).join('')+'</section>';
 }).join('');
 return html.replace(main[0],main[0].replace(main[1],next));
}

export function editorialDetail(html,{relatedIndex=sharedRelatedIndex}={}){
 if(html.includes('data-detail-template="editorial-v3"')||html.includes('data-detail-template="editorial-v2"'))return cardReliability(detailReliability(routeAssets(html)));
 const canonical=html.match(/rel="canonical" href="https:\/\/balzaguk.com([^"?]+)"/)?.[1];
 const match=canonical?.match(/^\/(places|courses|bins|pet-care\/places)\/([^/]+)\/$/);if(!match)return html;
 const professional=match[1]==='pet-care/places';if(!professional&&!html.includes('<article class="card">'))return html;
 const category=text(html.match(/<p class="meta">([\s\S]*?)<\/p>/)?.[1]);
 const kind=professional?'professional':match[1]==='courses'?'course':match[1]==='bins'?'amenity':/숙소/.test(category)?'stay':/캠핑/.test(category)?'camping':/식당|카페/.test(category)?'dining':/공원|관광/.test(category)?'park':/쇼핑|용품/.test(category)?'retail':'place',cfg=config[kind];
 const article=html.match(/<article class="(?:card|care-detail)">([\s\S]*?)<\/article>/);if(!article)return html;
 if(professional)return professionalDetail(html,article);
 let nodes=fragments(article[1]),used=new Set();const take=predicate=>{const found=[];nodes.forEach((n,i)=>{if(!used.has(i)&&predicate(n)){found.push(n);used.add(i);}});return found;};
 const originalH1=take(n=>/^<h1\b/.test(n)).join(''),name=text(originalH1),h1=/^[-.\s]*$/.test(name)?'<h1>업소명 미확인</h1>':originalH1;
 const firstMeta=nodes.find(n=>/^<p class="(?:meta|care-kicker)"/.test(n));
 take(n=>/^<div class="icon"/.test(n)||n===firstMeta);
 const photoNodes=take(n=>/^<figure|class="place-photo-gallery"|class="place-photo-missing"/.test(n));
 const actionNodes=take(n=>/class="place-actions"|class="care-actions"/.test(n));
 const stateNodes=take(n=>/class="place-save-(?:note|status)"/.test(n));
 const booking=take(n=>/aria-label="트립닷컴 제휴 예약"/.test(n));
 const location=take(n=>/^<p><strong>(?:위치·분류|공원 대표 주소|출발 지점 주소|대표 위치 주소)/.test(n));
 const condition=take(n=>/^<section aria-label="반려견 동반 조건"/.test(n))[0]||'';
 const visit=take(n=>/class="place-visit-info"/.test(n))[0]||'';
 const comfort=take(n=>/class="comfort-detail"/.test(n));
 const critical=take(n=>/^<p/.test(n)&&/반려견 동반 확인 필요/.test(n));
 const careFacts=take(n=>/class="care-facts"/.test(n)).join('');
 const binFacts=kind==='amenity'?take(n=>/^<section class="note"/.test(n)).join(''):'';
 const careBack=take(n=>/class="care-back"/.test(n)).join('');
 const moreSources=take(n=>/class="place-(?:cultural-info|official-listing|official-notes)"/.test(n));
 take(n=>/^<h2>전체 이용 안내/.test(n));
 const rawDescription=take((n)=>/^<p>/.test(n)&&!/<a |<strong>/.test(n));
 take(n=>/id="share-detail"|id="share-status"/.test(n));
 const intro=[],pet=[],facilities=[],unknownLabels=[],extractedVisit=[];
 for(const row of Presentation.fields(rows(condition))){
  if(unknown(row.value)){unknownLabels.push(row.label);continue;}
  if(registryIntroduction(row.value)){intro.push(row.value);unknownLabels.push('세부 출입 조건');continue;}
  if(/^(?:운영시간|주소|문의처|주차)$/.test(row.label)){extractedVisit.push(row);continue;}
  if(row.label==='등록 안내'){intro.push(row.value);continue;}
  if(/세부 출입|反려동물 이용|반려동물 이용/.test(row.label)){
   const parts=separateProse(row.value);if(parts.intro)intro.push(parts.intro);if(parts.rules)pet.push({...row,value:parts.rules});
  }else if(/시설|운영기간|운영일|예약방법|유형|대여|안전/.test(row.label))facilities.push(row);else pet.push(row);
 }
 const visiting=Presentation.visitRows([...rows(visit),...extractedVisit].filter(r=>!unknown(r.value))).filter((r,i,all)=>all.findIndex(x=>x.label===r.label&&x.value===r.value)===i),contact=pet.find(r=>/문의/.test(r.label));
 const petRows=pet.filter(r=>!/문의/.test(r.label));if(contact&&!visiting.some(r=>/문의|연락/.test(r.label)))visiting.unshift(contact);
 // Unavailable optional fields share one concise notice. No invented policies.
 const concepts={"세부 출입 조건":/쇼핑 공간|실내|실외|야외|테라스|객실|입장 제한|출입 제한/,'체중·견종 기준':/견종|크기|체중/,'허용 구역':/허용 구역|허용구역|입장 가능|출입 가능|동반가능/,'목줄·이동장 조건':/준비물|목줄|이동장|리드줄/,'허용 객실·공용 공간':/객실|공용/,'허용 사이트·숙박 시설':/사이트|숙박/,'동반 마릿수':/마릿수|마리/,'추가요금':/요금|비용/,'출입 가능 구역':/구역/,'목줄·입마개 기준':/목줄|입마개/};
 const sizeUnknown=unknownLabels.some(label=>/견종|크기/.test(label));
 const knownText=petRows.map(r=>r.value).join(' ');
 // A specific weight in the original access rule must not be labelled unknown
 // merely because the independent breed/size column was left empty.
 const weightLimit=/\d\s*(?:kg|㎏|킬로그램)\s*(?:이하|미만|이상|초과)/i.test(knownText);
 const sizeLabel=weightLimit?'견종 제한':'견종·체중 기준';
 const missing=[...new Set([...unknownLabels,...cfg.missing.filter(label=>!petRows.some(r=>(concepts[label]||/a^/).test(r.label+' '+r.value)))].map(label=>/견종|크기/.test(label)?sizeLabel:/체중/.test(label)?(sizeUnknown?sizeLabel:'세부 체중 기준'):/준비물|목줄·이동장/.test(label)?(/목줄|리드줄|이동장/.test(knownText)?'추가 준비물 기준':'목줄·이동장 조건'):label==='실내·객실 출입'?(/입장|출입|객실|민박/.test(knownText)?'세부 출입 기준':kind==='stay'?'허용 객실·공용 공간':label):label).filter(label=>kind!=='park'||label!=='실내·객실 출입'))];
 const conditionExtras=condition?fragments(inside(condition)).filter(n=>!/^<h3|^<dl/.test(n)):[];
 const cautions=conditionExtras.filter(n=>/role="note"/.test(n));
 const sources=conditionExtras.filter(n=>!cautions.includes(n));
 const provenance=visit?fragments(inside(visit)).filter(n=>!/^<summary|^<dl/.test(n)):[];
 const geo=(()=>{for(const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)){try{let a=JSON.parse(m[1]);const items=Array.isArray(a)?a:a['@graph']||[a];const p=items.find(v=>v.geo);if(p)return p.geo;}catch{}}return null;})();
 const address=text(location[0]?.replace(/^<p><strong>[\s\S]*?<\/strong><br>/,'').replace(/<\/p>$/,''))||rows(careFacts).find(r=>r.label==='주소')?.value||'';
 const reviewed=match[1]==='places'&&!cautions.length?reviewedDetailFacts(match[2],name,address,text(rawDescription.join('')),petRows,condition):null;
 const [street,group]=address.split(' · ');
 const landing=reviewed&&landingReview({id:match[2],name,address:street,category:group?.replace('·',''),description:text(rawDescription.join(''))});
 if(landing){
  const source=landing.restricted?'스타필드 코엑스몰 공식 FAQ':'한국관광공사 장소 안내';
  sources.unshift('<p><a href="'+esc(landing.url)+'" target="_blank" rel="noopener noreferrer">'+source+' ↗</a> · 자료 확인 '+landing.checked+'</p>');
  // Keep the complete prior registration and fields in the original-source disclosures.
  petRows.splice(0,petRows.length,...reviewed);
  if(landing.restricted){
   cautions.push('<p role="note"><strong>코엑스몰은 반려동물 동반 출입을 원칙적으로 금지합니다.</strong> 이전 관광 자료와 안내가 달라 운영사 FAQ를 우선했습니다. 동반 보행은 불가하니 방문 전 예외 적용 여부를 문의하세요.</p>');
   missing.splice(0,missing.length);
  }
  const description=name+' · '+street+' · '+reviewed.map(r=>r.value).join(' · ');
  html=html.replace(/<head>[\s\S]*?<\/head>/,head=>{
   const previous=head.match(/<meta name="description" content="([^"]+)"/)?.[1];
   if(previous)head=head.replaceAll(previous,esc(description));
   if(landing.restricted)head=head.replaceAll('스타필드 코엑스몰 | 서울 애견동반 쇼핑·체험','스타필드 코엑스몰 | 반려동물 출입 제한과 예외');
   return head;
  });
 }
 if(reviewed?.some(r=>r.label==='체중 기준 상충')){
  cautions.push('<p role="note"><strong>체중 기준이 서로 다릅니다.</strong> 등록 자료에 10kg 미만과 12kg 미만이 함께 적혀 있습니다. 예약 전 숙소에 적용 기준을 확인해 주세요.</p>');
 }
 const mapLink=actionNodes.join('').match(/href="([^"]+)"/)?.[1]||('https://balzaguk.com/#map'+(kind==='course'?'&course='+encodeURIComponent(match[2]):''));
 const directions=geo&&Number.isFinite(Number(geo.latitude))&&Number.isFinite(Number(geo.longitude))?'<a class="detail-button detail-directions" href="https://map.kakao.com/link/to/'+encodeURIComponent(name)+','+Number(geo.latitude)+','+Number(geo.longitude)+'" target="_blank" rel="noopener noreferrer">길찾기 ↗</a>':'';
 const phone=visiting.find(r=>/문의|연락|전화/.test(r.label))?.value.match(/(?:\+82[-\s]?)?0?\d{1,3}[-\s]\d{3,4}[-\s]\d{4}/)?.[0];
 const call=phone&&!professional?'<a class="detail-button" href="tel:'+phone.replace(/[^0-9+]/g,'')+'">전화 문의</a>':'';
 const toolbar=actionNodes.length?actionNodes.join(''):'<div class="place-actions"><a class="place-action place-map" href="'+esc(mapLink)+'">발자국 지도에서 보기 ↗</a></div>';
 let content='',routeHero='';
 if(professional){
  const vet=/동물병원/.test(text(firstMeta));
  content=section('detail-conditions',cfg.conditions,careFacts)+section('detail-visit',cfg.visit,'<p>'+(vet?'진료 대상·제공 서비스·예약 가능 여부와 운영시간은 업소에 직접 확인해 주세요. 공공 인허가 등록은 당일 영업이나 응급진료를 보장하지 않습니다.':'제공 서비스·예약·이용 조건과 운영시간은 업소에 직접 확인해 주세요. 공공 인허가 등록은 당일 영업을 보장하지 않습니다.')+'</p>');
 }else if(kind==='amenity'){
  content=section('detail-conditions',cfg.conditions,binFacts)+section('detail-visit',cfg.visit,location.join('')+'<p>설치 자료의 좌표입니다. 실제 입구·시설 작동·수거 상태는 현장에서 확인해 주세요.</p>');
 }else if(kind==='course'){
  const metrics=nodes.filter((n,i)=>!used.has(i)&&/^<p class="meta"/.test(n));
  routeHero='<div class="detail-course-hero">'+courseSection(match[2],html,text(mapLink))+courseMetrics(metrics,verifiedRoute(match[2],html)||pedestrianRoute(match[2],html))+'</div>';
  content=section('detail-conditions','걸음에 맞는 길인지 살펴보세요',comfort.join(''));
 }else{
  content=petPresentation(kind,petRows,visiting,facilities,cautions.join(''),missing,booking.join(''));
 }
 const description=rawDescription.join('');
 const distinctIntro=intro.filter(s=>s!==address.split(' · ')[0]);
 const editedDescription=kind==='course'?description.replaceAll('선택한 구간를','선택한 구간을'):description;
 const editorialIntro=kind==='course'&&description?section('detail-about','코스 소개',editedDescription):distinctIntro.length?section('detail-about',kind==='dining'?'이 공간의 이야기':'장소 소개',distinctIntro.map(s=>'<p>'+esc(s)+'</p>').join('')):'';
 const original=description&&(kind!=='course'||editedDescription!==description)?'<details class="detail-original"><summary>등록 안내 원문</summary><div>'+description+'</div></details>':'';
 const remaining=nodes.filter((n,i)=>!used.has(i)&&!/^<p class="meta"/.test(n)).join('');
 let sourceNotes=sources.join('')+provenance.join('')+remaining+(condition||visit?'<details class="detail-raw-fields"><summary>동반·운영 항목 원문</summary><div>'+condition+visit+'</div></details>':'');
 const uniqueLinks=new Map();for(const m of sourceNotes.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/g))if(!uniqueLinks.has(m[1]))uniqueLinks.set(m[1],m[0]);
 const dates=[...new Set(text(sourceNotes).match(/\d{4}-\d{2}-\d{2}/g)||[])];
 const dateRows=[['동반 자료',sources.join('')],['운영·방문 자료',provenance.join('')],['등록·공식 안내',remaining]].map(([label,raw])=>({label,value:[...new Set(text(raw).match(/\d{4}-\d{2}-\d{2}/g)||[])].join(' · ')})).filter(r=>r.value);
 const trust=trustHTML(trustLabels(kind,petRows,{links:[...uniqueLinks.keys()],dates:dateRows.flatMap(r=>r.value.split(' · ')),historical:sourceNotes.includes('과거에 작성된 참고 자료'),conflict:cautions.length>0}));
 const placeNotes=!professional&&kind!=='course'&&kind!=='amenity';
 if(placeNotes)sourceNotes=compactPlaceNotes(sourceNotes,uniqueLinks);
 const sourceSection=section('detail-sources','자료와 방문 전 확인',dl(dateRows,'detail-proof-dates')+'<p class="detail-caption">자료에 표시된 검토·조회 날짜입니다. 현장 방문이나 운영정책 갱신 확인을 뜻하지 않습니다. 당일 출입·예약·요금은 방문 전에 확인해 주세요.</p><div class="detail-source-links">'+[...uniqueLinks.values()].join(' ')+'</div>'+moreSources.join('')+original+'<details class="detail-source-notes"><summary>출처별 확인 기록과 주의사항</summary><div>'+sourceNotes+'</div></details>');
 const links=professional?careBack:'<a class="detail-back" data-detail-back href="'+(kind==='course'?'/discover.html?kind=courses#find-place':'/discover.html?kind=facilities#find-place')+'">← 목록으로</a>';
 const tabs='<nav class="detail-sections" aria-label="상세 정보 바로가기">'+(kind==='course'?'<a href="#detail-route">산책 경로</a>':'')+'<a href="#detail-conditions">'+(kind==='course'?'코스 정보':professional?'등록 정보':'동반 조건')+'</a>'+(kind==='course'?'':'<a href="#detail-visit">방문 준비</a>')+(kind==='course'&&relatedIndex&&html.includes('3km 이내 애견동반 장소')?'<a href="#detail-companions">함께 갈 장소</a>':'')+'<a href="#detail-sources">출처·주의사항</a></nav>';
 const addressLabel=kind==='course'?text(location[0]?.match(/<strong>([\s\S]*?)<\/strong>/)?.[1]):'';
 const essentialData=reviewed||essentialFacts(kind,petRows,visiting,facilities,{caution:cautions.length>0});
 const essentials=!['course','amenity'].includes(kind)?'<div class="detail-essentials" aria-label="핵심 방문 정보">'+essentialData.map(r=>'<p><span>'+esc(r.label)+'</span><strong>'+esc(r.value)+'</strong></p>').join('')+'<a href="#detail-conditions">'+(kind==='camping'?'사이트·동반 조건 전체 보기':'동반 조건 전체 보기')+' ↓</a></div>':'';
 const photo=gallery(photoNodes,kind),hasPhoto=photoNodes.some(n=>/<img\b/.test(n));
 const summary=essentials||(!['course','amenity'].includes(kind)?'<p class="detail-caption">등록된 동반 조건은 아래 안내에서 확인해 주세요.</p>':'');
 const prepare=kind==='course'?'<a class="detail-button detail-walk-entry" href="/?ref=walk&amp;course='+encodeURIComponent(match[2])+'&amp;prepare=walk#walk">이 코스로 산책 준비하기 →</a><p class="detail-caption">출발점과 방문 전 확인 사항을 살펴보세요.</p>':'';
 const beforeVisit=missing.length&&!['course','amenity'].includes(kind)?'<p class="detail-lead-check"><strong>방문 전 확인</strong> '+esc(missing.slice(0,3).join(' · '))+(missing.length>3?' 외':'')+' 미확인 · <a href="#detail-conditions">전체 안내</a></p>':'';
 const overview='<div class="detail-overview">'+trust+summary+beforeVisit+actionBar(toolbar,directions,call,address)+prepare+(kind==='stay'?booking.join(''):'')+'<p class="detail-action-status" data-detail-status role="status" aria-live="polite"></p>'+stateNodes.join('')+'</div>';
 const peek=!['course','amenity'].includes(kind)?'<p class="detail-arrival-summary"><span>등록 동반 자료</span> '+esc(essentialData.find(r=>!/운영시간|입실|문의처|연락처/.test(r.label))?.value||'세부 동반 조건 미확인')+' <a href="#detail-conditions">조건 확인 ↓</a></p>':'';
 let next=links+'<div class="detail-lead'+(hasPhoto?' has-photo':' is-information')+'" data-detail-experience="quality11"><header class="detail-heading"><p class="detail-kicker">'+esc(cfg.label)+'</p>'+h1+(address?addressHTML(address,name,addressLabel):'')+peek+'</header>'+(kind==='course'?overview+routeHero+photo:(hasPhoto?photo+overview:overview+photo))+'</div>'+tabs+'<div class="detail-content">'+(critical.length?'<div class="detail-critical">'+critical.join('')+'</div>':'')+editorialIntro+content+sourceSection+'</div>';
 html=html.replace(article[0],'<article class="detail-article" data-detail-template="editorial-v3" data-detail-kind="'+kind+'">'+next+'</article>');
 if(landing?.restricted)html=html.replace('<p class="detail-kicker">반려견 동반 쇼핑</p>','<p class="detail-kicker">쇼핑 시설 · 출입 제한</p>');
 html=html.replace(/<body([^>]*)>/,(all,attrs)=>attrs.includes('class="')?'<body'+attrs.replace('class="','class="editorial-detail ') +'>':'<body class="editorial-detail"'+attrs+'>');
 html=html.replace('</head>','<link rel="stylesheet" href="/detail-editorial.css?v='+DETAIL_VERSION+'"></head>');
 if(!professional&&!html.includes('class="place-site-header"'))html=html.replace(/<a class="brand"[^>]*>[\s\S]*?<\/a>/,brand=>'<header class="place-site-header">'+brand+'<a class="place-back" href="/discover.html">장소·산책 둘러보기 ↗</a></header>');
 if(!html.includes('photo-display.js?'))html=html.replace('</body>','<script defer src="/photo-display.js?v=20261018-r2"></script></body>');
 if(!professional){
  const directory=html.match(/<nav aria-label="관련 장소 목록"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  if(directory&&!html.includes('class="place-directory"'))html=html.replace(directory,'').replace('</main>','<details class="place-directory"><summary>지역·분류별 장소 더 보기</summary>'+directory+'</details></main>');
 }
 html=routeAssets(html.replace('</body>','<script defer src="/detail-editorial.js?v='+detailScriptVersion(html)+'"></script></body>'));
 html=html.replace(/<script>\s*\(function\(\)\{\s*var button=document\.getElementById\('share-detail'\)[\s\S]*?<\/script>/,'');
 html=relatedCards(html,relatedIndex);
 return cardReliability(detailReliability(html));
}

// Reuse the correction link already shown in detail-source-links. Only collapse
// identical notices within the same place. Never combine separate photo credits.
export function compactPlaceNotes(notes, links) {
 const seen=new Set();
 return notes.replace(/<a href="(mailto:contact@balzaguk\.com\?subject=[^"]*)" style="font-size:13px">정보 수정 제보 ↗<\/a>/g,
    (tag,href)=>links.get(href)===tag?'':tag)
  .replace(/<details class="place-official-notes">(?:(?!<details)[\s\S])*?<\/details>|<p style="font-size:12px(?:;margin:10px 0 0)?">(?:(?!<\/p>)[\s\S])*?<\/p>/g,
    tag=>{if(seen.has(tag))return '';seen.add(tag);return tag;})
  .replaceAll('<div style="margin:8px 0"><dt style="font-weight:700;font-size:12px">','<div class="raw-row"><dt>')
  .replaceAll('<dd style="margin:3px 0 0;font-size:13px;line-height:1.65;overflow-wrap:anywhere">','<dd class="raw-value">');
}
