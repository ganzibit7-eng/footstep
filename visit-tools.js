(function(root){
 'use strict';
 const areas={indoor:'실내',terrace:'테라스',outdoor:'야외'};
 const validPath=s=>typeof s==='string'&&/^\/places\/[a-z0-9_-]+\/$/i.test(s);
 const positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
 function matches(item,p){
  const v=item.visit||{};
  if(item.kind!=='facilities')return false;
  if(p.weight&&(!positive(p.weight)||!positive(Math.abs(v.kg))||(v.kg<0?p.weight>=-v.kg:p.weight>v.kg)))return false;
  if(p.dogs&&(!Number.isInteger(p.dogs)||!positive(p.dogs)||!positive(v.dogs)||p.dogs>v.dogs))return false;
  if(p.area&&(!Object.hasOwn(areas,p.area)||v[p.area]!==1))return false;
  return !p.carrier||v.carrier===1;
 }
 function criteria(v={}){
  return [v.kg?Math.abs(v.kg)+'kg '+(v.kg<0?'미만':'이하'):'',v.dogs?'최대 '+v.dogs+'마리':'',
    ...Object.keys(areas).filter(a=>v[a]).map(a=>areas[a]),v.carrier?'이동장 필요':''].filter(Boolean);
 }
 function paths(values,limit){
  return [...new Set(Array.isArray(values)?values.filter(validPath):[])].slice(0,limit);
 }
 function inquiryText(name,kind,missing,hasAccess){
  if(kind!=='dining'||hasAccess||!missing||!name)return '';
  return '안녕하세요. '+name+' 방문 전에 문의드립니다. 현재 반려견과 함께 이용할 수 있나요? 가능하다면 실내와 야외 중 이용 가능한 좌석, 체중·마릿수 제한, 이동장이나 유모차가 필요한지도 알려주시면 감사하겠습니다.';
 }
 const sharePrefix='#visit-compare=';
 function sharedPaths(hash){
  if(typeof hash!=='string'||!hash.startsWith(sharePrefix))return null;
  const value=hash.slice(sharePrefix.length);
  if(!/^[a-z0-9_-]{1,160}(?:,[a-z0-9_-]{1,160}){1,2}$/i.test(value))return [];
  const ids=value.split(',');
  return new Set(ids).size===ids.length?ids.map(id=>'/places/'+id+'/'):[];
 }
 function comparisonUrl(values,origin){
  if(!Array.isArray(values)||values.length<2||values.length>3||!values.every(validPath))return '';
  const hash=sharePrefix+values.map(path=>path.split('/')[2]).join(',');
  if(!sharedPaths(hash).length)return '';
  try{
   const base=new URL(origin);
   return /^https?:$/.test(base.protocol)?new URL('/discover.html?utm_source=share&utm_medium=referral&utm_campaign=venue_compare'+hash,base.origin).href:'';
  }catch{return '';}
 }
 if(typeof module==='object'&&module.exports){module.exports={matches,criteria,paths,sharedPaths,comparisonUrl,inquiryText};return;}
 const doc=root.document,form=doc.getElementById('place-search'),detail=doc.getElementById('detail-conditions');
 if(!form&&!detail)return;
 const sheet=doc.createElement('link');sheet.rel='stylesheet';sheet.href='/visit-tools.css?v=v8';doc.head.append(sheet);
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
 function button(text,click){const b=el('button',text);b.type='button';b.addEventListener('click',click);return b;}
 function disclosure(title){
  const node=el('details','','vt'),heading=el('summary',title);node.append(heading);return node;
 }
 function read(k){
  try{return JSON.parse(root.sessionStorage.getItem('paw.visit.'+k)||'null');}catch{return null;}
 }
 function write(k,v){
  try{if(v===null)root.sessionStorage.removeItem('paw.visit.'+k);else root.sessionStorage.setItem('paw.visit.'+k,JSON.stringify(v));return true;}catch{return false;}
 }
 const notice=el('div','','vt-notice');notice.setAttribute('role','status');
 let compare=paths(read('compare'),3),recent=paths(read('recent'),8);
 function toggle(path,b){
  if(compare.includes(path))compare=compare.filter(s=>s!==path);
  else if(compare.length===3){b.nextElementSibling.className='';b.nextElementSibling.textContent='세 곳까지 담을 수 있어요. 한 곳을 먼저 빼 주세요.';return;}
  else compare.push(path);
  const saved=write('compare',compare);
  b.nextElementSibling.className=saved?'vt-live':'';
  b.nextElementSibling.textContent=saved?'비교 목록 '+compare.length+'곳':'저장할 수 없어 이 화면에서만 비교할 수 있어요.';
  syncButtons();if(form)refresh();
 }
 function syncButtons(){
  for(const b of doc.querySelectorAll('button[data-visit-path]')){
   const on=compare.includes(b.dataset.visitPath);
   b.setAttribute('aria-pressed',String(on));b.textContent=on?'비교에서 빼기':'비교에 담기';
   b.setAttribute('aria-label',b.textContent+' · '+b.dataset.visitTitle);
  }
 }
 function addButton(block,path,title){
  const b=button('',()=>toggle(path,b));b.dataset.visitPath=path;b.dataset.visitTitle=title;
  const status=el('span');status.setAttribute('role','status');block.append(b,status);
  const on=compare.includes(path);b.textContent=on?'비교에서 빼기':'비교에 담기';
  b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',b.textContent+' · '+title);
 }
 function record(path){
  if(read('remember')===true){recent=paths([path,...paths(read('recent'),8)],8);write('recent',recent);}
 }
 if(!form){
  const path=root.location.pathname;
  if(!validPath(path)||new URL(doc.querySelector('link[rel=canonical]').href).pathname!==path)return;
  const title=doc.querySelector('.detail-heading h1')?.textContent.trim();
  if(!title)return;
  record(path);
  const box=disclosure('방문 전 체크리스트'),key='list'+path;
  const items=['동반 가능한 구역과 체중·마릿수 확인','영업시간과 휴무·예약 여부 확인','목줄과 배변봉투 등 준비물 챙기기'];
  const saved=read(key),day=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  let stamp=day();
  const check=items.map((value,i)=>{
   const label=el('label'),input=el('input');input.type='checkbox';
   input.checked=saved?.day===stamp&&saved?.done?.[i]===true;
   input.addEventListener('change',()=>{
    if(stamp!==day()){check.forEach(c=>{if(c!==input)c.checked=false;});stamp=day();}
    notice.textContent=write(key,{day:stamp,done:check.map(c=>c.checked)})?'':'이 화면에서만 체크할 수 있어요.';
   });label.append(input,value);box.append(label);return input;
  });
  function checkDay(){if(stamp!==day()){stamp=day();check.forEach(c=>c.checked=false);write(key,null);}}
  box.addEventListener('toggle',checkDay);
  doc.addEventListener('visibilitychange',checkDay);
  const actions=el('div','','vt-actions');addButton(actions,path,title);
  const link=el('a','비교 목록 보기');link.href='/discover.html#visit-compare';actions.append(link);
  box.append(el('small','이 탭에서 오늘만 유지돼요. 한국 시간 기준입니다.'),notice);
  const question=inquiryText(title,doc.querySelector('[data-detail-kind]')?.dataset.detailKind,
    detail.querySelector('.detail-unconfirmed'),detail.querySelector('.detail-feature-access'));
  if(question){
   const ask=disclosure('동반 조건 문의 문구'),text=el('p',question),feedback=el('span');
   feedback.setAttribute('role','status');
   const line=el('div','','vt-actions'),copy=button('문의 문구 복사',async()=>{
    try{
     await root.navigator.clipboard.writeText(question);
     feedback.textContent='복사했어요. 업체에 직접 붙여넣어 보내세요.';
    }catch{
     const range=doc.createRange();range.selectNodeContents(text);
     const selection=root.getSelection();selection?.removeAllRanges();selection?.addRange(range);
     feedback.textContent='위 문구를 선택해 복사해 주세요.';
    }
   });
   line.append(copy,feedback);ask.append(text,line);detail.append(ask);
  }
  detail.append(actions,box);
  root.addEventListener('pageshow',e=>{if(e.persisted){checkDay();compare=paths(read('compare'),3);syncButtons();record(path);}});
  return;
 }
 const scope=doc.getElementById('place-search-scope');
 if(scope)scope.prepend('홈의 반려생활 장소 수에는 전문업소도 포함돼요. ');
 const profile=disclosure('내 반려견 조건'),planner=disclosure('비교 · 최근 본 장소');
 planner.id='visit-compare';
 const wrap=el('div','','vt-wrap');wrap.append(profile,planner);form.after(wrap);
 const fields=el('form','','vt-form');
 fields.innerHTML='<label>한 마리 체중 (kg)<input type="number" name="weight" step="any" min="0.01" max="150" inputmode="decimal" placeholder="예시 8"></label>'+
 '<label>함께 가는 마릿수<input type="number" min="1" max="99" step="1" name="dogs" inputmode="numeric" placeholder="예시 2"></label>'+
 '<label>이용 공간<select name="area"><option value="">선택 안 함</option><option value="indoor">실내 동반 구역</option><option value="outdoor">야외 동반 구역</option><option value="terrace">테라스</option></select></label>'+
 '<label><input type="checkbox" name="carrier">이동장 필수</label>';
 const info=el('p','입력한 조건의 근거가 있는 장소만 찾아요. 구역·견종·예약 등 추가 제한은 상세에서 확인하세요. 이동장에는 이동가방이 포함됩니다. 이 조건은 링크에 공유되지 않아요.');
 const apply=el('button','조건 적용');apply.type='submit';
 const f=fields.elements,kind=doc.getElementById('place-kind');
 let pref=root.history.state?.visitProfile||{};
 function sync(){
  f.weight.value=pref.weight||'';f.dogs.value=pref.dogs||'';f.area.value=pref.area||'';f.carrier.checked=!!pref.carrier;
  profile.firstChild.textContent='내 반려견 조건'+(active()?' · '+[pref.weight?pref.weight+'kg':'',pref.dogs?pref.dogs+'마리':'',areas[pref.area],pref.carrier?'이동장 필수':''].filter(Boolean).join(' · '):'');
 }
 function active(){return !!(pref.weight||pref.dogs||pref.area||pref.carrier);}
 function set(v,trigger){
  pref=v;
  try{root.history.replaceState({...root.history.state,visitProfile:pref},'');}catch{}
  sync();
  if(trigger)root.dispatchEvent(new Event('visit-tools-change'));
 }
 const buttons=el('div','','vt-actions');
 buttons.append(apply,button('조건 지우기',()=>set({},true)));
 fields.append(buttons);
 profile.append(info,fields);
 fields.addEventListener('submit',e=>{
  e.preventDefault();
  const p={weight:Number(f.weight.value),dogs:Number(f.dogs.value),area:f.area.value,carrier:f.carrier.checked};
  if(p.weight||p.dogs||p.area||p.carrier)kind.value='facilities';
  set(p,true);profile.open=false;profile.firstChild.focus();
 });
 kind.addEventListener('change',()=>{if(kind.value&&kind.value!=='facilities')set({},false);});
 sync();
 const remember=el('input');remember.type='checkbox';remember.checked=read('remember')===true;
 const permission=el('label');permission.append(remember,'이 탭에서 최근 본 장소 8곳 기억하기');
 const body=el('div'),history=el('div'),clear=button('최근 기록 지우기',()=>{recent=[];write('recent',null);refresh();});
 const preview=el('div','','vt-preview');
 preview.hidden=true;preview.setAttribute('role','region');preview.setAttribute('aria-label','비교 목록 미리보기');
 planner.append(preview,body,permission,history,clear,notice);
 remember.addEventListener('change',()=>{
  if(!write('remember',remember.checked)){remember.checked=false;notice.textContent='브라우저 저장을 사용할 수 없어요.';}
  if(!remember.checked){recent=[];write('recent',null);}
  refresh();
 });
 const known=new Map();
 let load,seq=0;
 function catalog(rows){known.clear();for(const r of rows)if(r.kind==='facilities'&&validPath(r.path))known.set(r.path,r);}
 function link(r){const a=el('a',r.name);a.href=r.path;return a;}
 function offerShare(selection=compare,host=body){
  const url=comparisonUrl(selection,root.location.origin);
  if(!url)return;
  const line=el('div','','vt-actions'),status=el('span'),field=el('input','','vt-address');
  status.setAttribute('role','status');
  field.readOnly=true;field.hidden=true;field.setAttribute('aria-label','직접 복사할 비교 목록 주소');
  const share=button('비교 목록 공유',async()=>{
   if(share.disabled)return;
   share.disabled=true;share.setAttribute('aria-busy','true');field.hidden=true;status.textContent='';
   let state;
   try{state=(await root.PawShare.send({url,title:'발자국 · 반려견 동반 장소 비교'})).state;}
   catch{state='manual';}
   finally{share.disabled=false;share.removeAttribute('aria-busy');}
   if(!share.isConnected||!planner.open)return;
   if(state==='manual'){
    status.textContent='비교 목록 주소를 직접 복사해 주세요.';
    field.value=url;field.hidden=false;field.focus();field.select();
   }else if(state==='copied')status.textContent='비교 목록 링크를 복사했어요.';
  });
  line.append(share,el('small','선택한 장소만 공유해요. 반려견 조건과 최근 기록은 제외돼요.'),status,field);
  host.append(line);
 }
 function showPreview(requested){
  preview.replaceChildren();preview.hidden=!requested;
  if(!requested)return;
  const available=requested.filter(path=>known.has(path));
  if(available.length<2)preview.append(el('strong','선택한 장소 미리보기'));
  notice.textContent=available.length?'선택한 장소 '+available.length+'곳을 미리 볼 수 있어요.':'미리 볼 수 있는 장소가 없어요.';
  if(!requested.length)preview.append(el('p','비교 링크 형식이 올바르지 않아요. 링크를 다시 확인해 주세요.'));
  else if(available.length!==requested.length)preview.append(el('p','현재 공개 목록에서 찾을 수 없는 장소 '+(requested.length-available.length)+'곳을 제외했어요.'));
  if(available.length>=2){
   preview.append(comparisonTable(available,false));
   offerShare(available,preview);
  }else if(available.length){
   const list=el('ul');
   for(const path of available){
    const r=known.get(path),li=el('li');
    li.append(link(r),el('small',[r.region,criteria(r.visit).join(' · ')||'동반 기준 별도 확인'].filter(Boolean).join(' · ')));
    list.append(li);
   }
   preview.append(list);
  }
  function finish(message){
   try{root.history.replaceState(root.history.state,'',root.location.pathname+root.location.search+'#visit-compare');}catch{}
   preview.hidden=true;preview.replaceChildren();renderPlan();syncButtons();
   planner.firstChild.focus();notice.textContent=message;
  }
  const actions=el('div','','vt-actions');
  if(available.length>=2){
   if(compare.length)preview.append(el('p','불러오면 이 탭의 기존 비교 목록 '+compare.length+'곳이 바뀝니다.'));
   actions.append(button(compare.length?'기존 목록 대신 불러오기':'비교 목록 불러오기',()=>{
    compare=available;
    finish(write('compare',compare)?'선택한 '+compare.length+'곳을 불러왔어요.':'저장할 수 없어 이 화면에서만 비교할 수 있어요.');
   }));
  }else if(available.length)preview.append(el('p','공개된 장소가 두 곳 이상이어야 비교 목록을 불러올 수 있어요.'));
  actions.append(button('미리보기 닫기',()=>finish(compare.length?'기존 비교 목록을 유지했어요.':'미리보기를 닫았어요.')));
  preview.append(actions);
 }
 function updateSummary(){
  planner.firstChild.textContent=(compare.length?'비교 '+compare.length+'곳':'장소 비교')+' · 최근 본 장소';
 }
 function comparisonTable(selection,editable){
   const scroller=el('div','','vt-scroll'),table=el('table');
   scroller.tabIndex=0;scroller.setAttribute('role','region');scroller.setAttribute('aria-label','선택한 장소 비교');
   table.append(el('caption',selection.length===1?'한 곳 더 담아 비교해 보세요.':'장소별 방문 조건 비교'));
   const records=selection.map(k=>known.get(k));
   function row(label,create,first=false){
    const tr=table.insertRow(),head=el('th',label);head.scope='row';tr.append(head);
    for(const r of records){const cell=el(first?'th':'td');if(first)cell.scope='col';cell.append(create(r));tr.append(cell);}
   }
   row('장소',link,true);
   row('위치',r=>(r.info||'').split(' · ')[0]||r.region);
   // Keep each restriction intact. A note about a terrace must not imply indoor access.
   const fields=r=>(r.facts||[]).filter(f=>f.value&&f.value!=='상세 확인');
   const isTime=f=>/운영시간|이용 시간|입실|퇴실|체크인/.test(f.label);
   const isParking=f=>f.label==='주차';
   const isPet=f=>f.label!=='아동 동반'&&/동반|견종|체중|출입|허용|목줄|입마개|필수 준비|예외 조건|준비물|제한|방문 전 확인/.test(f.label);
   const describe=f=>/^(주차|운영시간|이용 시간|동반 조건)$/.test(f.label)?f.value:f.label+' · '+f.value;
   const combine=(r,fn)=>fields(r).filter(fn).map(describe).join('\n');
   row('동반 기준',r=>{
    const notes=combine(r,isPet);
    const rules=criteria(r.visit).filter(x=>!notes.includes(x));
    return [...rules,notes].filter(Boolean).join('\n')||'세부 조건 문의';
   });
   for(const [label,fn] of [['시간',isTime],['주차',isParking]]){
    if(records.some(r=>fields(r).some(fn)))row(label,r=>combine(r,fn)||'정보 없음');
   }
   const other=f=>!isPet(f)&&!isTime(f)&&!isParking(f);
   if(records.some(r=>fields(r).some(other)))row('이용 안내',r=>fields(r).filter(other).map(f=>f.label+' · '+f.value).join('\n')||'정보 없음');
   if(editable)row('선택',r=>{
    const b=button('빼기',()=>{compare=compare.filter(path=>path!==r.path);write('compare',compare);syncButtons();refresh();planner.firstChild.focus();});
    b.setAttribute('aria-label',r.name+' 비교에서 빼기');return b;
   });
   scroller.append(table);return scroller;
 }
 function renderPlan(){
  updateSummary();
  body.hidden=!preview.hidden;
  body.replaceChildren();history.replaceChildren();
  if(compare.length&&!body.hidden){
   body.append(comparisonTable(compare,true));
   if(compare.length>=2)offerShare();
  }else if(preview.hidden)body.append(el('p','검색 결과나 장소 상세에서 두세 곳을 담아 동반 조건을 비교하세요.'));
  if(recent.length){
   history.append(el('strong','최근 본 장소'));
   for(const p of recent){const r=known.get(p),line=el('div');line.append(link(r),' · '+r.region);history.append(line);}
  }
  clear.hidden=!recent.length;
 }
 async function refresh(){
  const n=++seq;
  updateSummary();
  if(!planner.open||!load)return;
  notice.textContent='';
  const requested=sharedPaths(root.location.hash);
  if([...compare,...recent,...(requested||[])].some(path=>!known.has(path))){
   preview.hidden=true;preview.replaceChildren();body.hidden=false;
   const loading=el('p','최신 장소 정보를 불러오고 있어요.');loading.setAttribute('role','status');
   body.replaceChildren(loading);
   try{
    const rows=await load();if(n!==seq)return;catalog(rows);
    const oldCount=compare.length,oldRecent=recent.length;
    compare=compare.filter(k=>known.has(k));recent=recent.filter(k=>known.has(k));
    if(!requested&&oldCount!==compare.length)write('compare',compare);
    if(oldRecent!==recent.length)write('recent',recent);
    syncButtons();
   }catch{
    if(n===seq){loading.textContent='비교 자료를 가져오지 못했어요.';body.append(button('다시 시도',refresh));}
    return;
   }
  }
  showPreview(requested);renderPlan();
 }
 planner.addEventListener('toggle',refresh);
 root.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  compare=paths(read('compare'),3);recent=paths(read('recent'),8);remember.checked=read('remember')===true;refresh();syncButtons();
 });
 function decorate(li,r){
  if(r.kind!=='facilities'||!validPath(r.path))return;
  known.set(r.path,r);
  if(active()&&r.visit){
   li.querySelector('.premium-card-context').append(el('small',criteria(r.visit).join(' · '),'vt-hint'));
  }
  const line=el('div','','vt-actions');addButton(line,r.path,r.name);
  const go=el('a','비교 목록');go.href='#visit-compare';
  go.addEventListener('click',()=>{planner.open=true;planner.firstChild.focus();});
  line.append(go);
  // Cards share seven subgrid rows. Keep both actions in the last row.
  const cta=li.querySelector('.premium-card-cta'),tail=el('div','','vt-tail');
  cta.replaceWith(tail);tail.append(cta,line);
 }
 root.VisitTools={connect(fn){load=fn;refresh();},catalog,decorate,active,matches:r=>matches(r,pref),reset:()=>set({},false)};
 function followHash(){
  const hash=root.location.hash,incoming=hash.startsWith(sharePrefix);
  if(hash==='#visit-compare'||incoming)planner.open=true;
  if(load)refresh();
  if(incoming)root.requestAnimationFrame(()=>{
   if(planner.open&&root.location.hash===hash){
    planner.firstChild.focus({preventScroll:true});planner.scrollIntoView({block:'start'});
   }
  });
 }
 root.addEventListener('hashchange',followHash);
 followHash();
})(typeof window==='undefined'?globalThis:window);
