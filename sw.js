// Offline app shell only: no database responses, location data, ads or map tiles.
const CACHE_NAME='balzaguk-shell-v276-admin-lifetime';
const MAP_DESIGN_FILE='/map-premium.css?v=20261024-tools';
const SHELL_FILES=["/course-detail-editorial.css?v=20261025-editorial","/walk-calendar.js?v=20261009-detail", "/mong-calendar.css?v=20261009-results", "./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.Default.css", "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.js", "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4", "/legal.css?v=20261031-light", "/home-premium.css?v=20261111-footer-framing", "/experience.css?v=20261106-header", "traffic.js?v=20261009-affiliate", "course-photos.js?v=20261114-walks-pedestrian", "course-info.js?v=20261114-walks-pedestrian", "bin-info.js?v=20261008-disposal-sites", "/place-saves.js?v=20261026-quality8", "account-deletion-client.js?v=20261105-contact", "auth-presentation.js?v=20261024-shop", "/account-ui.css?v=20261024-touch", "facility-info.js?v=20261003", "course-routes.js?v=20261004-expansion", "course-expansion-300.js?v=20261004-300", "course-expansion-20261009.js?v=20261009", "course-expansion-20261009-night.js?v=20261009-night", "course-addresses.js?v=20261114-walks-pedestrian", "walk-tracker.js?v=20261005-offline", "security-monitor.js?v=20261009", "/readability.css?v=20261026-quality8"];
SHELL_FILES.push("/professional-map.js?v=20261023-explorer",MAP_DESIGN_FILE,"/map-explorer.js?v=20261024-tools","/map-services.js?v=20261020");
SHELL_FILES.push("course-comfort.css?v=20261010-env", "course-photos.js?v=20261114-walks-pedestrian", "/place-conditions.js?v=20261111-pet-audit", "course-pet-access.js?v=20261114-walks-pedestrian", "course-comfort.js?v=20261010-senior", "security-monitor.js?v=20261018-signal-filter", "/place-search.js?v=20261024-polish", "/readability.css?v=20261026-quality8");
SHELL_FILES.push("/admin-loader.js?v=20261129-lifetime2", "/privacy/", "/terms/", "/location/");
SHELL_FILES.push("/home-explore.js?v=20261013-reselect");

SHELL_FILES.push("/design-system.css?v=20261026-controls4-final");
SHELL_FILES.push("/member-event.js?v=20261105-contact", "/member-event.css?v=20261016-event-flow");
SHELL_FILES.push("/share-link.js?v=20261016-growth");
SHELL_FILES.push("/legal.css?v=20261031-light","/home-premium.css?v=20261111-footer-framing","/experience.css?v=20261106-header","/mong-calendar.css?v=20261009-results","/walk-calendar.js?v=20261009-detail","course-comfort.css?v=20261010-env","/readability.css?v=20261026-quality8","/account-ui.css?v=20261024-touch","/design-system.css?v=20261026-controls4-final","/member-event.css?v=20261016-event-flow","/weather-widget.js?v=20261017-simple","home-explore.js?v=20261013-reselect","/home-scenes.css?v=20261030-clean-hero-divider","/home-places.css?v=20261023-type","/home-places.js?v=20261017-shopping","/home-scenes.js?v=20261024-polish","share-link.js?v=20261016-growth","admin-loader.js?v=20261129-lifetime2","member-event.js?v=20261105-contact","traffic.js?v=20261018-compliance","course-photos.js?v=20261114-walks-pedestrian","course-info.js?v=20261114-walks-pedestrian","account-deletion-client.js?v=20261105-contact","/signup-consent.js?v=20261018-consent","auth-presentation.js?v=20261024-shop","/place-saves.js?v=20261026-quality8","bin-info.js?v=20261008-disposal-sites","facility-info.js?v=20261003","/place-photos.js?v=20261026-gallery","/place-conditions.js?v=20261111-pet-audit","course-routes.js?v=20261004-expansion","course-expansion-300.js?v=20261004-300","course-expansion-20261009.js?v=20261009","course-expansion-20261009-night.js?v=20261009-night","course-expansion-20261017.js?v=20261114-walks-pedestrian","course-pet-access.js?v=20261114-walks-pedestrian","course-comfort.js?v=20261010-senior","course-addresses.js?v=20261114-walks-pedestrian","walk-tracker.js?v=20261005-offline","security-monitor.js?v=20261018-signal-filter","/photo-display.js?v=20261018-r2","/privacy-settings.js?v=20261018-choice");
SHELL_FILES.push('/product-ui.css?v=20261103-support','/product-motion.js?v=20261024-polish');
SHELL_FILES.push('/assets/fonts/home-sans-subset.woff2','/internal-pages.css?v=20261026-controls4-final');
// Warm the same offline shell once per URL, with bounded network concurrency.
// A failed optional asset must not prevent the remaining shell from being cached.
async function warmShell(){
 const cache=await caches.open(CACHE_NAME),paths=[...new Set(SHELL_FILES.map(path=>new URL(path,self.location.href).href))];
 let cursor=0;
 await Promise.all(Array.from({length:4},async()=>{while(cursor<paths.length){const path=paths[cursor++];try{await cache.add(path);}catch{}}}));
}
self.addEventListener('install',event=>{event.waitUntil(warmShell().then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('balzaguk-shell-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
function offlineNotice(){
 const html=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>인터넷 연결을 확인해 주세요 | 발자국</title><link rel="stylesheet" href="/internal-pages.css?v=20261026-quality8">
<main class="wrap"><h1>인터넷 연결을 확인해 주세요</h1><p>이 기기에 저장된 페이지가 없어요. 다시 연결되면 이 주소에서 이어 볼 수 있어요.</p>
<nav class="quick-links" aria-label="페이지 이동"><a href="">다시 시도</a><a href="/">발자국 홈</a></nav></main></html>`;
 return new Response(html,{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch',event=>{
 if(event.request.method!=='GET')return;
 const url=new URL(event.request.url),navigation=url.origin===self.location.origin&&event.request.mode==='navigate';
 if(url.origin===self.location.origin&&/^\/(?:admin-panel\.(?:html|js|css)|admin-affiliate\.js|admin-bot-panel\.js)$/.test(url.pathname))return;
 if(!navigation&&!allowed.has(url.href))return;
 event.respondWith(fetch(event.request,navigation?{cache:'no-cache'}:undefined).then(response=>{
  if(response.ok){
   const copy=response.clone();
   event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy)).catch(()=>{}));
  }else if(navigation&&(response.status===404||response.status===410)){
   event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.delete(event.request,{ignoreSearch:true})).catch(()=>{}));
  }
  return response;
 }).catch(async()=>{
  const cache=await caches.open(CACHE_NAME).catch(()=>null);
  const hit=await cache?.match(event.request);
  if(hit)return hit;
  if(!navigation)return Response.error();
  if(url.pathname==='/'||url.pathname==='/index.html'){
   const home=await cache?.match('./index.html')||await cache?.match('./');
   if(home)return home;
  }
  return offlineNotice();
 }));
});

SHELL_FILES.push("course-expansion-20261017.js?v=20261114-walks-pedestrian");

SHELL_FILES.push('/place-photos.js?v=20261026-gallery');

SHELL_FILES.push('/home-scenes.css?v=20261030-clean-hero-divider','/home-scenes.js?v=20261024-polish');

SHELL_FILES.push('/home-places.css?v=20261023-type','/home-places.js?v=20261017-shopping');

SHELL_FILES.push('/weather-widget.js?v=20261017-simple');

// Include every late-added public module; weather responses stay outside the shell cache.
SHELL_FILES.push('/photo-display.js?v=20261018-r2');
SHELL_FILES.push("/hero-park.css?v=20261111-stat-solid","/hero-park.js?v=20261031-breeze","/hero-park-player.js?v=20261031-meadow","/assets/hero-park/poster.webp","/assets/hero-park/gallop-v1/frames.json","/assets/hero-park/gallop-v1/pom-00.webp","/assets/hero-park/gallop-v1/pom-01.webp","/assets/hero-park/gallop-v1/pom-02.webp","/assets/hero-park/gallop-v1/pom-03.webp","/assets/hero-park/gallop-v1/pom-04.webp","/assets/hero-park/gallop-v1/pom-05.webp","/assets/hero-park/gallop-v1/maltese-00.webp","/assets/hero-park/gallop-v1/maltese-01.webp","/assets/hero-park/gallop-v1/maltese-02.webp","/assets/hero-park/gallop-v1/maltese-03.webp","/assets/hero-park/gallop-v1/maltese-04.webp","/assets/hero-park/gallop-v1/maltese-05.webp","/assets/hero-park-preview/desktop-1280.webp","/assets/hero-park-preview/desktop-1920.webp","/assets/hero-park-preview/mobile-480.webp","/assets/hero-park-preview/mobile-960.webp");
// Retain the previous CSS import while already-open documents refresh.
SHELL_FILES.push('/ui-control-tokens.css?v=20261026-controls4-final','/internal-pages.css?v=20261024-third-layout');
SHELL_FILES.push('/place-presentation.js?v=20261026-quality8','/card-media.js?v=20261026-quality8','/card-media.css?v=20261026-quality8','/internal-pages.css?v=20261026-quality8');
SHELL_FILES.push('/place-search.js?v=20261027-quality10-search','/place-search.js?v=20261027-quality11-search');
SHELL_FILES.push('/public-update.js?v=20261026-quality9','/photo-display.js?v=20261026-quality9','/place-photos.js?v=20261113-venue-followup');
SHELL_FILES.push('/traffic.js?v=20261101-measurement','/traffic.js?v=20261104-commercial');
SHELL_FILES.push('/card-media.js?v=20261027-quality10');
SHELL_FILES.push('/assets/course-photos/pet_20261012c_d79bd99d8905.webp');
SHELL_FILES.push('/home-browse.css?v=20261102','/home-browse.js?v=20261102');
SHELL_FILES.push('/correction-request.css?v=20261106-corrections','/correction-request.js?v=20261106-corrections');
const allowed=new Set(SHELL_FILES.map(path=>new URL(path,self.location.href).href));
