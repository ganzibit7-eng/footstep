import Conditions from '../place-conditions.js';
import {landingReview,reviewedFacts} from './reviewed-pet-facts.mjs';

// Only explicit, single-scope limits can narrow search. No inference from size
// words, business type, the presence of a terrace, or blank fields.
export function extractVisitRules(rows) {
 const rules={};
 if(rows.some(r=>/상충|과거 자료|당시|미확정|현재 허용 확정 아님/.test(r.label+' '+r.value)))return {};
 const fields=rows.filter(r=>/구역|동반|준비|체중|허용|견종|출입|좌석|실내/.test(r.label))
   .map(r=>String(r.value||'').normalize('NFKC').replace(/\s+/g,' ').trim());
 const text=fields.join('\n');
 const bounds=[...text.matchAll(/(\d+(?:\.\d+)?)\s*kg\s*(이하|미만|이내)/gi)];
 const unique=new Set(bounds.map(m=>Number(m[1])+(m[2]==='미만'?'<':'≤')));
 const compact=text.replace(/[ \t]/g,'');
 // The passenger limit on trains can include the carrier. A fee threshold or
 // a restriction on just one room/zone is not a venue-wide weight allowance.
 const combined=/합산|합쳐|합계|총(?:무게|중량|체중)|(?:케이스|케이지|이동장|가방|캐리어).{0,5}포함|포함.{0,6}(?:무게|중량)/.test(compact);
 const range=/\d(?:kg)?[~∼–—-]\d|kg(?:당|까지|이상|초과|부터)|\d(?:kg|킬로그램).{0,2}(?:~|∼)/i.test(compact);
 const ambiguous=/kg(?:미만|이하|이내)(?:의|인)?(?:소형견|강아지|반려견|반려동물)?(?:은|는|도|만)?(?:동반|입장|입실|출입|숙박)?(?:금지|불가|제한|제외|무료|유료|요금|상담|문의|예약전에숙소와상담|할수없|들어갈수없)|(?:실내|야외|루프탑|디럭스)(?:구역)?(?:는|은|에서만?)\d+(?:\.\d+)?kg|(?:입장|동반|출입)(?:금지|불가)[:：]\d+kg/i.test(compact);
 if(unique.size===1 && !combined && !range && !ambiguous && (text.match(/\d\s*(?:kg|킬로그램)/gi)||[]).length===bounds.length && !/이상|초과|또는\s*\d+개월|부터/.test(text)){
  const m=bounds[0];
  if(Number(m[1])>0&&Number(m[1])<=100)rules.kg=Number(m[1])*(m[2]==='미만'?-1:1);
 }
 const caps=[...text.matchAll(/(?<!\d)(최대\s*)?([1-9]|한|두|세|네)\s*마리(\s*(?:까지|이하|한정|만))?/g)];
 const counts=new Set(caps.map(m=>Number(m[2])||' 한두세네'.indexOf(m[2])));
 if(counts.size===1 && caps.some(m=>m[1]||m[3]) && !/인당|명당|사람당|보호자당|1인기준|합산|합쳐|마리(?:이상|초과|부터|까지무료|까지요금|까지동반불가|만불가)|\d[~∼–—-]\d|다른구역|그외는별도문의|\d{2,}마리/.test(compact))rules.dogs=[...counts][0];
 // Keep field boundaries intact. Words from two unrelated fields cannot
 // form a permission, and a negative or uncertain statement takes priority.
 const blocked='(?:불가|금지|안됨|불허|불가능|할수없|미허용|가능하지않|가능여부|여부는문의|가능으로안내하지|가능하지는않|가능한지|가능아님)';
 const denies=scope=>new RegExp('(?:'+scope+')[^,;·.\\n]{0,15}'+blocked).test(compact);
 const both=/실내[‧·]외전체동반가능/.test(compact);
 if(!denies('실내|건물안|매장내부') && !/(?:야외|실외|테라스)(?:에서)?만(?:동반)?가능/.test(compact) &&
   (both||/실내매장에입장할수있습니다|실내쇼핑공간에동반할수있습니다|일부실내에동반가능|이동가방으로만실내동반가능|실내(?:좌석)?동반가능(?!으로)|실내는\d+kg이하반려견만입장할수있/.test(compact)))rules.indoor=1;
 const terrace=/테라스(?:존만허용|한정반려동물동반가능|에서동반식사가능|에서만동반가능|에만동반이가능|에서동반가능|식사구역에서동반가능|와루프탑에서동반가능|와정원내시설에서만동반가능|만가능)|동반가능구역은3층테라스|반려동물동반시테라스이용만가능/;
 if(!denies('테라스')&&terrace.test(compact))rules.terrace=1;
 if(!denies('야외|실외')&&(both||rules.terrace&&/야외테라스/.test(compact)||/야외생태공원동반가능|반려견과야외정원과돔텐트를이용할수있|야외와신관일부실내에동반가능|야외놀이공간입니다\.동물등록을마친반려견|야외공간에한해반려견동반|야외산책로에반려견을동반할수있|야외산책로만가능/.test(compact)))rules.outdoor=1;
 const carrierRequired=/(?:이동장|이동가방|캐리어)(?:이용|사용|탑승|지참|에넣어입장)?필수(?!(?:사항)?(?:는|가|이)?아)|캐리어에넣어실내매장에입장|이동장또는이동가방으로만실내동반가능/;
 const alternative=/(?:또는|혹은|이나|거나|\/)(?:반려동물)?(?:이동장|캐리어)|(?:이동장|이동가방|캐리어)(?:이용|사용|탑승|지참)?(?:또는|혹은|이나|\/)(?!이동가방|이동장|캐리어)|(?:이동장|캐리어|이동가방)(?:없이|불필요|선택|미사용가능)|(?:목줄|유모차|개모차|리드줄)(?:착용|사용)?(?:및|,|·)이동장(?:이용|사용)?필수|이동장.{0,12}또는목줄/.test(compact);
 if(carrierRequired.test(compact)&&!alternative)rules.carrier=1;
 return Object.keys(rules).length?{visit:rules}:{};
}
export function visitRules(item){
 if(Conditions.evidence.caution(item))return {};
 const landing=landingReview(item);
 if(landing)return landing.restricted?{}:{visit:{outdoor:1}};
 return extractVisitRules([...Conditions.get(item),...(reviewedFacts(item)||[])]);
}
