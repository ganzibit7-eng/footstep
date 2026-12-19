import {readFile,writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {SEARCH_VERSION} from './publish-control-polish.mjs';

function compactFilters(html){
 if(html.includes('id="find-place"')&&!html.includes('/discovery-search.css?'))html=html.replace('</head>','<link rel="stylesheet" href="/discovery-search.css?v='+SEARCH_VERSION+'"></head>');
 html=html.replace(/\/discovery-search\.css\?v=[\w-]+/g,'/discovery-search.css?v='+SEARCH_VERSION);
 if(html.includes('id="place-sort"')&&!html.includes('value="relevance"'))html=html.replace('<option value="photos">사진 있는 곳 먼저</option>','<option value="photos">사진 있는 곳 먼저</option><option value="relevance">검색어 관련성</option>');
 if(html.includes('id="find-place"')&&!html.includes('id="place-search-scope"'))html=html.replace('<ul id="place-results">','<p id="place-search-scope" class="directory-scope">이 화면은 산책코스·동반장소·편의시설 자료를 검색합니다. 동물병원·미용 등은 <a href="/pet-care/">전문업소 찾기</a>에서 검색하세요.</p><ul id="place-results">');

 if(html.includes('id="find-place"')&&!html.includes('id="place-pet-known"'))html=html.replace('</form>','<label class="directory-evidence-filter"><input type="checkbox" id="place-pet-known" aria-describedby="place-pet-help">세부 동반 조건 있는 곳</label><p id="place-pet-help" class="directory-evidence-help">목록에 크기·허용 구역·준비물 중 하나 이상 표시된 곳입니다. 전체 출입 정책 확인을 뜻하지 않아요. 사진 없는 장소도 포함합니다.</p></form>');
 if(html.includes('id="place-sort"')&&!html.includes('value="conditions"'))html=html.replace('<option value="registered">등록 순</option>','<option value="conditions">동반 조건 있는 곳 먼저</option><option value="registered">등록 순</option>');
 let care='';
 html=html.replace(/<p class="discovery-care">[\s\S]*?<\/p>/,p=>{care=p;return '';});
 if(care)html=html.replace('<summary>지역별 안내와 산책 가이드</summary>','<summary>지역별 안내와 산책 가이드</summary>'+care);
 if(html.includes('id="find-place"')&&!html.includes('id="place-filter-options"')){
  html=html.replace(/(<div class="search-field"><label for="place-kind">[\s\S]*?<\/select><\/div>)(<div class="search-field"><label for="place-region">[\s\S]*?<\/select><\/div>)(<div class="search-field"><label for="place-category">[\s\S]*?<\/select><\/div>)/,'<details id="place-filter-options" class="directory-filter-options" open><summary>지역·장소 종류 <span id="place-filter-selection">전체</span></summary><div class="directory-filter-fields">$1$2$3</div></details>');
 }
 if(html.includes('id="place-filter-options"')&&!html.includes('id="place-course-options"')){
  const controls='<fieldset id="place-course-options" class="directory-course-options" hidden aria-describedby="place-course-help"><legend>산책코스 조건</legend><div class="directory-course-fields"><div class="search-field"><label for="place-duration">소요 시간</label><select id="place-duration"><option value="">전체 시간</option><option value="30">30분 이하</option><option value="60">30분 초과~1시간</option><option value="120">1시간 초과~2시간</option><option value="over120">2시간 초과</option></select></div><div class="search-field"><label for="place-difficulty">등록 난이도</label><select id="place-difficulty"><option value="">전체 난이도</option><option value="쉬움">쉬움</option><option value="보통">보통</option><option value="어려움">어려움</option></select></div></div><p id="place-course-help">공식 안내 시간 또는 평지 예상 시간 기준입니다. 등록 난이도는 경로 검증·안전을 뜻하지 않으며, 미확인 값은 조건 선택 시 제외됩니다.</p></fieldset>';
  html=html.replace(/(<details id="place-filter-options"[\s\S]*?)(<\/details>)/,'$1'+controls+'$2');
 }
 if(html.includes('id="place-course-options"')&&!html.includes('id="place-gpx"')){
  html=html.replace('<p id="place-course-help">','<label class="directory-evidence-filter"><input type="checkbox" id="place-gpx">공식 GPX 파일 제공 코스만</label><p id="place-course-help">');
 }
 if(html.includes('id="place-filter-options"')&&!html.includes('id="place-photo"')){
  html=html.replace('<fieldset id="place-course-options"','<label class="directory-evidence-filter"><input type="checkbox" id="place-photo">사진 있는 곳만</label><fieldset id="place-course-options"');
  html=html.replace('사진 없는 장소도 포함합니다.','사진 여부는 탐색 조건에서 따로 선택할 수 있어요.');
 }
 // Establish the existing mobile closed state before the large JSON payload is
 // parsed, rather than collapsing a visible desktop-sized filter after paint.
 const firstPaint='<script data-directory-layout>(function(){var p=document.getElementById("place-filter-options"),c=document.getElementById("place-course-options"),q=new URLSearchParams(location.search);if(p&&window.matchMedia("(max-width:600px)").matches)p.open=false;if(c)c.hidden=q.get("kind")!=="courses";if(["q","kind","region","category","pet","duration","difficulty","photo","gpx"].some(function(k){return !!q.get(k);}))document.documentElement.setAttribute("data-directory-requested","");})();</script>';
 if(html.includes('data-directory-layout'))html=html.replace(/<script data-directory-layout>[\s\S]*?<\/script>/,firstPaint);
 else if(html.includes('id="place-filter-options"'))html=html.replace(/(<details id="place-filter-options"[\s\S]*?<\/details>)/,'$1'+firstPaint);
 if(!html.includes('id="place-active-filters"'))html=html.replace('<ul id="place-results">','<p id="place-active-filters" class="directory-active-filters"></p><ul id="place-results">');
 if(html.includes('id="place-active-filters"')){
  if(!html.includes('id="place-share-search"')){
   const share='<div class="directory-search-share" hidden><button id="place-share-search" type="button">검색 조건 공유</button><span id="place-share-status" role="status"></span><input id="place-share-address" type="url" readonly hidden aria-label="공유할 검색 주소"></div>';
   html=html.replace(/(<p id="place-active-filters"[^>]*><\/p>)/,'$1'+share);
  }
  if(!html.includes('/share-link.js?'))html=html.replace('<script src="/place-search.js?', '<script src="/share-link.js?v=20261016-growth"></script><script src="/place-search.js?');
  html=html.replace(/\/place-search\.js\?v=[\w-]+/g,'/place-search.js?v='+SEARCH_VERSION);
 }
 return html.replaceAll('<summary>지역·장소 종류 ','<summary>탐색 조건 ').replaceAll('/place-search.js?v=20261024-polish','/place-search.js?v=20261024-third').replaceAll('/readability.css?v=20261024-polish','/readability.css?v=20261024-third-layout');
}

// Shared by the published directory and the generator. No source data or SEO changes.
export function refineDiscovery(html){
 if(html.includes('data-listing-template="quality3"'))return compactFilters(html);
 if(html.includes('id="find-place"'))html=html.replace(/\/place-search\.js\?v=[\w-]+/g,'/place-search.js?v=20261024-polish').replace(/\/readability\.css\?v=[\w-]+/g,'/readability.css?v=20261024-polish');
 if(!html.includes('id="find-place"')||html.includes('class="reading-page discovery-page"'))return compactFilters(html);
 html=html.replace('class="reading-page"','class="reading-page discovery-page"');
 html=html.replace(/<a class="brand"[^>]*>[\s\S]*?<\/a>/,'<header class="discovery-header"><a class="brand" href="/" aria-label="발자국 홈"><img src="/icon-192.png" width="26" height="26" alt="">발자국</a><a href="/#map">지도로 둘러보기 ↗</a></header>');
 html=html.replace('<h1>전국 반려견 장소·산책 코스</h1>','<h1 id="discovery-title">반려견과 함께 갈 곳</h1>');
 let directory='';
 html=html.replace(/<nav aria-label="빠른 탐색"[\s\S]*?<\/nav>/,nav=>{directory='<details class="discovery-directory"><summary>지역별 안내와 산책 가이드</summary>'+nav;return '';});
 html=html.replace('<p>지역과 장소 종류를 골라 주소·거리·설명을 비교하고, 산책 전 필요한 정보를 확인하세요.</p>','<p class="discovery-intro">지역과 동반 조건을 살펴보고, 함께 가고 싶은 곳을 찾아보세요.</p>');
 html=html.replace(/<p><a href="\/pet-care\/">[\s\S]*?<\/a><\/p>/,'<p class="discovery-care"><a href="/pet-care/">동물병원·미용·돌봄 찾기 ↗</a></p>');
 html=html.replace('<h2>동네·장소 이름으로 바로 찾기</h2>','<h2 class="search-heading">어떤 곳을 찾으세요?</h2>');
 for(const id of ['query','kind','region','category']){
  const tag=id==='query'?'input':'select';
  const pattern=new RegExp('(<label for="place-'+id+'">[\\s\\S]*?<\\/label>)(<'+tag+'\\b[^>]*'+(tag==='select'?'[\\s\\S]*?<\\/select>':'>')+')');
  html=html.replace(pattern,'<div class="search-field">$1$2</div>');
 }
 html=html.replace(/<p id="place-count"[^>]*>[\s\S]*?<\/p>/,count=>'<div class="directory-results-bar">'+count+'<label class="directory-sort" for="place-sort">정렬<select id="place-sort"><option value="photos">사진 있는 곳 먼저</option><option value="registered">등록 순</option><option value="name">이름 순</option></select></label></div>');
 html=html.replace('<section id="with-dog-regions">',directory+'<section id="with-dog-regions">');
 if(directory)html=html.replace('</main>','</details></main>');
 return compactFilters(html.replaceAll('/place-search.js?v=20261017-places','/place-search.js?v=20261024-polish'));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const file=new URL('../discover.html',import.meta.url);const html=await readFile(file,'utf8');await writeFile(file,refineDiscovery(html));console.log('Directory layout updated');
}
