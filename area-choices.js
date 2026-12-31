// District lists work entirely from the visible public cards on this page.
(function(){
 'use strict';
 const grid=document.querySelector('#hub-results'),lead=document.querySelector('.area-lead');
 if(!grid||!lead||grid.dataset.enhanced)return;
 const rows=[...grid.children].map(li=>{
  const path=li.dataset.cardSource||'',title=li.querySelector('.premium-card-title'),cta=li.querySelector('.premium-card-cta');
  if(!cta||!title||!/^\/places\/[a-z0-9_-]+\/$/i.test(path)||cta.getAttribute('href')!==path)return null;
  const name=title.textContent.trim();
  const facts=[...li.querySelectorAll('.premium-card-facts>div')].map(n=>[n.querySelector('dt')?.textContent,n.querySelector('dd')?.textContent])
   .filter(([label,value])=>label&&value&&!/미확인|미제공|상세 확인|여부 문의|기준 문의|개별 문의|정보 없음/.test(value));
  const vague=li.querySelector('.premium-card-facts .card-fact-note');
  if(vague?.querySelector('dt')?.textContent==='추가 동반 수칙'&&vague.querySelector('dd')?.textContent==='상세 확인'){
   if(facts.some(([label])=>/동반|견종|준비|출입|허용/.test(label)))vague.remove();
   else {vague.querySelector('dt').textContent='출입 구역';vague.querySelector('dd').textContent='방문 전 확인';}
  }
  const labels=pattern=>facts.some(([label])=>pattern.test(label));
  return {li,cta,id:path.split('/')[2],name,
    text:[name,li.querySelector('.premium-card-meta')?.textContent,li.querySelector('.premium-card-context p')?.title,li.querySelector('.premium-card-context')?.textContent].join(' ').toLowerCase().replace(/\s/g,''),
    photo:!!li.querySelector('.premium-card-media img'),
    time:labels(/운영시간|이용 시간|입실|체크인/),
    park:labels(/주차/),
    entry:facts.some(([label,value])=>/허용 구역|동반 구역|동반 가능한 공간|견종·|출입 제한|필수 준비|체중 제한|실내 좌석|예외 조건/.test(label)&&!/공식 소개|공식 관광 소개|세부 기준|자료 확인/.test(value))};
 }).filter(Boolean);
 if(rows.length<2||rows.length!==grid.children.length)return;
 grid.dataset.enhanced='1';
 // Keep the category switcher available below results, out of the filter row.
 const more=lead.nextElementSibling;
 if(more?.classList.contains('collection-other'))grid.after(more);
 const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
 const button=(text,onClick)=>{const b=el('button','',text);b.type='button';b.onclick=onClick;return b;};
 const filters=el('div','area-filter'),bar=el('div','af-row'),chips=el('div','af-options');
 const status=el('p','af-count'),query=el('input','af-input'),reset=button('초기화',()=>{query.value='';active='';update();query.focus();});
 const label='이 페이지에서 이름·주소 검색';
 query.type='search';query.maxLength=64;query.placeholder='이름·주소로 찾기';query.setAttribute('aria-label',label);query.setAttribute('aria-controls',grid.id);
 status.setAttribute('role','status');
 filters.id='district-filters';
 const jump=document.querySelector('a[href="#hub-results"]');
 if(jump){jump.href='#district-filters';jump.textContent='전체 목록에서 찾기';}
 const all=grid.previousElementSibling,summary=all?.textContent.match(/^전체 ([\d,]+)곳 · (\d+)\/(\d+)페이지$/);
 const multi=summary&&summary[3]!=='1';
 const previous=history.state?.areaList;
 let active='',picks=[];
 const choices=[['entry','동반 수칙'],['photo','사진'],['time','시간 안내'],['park','주차 안내']].filter(([key])=>rows.some(r=>r[key])&&!rows.every(r=>r[key]));
 if(previous?.path===location.pathname){
   if(typeof previous.q==='string')query.value=previous.q.slice(0,64);
   if(choices.some(([key])=>previous.mode===key))active=previous.mode;
   if(Array.isArray(previous.picks))picks=[...new Set(previous.picks.filter(id=>rows.some(r=>r.id===id)))].slice(0,3);
 }
 function save(){
  try{history.replaceState({...history.state,areaList:{path:location.pathname,q:query.value,mode:active,picks}},'');}catch{}
 }
 for(const [key,text] of choices){
  const b=button(text,()=>{active=active===key?'':key;update();});
  b.dataset.key=key;b.setAttribute('aria-controls',grid.id);chips.append(b);
 }
 function update(){
  const q=query.value.trim().toLowerCase().split(/\s+/);
  let count=0;
  for(const r of rows){r.li.hidden=!!((active&&!r[active])||!q.every(word=>r.text.includes(word)));if(!r.li.hidden)count++;}
  for(const b of chips.children)b.setAttribute('aria-pressed',String(active===b.dataset.key));
  reset.hidden=!query.value&&!active;
  const loc=multi?'전체 '+summary[1]+'곳 · '+summary[2]+'/'+summary[3]+'페이지 · ':'';
  status.textContent=loc+(count?(multi?'현재 페이지 ':'')+count+'곳'+(active?' · 카드에 해당 안내가 있는 곳':''):'일치하는 곳이 없어요. 동네 이름을 줄이거나 조건을 초기화해 보세요.');
  save();
 }
 bar.append(query,reset);
 filters.append(bar,chips,status);
 if(summary)all.replaceWith(filters);else grid.before(filters);
 query.addEventListener('input',update);update();

 // Keep comparison selection local to this history entry. A link contains only IDs.
 const dock=el('div','area-dock'),note=el('span',''),view=el('a','af-view'),clear=button('비우기',()=>{const first=rows.find(r=>picks.includes(r.id)&&!r.li.hidden);picks=[];sync();(first?.check||query).focus();});
 note.setAttribute('role','status');clear.setAttribute('aria-label','이 페이지 비교 선택 비우기');
 dock.append(note,clear,view);grid.before(dock);
 function sync(){
  for(const r of rows){
   const on=picks.includes(r.id);
   r.check.setAttribute('aria-pressed',String(on));r.check.textContent=on?'선택됨':'비교';
   r.check.setAttribute('aria-label',r.name+' 비교 '+(on?'선택 해제':'선택'));
  }
  dock.hidden=!picks.length;
  note.textContent=picks.length===1?'한 곳 더 골라 주세요':picks.length+'곳 선택';
  view.hidden=picks.length<2;view.textContent='조건 비교하기';
  if(view.hidden)view.removeAttribute('href');else view.href='/discover.html#visit-compare='+picks.join(',');
  save();
 }
 for(const r of rows){
  const actions=el('div','af-actions');
  r.check=button('비교',()=>{
   if(picks.includes(r.id))picks=picks.filter(id=>id!==r.id);
   else if(picks.length===3){note.textContent='최대 3곳 · 먼저 선택을 해제하세요';return;}
   else picks.push(r.id);
   sync();
  });
  r.cta.replaceWith(actions);actions.append(r.cta,r.check);
 }
 sync();
})();
