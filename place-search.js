(function(root){
  'use strict';
  var categories=['공원관광','쇼핑','숙소','식당카페','캠핑'];
  var durations={'30':'30분 이하','60':'30분 초과~1시간','120':'1시간 초과~2시간','over120':'2시간 초과'},difficulties=['쉬움','보통','어려움'];
  var textIndex=new WeakMap();
  var regionLabels={'서울특별시':'서울','서울시':'서울','경기도':'경기','부산광역시':'부산','인천광역시':'인천','대구광역시':'대구','광주광역시':'광주','대전광역시':'대전','울산광역시':'울산','세종특별자치시':'세종','강원특별자치도':'강원','강원도':'강원','전북특별자치도':'전북','전라북도':'전북','전라남도':'전남','충청북도':'충북','충청남도':'충남','경상북도':'경북','경상남도':'경남','제주특별자치도':'제주','제주도':'제주'};
  var regionPattern=new RegExp('(^|\\s)('+Object.keys(regionLabels).join('|')+')(?=\\s|$)','g');
  function normalize(value){return String(value||'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d\ufeff]/g,'').replace(/[·ㆍ]/g,' ').replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ').trim().replace(regionPattern,function(_,space,label){return space+regionLabels[label];});}
  function compact(value){return normalize(value).replace(/\s/g,'').replace(/([가-힣a-z])[-_]+(?=[가-힣a-z])/g,'$1');}
  function compactField(value){var text=String(value||'').toLowerCase();if(/[\u0300-\u036f\u1100-\u11ff\u3130-\u318f\uff00-\uffef]/.test(text))text=text.normalize('NFKC');return text.replace(/[\s·ㆍ\u200b-\u200d\ufeff]/g,'').replace(/[‐‑‒–—−]/g,'-').replace(/([가-힣a-z])[-_]+(?=[가-힣a-z])/g,'$1');}
  function terms(value){return normalize(value).split(/\s+/).filter(Boolean).map(compact);}
  function wordPattern(value){var chars=Array.from(value),escape=function(c){return '\\u{'+c.codePointAt(0).toString(16)+'}';};return new RegExp(chars.map(function(c,i){var gap=/[가-힣a-z]/.test(c)&&/[가-힣a-z]/.test(chars[i+1]||'')?'[\\s·ㆍ\\u200b-\\u200d\\ufeff_‐‑‒–—−-]*':'[\\s·ㆍ\\u200b-\\u200d\\ufeff]*';return escape(c)+(i<chars.length-1?gap:'');}).join(''),'u');}
  function searchable(item){
    var prior=textIndex.get(item);
    if(prior&&prior.name===item.name&&prior.region===item.region&&prior.info===item.info&&prior.conditions===item.conditions)return prior;
    var text=[item.name,item.region,item.info,item.conditions].join(' \u0000 ').toLowerCase();
    if(/[\u0300-\u036f\u1100-\u11ff\u3130-\u318f\uff00-\uffef]/.test(text))text=text.normalize('NFKC');
    var value={name:item.name,region:item.region,info:item.info,conditions:item.conditions,text:text};textIndex.set(item,value);return value;
  }
  function category(item){return item.kind==='facilities'?(item.info||'').split(' · ').pop():'';}
  var regionKeys={서울:'seoul',경기:'gyeonggi',인천:'incheon',부산:'busan',대구:'daegu',대전:'daejeon',광주:'gwangju',세종:'sejong',울산:'ulsan',강원:'gangwon',경북:'gyeongbuk',경남:'gyeongnam',충북:'chungbuk',충남:'chungnam',전북:'jeonbuk',전남:'jeonnam',제주:'jeju'};
  var professionalKinds={동물병원:'vet',동물약국:'pharmacy',애견미용:'grooming',반려견미용:'grooming',애견호텔:'boarding',펫택시:'transport'};
  var categoryWords={카페:'식당카페',식당:'식당카페',음식점:'식당카페',식당카페:'식당카페',숙소:'숙소',캠핑장:'캠핑',캠핑:'캠핑',관광지:'공원관광',공원:'공원관광'};

  // Interpret complete words only. Never silently discard an unrecognised place
  // name or mutate the submitted text, explicit filters, history or shared URL.
  function searchIntent(state){
    var raw=normalize(state.q), result={words:terms(raw),labels:[]};
    if(!raw)return result;
    var tokens=raw.replace(/(애견|반려견|반려동물|강아지)\s*동반\s*(?:가능한|가능)?/g,' 동반 ')
      .replace(/(대형견|실내)\s*(?:동반|입장|출입)?\s*가능(?:한)?/g,' $1 가능 ')
      .replace(/(실내|대형견|테라스|야외|실외)동반/g,'$1 동반').replace(/(\d+)\s*(분|시간)(?:\s*(?:이하|이내))?/g,' $1$2 ')
      .replace(/배변\s*봉투\s*함/g,'배변봉투함').replace(/산책\s*코스/g,'산책코스')
      .replace(/동물\s*(병원|약국)/g,'동물$1').trim().split(/\s+/);
    var region=tokens.find(w=>Object.hasOwn(regionKeys,w)),pro=tokens.find(w=>Object.hasOwn(professionalKinds,w));
    if(pro){
      var params=new URLSearchParams(),scope=region||state.region,keyword=tokens.filter(w=>w!==region&&w!==pro).join(' ');
      if(Object.hasOwn(regionKeys,scope))params.set('region',regionKeys[scope]);
      params.set('kind',professionalKinds[pro]);if(keyword)params.set('q',keyword);
      result.professional={href:'/pet-care/?'+params,label:[scope,pro].filter(Boolean).join(' ')+' 전문업소 찾기'};
      return result;
    }
    if(tokens.some(w=>/^(불가|제외|금지)$/.test(w)))return result;
    var dog=tokens.includes('동반'),large=tokens.includes('대형견'),requestsEntry=dog||tokens.includes('가능');
    var inside=tokens.includes('실내')&&requestsEntry,terrace=tokens.includes('테라스')&&requestsEntry,outside=(tokens.includes('야외')||tokens.includes('실외'))&&requestsEntry;
    var time=tokens.find(w=>/^(?:[1-9]\d?시간|[1-9]\d{0,2}분)$/.test(w));
    var easy=tokens.includes('쉬운')||tokens.includes('쉬움');
    var walk=tokens.includes('산책코스')||!!time||easy&&tokens.some(w=>/^(?:코스|산책|산책로|길)$/.test(w));
    var bin=tokens.includes('배변봉투함');
    var cat=tokens.find(w=>Object.hasOwn(categoryWords,w));
    // Retain ordinary one-word substring matches (e.g. a park in a course name).
    if(cat&&tokens.length===1&&!/^(카페|식당|음식점|캠핑장)$/.test(cat))cat='';
    if(!bin&&!walk&&!cat&&!large&&!inside&&!terrace&&!outside&&!dog)return result;
    var skip=new Set([region,cat,time]);
    if(bin)skip.add('배변봉투함');
    if(walk)for(var w of ['산책코스','산책','코스','쉬운','쉬움','길','산책로'])skip.add(w);
    if(dog||large||inside||terrace||outside)for(var w of ['애견','반려견','반려동물','강아지','동반','가능','가능한'])skip.add(w);
    if(large)skip.add('대형견');
    if(inside)skip.add('실내');
    if(terrace)skip.add('테라스');
    if(outside){skip.add('야외');skip.add('실외');}
    result.region=region;result.kind=bin?'bins':walk?'courses':'facilities';
    result.category=cat?categoryWords[cat]:'';
    result.minutes=time?parseInt(time,10)*(time.endsWith('시간')?60:1):null;
    result.easy=easy&&walk;result.large=large;result.inside=inside;result.terrace=terrace;result.outside=outside;
    result.admission=large||inside||terrace||outside;
    result.dogEntry=dog;
    result.words=tokens.filter(w=>!skip.has(w)).map(compact);
    result.labels=[region,bin?'배변봉투함':walk?'산책코스':result.category==='식당카페'?'식당·카페 통합':result.category||'동반 장소',
      result.minutes&&result.minutes+'분 이하',result.easy&&'등록 난이도 쉬움',large&&'대형견',inside&&'실내',terrace&&'테라스',outside&&'야외',result.admission&&'조건부 동반 포함'].filter(Boolean);
    return result;
  }
  // A category, venue name, or generic "pets welcome" is never evidence that a
  // particular size or space is allowed. Fail closed on conflicting restrictions.
  function largeDogNote(item){
    const value=String(item.conditions||'').split(' · 준비물:')[0];
    const site=value.match(/(\d+\s*~\s*\d+번)\s*:\s*대형견 전용 사이트/);
    if(site)return site[1]+' 대형견 전용 사이트 · 다른 구역은 상세 확인';
    if(value.includes('개월 미만 대형견'))return value.length<=45?value:'연령·체중 제한 · 상세 확인';
    if(value.includes('여름에만 동반 가능'))return '대형견은 여름에만 동반 가능 · 야외 테이블 기준 확인';
    const explicit=value.match(/대형견 (?:\d+~\d+마리까지 )?가능(?:\(\d+kg 이상\))?/);
    return explicit?explicit[0]+' · 상세 조건 확인':'대형견 동반 조건은 상세에서 확인하세요.';
  }
  function admission(item,intent){
    if(!intent.admission)return true;
    if(intent.terrace&&item.visit?.terrace!==1||intent.outside&&item.visit?.outdoor!==1)return false;
    var rules=[String(item.conditions||'').split(' · 준비물:')[0],...(item.facts||[]).filter(r=>/견종|크기|체중|허용|동반|출입|이용 구역/.test(r.label)).map(r=>r.value)].filter(Boolean).join('\n');
    if(/상충|불일치|서로 다|보조견만|안내견만|과거 자료|미확정|허용 확정 아님/.test(rules))return false;
    if(intent.large){
      if(!intent.inside&&!intent.terrace&&!intent.outside&&/\d+\s*~\s*\d+번\s*:\s*대형견 전용 사이트/.test(rules)&&!/대형견 전용 사이트.{0,10}(?:폐지|운영 중단|이용 불가)/.test(rules))return true;
      if(/대형견[^.!?\n]{0,30}(?:불가|제외|금지|불허|안 됨|제한|미확인|문의|없습|없음|폐지|중단)|(?:소형견|중형견)(?:만| 전용)/.test(rules))return false;
      if(!/대형견(?:도|이|은|까지|만)?\s*(?:[가-힣]{1,5}에만\s*|\d+\s*~\s*\d+마리까지\s*)?(?:(?:동반|출입|입장|이용)\s*)?(?:가능(?!하지|하진| 여부|할 수도)|허용(?!하지)|전용)/.test(rules))return false;
    }
    if(intent.inside){
      if(/실내[^.!?\n]{0,30}(?:불가|제외|금지|불허|제한|미확인|문의|없습|없음)|(?:야외|실외|테라스)만/.test(rules))return false;
      if(item.visit?.indoor!==1&&!/실내(?:에서|도|는|에)?\s*(?:반려견과?\s*)?(?:동반|출입|입장|이용)\s*(?:가능(?!하지| 여부)|허용(?!하지)|할 수 있)/.test(rules))return false;
    }
    return true;
  }
  function companionKnown(item){
    return item.kind==='facilities'&&Array.isArray(item.facts)&&item.facts.some(function(r){
      if(!/허용|견종|크기|체중|준비|목줄|이동장|동반|출입|반려동물 이용/.test(r.label||'')||/미확인|미확정|문의|상세 확인|확인 필요|재확인|고캠핑 공식|공식 허용|공식 소개|공식 관광 소개/.test(r.value||''))return false;
      // A courtyard in the tourism introduction is not proof of pet access.
      // For prose fields, the specific rule must occur in the pet clause itself.
      var direct=/견종|크기|체중|허용.*구역|동반.*구역|준비|목줄|이동장/.test(r.label||'');
      return String(r.value||'').split(/(?<=[.!?])\s+|[※\n]/).some(function(part){return /목줄|입마개|이동장|켄넬|케이지|전구역|일부구역|테라스|객실|실내|실외|야외|마당|마리|마릿|소형|대형|중형|kg|㎏|견종|맹견|사이트|배변|입장|출입|요금/i.test(part)&&(direct||/반려|동반|견|목줄|입마개|이동장|켄넬|케이지/.test(part)||/^(?:실내|실외|야외|테라스|객실|전구역|일부구역).{0,12}(?:가능|불가|금지|제한)/.test(part));});
    });
  }
  function factLabel(row){return /^(?:견종·크기 조건|견종·체중 기준)$/.test(row.label)&&/^(?:반려동물|반려견)$/.test(String(row.value).trim())?'동반 대상':row.label;}
  // Only link to an actually generated collection with eligible local records.
  // This is a regional/category collection, not a claim to match the query word.
  function curationDestination(scopes,state){
    if(state.kind&&state.kind!=='facilities'||!Array.isArray(scopes))return null;
    return scopes.find(r=>r.region===(state.region||'')&&r.category===(state.category||'')&&/^\/places\/(?:regions\/[a-z-]+\/(?:[a-z-]+\/)?|[a-z-]+\/)$/.test(r.path||''))||null;
  }
  // Read only the labelled public facts, never infer ability or travel time
  // from a name, a distance, or an unverified route geometry.
  function courseFacts(item){
    if(item.kind!=='courses')return {minutes:null,difficulty:''};
    var facts=Array.isArray(item.facts)?item.facts:[],minutes=null;
    for(var label of ['공식 안내 시간','평지 예상 시간']){
      var row=facts.find(function(r){return r.label===label;}),match=String(row?.value||'').trim().match(/^(\d+)\s*분$/);
      if(match&&Number.isSafeInteger(Number(match[1]))&&Number(match[1])>0){minutes=Number(match[1]);break;}
    }
    var diff=facts.find(function(r){return r.label==='등록 난이도';})?.value;
    return {minutes:minutes,difficulty:difficulties.includes(diff)?diff:''};
  }
  function filter(data,state,officialGpx,intent=searchIntent(state)){
    var words=intent.words.map(wordPattern),exact=intent.kind&&!intent.admission?compact(state.q):'';
    var duration=Object.hasOwn(durations,state.duration)?state.duration:'',difficulty=difficulties.includes(state.difficulty)?state.difficulty:'';
    return data.filter(function(item){
      if((intent.dogEntry||intent.admission||state.pet)&&item.facts?.some(f=>f.label==='출입 제한'&&f.value.includes('동반 출입 원칙 금지')))return false;
      if(state.photo==='yes'&&!item.photo?.src)return false;
      if(state.gpx==='yes'&&(item.kind!=='courses'||!officialGpx?.has(item.path)))return false;
      if((state.kind&&item.kind!==state.kind)||(state.region&&item.region!==state.region)||(state.category&&category(item)!==state.category)||(state.pet&&!companionKnown(item)))return false;
      if(duration||difficulty){var facts=courseFacts(item);if(item.kind!=='courses'||difficulty&&facts.difficulty!==difficulty)return false;if(duration&&(facts.minutes===null||(duration==='over120'?facts.minutes<=120:facts.minutes>Number(duration)||duration==='60'&&facts.minutes<=30||duration==='120'&&facts.minutes<=60)))return false;}
      if(intent.kind){
        if(exact&&compactField(item.name)===exact)return true;
        if(item.kind!==intent.kind||intent.region&&item.region!==intent.region||intent.category&&category(item)!==intent.category)return false;
        if(intent.minutes||intent.easy){
          var course=courseFacts(item);
          if(intent.minutes&&(!course.minutes||course.minutes>intent.minutes)||intent.easy&&course.difficulty!=='쉬움')return false;
        }
        if(!admission(item,intent))return false;
      }
      if(!words.length)return true;var text=searchable(item);return words.every(function(word){return word.test(text.text);});
    });
  }
  function ordered(data,sort,q){
    if(sort==='relevance'&&terms(q).length){
      var words=terms(q),whole=compact(q);
      return data.map(function(item,index){var record=searchable(item),name=record.nameKey||(record.nameKey=compactField(item.name)),n=words.filter(function(w){return name.includes(w);}).length;return {item:item,index:index,level:name===whole?4:name.startsWith(whole)?3:n===words.length?2:n?1:0,n:n};}).sort(function(a,b){return b.level-a.level||b.n-a.n||a.index-b.index;}).map(function(row){return row.item;});
    }
    if(sort==='conditions')return data.slice().sort(function(a,b){return Number(companionKnown(b))-Number(companionKnown(a))||Number(!!b.photo)-Number(!!a.photo);});
    if(sort==='name')return data.slice().sort(function(a,b){return a.name.localeCompare(b.name,'ko');});
    if(sort==='photos')return data.slice().sort(function(a,b){return Number(!!b.photo)-Number(!!a.photo);});
    return data;
  }
  function conditionRows(text){
    var raw=String(text||'동반 구역·크기 제한·준비물은 상세에서 확인하세요. 자료에 없는 조건은 미확인입니다.');
    var split=raw.indexOf(' · 준비물:');
    return split<0?[['동반 조건',raw]]:[['동반 조건',raw.slice(0,split)],['준비물',raw.slice(split+' · 준비물:'.length).trim()]];
  }
  // Keep the full public index out of first paint. One pending request is shared
  // across rapid filter changes; failed attempts can be explicitly retried.
  function createDataSource(initial,fetcher,options){
    if(initial?.version===2)return partitionedSource(initial,fetcher,options);
    options=options||{};var loaded=Array.isArray(initial)?initial:null,pending=null,failed=false;
    var valid=initial&&initial.version===1&&/^\/assets\/search-data\/(?:discover(?:\.json\?v=[a-f0-9]{16}|-[a-f0-9]{16}\.json)|part-[a-f0-9]{16}\.json)$/.test(initial.src)&&Number.isSafeInteger(initial.count)&&initial.count>0;
    return {regions:loaded?Array.from(new Set(loaded.map(function(r){return r.region;}).filter(Boolean))):Array.isArray(initial?.regions)?initial.regions:[],count:loaded?loaded.length:valid?initial.count:0,peek:function(){return loaded;},load:function(){
      if(loaded)return Promise.resolve(loaded);if(pending)return pending;
      if(!valid||typeof fetcher!=='function')return Promise.reject(new Error('Search index unavailable'));
      var controller=typeof AbortController==='function'?new AbortController():null,timer;
      var timeout=new Promise(function(_,reject){timer=setTimeout(function(){controller?.abort();reject(new Error('Search index timeout'));},options.timeoutMs||15000);});
      var request=Promise.resolve().then(function(){return fetcher(initial.src,{credentials:'omit',referrerPolicy:'no-referrer',cache:failed?'reload':'force-cache',...(controller?{signal:controller.signal}:{})});}).then(function(response){if(!response.ok)throw new Error('Search index response');return response.json();}).then(function(rows){
        if(!Array.isArray(rows)||rows.length!==initial.count||!rows.every(function(r){return r&&typeof r.name==='string'&&typeof r.path==='string'&&/^\/(?:places|courses|bins)\/[^?#]+\/$/.test(r.path)&&['facilities','courses','bins'].includes(r.kind);}))throw new Error('Search index format');return rows;
      });
      pending=Promise.race([request,timeout]).then(function(rows){loaded=rows;return rows;}).catch(function(error){failed=true;throw error;}).finally(function(){clearTimeout(timer);pending=null;});return pending;
    }};
  }
  function partitionedSource(manifest,fetcher,options){
    var parts=manifest.parts,indices=new Map(),loaders=new Map(),attempted=false,merged=null,fullPending=null;
    var valid=Array.isArray(parts)&&parts.length>0&&parts.every(p=>['facilities','courses','bins'].includes(p.kind)&&Number.isSafeInteger(p.count)&&p.count>0&&/^\/assets\/search-data\/part-[a-f0-9]{16}\.json$/.test(p.src))&&parts.reduce((n,p)=>n+p.count,0)===manifest.count&&new Set(parts.map(p=>p.src)).size===parts.length;
    if(!valid)return createDataSource({version:0},fetcher,options);
    var full=createDataSource({...manifest,version:1},fetcher,options);
    function selected(s){s=s||{};var a=parts.filter(p=>(!s.kind||p.kind===s.kind)&&(!s.category||p.kind==='facilities'&&p.category===s.category));return a.length===1?a[0]:null;}
    function part(p){if(!loaders.has(p.src))loaders.set(p.src,createDataSource({...p,version:1},async(url,settings)=>{
      var response=await fetcher(url,settings);return {ok:response.ok,json:async()=>{var body=await response.json();if(!body||!Array.isArray(body.indices)||!Array.isArray(body.rows)||body.indices.length!==p.count||body.rows.length!==p.count||new Set(body.indices).size!==p.count||body.indices.some(i=>!Number.isSafeInteger(i)||i<0||i>=manifest.count))throw Error('Search partition format');indices.set(p.src,body.indices);return body.rows;}};
    },options));return loaders.get(p.src);}
    function join(){var rows=new Array(manifest.count),seen=0;for(var p of parts){var data=part(p).peek();if(!data)return null;data.forEach((r,i)=>{var index=indices.get(p.src)[i];if(rows[index])throw Error('Duplicate search partition');rows[index]=r;seen++;});}if(seen!==manifest.count||rows.some(r=>!r))throw Error('Incomplete search partition');return rows;}
    return {count:manifest.count,regions:manifest.regions,peek:function(s){return full.peek()||merged||(selected(s)?part(selected(s)).peek():null);},load:function(s){
      if(full.peek()||merged)return Promise.resolve(full.peek()||merged);if(fullPending)return fullPending;
      var p=selected(s);if(p){attempted=true;return part(p).load();}
      if(!attempted){fullPending=full.load().finally(()=>{fullPending=null;});return fullPending;}
      return Promise.all(parts.map(p=>part(p).load())).then(()=>merged=join());
    }};
  }
  if(typeof module==='object'&&module.exports){module.exports={searchIntent:searchIntent,filter:filter,category:category,ordered:ordered,conditionRows:conditionRows,createDataSource:createDataSource,companionKnown:companionKnown,curationDestination:curationDestination,normalize:normalize,courseFacts:courseFacts,factLabel:factLabel};return;}
  var manifest=JSON.parse(document.getElementById('place-data').textContent);
  var officialGpx=new Set(Array.isArray(manifest.officialGpx)?manifest.officialGpx:[]);
  var photoOnly=document.getElementById('place-photo'),gpx=document.getElementById('place-gpx');
  var source=createDataSource(manifest,root.fetch?.bind(root)),data=source.peek(),ticket=0,form=document.getElementById('place-search'),query=document.getElementById('place-query'),kind=document.getElementById('place-kind'),region=document.getElementById('place-region'),type=document.getElementById('place-category'),list=document.getElementById('place-results'),count=document.getElementById('place-count'),more=document.getElementById('place-more'),limit=20,matches=[];

  source.regions.slice().sort(function(a,b){return a.localeCompare(b,'ko');}).forEach(function(name){var option=document.createElement('option');option.value=name;option.textContent=name;region.append(option);});
  var sortChosen=false,sort=document.getElementById('place-sort'),title=document.getElementById('discovery-title'),pet=document.getElementById('place-pet-known');
  var courseOptions=document.getElementById('place-course-options'),duration=document.getElementById('place-duration'),difficulty=document.getElementById('place-difficulty');
  if(sort&&!sort.querySelector('option[value="relevance"]')){var relevant=document.createElement('option');relevant.value='relevance';relevant.textContent='검색어 관련성';sort.append(relevant);}
  var curatedEntry=document.getElementById('place-curation-entry'),curatedScopes=[];
  try{curatedScopes=JSON.parse(document.getElementById('place-curation-scopes')?.textContent||'[]');}catch(_){}
  function collectionEntry(value){
    if(!curatedEntry)return;curatedEntry.replaceChildren();curatedEntry.hidden=true;
    var destination=matches.length?curationDestination(curatedScopes,value):null;if(!destination)return;
    var link=document.createElement('a');link.href=destination.path+'#prepared-places';link.textContent=[value.region,value.category?type.options[type.selectedIndex].textContent:''].filter(Boolean).join(' · ')+' 사진·동반 조건 자료 모아보기 ↗';curatedEntry.append(link);curatedEntry.hidden=false;
  }
  var options=document.getElementById('place-filter-options'),selection=document.getElementById('place-filter-selection');
  // Native history still owns navigation. Restore only a back/forward document
  // whose asynchronous result list was not present when native scroll ran.
  var returnPosition=null;
  try{if(root.performance?.getEntriesByType('navigation')[0]?.type==='back_forward'){var saved=JSON.parse(root.sessionStorage.getItem('paw-directory-return')||'null');if(saved&&saved.url===root.location.href&&Number.isFinite(saved.y)&&saved.y>=0)returnPosition=saved.y;}}catch(_){}
  root.addEventListener?.('pagehide',function(){try{root.sessionStorage.setItem('paw-directory-return',JSON.stringify({url:root.location.href,y:root.scrollY}));}catch(_){}});
  ['pointerdown','wheel','keydown'].forEach(function(name){root.addEventListener?.(name,function(){returnPosition=null;},{passive:true,once:true});});
  function restorePosition(){if(returnPosition===null)return;var y=returnPosition;returnPosition=null;root.requestAnimationFrame?.(function(){root.scrollTo({top:y,behavior:'instant'});});}
  // Collapse only on first mobile entry. Later searches never close a user's open controls.
  if(options&&root.matchMedia?.('(max-width:600px)').matches)options.open=false;
  function state(){return {q:query.value.trim().slice(0,100),kind:kind.value,region:region.value,category:type.value,...(pet?.checked?{pet:'known'}:{}),...(duration?.value?{duration:duration.value}:{}),...(difficulty?.value?{difficulty:difficulty.value}:{}),...(photoOnly?.checked?{photo:'yes'}:{}),...(gpx?.checked?{gpx:'yes'}:{})};}
  var applied={},intent={},shareButton=document.getElementById('place-share-search'),shareStatus=document.getElementById('place-share-status'),shareField=document.getElementById('place-share-address'),shareUrl='';
  function writeConditions(url){
    for(var key of ['q','kind','region','category','pet','duration','difficulty','photo','gpx','sort']){
      if(applied[key])url.searchParams.set(key,applied[key]);else url.searchParams.delete(key);
    }
    return url;
  }
  function updateShare(active){
    if(!shareButton||!root.PawShare)return;
    var next=active?writeConditions(new URL('/discover.html',root.location.href)).href:'';
    if(next!==shareUrl){shareStatus.textContent='';shareField.hidden=true;shareField.value='';}
    shareUrl=next;
    shareButton.parentElement.hidden=!active;
  }
  shareButton?.addEventListener('click',async function(){
    if(!shareUrl||shareButton.disabled)return;
    var url=shareUrl;
    shareButton.disabled=true;
    try{
      var result=await root.PawShare.send({url:url,title:'발자국 · 산책코스와 동반 장소 검색'});
      if(url!==shareUrl)return;
      shareField.hidden=result.state!=='manual';
      shareStatus.textContent=result.state==='copied'?'검색 조건 링크를 복사했어요.':result.state==='manual'?'아래 주소를 복사해 주세요.':'';
      if(result.state==='manual'){shareField.value=url;shareField.focus();shareField.select();}
    }finally{shareButton.disabled=false;}
  });
  function remember(){
    var url=writeConditions(new URL(root.location.href));
    if(limit>20)url.searchParams.set('shown',String(limit));else url.searchParams.delete('shown');
    root.history.replaceState(root.history.state,'',url.pathname+url.search+url.hash);
  }
  function render(append){
    var start=append?list.children.length:0;
    if(!append)list.replaceChildren();
    matches.slice(start,limit).forEach(function(item,index){
      var li=document.createElement('li'),a=document.createElement('a'),p=document.createElement('p'),location=document.createElement('p'),media=document.createElement('div'),heading=document.createElement('h2'),context=document.createElement('div'),note=document.createElement('dl'),credits=document.createElement('div'),cta=document.createElement('a');
      li.className='directory-card premium-place-card';li.setAttribute('data-card-template','premium5');li.setAttribute('data-card-revision','quality6');li.setAttribute('data-card-source',item.path);
      var label=category(item).replace('식당카페','식당·카페').replace('공원관광','공원·관광')||(item.kind==='courses'?'산책코스':'편의시설');
      media.className='premium-card-media';
      if(item.photo){
        var img=document.createElement('img'),photoLink=document.createElement('a');photoLink.href=item.path;photoLink.tabIndex=-1;img.referrerPolicy='no-referrer';img.src=item.photo.src;img.alt=(item.photo.place||item.name).replace(/(?:\s*사진)+$/,'')+' 사진';img.width=item.photo.width;img.height=item.photo.height;img.loading='lazy';img.decoding='async';root.CardMedia?.mark(img,item.photo);photoLink.append(img);media.append(photoLink);
        var author=document.createElement('a'),license=document.createElement('a');author.href=item.photo.source;author.target='_blank';author.rel='noopener noreferrer';author.textContent='사진: '+(root.CardMedia?root.CardMedia.author(item.photo):item.photo.author);license.href=item.photo.licenseUrl;license.target='_blank';license.rel='noopener noreferrer';license.textContent='이용 조건 · '+(item.photo.license||'라이선스');
        var line=document.createElement('div'),details=document.createElement('details'),summary=document.createElement('summary'),full=document.createElement('div');line.className='premium-credit-line';line.append(author,document.createTextNode(' · '),license);summary.textContent='사진 정보';
        full.textContent=[root.CardMedia&&root.CardMedia.author(item.photo)!==item.photo.author?'제공·촬영: '+item.photo.author:'',item.photo.place?'사진 안내: '+item.photo.place:'',item.photo.licenseScope,item.photo.caption,item.photo.checked?'사진 자료 확인 '+item.photo.checked:'',item.photo.dateNote||(item.photo.date?'촬영일 '+item.photo.date:'촬영일 자료 미확인'),item.photo.changes,item.photo.deliveryNote,root.CardMedia?.fit(item.photo)==='cover'&&!/가장자리.{0,12}잘림/.test(item.photo.changes||'')?root.CardMedia.cropNote:'','현재 모습·출입 허용 구역을 보장하지 않습니다.'].filter(Boolean).join(' · ');details.append(summary,full);credits.append(line,details);
      }else if(root.CardMedia){media.className+=' is-missing';media.innerHTML=root.CardMedia.placeholder(label);}
      else{var absent=document.createElement('p');absent.textContent=label+' · 사진 미등록';media.append(absent);}
      location.className='premium-card-meta';location.textContent=[item.region,label].filter(Boolean).join(' · ');
      a.href=item.path;a.textContent=item.name;a.className='directory-name';heading.className='premium-card-title';heading.append(a);
      context.className='premium-card-context';p.className='directory-address';p.textContent=item.kind==='facilities'?(item.info||'').split(' · ').slice(0,-1).join(' · '):item.kind==='courses'?(item.info||'').split(' · ')[0]:item.info||'';p.title=p.textContent;var area=p.textContent.split(/\s+/).slice(0,2).join(' ');if(root.CardMedia)p.textContent=root.CardMedia.address(p.textContent,area,item.name);if(area)location.textContent=area+' · '+label;heading.setAttribute('title',item.name);context.append(p);
      note.className='premium-card-facts';
      if(item.kind==='facilities'||item.kind==='courses'){
        if(intent.admission){
          var caution=document.createElement('small');
          caution.textContent=intent.large?largeDogNote(item):'조건부 동반 포함 · 방문 전 세부 기준 확인';
          context.append(caution);
        }
        (Array.isArray(item.facts)?item.facts:root.PlacePresentation?root.PlacePresentation.cardSummary(conditionRows(item.conditions).map(function(r){return {label:r[0],value:r[1]};})):conditionRows(item.conditions).map(function(r){return {label:r[0],value:r[1].length<=86?r[1]:'세부 조건은 상세 안내에서 확인해 주세요.'};})).forEach(function(row){
          var group=document.createElement('div'),term=document.createElement('dt'),value=document.createElement('dd');
          if(root.CardMedia?.factNote(row))group.className='card-fact-note';
          term.textContent=factLabel(row);
          value.textContent=row.label==='주차'?String(row.value||'').replace(/^가능요금\s*\(([^()]+)\)$/,'가능 · $1'):row.value;
          group.append(term,value);note.append(group);
        });
      }
      credits.className='premium-card-credits';if(!item.photo)credits.setAttribute('aria-hidden','true');
      cta.className='premium-card-cta';cta.href=item.path;var ctaLabel=document.createElement('span'),arrow=document.createElement('span');ctaLabel.textContent='자세히 보기';arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');cta.append(ctaLabel,arrow);
      li.append(media,location,heading,context,note,credits,cta);
      root.VisitTools?.decorate?.(li,item);
      list.append(li);
    });
    count.textContent=matches.length?'등록 정보 '+matches.length.toLocaleString('ko-KR')+'곳 중 '+Math.min(limit,matches.length).toLocaleString('ko-KR')+'곳 표시':kind.value==='courses'?'일치하는 등록 코스가 없습니다. 지역·시간·난이도 조건을 바꾸거나 검색어를 짧게 입력하세요.':'일치하는 등록 정보가 없습니다. 지역·업종 선택을 바꾸거나 검색어를 짧게 입력하세요.';
    more.hidden=limit>=matches.length;
    if(!matches.length){var empty=document.createElement('li'),heading=document.createElement('strong'),help=document.createElement('p'),reset=document.createElement('button');empty.className='directory-empty';heading.textContent='조건에 맞는 곳을 찾지 못했어요';help.textContent=kind.value==='courses'?'검색어·지역·시간·난이도 중 필요한 조건만 바꿔 보세요. 미확인 시간·난이도는 조건 일치로 처리하지 않습니다.':'지역이나 업종을 바꾸거나, 장소 이름을 짧게 입력해 보세요.';reset.type='button';reset.textContent='검색 조건 초기화';reset.onclick=function(){document.getElementById('place-clear').click();};var actions=document.createElement('div');actions.className='directory-empty-actions';
      if(intent.professional){
        heading.textContent='전문업소는 별도 목록에서 찾을 수 있어요';
        help.textContent='병원·약국 등은 반려견 동반 장소와 집계 기준이 달라요.';
        var directory=document.createElement('a');directory.href=intent.professional.href;directory.textContent=intent.professional.label;actions.append(directory);
      }else if(/계단|경사|무단차|휠체어|쉼터/.test(applied.q||'')){
        help.textContent='홈에서 지역을 고르고 계단·경사·쉼터 조건을 펼쳐 보세요. 쉬운 코스에도 계단이 있을 수 있어요.';
        var comfort=document.createElement('a');comfort.href='/#home-explore';comfort.textContent='산책 편의 조건 보기';actions.append(comfort);
      }else if(intent.admission||root.VisitTools?.active?.()){
        help.textContent='입력한 조건을 확인할 자료가 부족할 수 있어요. 동반 불가를 뜻하지는 않아요.';
      }
      function relax(label,clear){var b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',function(){clear();search(false);});actions.append(b);}
      if(root.VisitTools?.active?.())relax('내 반려견 조건 해제',function(){root.VisitTools.reset();});
      var current=applied;if(current.q)relax('검색어만 지우기',function(){query.value='';});if(current.region)relax('지역만 전체로',function(){region.value='';});if(current.pet)relax('동반 조건 자료 필터 해제',function(){pet.checked=false;});
      if(current.duration)relax('시간 조건만 해제',function(){duration.value='';});if(current.difficulty)relax('난이도만 전체로',function(){difficulty.value='';});
      if(current.photo)relax('사진 없는 곳도 보기',function(){photoOnly.checked=false;});
      if(current.gpx)relax('GPX 없는 코스도 보기',function(){gpx.checked=false;});
      actions.append(reset);empty.append(heading,help,actions);list.append(empty);}
    if(append){var next=list.children[start]?.querySelector('.directory-name');if(next){next.focus({preventScroll:true});next.scrollIntoView({block:'nearest',behavior:'instant'});}}
    else restorePosition();

  }
  var summary=document.getElementById('place-active-filters');if(!summary){summary=document.createElement('p');summary.id='place-active-filters';summary.className='directory-active-filters';count.parentElement.after(summary);}
  function search(preserve){
    var current=++ticket;
    document.getElementById('place-size-notes')?.remove?.();
    var courses=kind.value==='courses';if(courseOptions)courseOptions.hidden=!courses;
    if(gpx){gpx.disabled=!courses||!officialGpx.size;if(gpx.disabled)gpx.checked=false;}
    if(photoOnly){photoOnly.disabled=kind.value==='bins';if(photoOnly.disabled)photoOnly.checked=false;}
    for(var control of [duration,difficulty])if(control){control.disabled=!courses;if(!courses)control.value='';}
    if(curatedEntry)curatedEntry.hidden=true;
    type.disabled=kind.value!==''&&kind.value!=='facilities';
    if(type.disabled)type.value='';
    if(pet){pet.disabled=type.disabled;if(pet.disabled)pet.checked=false;}
    var conditionSort=sort?.querySelector?.('option[value="conditions"]');if(conditionSort)conditionSort.disabled=type.disabled;
    if(type.disabled&&sort?.value==='conditions')sort.value='photos';
    var value=state();var relevantOption=sort?.querySelector('option[value="relevance"]');if(relevantOption)relevantOption.disabled=!value.q;if(!value.q&&sort?.value==='relevance'){sort.value='photos';sortChosen=false;}if(!sortChosen&&sort)sort.value=value.q?'relevance':'photos';if(!preserve)limit=20;
    var filters=[value.region,value.category?type.options[type.selectedIndex].textContent:value.kind?kind.options[kind.selectedIndex].textContent:'',durations[value.duration],value.difficulty,value.photo?'사진 있음':'',value.gpx?'공식 GPX':''].filter(Boolean);
    var selected=[value.q,value.pet,...filters].filter(Boolean);
    var profile=!type.disabled&&!!root.VisitTools?.active?.();
    intent=searchIntent(value);
    applied={...value,sort:sort&&(value.q||sort.value!=='photos')?sort.value:''};
    updateShare(selected.length>0&&!profile);
    // The device's dog profile never enters a URL, even when sharing a search.
    if(profile)selected.push('내 반려견 조건');
    if(selection)selection.textContent=filters.join(' · ')||'전체';
    summary.replaceChildren();
    function chip(label,clear){var b=document.createElement('button');b.type='button';b.className='directory-filter-chip';b.textContent=label+' ×';b.setAttribute('aria-label',label+' 조건 해제');b.addEventListener('click',function(){clear();search(false);query.focus({preventScroll:true});});summary.append(b);}
    if(value.q)chip('검색어 '+value.q,function(){query.value='';});
    if(value.region)chip('지역 '+value.region,function(){region.value='';});
    if(value.category)chip(type.options[type.selectedIndex].textContent,function(){type.value='';});
    if(value.kind)chip(kind.options[kind.selectedIndex].textContent,function(){kind.value='';type.value='';if(pet)pet.checked=false;});
    if(value.pet)chip('세부 동반 조건 있음',function(){pet.checked=false;});
    if(value.photo)chip('사진 있음',function(){photoOnly.checked=false;});
    if(value.gpx)chip('공식 GPX',function(){gpx.checked=false;});
    if(value.duration)chip('시간 '+durations[value.duration],function(){duration.value='';});
    if(value.difficulty)chip('등록 난이도 '+value.difficulty,function(){difficulty.value='';});
    if(profile)chip('내 반려견',function(){root.VisitTools?.reset?.();});
    if(intent.professional){
      var professional=document.createElement('a');
      professional.className='directory-filter-chip';
      professional.href=intent.professional.href;
      professional.textContent=intent.professional.label;
      summary.append(professional);
    }else if(intent.labels.length){
      var meaning=document.createElement('span');meaning.className='directory-scope';
      meaning.textContent=intent.labels.join(' · ')+(intent.minutes?' (공식 안내 또는 평지 예상 시간)':'');
      summary.append(meaning);
    }
    summary.hidden=!selected.length;
    if(title)title.textContent=value.category==='숙소'?'함께 머무는 숙소':value.category==='식당카페'?'산책 후, 식당과 카페':value.kind==='courses'?'다음 산책길을 찾아요':'반려견과 함께 갈 곳';
    if(!selected.length){document.documentElement?.removeAttribute('data-directory-requested');matches=[];list.setAttribute('aria-busy','false');list.replaceChildren();count.textContent='지역·업종을 선택하거나 장소 이름을 입력하세요.';more.hidden=true;remember();return;}
    document.documentElement?.setAttribute('data-directory-requested','');
    remember();
    // Only narrow a download for unambiguous category/time requests. Text
    // containing an unparsed name must still be searched across all kinds.
    var scope=intent.kind&&!intent.words.length?{...value,kind:value.kind||intent.kind,category:value.category||intent.category}:value;
    function showMatches(rows){
      if(current!==ticket)return;
      list.setAttribute('aria-busy','false');
      if(rows.length===source.count)root.VisitTools?.catalog?.(rows);
      var found=filter(rows,value,officialGpx,intent);
      if(profile)found=found.filter(item=>item.kind==='facilities'&&root.VisitTools?.matches?.(item)!==false);
      if(intent.large&&!profile){
        // Restrictions remain searchable, outside the permitted count.
        const notes=filter(rows,value,officialGpx,{...intent,large:false,admission:!!(intent.inside||intent.terrace||intent.outside)})
          .filter(r=>!found.includes(r)&&/대형견(?:은|과 맹견은)?\s*(?:입장|출입할 수|동반)?\s*(?:불가|제외|금지|없습니다)/.test(r.conditions));
        if(notes.length){
          const panel=document.createElement('details'),heading=document.createElement('summary');
          panel.id='place-size-notes';panel.className='vt';
          heading.textContent='대형견 제한 안내 '+notes.length+'곳 · 결과에서 제외';panel.append(heading);
          for(const item of notes){
            const line=document.createElement('div'),link=document.createElement('a');link.href=item.path;link.textContent=item.name;
            line.append(link,' · '+item.region+' · 대형견 제한');panel.append(line);
          }
          summary.after(panel);
        }
      }
      matches=ordered(found,sort?.value,value.q);collectionEntry(value);render();
    }
    function requestMatches(){
      if(current!==ticket)return;
      list.setAttribute('aria-busy','true');list.replaceChildren();more.hidden=true;count.textContent='등록된 장소·코스 정보를 불러오고 있어요.';
      source.load(scope).then(showMatches).catch(function(){
        if(current!==ticket)return;list.setAttribute('aria-busy','false');count.textContent='장소 정보를 불러오지 못했습니다. 연결을 확인하고 다시 시도해 주세요.';
        var empty=document.createElement('li'),heading=document.createElement('strong'),help=document.createElement('p'),retry=document.createElement('button');empty.className='directory-empty';heading.textContent='잠시 연결이 원활하지 않아요';help.textContent='검색 조건은 유지됩니다. 다시 불러오거나 아래 지역별 안내를 이용해 주세요.';retry.type='button';retry.textContent='다시 불러오기';retry.onclick=requestMatches;empty.append(heading,help,retry);list.replaceChildren(empty);
      });
    }
    data=source.peek(scope);
    if(data)showMatches(data);else requestMatches();
  }
  form.addEventListener('submit',function(event){event.preventDefault();search(false);});
  kind.addEventListener('change',function(){search(false);});region.addEventListener('change',function(){search(false);});
  type.addEventListener('change',function(){if(type.value)kind.value='facilities';search(false);});
  sort?.addEventListener('change',function(){sortChosen=true;search(false);});
  pet?.addEventListener('change',function(){if(pet.checked)kind.value='facilities';search(false);});
  duration?.addEventListener('change',function(){search(false);});difficulty?.addEventListener('change',function(){search(false);});
  photoOnly?.addEventListener('change',function(){search(false);});
  gpx?.addEventListener('change',function(){search(false);});
  document.getElementById('place-clear').addEventListener('click',function(){root.VisitTools?.reset?.();query.value='';kind.value='';region.value='';type.value='';if(pet)pet.checked=false;if(photoOnly)photoOnly.checked=false;if(gpx)gpx.checked=false;sortChosen=false;if(sort)sort.value='photos';search(false);query.focus();});
  root.addEventListener?.('visit-tools-change',function(){search(false);});
  root.addEventListener?.('pageshow',function(event){if(event.persisted&&root.VisitTools)search(true);});
  more.addEventListener('click',function(){limit+=20;render(true);remember();});
  var params=new URLSearchParams(root.location.search);query.value=(params.get('q')||'').slice(0,100);
  if(['courses','facilities','bins'].includes(params.get('kind')))kind.value=params.get('kind');
  if(Array.from(region.options).some(function(option){return option.value===params.get('region');}))region.value=params.get('region');
  if(categories.includes(params.get('category'))){type.value=params.get('category');kind.value='facilities';}
  if(photoOnly)photoOnly.checked=params.get('photo')==='yes';
  if(sort&&['registered','name','conditions','photos','relevance'].includes(params.get('sort'))){sort.value=params.get('sort');sortChosen=true;}
  if(pet&&params.get('pet')==='known'&&(!kind.value||kind.value==='facilities')){pet.checked=true;kind.value='facilities';}
  if((!kind.value||kind.value==='courses')&&(Object.hasOwn(durations,params.get('duration'))||difficulties.includes(params.get('difficulty')))){
    kind.value='courses';if(duration&&Object.hasOwn(durations,params.get('duration')))duration.value=params.get('duration');if(difficulty&&difficulties.includes(params.get('difficulty')))difficulty.value=params.get('difficulty');
  }
  if(gpx&&params.get('gpx')==='yes'&&(!kind.value||kind.value==='courses')){kind.value='courses';gpx.checked=true;}
  var shown=Number(params.get('shown'));if(Number.isSafeInteger(shown)&&shown>=20&&shown<=Math.ceil(source.count/20)*20)limit=Math.ceil(shown/20)*20;
  root.VisitTools?.connect?.(()=>source.load({}));
  search(true);
})(typeof window==='undefined'?globalThis:window);
