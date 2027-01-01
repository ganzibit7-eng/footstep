import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {createHash} from 'node:crypto';
import {detailReliability,cardReliability,factLabel} from '../scripts/detail-reliability.mjs';
import {searchHead} from '../scripts/search-head.mjs';
import {applyPublicCounts} from '../scripts/update-public-counts.mjs';
import {createRequire} from 'node:module';const require=createRequire(import.meta.url),Search=require('../place-search.js');
test('generic pet targets are not weight evidence; exact facts and originals remain',()=>{
 const head='<article data-detail-template="editorial-v3" data-detail-kind="dining">',row='<span>견종·크기 조건</span> <strong>반려동물</strong>',original='<details class="detail-source-notes"><div>'+row+' 실내·객실 출입 이번에 대조한 공식 동반 자료</div></details>';
 const h=head+'<div class="detail-essentials">'+row+'</div><section class="detail-section" id="detail-conditions">'+row+'<p class="detail-unconfirmed">실내·객실 출입</p></section><div class="detail-source-links"><a href="https://example.com">이번에 대조한 공식 동반 자료</a></div>'+original;
 const n=detailReliability(h);assert(n.includes('<span>동반 대상</span> <strong>반려동물</strong>'));assert(n.includes(original));assert(n.includes('실내 출입 범위'));assert(n.includes('>동반 안내 원문</a>'));assert.equal(detailReliability(n),n);
 const summary=head+'<div class="detail-essentials"><p><span>견종·크기 조건</span><strong>반려동물</strong></p><p><span>구역</span><strong>전구역</strong></p></div>';
 assert(!detailReliability(summary).includes('반려동물'));assert(detailReliability(summary).includes('전구역'));
 assert.equal(factLabel({label:'견종·크기 조건',value:'10kg 이하'}),'견종·크기 조건');assert.equal(factLabel({label:'견종·크기 조건',value:'반려견'}),'동반 대상');
 const item=value=>({kind:'facilities',facts:[{label:'견종·크기 조건',value}]});
 for(const v of ['반려동물','반려견','미확인','문의','고캠핑 공식 안내: 동반 가능'])assert.equal(Search.companionKnown(item(v)),false,v);
 for(const v of ['10kg 이하','소형견','전 견종 동반 가능'])assert.equal(Search.companionKnown(item(v)),true,v);
 assert(Search.companionKnown({kind:'facilities',facts:[{label:'세부 출입 조건',value:'소형견(10kg미만)까지 가능'}]}));
 assert(!Search.companionKnown({kind:'facilities',facts:[{label:'세부 출입 조건',value:'뛰어놀 수 있는 마당이 있어 어린이와 함께하는 나들이에도 좋다. ※반려동물 동반 가능'}]}));
 assert(Search.companionKnown({kind:'facilities',facts:[{label:'세부 출입 조건',value:'마당에서는 반려견 동반도 가능하다.'}]}));
 assert.equal(Search.factLabel(item('반려동물').facts[0]),'동반 대상');
 const raw='<p>현장 확인</p><dl class="premium-card-facts"><div><dt>현장 확인</dt><dd>시설 위치·작동·수거 여부는 상세 안내를 확인해 주세요.</dd></div></dl>';
 assert(cardReliability(raw).startsWith('<p>현장 확인</p>'));assert(cardReliability(raw).includes('<dt>방문 전 확인</dt>'));
});
function fixture(){
 const source=fs.readFileSync('route-experience.js','utf8'),a=source.indexOf(' function tileFeedback('),b=source.indexOf(' const routeButton=',a);let timer,redraws=0,focused=0,events;
 const layer={on:e=>events=e,off(){},redraw(){redraws++;events.tileloadstart({tile:fresh});}},fresh={id:'fresh'},note={},retry={hidden:true,disabled:false,setAttribute(){},addEventListener(n,f){this.click=f;},removeEventListener(){}},document={activeElement:null};
 const ctx={document,setTimeout:f=>(timer=f,1),clearTimeout(){timer=null;}};vm.runInNewContext(source.slice(a,b)+';this.install=tileFeedback;',ctx);
 const dispose=ctx.install(layer,note,retry,{focus(){focused++;}});
 return {events,note,retry,fresh,document,dispose,expire:()=>timer(),get redraws(){return redraws},get focused(){return focused}};
}
test('background failure never removes the route; explicit retries ignore stale tiles and remain repeatable',()=>{
 const f=fixture(),old={};f.events.tileloadstart({tile:old});assert(f.retry.disabled);f.events.tileerror({tile:old});assert(!f.retry.hidden);assert.match(f.note.textContent,/배경 지도 일부/);
 f.retry.click();f.retry.click();assert.equal(f.redraws,1);f.events.tileload({tile:old});assert(f.retry.disabled,'old response cannot finish the new load');f.events.tileerror({tile:f.fresh});assert(!f.retry.disabled);f.retry.click();assert.equal(f.redraws,2);f.document.activeElement=f.retry;f.events.tileload({tile:f.fresh});assert(f.retry.hidden);assert.equal(f.focused,1);assert.match(f.note.textContent,/현재 화면/);f.dispose();
});
test('background timeout and offscreen errors are recoverable without a false success',()=>{
 const f=fixture(),a={};f.events.tileloadstart({tile:a});f.expire();assert(!f.retry.hidden);assert.match(f.note.textContent,/불러오지 못/);f.events.tileunload({tile:a});assert(f.retry.hidden);assert.equal(f.note.textContent,'');f.events.tileerror({tile:a});assert.equal(f.note.textContent,'');f.dispose();
});
const mapResultBeforeRouteReview="    const address=course?CourseAddresses.get(item)?.address: item.address||item.road_address_name||item.address_name||'';\n    mapExplorer.add(group,{id:item.id,name:item.name||item.place_name||'장소',lat:Number(item.lat??item.y),lng:Number(item.lng??item.x),marker,item,address,\n      label:course?'산책 코스':facility?FacilityInfo.get(item.category).label:bin?'배변봉투함·수거 장소':'일반 장소',\n      conditions:course?((CoursePetAccess.get(item)?'공식 동반 안내 있음':'동반 조건 미확인')+' · '+(CourseRoutes.get(item)&&!CourseRoutes.get(item).proposed?'공식 경로 확인':'경로 미확인 · 대표 위치')):facility?PlaceConditions.summary(item):bin?BinInfo.label(item):'반려견 동반 여부 미확인',...extra});\n  }\n  function showSelectedMapRoute(course,pan){\n    selectedMapCourse=course;coursePathLayer.clearLayers();const candidate=CourseRoutes.get(course),route=candidate&&!candidate.proposed?candidate:null;\n    showMapCoursePeek(course);\n    const info=document.querySelector('#map-course-peek .map-peek-info');\n    const note=document.createElement('p');note.className='map-route-certainty';note.textContent=route?'공식 경로 자료 표시 · 당일 통제·이용 조건은 현장에서 확인하세요.':'경로 미확인 · 대표 위치만 표시합니다.';info?.append(note);\n    if(!route){if(pan||innerWidth<=700){map.setView([course.lat,course.lng],16,{animate:false});if(innerWidth<=700)map.panBy([0,Math.round(map.getSize().y*.22)],{animate:false});}return;}\n    const line=L.polyline(route.parts||route.path,{color:'#285840',weight:5,opacity:.95,smoothFactor:0,lineCap:'round',lineJoin:'round'}).addTo(coursePathLayer);\n    const parts=route.parts||[route.path],first=parts[0][0],last=parts[parts.length-1].at(-1),loop=CourseRoutes.isLoop(route);\n    const endpoint=(point,label)=>L.marker(point,{icon:L.divIcon({className:'map-route-endpoint',html:'<span>'+label+'</span>',iconSize:[28,28],iconAnchor:[14,14]}),zIndexOffset:1200}).bindTooltip(label==='A'?'출발점':label==='B'?'도착점':'출발·도착점').addTo(coursePathLayer);\n    endpoint(first,loop?'↻':'A');if(!loop)endpoint(last,'B');\n    line.on('click',()=>openCourseDetail(course.id));\n    const wide=innerWidth>1100;map.fitBounds(line.getBounds(),{paddingTopLeft:wide?[345,40]:[30,40],paddingBottomRight:wide?[330,40]:innerWidth>700?[40,180]:[30,Math.round(map.getSize().y*.58)+12],maxZoom:16,animate:false});\n  }\n\n",
 detailLabelBeforeRouteReview="    const routeRecord=CourseRoutes.get(c);\n    const verifiedRoute=routeRecord&&!routeRecord.proposed&&routeRecord.geometryProvider==='두루누비 공식 GPX'?routeRecord:null;\n    document.getElementById('course-route-label').textContent=verifiedRoute?(verifiedRoute.geometryProvider||CourseInfo.provider(c.desc)+' 공식 지도')+(verifiedRoute.proposed?' 제안 코스':verifiedRoute.segment?' 선택 구간':' 실제 경로')+' · '+(verifiedRoute.parts?verifiedRoute.parts.length+'개 구간':CourseRoutes.isLoop(verifiedRoute)?'양 끝 인접':'구간형'):'대표 위치 · 정확한 경로 미확보';\n\n",
 detailMapBeforeRouteReview="    // Route mini-map: rebuild each time to avoid stale Leaflet instance\n    const mapEl = document.getElementById('modal-route-map');\n    if(routeMap){ routeMap.remove(); routeMap = null; }\n    mapEl.innerHTML = '';\n    routeMap = L.map(mapEl, {zoomControl:false, dragging:true, scrollWheelZoom:false, zoomSnap:1, zoomDelta:1, zoomAnimation:false, fadeAnimation:false, bounceAtZoomLimits:false}).setView([c.lat,c.lng], 14);\n    L.tileLayer(OSM_TILE_URL, {\n      attribution:'&copy; OpenStreetMap contributors', maxZoom:19,\n      referrerPolicy:'strict-origin-when-cross-origin', className:'map-tiles', detectRetina:true\n    }).addTo(routeMap);\n    L.control.zoom({position:'bottomright'}).addTo(routeMap);\n    const guide=document.getElementById('course-route-guide');\n    if(verifiedRoute){\n      const parts=verifiedRoute.parts||[verifiedRoute.path],points=parts[0],first=points[0],last=points[points.length-1],loop=CourseRoutes.isLoop(verifiedRoute);\n      L.polyline(parts,{color:'#fffaf2',weight:10,opacity:0.95,smoothFactor:0,lineCap:'round',lineJoin:'round',interactive:false}).addTo(routeMap);\n      const line=L.polyline(parts,{color:'#386b55',weight:5,opacity:1,smoothFactor:0,lineCap:'round',lineJoin:'round'}).addTo(routeMap);\n      const endpoint=(point,label,color)=>L.marker(point,{icon:L.divIcon({className:'route-endpoint',html:'<span style=\"background:'+color+'\">'+label+'</span>',iconSize:[38,38],iconAnchor:[19,19]}),zIndexOffset:1000}).bindTooltip(label.startsWith('A')?'지도 경로 첫 지점':label.startsWith('B')?'지도 경로 마지막 지점':'지도 경로 시작·마지막 지점',{direction:'top'}).addTo(routeMap);\n      if(parts.length>4){endpoint(parts[0][0],'A','#386b55');const finalPart=parts[parts.length-1];endpoint(finalPart[finalPart.length-1],'B','#B5502E');}else parts.forEach((part,index)=>{endpoint(part[0],parts.length>1?'A'+(index+1):loop?'↻':'A','#386b55');if(!loop)endpoint(part[part.length-1],parts.length>1?'B'+(index+1):'B','#B5502E');});\n      for(const points of parts)for(const fraction of [0.25,0.5,0.75]){\n        const i=Math.min(points.length-2,Math.max(0,Math.floor((points.length-1)*fraction))),a=points[i],b=points[i+1];\n        const angle=Math.atan2((b[0]-a[0]),(b[1]-a[1])*Math.cos(a[0]*Math.PI/180))*180/Math.PI;\n        L.marker(a,{interactive:false,icon:L.divIcon({className:'route-direction',html:'<span style=\"transform:rotate('+(-angle)+'deg)\">➤</span>',iconSize:[24,24],iconAnchor:[12,12]})}).addTo(routeMap);\n      }\n      routeMap.fitBounds(line.getBounds(),{padding:[36,36],maxZoom:17});\n      const coordinate=p=>p[0].toFixed(5)+', '+p[1].toFixed(5);\n      const stop=(point,title)=>'<a class=\"route-stop\" href=\"'+escapeHtml(kakaoLinkTo(c.name+' '+title,point[0],point[1]))+'\" target=\"_blank\" rel=\"noopener noreferrer\"><strong>'+title+'</strong><span>'+coordinate(point)+' · 길찾기 ↗</span></a>';\n      const routeIntro=verifiedRoute.proposed\n        ?'등록된 보행로 중 연결되는 구간으로 구성한 발자국 제안 코스입니다. 기관이 지정한 공식 코스나 현장 답사 기록은 아니며, 거리는 표시 좌표로 계산했어요. '\n        :verifiedRoute.segment?escapeHtml(verifiedRoute.segment.parent)+' 공식 GPX 중 선택한 일부 구간입니다. 전체 코스가 아니며 거리는 표시 구간 좌표로 계산했어요. ':'';\n      const geometryURL=verifiedRoute.geometryURL||'';\n      const geometryLink=/^https:\\/\\/(?:www\\.durunubi\\.kr|www\\.openstreetmap\\.org)\\//.test(geometryURL)?'<a href=\"'+escapeHtml(geometryURL)+'\" target=\"_blank\" rel=\"noopener noreferrer\">경로 원본 ↗</a>':'';\n      const attribution=verifiedRoute.proposed?' · <a href=\"https://www.openstreetmap.org/copyright\" target=\"_blank\" rel=\"noopener noreferrer\">© OpenStreetMap 기여자 · ODbL 1.0</a>':'';\n      const routeHeading=verifiedRoute.proposed?'제안 코스 지점 보기':verifiedRoute.coordinateStops?'GPX 시작·도착 지점 보기':verifiedRoute.segment?'선택 구간 지점 보기':'공식 안내 경유지 보기';\n      const itineraryNote=verifiedRoute.proposed||verifiedRoute.coordinateStops?'지점 이름은 지도 구간의 양 끝을 구분하는 표기입니다. 현장의 공식 이정표 이름을 뜻하지 않습니다.':'위 목록은 공식 안내 순서입니다. 지점 이름과 지도 선의 양 끝 좌표를 자동으로 대응시키지 않았어요.';\n      const routeStops=parts.length>4?stop(parts[0][0],'A GPX 첫 지점')+stop(parts[parts.length-1][parts[parts.length-1].length-1],'B GPX 마지막 지점'):parts.map((part,index)=>stop(part[0],parts.length>1?'A'+(index+1)+' 구간 첫 지점':loop?'↻ 시작·도착 지점':'A 지도 경로 첫 지점')+(loop?'':stop(part[part.length-1],parts.length>1?'B'+(index+1)+' 구간 마지막 지점':'B 지도 경로 마지막 지점'))).join('');\n      guide.innerHTML='<div class=\"route-stops\">'+routeStops+'</div><p class=\"route-note\">'+routeIntro+(parts.length>1?'원본 지도에서 '+parts.length+'개 구간으로 제공됩니다. 떨어진 구간 사이에 연결선을 만들지 않았어요. ':'')+'초록 선은 '+escapeHtml(verifiedRoute.geometryProvider||CourseInfo.provider(c.desc)+' 공식 지도')+' 좌표를 이은 경로예요. 화살표는 지도 데이터의 배열 방향이며, 현장 권장 진행 방향과 다를 수 있어요.</p><p class=\"route-note\">'+geometryLink+attribution+'</p><details class=\"route-itinerary\"><summary>'+routeHeading+'</summary><p><strong>출발 표기: '+escapeHtml(verifiedRoute.waypoints[0]||'안내 확인')+'</strong><br><strong>도착 표기: '+escapeHtml(verifiedRoute.waypoints[verifiedRoute.waypoints.length-1]||'안내 확인')+'</strong></p><ol>'+verifiedRoute.waypoints.map(w=>'<li>'+escapeHtml(w)+'</li>').join('')+'</ol><p class=\"route-note\">'+itineraryNote+'</p></details>';\n    } else {\n      L.marker([c.lat,c.lng], {icon:pawIcon()}).bindTooltip('코스 대표 위치').addTo(routeMap);\n      guide.innerHTML='<div class=\"route-unavailable\"><strong>정확한 산책 경로를 확인 중이에요</strong><p>현재 핀은 대표 위치입니다. 실제 길이 확인되지 않은 좌표를 직선으로 연결하지 않습니다.</p>'+ (CourseInfo.mapURL(c.desc)?'<a href=\"'+escapeHtml(CourseInfo.mapURL(c.desc))+'\" target=\"_blank\" rel=\"noopener noreferrer\">공식 지도에서 경로 확인 ↗</a>':'')+'</div>';\n    }\n";

test('home content and all search records stay intact after approved home removals and location retirement',()=>{
 const normalize=h=>h.replaceAll('\r\n','\n').replace(/experience\.css\?v=[\w-]+/g,'experience.css?v=approved-header').replace('/place-photos.js?v=20261201-dongnae','/place-photos.js?v=20261113-venue-followup').replace(/admin-loader\.js\?v=[\w-]+/g,'admin-loader.js?v=approved-inbox').replace(/\n*<link rel="stylesheet" href="\/correction-request\.css\?v=[\w-]+">\n*/g,'\n').replace(/<script defer src="\/correction-request\.js\?v=[\w-]+"><\/script>/g,'').replace(/<button type="button" id="course-correction-open"[^>]*>정보 정정 요청<\/button>/g,'').replace(/    \/\/ Content correction entry \(detail only\)\.[\s\S]*?    \/\/ End content correction entry\.\n/,'').replace(/  async function openNotifications\(\)\{[\s\S]*?(?=  async function shareCourse)/,'').replace(/^  let accountExportGeneration = 0;\n/m,'').replace(/^    if\(\(session\?\.user\?\.id \|\| null\)!==myDeviceId\)accountExportGeneration\+\+;\n/m,'').replace(/^    accountExportGeneration\+\+;\n/m,'').replace(/  async function exportMyData\(\)\{[\s\S]*?(?=  document.getElementById\('export-data-btn'\).addEventListener)/,'');
 // Baseline includes the approved monetization removal and home-stay photo changes. Export/session guards remain excluded.
 // Export behavior and real session invalidation are covered by private-export.cjs.
 // A hash keeps this protection valid in Actions' shallow checkout as well.
 const publishedHome=normalize(fs.readFileSync('index.html','utf8'));
 // The shared shell filters the withdrawn cafe before sending data to the map.
 const homeBeforeFacilityExclusion=publishedHome
  .replace('place-conditions.js?v=20270102-corrections','place-conditions.js?v=20261227-outlets')
  .replace('course-pet-access.js?v=20270102-corrections','course-pet-access.js?v=20261227-review')
  .replace('place-saves.js?v=s7','place-saves.js?v=20261026-quality8')
  .replace('place-conditions.js?v=p7','place-conditions.js?v=20261227-outlets')
  .replace('place-photos.js?v=i7','place-photos.js?v=20261229-venues')
  .replace('place-photos.js?v=20261229-venues','place-photos.js?v=20261227-review')
  .replace(/(course-photos|course-addresses|course-pet-access)\.js\?v=20261227-review/g,'$1.js?v=20261204-expansion')
  .replace('place-photos.js?v=20261227-review','place-photos.js?v=20261227-outlets')
  .replace('facility-info.js?v=20261227-review','facility-info.js?v=20261215-place-exclusion')
  .replace('place-conditions.js?v=20261227-outlets','place-conditions.js?v=20261220-visit')
  .replace(/(place-photos|course-info)\.js\?v=20261227-outlets/g,'$1.js?v=20261204-expansion')
  .replace("visibleFacilities,myDeviceId,typeof PlacePhotos!=='undefined'&&PlacePhotos.ready()","visibleFacilities,myDeviceId")
  .replace('place-conditions.js?v=20261220-visit','place-conditions.js?v=20261204-expansion')
  .replace('facility-info.js?v=20261215-place-exclusion','facility-info.js?v=20261003')
  .replace("fetchAllRows('facilities','created_at').then(rows=>{\n      const data=rows.filter(place=>!FacilityInfo.isExcluded(place.id));","fetchAllRows('facilities','created_at').then(data=>{");
 const h=homeBeforeFacilityExclusion.replace(/(    const address=course\?CourseAddresses.get\(item\)[\s\S]*?)(?=  function pawIcon\()/,mapResultBeforeRouteReview).replace(/    const routeRecord=CourseRoutes.get\(c\);[\s\S]*?(?=    document.getElementById\('modal-address'\))/,detailLabelBeforeRouteReview).replace(/    \/\/ Route mini-map:[\s\S]*?(?=    const currentRouteMap = routeMap;)/,detailMapBeforeRouteReview);
 const readJSON=file=>JSON.parse(fs.readFileSync(file,'utf8'));
 const audit='docs/pet-access-full-20261111/';
 const precedingCacheVersions={
  'course-photos.js':'20261114-walks-pedestrian',
  'course-info.js':'20261114-walks-pedestrian',
  'course-expansion-20261017.js':'20261114-walks-pedestrian',
  'course-pet-access.js':'20261114-walks-pedestrian',
  'course-addresses.js':'20261114-walks-pedestrian',
  'place-photos.js':'20261113-venue-followup',
  'place-conditions.js':'20261111-pet-audit',
 };
 let homeBeforeAudit=h.replaceAll('20261204-expansion','20261201-expansion').replace('course-pet-access.js?v=20261201-precision','course-pet-access.js?v=20261201-expansion');
 for(const [file,version] of Object.entries(precedingCacheVersions)){
  homeBeforeAudit=homeBeforeAudit.replaceAll(file+'?v=20261201-expansion',file+'?v='+version);
 }
 for(const hotel of readJSON(audit+'amendments.json')){
  if(!hotel.oldCondition)continue;
  const pattern=new RegExp('(<article class="home-place-card" data-place-id="'+hotel.id+'">[\\s\\S]*?<p class="home-place-condition">)[^<]*(</p>)');
  homeBeforeAudit=homeBeforeAudit.replace(pattern,(_,a,b)=>a+hotel.oldCondition+b);
 }
 homeBeforeAudit=homeBeforeAudit.replace('course-info.js?v=20261111-pet-audit','course-info.js?v=20261111-walk-access').replace('place-conditions.js?v=20261111-pet-audit','place-conditions.js?v=20261105-contact').replace(/place-photos\.js\?v=(?:20261111-pet-audit|20261112-verified|20261113-venue-evidence|20261113-venue-followup)/,'place-photos.js?v=20261026-context9');
 homeBeforeAudit=homeBeforeAudit.replaceAll('hero-park.css?v=20261111-stat-solid','hero-park.css?v=20261103-route-icon').replace(/(id="hero-stat-courses">[\d,]+)곳/,(_,number)=>number+'개').replace("if(heroCourses) heroCourses.textContent = display(approvedCourseCount,'곳');","if(heroCourses) heroCourses.textContent = display(approvedCourseCount,'개');");
 homeBeforeAudit=homeBeforeAudit.replace('home-premium.css?v=20261111-footer-framing','home-premium.css?v=20261103-actions').replace(/<picture class="app-page active home-footer-scene"[\s\S]*?<\/picture>\n/,'');
 const release=readJSON('data/public-counts.json');
 const countFmt=new Intl.NumberFormat('en-US');
 homeBeforeAudit=homeBeforeAudit.replace(/<!--home-count-method:start-->[\s\S]*?<!--home-count-method:end-->/,part=>part.replaceAll(countFmt.format(release.places),'21,918').replaceAll(countFmt.format(release.facilities),'4,221'));
 homeBeforeAudit=homeBeforeAudit.replace(/window\.PawCoursePages=Object\.freeze\((\[[^\n]*?\])\);/,(_,data)=>{
  const courses=JSON.parse(data);
  const position=courses.indexOf('c433');
  assert(position>=0&&!courses.includes('c434'));
  courses.splice(position+1,0,'c434');
  return 'window.PawCoursePages=Object.freeze('+JSON.stringify(courses)+');';
 });
 const baseline=applyPublicCounts(homeBeforeAudit,{courses:412,facilities:3281,places:20978,checked:'2026-11-07'});
 const versions={'course-photos.js':'20261029-dates2','course-expansion-20261017.js':'20261020-nationwide-b','course-pet-access.js':'20261020-nationwide-b','course-addresses.js':'20261020-nationwide-b','place-photos.js':'20261026-context9'};
 const previousIds=new Set(['docs/expansion-20261111/batch.json','docs/verified-walks-20261111/batch.json','docs/verified-walks-20261113/batch.json','docs/municipal-walks-20261113/batch.json','docs/regional-walks-20261113/batch.json','docs/operator-walks-20261113/batch.json','docs/walks-route-review-20261113/batch.json','docs/walks-evidence-20261114/batch.json','docs/walks-public-trails-20261114/batch.json','docs/walks-followup-20261114/batch.json','docs/walks-pedestrian-20261114/batch.json'].flatMap(file=>JSON.parse(fs.readFileSync(file,'utf8')).courses.map(c=>c.id)));
 for(const date of ['20261201','20261204','20261227-review'])for(const course of readJSON('docs/expansion-'+date+'/batch.json').courses)previousIds.add(course.id);
 const priorContent=baseline.replace(/window\.PawCoursePages=Object\.freeze\((\[[^\n]*?\])\);/,(_,data)=>'window.PawCoursePages=Object.freeze('+JSON.stringify(JSON.parse(data).filter(id=>!previousIds.has(id)))+');').replace(/<!--home-count-method:start-->[\s\S]*?<!--home-count-method:end-->/,part=>part.replaceAll('21,918','20,978').replaceAll('4,221','3,281').replace(/(기준일 )\d{4}-\d{2}-\d{2}/,'$1'+'2026-11-07'));
 const baseAssets=priorContent.replace(/course-info\.js\?v=202611(?:11-walk-access|13-(?:municipal|regional|operator)-walks|13-walk-route-review|14-(?:walks-evidence|public-trails|walks-followup|walks-pedestrian))/g,'course-info.js?v=20261020-nationwide-b').replace(/(course-photos\.js|course-expansion-20261017\.js|course-pet-access\.js|course-addresses\.js|place-photos\.js)\?v=202611(?:11-(?:expansion|walk-access)|13-(?:verified-walks|municipal-walks|regional-walks|operator-walks|walk-route-review)|14-(?:walks-evidence|public-trails|walks-followup|walks-pedestrian))/g,(_,file)=>file+'?v='+versions[file]);
 // The proposal form shares index.html with home. Account for its corrected
 // course icon while continuing to guard the original home snapshot.
 const proposalIcon='M4 19 9 5l5 14M6 14h6M17 5v14M17 12l4-4m-4 4 4 4';
 assert.ok(baseAssets.includes(proposalIcon));
 const beforeProposalIcon=baseAssets.replace(proposalIcon,'M4 19 9 5l5 14M6 14h6M17 5v14m0-7 4-4m-4 4 4');
 // 2026-12-29 includes the keyboard skip link, explicit empty saved-place state,
 // guest save rollback and map result refresh. Keep all of these in the digest.
 assert.equal(createHash('sha256').update(beforeProposalIcon).digest('hex'),'370bf50b0aa25547cb9430344a066dce028dbd3a8df35c4141bdfd485d48620c','home content must stay unchanged');
 // Publication may move the existing favicon after the new stylesheet. Its adjacent
 // whitespace is not a visual home change; every other byte remains protected.
 assert.equal(normalize(searchHead(fs.readFileSync('index.html','utf8'))),publishedHome);
 const counts=JSON.parse(fs.readFileSync('data/public-counts.json','utf8'));
 const expected=counts.courses+counts.facilities+38;
 const data=require('./search-records.cjs')();assert.equal(data.length,expected);assert.equal(Search.filter(data,{}).length,expected);assert(Search.filter(data,{pet:'known'}).every(Search.companionKnown));
});
