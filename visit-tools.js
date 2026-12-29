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
 if(typeof module==='object'&&module.exports){module.exports={matches,criteria,paths};return;}
 const doc=root.document,form=doc.getElementById('place-search'),detail=doc.getElementById('detail-conditions');
 if(!form&&!detail)return;
 const sheet=doc.createElement('link');sheet.rel='stylesheet';sheet.href='/visit-tools.css?v=v7';doc.head.append(sheet);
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
 planner.append(body,permission,history,clear,notice);
 remember.addEventListener('change',()=>{
  if(!write('remember',remember.checked)){remember.checked=false;notice.textContent='브라우저 저장을 사용할 수 없어요.';}
  if(!remember.checked){recent=[];write('recent',null);}
  refresh();
 });
 const known=new Map();
 let load,seq=0;
 function catalog(rows){for(const r of rows)if(r.kind==='facilities'&&validPath(r.path))known.set(r.path,r);}
 function link(r){const a=el('a',r.name);a.href=r.path;return a;}
 function renderPlan(){
  body.replaceChildren();history.replaceChildren();
  if(compare.length){
   const scroller=el('div','','vt-scroll'),table=el('table');
   scroller.tabIndex=0;scroller.setAttribute('role','region');scroller.setAttribute('aria-label','선택한 장소 비교');
   table.append(el('caption',compare.length===1?'한 곳 더 담아 비교해 보세요.':'장소별 방문 조건 비교'));
   const records=compare.map(k=>known.get(k));
   function row(label,create,first=false){
    const tr=table.insertRow(),head=el('th',label);head.scope='row';tr.append(head);
    for(const r of records){const cell=el(first?'th':'td');if(first)cell.scope='col';cell.append(create(r));tr.append(cell);}
   }
   row('장소',link,true);
   row('위치',r=>r.info.split(' · ')[0]||r.region);
   row('동반 기준',r=>criteria(r.visit).join(' · ')||'별도 확인 필요');
   row('확인할 내용',r=>r.facts?.map(x=>x.label+' · '+x.value).join('\n')||'상세 안내 확인');
   row('선택',r=>{
    const b=button('빼기',()=>{compare=compare.filter(path=>path!==r.path);write('compare',compare);syncButtons();refresh();planner.firstChild.focus();});
    b.setAttribute('aria-label',r.name+' 비교에서 빼기');return b;
   });
   scroller.append(table);body.append(scroller);
  }else body.append(el('p','검색 결과나 장소 상세에서 두세 곳을 담아 동반 조건을 비교하세요.'));
  if(recent.length){
   history.append(el('strong','최근 본 장소'));
   for(const p of recent){const r=known.get(p),line=el('div');line.append(link(r),' · '+r.region);history.append(line);}
  }
  clear.hidden=!recent.length;
 }
 async function refresh(){
  const n=++seq;
  planner.firstChild.textContent=(compare.length?'비교 '+compare.length+'곳':'장소 비교')+' · 최근 본 장소';
  if(!planner.open||!load)return;
  notice.textContent='';
  if([...compare,...recent].some(path=>!known.has(path))){
   body.replaceChildren(el('p','최신 장소 정보를 불러오고 있어요.'));
   try{
    const rows=await load();if(n!==seq)return;catalog(rows);
    compare=compare.filter(k=>known.has(k));recent=recent.filter(k=>known.has(k));
    write('compare',compare);write('recent',recent);syncButtons();
   }catch{
    if(n===seq)body.replaceChildren(el('p','비교 자료를 가져오지 못했어요.'),button('다시 시도',refresh));
    return;
   }
  }
  renderPlan();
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
 if(root.location.hash==='#visit-compare')planner.open=true;
})(typeof window==='undefined'?globalThis:window);
