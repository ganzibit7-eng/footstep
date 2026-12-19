(function(){'use strict';
 const page=document.querySelector('[data-detail-template]');if(!page)return;
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const conditions=page.querySelector('#detail-conditions');
 if(conditions&&['dining','stay','camping','park','retail','place'].includes(page.dataset?.detailKind)){
  mountVisitNote(conditions);
 }
 function mountVisitNote(section){
  const title=page.querySelector('.detail-heading h1')?.textContent.trim();
  let permalink;
  try{
   permalink=new URL(document.querySelector('link[rel="canonical"]').href);
   if(permalink.origin!=='https://balzaguk.com'||permalink.username||permalink.password||!/^\/places\/[^/]+\/$/.test(permalink.pathname))return;
   permalink.search='';permalink.hash='';
  }catch{return;}
  if(!title)return;

  const tools=document.createElement('div');
  tools.className='detail-visit-note';
  const copy=document.createElement('button');
  copy.type='button';copy.className='detail-button';copy.textContent='방문 메모 복사';
  const feedback=document.createElement('span');
  feedback.setAttribute('role','status');
  const manual=document.createElement('textarea');
  manual.readOnly=true;manual.hidden=true;manual.rows=5;
  manual.setAttribute('aria-label','직접 복사할 방문 메모');
  tools.append(copy,feedback,manual);section.append(tools);

  function visitNote(){
   // Read only this place's rendered guidance, keeping complete lists and restrictions.
   const text=node=>node?.innerText.trim().replace(/\n[ \t]*\n+/g,'\n')||'';
   const lines=[title];
   const address=text(page.querySelector('.detail-heading .detail-address'));
   if(address)lines.push('주소 '+address);
   const extra=text(page.querySelector('.detail-heading .detail-address-extra'));
   if(extra)lines.push(extra);
   const cautions=[...page.querySelectorAll('.detail-trust span,.detail-critical')].map(text);
   const policy=[...section.children].filter(node=>node.tagName!=='H2'&&node!==tools).map(node=>{
    if(node.tagName==='P'&&node.classList?.contains('detail-unconfirmed')&&node.children.length===2){
     const [label,value]=node.children;
     const suffix=' 항목은 미확인입니다.';
     if(label.tagName==='STRONG'&&text(label)==='방문 전 문의'&&value.tagName==='SPAN'&&text(value).endsWith(suffix)){
      const fields=text(value).slice(0,-suffix.length);
      if(fields)return '별도 항목에서 확인되지 않은 정보\n'+fields;
     }
    }
    return text(node);
   });
   const rules=[...new Set([...cautions,...policy].filter(Boolean))];
   if(rules.length)lines.push('', '반려견 동반 안내', ...rules);
   const visit=[];
   for(const item of page.querySelectorAll('#detail-visit .detail-feature,#detail-visit .detail-guidance > li')){
    const label=text(item.querySelector(':scope > span'));
    if(/^(운영시간|영업시간|운영일|운영기간|쉬는 날|휴무일|주문 마감|예약방법|예약|입실 시간|퇴실 시간|문의처|연락처|전화번호|대표 전화|문의 전화|전화|문의|상세 위치|주차)$/.test(label))visit.push(text(item));
   }
   if(visit.length)lines.push('', ...new Set(visit));
   const dates=[...page.querySelectorAll('#detail-sources .detail-proof-dates > div')].map(row=>[text(row.querySelector('dt')),text(row.querySelector('dd'))].filter(Boolean).join(' ')).filter(Boolean);
   lines.push('', '자료 확인'+(dates.length?' · '+dates.join(' / '):''), '방문일의 출입·운영 여부는 업체나 관리기관에 확인해 주세요.');
   const sources=new Set();
   for(const link of page.querySelectorAll('#detail-sources .detail-source-links a')){
    try{
     // Some historical records contain an agency name where a source URL is expected.
     const url=new URL(link.getAttribute('href'));
     if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password&&url.origin!==permalink.origin)sources.add(url.href);
    }catch{}
   }
   for(const url of sources)lines.push(url);
   lines.push('발자국 상세 안내 '+permalink.href);
   return lines.join('\n');
  }
  copy.addEventListener('click',()=>action(copy,async()=>{
   const note=visitNote();
   try{
    if(!window.isSecureContext||!navigator.clipboard?.writeText)throw Error();
    await navigator.clipboard.writeText(note);
    manual.hidden=true;feedback.textContent='방문 메모를 복사했어요.';
   }catch{
    manual.value=note;manual.hidden=false;
    feedback.textContent='아래 메모를 선택해 복사해 주세요.';
    manual.focus();manual.select();
   }
  }));
 }
 const status=page.querySelector('[data-detail-status]');
 const message=(value,error=false)=>{status.textContent=value;status.dataset.state=error?'error':'success';};
 async function action(button,work){if(button.disabled)return;button.disabled=true;button.setAttribute('aria-busy','true');try{await work();}finally{button.disabled=false;button.removeAttribute('aria-busy');}}
 page.querySelectorAll('[data-copy-address]').forEach(button=>button.addEventListener('click',()=>action(button,async()=>{
  // Older pages used the combined location/category row as the copy value.
  const address=button.dataset.copyAddress.trim().replace(/ · (?:식당카페|식당·카페|숙소|캠핑|공원관광|공원·관광|쇼핑)$/, '');
  if(!address){message('복사할 주소가 없습니다.',true);return;}
  try{
   if(!window.isSecureContext||!navigator.clipboard?.writeText)throw Error();
   await navigator.clipboard.writeText(address);
   message('주소를 복사했습니다.');
  }catch{
   message('아래 주소를 선택해 복사해 주세요.');
   const field=document.createElement('textarea');
   field.readOnly=true;field.rows=2;field.value=address;
   field.setAttribute('aria-label','직접 복사할 주소');
   field.style.cssText='display:block;box-sizing:border-box;width:100%;font:inherit;font-size:1rem';
   status.append(field);field.focus();field.select();
  }
 })));
 const shareButton=page.querySelector('[data-detail-share]');
 // Promote the existing control: no duplicate button or additional tracking.
 const primaryActions=page.querySelector('.detail-actions-primary');
 if(shareButton&&primaryActions){
  primaryActions.append(shareButton);
  shareButton.textContent='친구에게 공유';
  const secondaryLabel=page.querySelector('.detail-actions-secondary > summary');
  if(secondaryLabel)secondaryLabel.textContent='다른 지도·주소';
 }
 shareButton?.addEventListener('click',event=>action(event.currentTarget,async()=>{
  let url;
  try{
   const canonical=document.querySelector('link[rel="canonical"]');
   url=new URL(canonical?.href);
   if(url.origin!=='https://balzaguk.com'||!/^\/(?:courses|places|bins|pet-care\/places)\/[^/]+\/$/.test(url.pathname))throw Error('invalid canonical');
   // Never carry a visitor's query parameters or fragments into a shared link.
   url.search='';url.hash='';
   url.searchParams.set('utm_source','share');url.searchParams.set('utm_medium','referral');
   url.searchParams.set('utm_campaign',url.pathname.startsWith('/courses/')?'course_detail':url.pathname.startsWith('/bins/')?'bin_detail':url.pathname.startsWith('/pet-care/')?'pet_care_detail':'place_detail');
  }catch{message('공유 주소를 확인할 수 없어요. 페이지를 새로고침한 뒤 다시 시도해 주세요.',true);return;}
  if(navigator.share){
   try{await navigator.share({title:document.title,url:url.href});message('');return;}
   catch(error){if(error.name!=='AbortError'){/* Fall through to copy on unsupported or failed native sharing. */}else{message('');return;}}
  }
  try{
   if(!navigator.clipboard||!window.isSecureContext)throw Error('clipboard unavailable');
   await navigator.clipboard.writeText(url.href);message('공유 링크를 복사했어요. 함께 갈 친구에게 보내보세요.');
  }catch{message('아래 링크를 선택해 복사해 주세요: '+url.href);}
 }));
 const back=page.querySelector('[data-detail-back]');
 // Keep ordinary click, copied links and modified/new-tab clicks on one return URL.
 if(back&&document.referrer){
  const originPage=new URL(document.referrer);
  const browsePath=/^\/(?:$|discover\.html$|(?:places|courses|bins|pet-care|pet-life|with-dog|guides|weekend|dog-walks)\/)/;
  if(originPage.origin===location.origin&&browsePath.test(originPage.pathname)){
   back.href=originPage.pathname+originPage.search+originPage.hash;
   const path=originPage.pathname;
   if(path==='/')back.textContent='← 홈으로';
   else if(path==='/discover.html')back.textContent='← 검색으로';
   else if(/^\/courses\/[^/]+\/$/.test(path))back.textContent='← 이전 코스로';
   else if(/^\/(?:places\/[^/]+_[^/]+|pet-care\/places\/[^/]+)\/$/.test(path))back.textContent='← 이전 장소로';
   else if(/^\/bins\/[^/]+\/$/.test(path))back.textContent='← 편의시설로';
   else if(/^\/(?:guides|weekend)\//.test(path))back.textContent='← 가이드로';
   else if(/^\/with-dog\//.test(path))back.textContent='← 지역 안내로';
   else back.textContent='← 목록으로';
   back.addEventListener('click',event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||history.length<2)return;
    event.preventDefault();
    history.back();
   });
  }
 }
 // Section navigation replaces this detail's hash instead of adding history
 // entries, so the list return action still restores the original list state.
 page.querySelectorAll('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
  const target=document.getElementById(link.getAttribute('href').slice(1));if(!target)return;
  event.preventDefault();if(target.tagName==='DETAILS')target.open=true;
  history.replaceState(history.state,'',link.getAttribute('href'));target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'start',inline:'nearest',behavior:reduced()?'instant':'smooth'});
 }));
 const gallery=page.querySelector('.detail-gallery-track');
 if(gallery){
  const slides=[...gallery.children],controls=page.querySelector('.detail-gallery-controls');let frame=0;
  const position=()=>{if(gallery.scrollLeft>0&&gallery.scrollWidth-gallery.clientWidth-gallery.scrollLeft<=2)return slides.length-1;const origin=gallery.getBoundingClientRect().left;let index=0,distance=Infinity;slides.forEach((slide,i)=>{const d=Math.abs(slide.getBoundingClientRect().left-origin);if(d<distance){distance=d;index=i;}});return index;};
  const sync=()=>{frame=0;if(!controls)return;const index=position();controls.querySelector('[data-gallery-position]').textContent=(index+1)+' / '+slides.length;controls.querySelector('[data-gallery-step="-1"]').disabled=index===0;controls.querySelector('[data-gallery-step="1"]').disabled=index===slides.length-1;};
  const move=step=>{const index=Math.max(0,Math.min(slides.length-1,position()+step));gallery.scrollTo({left:slides[index].offsetLeft-slides[0].offsetLeft,behavior:reduced()?'instant':'smooth'});};
  controls?.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>move(Number(b.dataset.galleryStep))));
  gallery.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(sync);},{passive:true});
  gallery.addEventListener('keydown',event=>{if(event.target!==gallery)return;if(event.key==='ArrowRight'||event.key==='ArrowLeft'){event.preventDefault();move(event.key==='ArrowRight'?1:-1);}});
  window.addEventListener('resize',sync,{passive:true});sync();
 }
 const routeButton=page.querySelector('[data-route-load]'),routeHost=page.querySelector('[data-route-map]');
 if(routeButton&&routeHost){
  let pending;
  function maps(){if(window.L)return Promise.resolve();if(pending)return pending;
   pending=new Promise((resolve,reject)=>{const sdk=document.createElement('script'),css=document.createElement('link');css.rel='stylesheet';css.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.append(css);sdk.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';sdk.async=true;const timer=setTimeout(()=>{sdk.remove();reject(Error('timeout'));},12000);sdk.onload=()=>{clearTimeout(timer);window.L?resolve():reject(Error('library'));};sdk.onerror=()=>{clearTimeout(timer);sdk.remove();reject(Error('offline'));};document.head.append(sdk);}).catch(error=>{pending=null;throw error;});return pending;
  }
  routeButton.addEventListener('click',()=>action(routeButton,async()=>{
   const note=page.querySelector('[data-route-status]');note.textContent='경로 지도를 불러오고 있어요.';
   try{
    const data=JSON.parse(document.getElementById('detail-route-data').textContent);if(!Array.isArray(data.parts)||!data.parts.length)throw Error('route');
    await maps();const L=window.L,points=data.parts.flat();if(!points.length)throw Error('route');
    routeHost.dataset.ready='true';const canvas=document.createElement('div');canvas.style.cssText='position:absolute;inset:0 0 38px';canvas.setAttribute('aria-label','공식 GPX 산책 경로 지도');routeHost.prepend(canvas);
    const map=L.map(canvas,{scrollWheelZoom:false,zoomControl:true,zoomAnimation:!reduced(),fadeAnimation:!reduced()});
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',maxZoom:19,referrerPolicy:'strict-origin-when-cross-origin'}).addTo(map);
    for(const part of data.parts)L.polyline(part,{color:'#294e3d',weight:5,opacity:.95,smoothFactor:0}).addTo(map);
    const first=points[0],last=points.at(-1),loop=Math.hypot((first[0]-last[0])*111000,(first[1]-last[1])*88000)<30;
    for(const [p,label] of (loop?[[first,'S/E']]:[[first,'S'],[last,'E']]))L.marker(p,{icon:L.divIcon({className:'detail-route-endpoint',html:label,iconSize:[28,28],iconAnchor:[14,28]}),title:label==='S'?'출발점':label==='E'?'도착점':'출발·도착점'}).addTo(map);
    map.fitBounds(L.latLngBounds(points),{padding:[36,36]});routeButton.hidden=true;note.textContent='공식 GPX 경로 · 당일 통제와 출입 가능 여부는 현장 안내를 확인하세요.';
    new ResizeObserver(()=>{map.invalidateSize({pan:false});}).observe(canvas);
   }catch{routeHost.dataset.ready='false';routeHost.querySelector('[aria-label="공식 GPX 산책 경로 지도"]')?.remove();note.textContent='지도를 불러오지 못했어요. 아래 공식 경로 원문으로 확인하거나 다시 시도해 주세요.';routeButton.textContent='경로 지도 다시 시도';}
  }));
  // Load only when the verified route actually enters the viewport. No GPS or
  // geolocation permission is requested; data-saver users keep the manual action.
  if('IntersectionObserver' in window&&!navigator.connection?.saveData){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();routeButton.click();}},{rootMargin:'80px'});observer.observe(routeHost);}
 }
})();
