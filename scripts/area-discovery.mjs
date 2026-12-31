// Use only the current build's published administrative areas. No distance inference.
import {listingCopy} from './listing-copy.mjs';
const district=/^\/(places|courses)\/regions\/([a-z]+)\/areas\/([\w-]+)\/(?:([\w-]+)\/)?$/;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Each suggestion must still have both matching names and addresses on this page.
const tips=[
 ['경기 광주시',[['남한산성카페 류','남한산성면'],['카페 들','남한산성면']],'남한산성면에서 쉬어 간다면 남한산성카페 류와 카페 들의 영업시간과 주차 안내를 비교해 보세요.'],
 ['부산 기장군',[['카페윤','기장해안로'],['해풍가마솥','연화1길']],'바닷가 쪽에서 찾는다면 기장해안로의 카페윤과 연화1길의 해풍가마솥부터 살펴보세요.'],
 ['경북 포항시',[['딥스온 카페','남구 호미곶면'],['러블랑키친','북구 송라면']],'호미곶면의 딥스온 카페는 남구에, 송라면의 러블랑키친은 북구에 있어요. 가려는 방향부터 골라 보세요.'],
 ['강원 춘천시',[['감자밭','춘천시'],['유기농카페','춘천시']],'감자밭과 유기농카페는 이용 가능한 공간과 준비물이 달라요. 먼저 두 곳의 동반 수칙을 비교해 보세요.'],
 ['경기 가평군',[['동기간','보납로'],['가평카페109','축령로']],'가평읍에서 식사한다면 동기간을, 상면에서 잠깐 쉬어 간다면 가평카페109를 살펴보세요.'],
 ['서울 서대문구',[['키노 연희','연희로'],['예스리 토스트','거북골로']],'연희로의 키노 연희와 거북골로의 예스리 토스트처럼 산책을 마칠 동네를 기준으로 골라 보세요.']
];
export function districtTools(hubs){
 const index=new Map(hubs.map(h=>[h.path,h]));
 function links(region,slug,exclude){
  const suffix='regions/'+region+'/areas/'+slug+'/';
  return [['/courses/'+suffix,'산책 코스'],['/places/'+suffix+'cafes/','식당·카페'],['/places/'+suffix+'parks/','공원·관광'],['/places/'+suffix,'장소 전체']]
   .filter(([path])=>path!==exclude&&index.has(path));
 }
 function intro(hub,page,items){
  const match=district.exec(hub.path);
  if(!match||match[1]!=='places')return null;
  const area=hub.label.split(' 애견동반')[0];
  const tip=match[4]==='cafes'&&tips.find(([key,examples])=>key===area&&examples.every(([name,address])=>items.some(i=>i.name===name&&i.address?.includes(address))));
  const names=[...new Set(items.map(i=>i.name.trim()).filter(name=>name&&name.length<=19))].slice(0,2);
  const copy=listingCopy(hub.type,hub.label);
  const lead=tip?tip[2]:(names.length===2?names.join(' · ')+' 등 '+(page===1?'':'이번 페이지 ')+items.length+'곳의 '+({stay:'객실 조건과 입퇴실 안내',camping:'사이트별 허용 범위와 시설',park:'출입 구역과 산책 수칙',dining:'동반 가능한 좌석과 이용 시간',retail:'매장별 출입 조건',place:'반려견 동반 기준'}[copy.kind]||'이용 안내')+'를 살펴보세요.':copy.intro);
  const jump=links(match[2],match[3],hub.path).slice(0,3).map(([path,label])=>'<a href="'+path+'">'+label+' <b>'+index.get(path).items.length+'</b></a>').join('');
  return {
   description:hub.label+' '+hub.items.length+'곳. '+lead+(page>1?' '+page+'페이지.':''),
   html:'<div class="area-lead"><p>'+esc(lead)+'</p>'+(jump?'<nav aria-label="'+esc(area)+'에서 함께 찾기">'+jump+'</nav>':'')+'</div>',
   note:copy.note
  };
 }
 function detail(html,item,type,region,area){
  if(!area||!region||!['courses','facilities'].includes(type.table))return html;
  const slug=Buffer.from(area,'utf8').toString('base64url');
  if(type.table==='courses'){
   const next=links(region,slug).find(([p])=>p.endsWith('/cafes/'));
   if(!next)return html;
   return html.replace(/(<section class="detail-section" id="detail-conditions">[\s\S]*?)(<\/section><\/section>|<\/section>(?=<(?:section|aside|div) [^>]*id="detail-(?:visit|sources)"))/,(_,start,end)=>{
    const link='<p class="district-stop"><a href="'+next[0]+'">'+esc(area)+' 반려견 동반 식당·카페 '+index.get(next[0]).items.length+'곳 보기</a></p>';
    return start+end.replace(/<\/section>$/,link+'</section>');
   });
  }
  // Move one existing, already cross-checked link forward without duplicating it.
  const nav=html.match(/<nav aria-label="관련 장소 목록"[^>]*>[\s\S]*?<\/nav>/)?.[0];
  if(!nav||!html.includes('id="detail-conditions"'))return html;
  const matches=[...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)];
  const target=matches.filter(([,url])=>{
   const m=district.exec(url);
   return m&&m[1]==='places'&&m[2]===region&&m[3]===slug&&index.get(url)?.items.some(i=>i.id===item.id);
  }).at(-1);
  if(!target||matches.length<2)return html;
  const [,url,label]=target;
  const text=label.replace(' 애견동반 ',' '),link='<a class="vt-district" href="'+url+'">'+text+' '+index.get(url).items.length+'곳 보기</a>';
  const moved=html.replace(/(<section class="detail-section" id="detail-conditions">[\s\S]*?)(<\/section>)/,(_,before,end)=>before+link+end);
  const rest=matches.filter(m=>m!==target).map(m=>m[0]).join(' · ');
  return moved===html?html:moved.replace(nav,()=>nav.slice(0,nav.indexOf('>')+1)+rest+'</nav>');
 }
 return {intro,detail};
}
