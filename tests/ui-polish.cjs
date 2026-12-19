const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
class Node{
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.value='';this.hidden=false;this.className='';this.attrs={};this.classList={add:n=>this.className+=' '+n};}
 append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
 prepend(...nodes){this.children.unshift(...nodes);}
 after(node){this.sibling=node;}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 click(){this.listeners.click?.({preventDefault(){}});this.onclick?.();}
 focus(options){this.focused=options||true;}
 scrollIntoView(options){this.scrolled=options;}
 get options(){return this.children;}
 get selectedIndex(){return Math.max(0,this.children.findIndex(n=>n.value===this.value));}
 querySelector(selector){const option=selector.match(/^option\[value="([^"]+)"\]$/);if(option)return this.children.find(n=>n.value===option[1])||null;const name=selector.slice(1);for(const n of this.children){if(n.className?.split(' ').includes(name))return n;const nested=n.querySelector?.(selector);if(nested)return nested;}return null;}
}
function directory(mobile=false,setup={}){
 const nodes={};for(const id of ['place-data','place-search','place-query','place-kind','place-region','place-category','place-results','place-count','place-more','place-sort','discovery-title','place-clear'])nodes[id]=new Node();
 nodes['place-filter-options']=new Node('details');nodes['place-filter-options'].open=true;nodes['place-filter-selection']=new Node();
 for(const id of ['place-course-options','place-duration','place-difficulty','place-photo','place-gpx'])nodes[id]=new Node();
 const data=setup.rows||Array.from({length:45},(_,i)=>({name:'카페 '+i,path:'/places/'+i+'/',kind:'facilities',region:'서울',info:'서울 주소 · 식당카페',conditions:'미확인'}));
 data[0].photo={src:'/photo.jpg',width:940,height:625,source:'https://example.com/source',author:'제공기관',licenseScope:'사진만 해당 라이선스 적용',caption:'원본 표시 안내',checked:'2026-10-26',licenseUrl:'https://example.com/license'};
 nodes['place-data'].textContent=JSON.stringify(setup.remote?{version:1,src:'/assets/search-data/discover.json?v=0123456789abcdef',count:data.length,regions:['서울'],officialGpx:setup.gpx}:data);nodes['place-count'].parentElement=new Node();
 for(const [id,values]of Object.entries({'place-kind':['','facilities','courses','bins'],'place-region':[''],'place-category':['','식당카페','숙소'],'place-sort':['photos','name','registered'],'place-duration':['','30','60','120','over120'],'place-difficulty':['','쉬움','보통','어려움']}))for(const value of values){const option=new Node('option');option.value=value;option.textContent=value;nodes[id].append(option);}
 nodes['place-sort'].value='photos';
 const history={state:{preserve:'yes'},replaceState(state,_,url){this.state=state;this.url=url;}};
 const window={location:{href:'https://balzaguk.com/discover.html?kind=facilities&category='+encodeURIComponent('식당카페'),search:'?kind=facilities&category='+encodeURIComponent('식당카페')},history};
 if(setup.share){
  const group=new Node();group.hidden=true;
  for(const id of ['place-share-search','place-share-status','place-share-address']){nodes[id]=new Node();group.append(nodes[id]);}
  nodes['place-share-address'].select=function(){this.selected=true;};
  nodes['place-pet-known']=new Node();
  window.PawShare={send:setup.share};
 }
 window.matchMedia=()=>({matches:mobile});window.CardMedia=require('../card-media.js');
 window.events={};window.addEventListener=(name,fn)=>{window.events[name]=fn;};window.requestAnimationFrame=fn=>fn();window.scrollTo=value=>{window.restored=value.top;};
 window.performance={getEntriesByType:()=>[{type:setup.back?'back_forward':'navigate'}]};window.sessionStorage={getItem:()=>JSON.stringify({url:window.location.href,y:1234}),setItem:(_,value)=>{window.saved=value;}};
 if(setup.remote)window.fetch=(...args)=>setup.fetch(data,...args);
 if(setup.empty){window.location.href='https://balzaguk.com/discover.html';window.location.search='';}
 if(setup.search){window.location.search=setup.search;window.location.href='https://balzaguk.com/discover.html'+setup.search;}
 vm.runInNewContext(fs.readFileSync('place-search.js','utf8'),{window,document:{getElementById:id=>nodes[id],createElement:tag=>new Node(tag),createTextNode:text=>({textContent:text})},URL,URLSearchParams,setTimeout,clearTimeout,AbortController});
 return {nodes,history,data,window};
}
test('directory more preserves existing cards and photos, focuses next result, and retains URL filters',()=>{
 const {nodes,history}=directory(),list=nodes['place-results'],first=list.children[0],photo=first.children[0];
 assert.equal(list.children.length,20);nodes['place-more'].click();assert.equal(list.children.length,40);assert.equal(list.children[0],first);assert.equal(first.children[0],photo);
 const next=list.children[20].querySelector('.directory-name');assert.equal(next.focused.preventScroll,true);assert.equal(next.scrolled.block,'nearest');assert.match(history.url,/shown=40/);assert.equal(history.state.preserve,'yes');
 nodes['place-more'].click();assert.equal(list.children.length,45);assert.equal(nodes['place-more'].hidden,true);assert.match(nodes['place-count'].textContent,/45곳 중 45곳/);
});

const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('search cards preserve parking time limits when separating run-on fee labels',()=>{
 const facts=[{label:'주차',value:'가능요금 (3시간 무료)'},{label:'주차',value:'유료 · 매장 문의'}];
 const {nodes}=directory(true,{rows:[{name:'검사',path:'/places/one/',kind:'facilities',info:'서울 · 식당카페',facts}]});
 const groups=nodes['place-results'].querySelector('.premium-card-facts').children;
 assert.deepEqual(groups.map(g=>g.children[1].textContent),['가능 · 3시간 무료','유료 · 매장 문의']);
 assert.equal(facts[0].value,'가능요금 (3시간 무료)');
});
test('photos and GPX filters reopen, share, combine and clear without dropping ordinary results',async()=>{
 const rows=['courses','courses','courses','facilities'].map((kind,i)=>({kind,name:'산책 '+i,region:'서울',path:'/'+(kind==='courses'?'courses':'places')+'/p'+i+'/',info:'서울'}));
 let share;
 const d=directory(true,{rows,search:'?kind=courses&gpx=yes&photo=yes',remote:true,gpx:[rows[0].path,rows[1].path],fetch:async data=>({ok:true,json:async()=>data}),share:async data=>{share=new URL(data.url);return {state:'copied'};}});
 await settle();
 const n=d.nodes,paths=()=>n['place-results'].children.map(x=>x.attrs['data-card-source']);
 assert.deepEqual(paths(),[rows[0].path]);
 await n['place-share-search'].listeners.click();
 assert.deepEqual(Object.fromEntries(share.searchParams),{kind:'courses',photo:'yes',gpx:'yes'});
 n['place-photo'].checked=false;n['place-photo'].listeners.change();
 assert.deepEqual(paths(),[rows[0].path,rows[1].path]);
 n['place-kind'].value='facilities';n['place-kind'].listeners.change();
 assert.equal(n['place-gpx'].checked,false);assert(!d.history.url.includes('gpx='));
 assert.deepEqual(paths(),[rows[3].path]);
 n['place-kind'].value='';n['place-photo'].checked=true;n['place-photo'].listeners.change();
 assert.deepEqual(paths(),[rows[0].path]);
 n['place-clear'].click();assert.equal(n['place-photo'].checked,false);assert.equal(d.history.url,'/discover.html');
});
test('directory shares only applied public criteria, reopening the same results without paging or unrelated URL data',async()=>{
 let link;const {nodes,history}=directory(false,{search:'?kind=facilities&category=식당카페&region=서울&pet=known&sort=name&shown=40&utm_source=test&account=private#section',share:async data=>{link=new URL(data.url);return {state:'copied'};}});
 const button=nodes['place-share-search'];assert.equal(button.parentElement.hidden,false);
 nodes['place-query'].value='아직 제출하지 않은 메모';await button.listeners.click();
 assert.deepEqual(Object.fromEntries(link.searchParams),{kind:'facilities',region:'서울',category:'식당카페',pet:'known',sort:'name'});
 assert.equal(link.pathname,'/discover.html');assert.equal(link.hash,'');assert.match(nodes['place-share-status'].textContent,/복사/);
 assert.equal(new URL(history.url,'https://balzaguk.com').searchParams.get('shown'),'40');
 const reopened=directory(true,{search:link.search,share:async()=>({state:'cancelled'})});
 assert.equal(reopened.nodes['place-category'].value,'식당카페');assert.equal(reopened.nodes['place-pet-known'].checked,true);
 assert.equal(reopened.nodes['place-sort'].value,'name');assert.equal(reopened.nodes['place-count'].textContent,nodes['place-count'].textContent);
 nodes['place-clear'].click();assert.equal(button.parentElement.hidden,true);assert.equal(nodes['place-share-status'].textContent,'');
});
test('directory shares the submitted query across a slow first response, and supports manual copy',async()=>{
 let finish;const {nodes}=directory(true,{remote:true,empty:true,share:async d=>({state:'manual',url:d.url}),fetch:(rows)=>new Promise(r=>{finish=()=>r({ok:true,json:async()=>rows});})});
 nodes['place-query'].value='카페';nodes['place-search'].listeners.submit({preventDefault(){}});await settle();
 nodes['place-query'].value='제출 전';finish();await settle();
 assert.match(nodes['place-count'].textContent,/45곳/);nodes['place-more'].click();
 await nodes['place-share-search'].listeners.click();const input=nodes['place-share-address'];
 assert.equal(input.hidden,false);assert.equal(input.selected,true);assert.equal(new URL(input.value).searchParams.get('q'),'카페');
 assert.equal(new URL(input.value).searchParams.has('shown'),false);
 nodes['place-query'].value='';nodes['place-kind'].value='courses';nodes['place-duration'].value='30';nodes['place-difficulty'].value='쉬움';nodes['place-kind'].listeners.change();
 assert.equal(input.hidden,true);await nodes['place-share-search'].listeners.click();
 assert.deepEqual(Object.fromEntries(new URL(input.value).searchParams),{kind:'courses',duration:'30',difficulty:'쉬움'});
});
test('deferred directory does not request data before intent and keeps the latest filter during one shared load',async()=>{
 let calls=0,resolve;const {nodes,data}=directory(true,{remote:true,empty:true,fetch:rows=>{calls++;return new Promise(r=>{resolve=()=>r({ok:true,json:async()=>rows});});}});
 assert.equal(calls,0);assert.equal(nodes['place-results'].children.length,0);
 nodes['place-query'].value='카페';nodes['place-search'].listeners.submit({preventDefault(){}});await settle();assert.equal(calls,1);assert.equal(nodes['place-results'].attrs['aria-busy'],'true');
 nodes['place-query'].value='카페 44';nodes['place-search'].listeners.submit({preventDefault(){}});resolve();await settle();
 assert.equal(calls,1);assert.equal(nodes['place-results'].children.length,1);assert.equal(nodes['place-results'].children[0].attrs['data-card-source'],data[44].path);assert.equal(nodes['place-results'].attrs['aria-busy'],'false');
 nodes['place-query'].value='카페';nodes['place-search'].listeners.submit({preventDefault(){}});assert.equal(calls,1);assert.equal(nodes['place-results'].children.length,20);
});
test('deferred directory keeps reset state after a stale response and exposes a safe retry after failure',async()=>{
 let resolve,calls=0;const d=directory(false,{remote:true,fetch:rows=>{calls++;if(calls===1)return Promise.reject(new Error('offline'));return new Promise(r=>{resolve=()=>r({ok:true,json:async()=>rows});});}});await settle();
 const {nodes}=d;assert.match(nodes['place-count'].textContent,/불러오지 못/);assert.equal(nodes['place-more'].hidden,true);
 nodes['place-results'].children[0].children.at(-1).click();await settle();assert.equal(calls,2);nodes['place-clear'].click();resolve();await settle();assert.equal(nodes['place-results'].children.length,0);assert.match(nodes['place-count'].textContent,/지역·업종을 선택/);
});
test('deferred list restores exact-page back scroll after render and never overrides a new user gesture',async()=>{
 let complete;const fetch=rows=>new Promise(resolve=>{complete=()=>resolve({ok:true,json:async()=>rows});});
 let d=directory(false,{remote:true,back:true,fetch});await settle();assert.equal(d.window.restored,undefined);complete();await settle();assert.equal(d.window.restored,1234);
 d.window.scrollY=456;d.window.events.pagehide();assert.equal(JSON.parse(d.window.saved).y,456);
 d=directory(false,{remote:true,back:true,fetch});await settle();d.window.events.pointerdown();complete();await settle();assert.equal(d.window.restored,undefined);
 assert.equal(directory().window.restored,undefined);
});
test('mobile filters collapse once, expose restored selections and remain open during refinement',()=>{
 const {nodes}=directory(true),options=nodes['place-filter-options'];
 assert.equal(options.open,false);assert.equal(nodes['place-filter-selection'].textContent,'식당카페');
 options.open=true;nodes['place-region'].value='서울';nodes['place-region'].listeners.change();
 assert.equal(options.open,true);assert.equal(nodes['place-filter-selection'].textContent,'서울 · 식당카페');
 nodes['place-clear'].click();assert.equal(nodes['place-filter-selection'].textContent,'전체');assert.equal(options.open,true);
 assert.equal(directory(false).nodes['place-filter-options'].open,true);
});
test('directory empty state resets existing controls without changing source conditions',()=>{
 const {nodes,data}=directory();nodes['place-query'].value='없는장소';nodes['place-search'].listeners.submit({preventDefault(){}});
 assert.equal(nodes['place-results'].children[0].className,'directory-empty');assert.equal(nodes['place-more'].hidden,true);
 nodes['place-results'].children[0].children.at(-1).children.find(n=>n.textContent==='검색 조건 초기화').click();assert.equal(nodes['place-query'].value,'');assert.equal(nodes['place-kind'].value,'');assert.equal(nodes['place-results'].children.length,0);assert.equal(nodes['place-count'].parentElement.sibling.hidden,true);assert(data.every(row=>row.conditions==='미확인'));
});
const {directoryReturn}=require('../place-saves.js');
test('detail return keeps only same-origin directory filters and rejects external destinations',()=>{
 assert.equal(directoryReturn('https://balzaguk.com/discover.html?category=숙소&shown=40#find-place','https://balzaguk.com'),'/discover.html?category=%EC%88%99%EC%86%8C&shown=40#find-place');
 for(const ref of ['https://evil.example/discover.html?q=test','javascript:alert(1)','https://balzaguk.com/places/example/',''])assert.equal(directoryReturn(ref,'https://balzaguk.com'),null);
});
test('detail return uses native back for ordinary clicks and preserves modified-link navigation',()=>{
 const link=new Node('a');let backs=0,prevented=0;
 const ctx={URL,document:{referrer:'https://balzaguk.com/discover.html?kind=facilities&shown=40',readyState:'complete',querySelectorAll:s=>s==='.place-back'?[link]:[]},location:{origin:'https://balzaguk.com'},history:{length:3,back(){backs++;}},localStorage:{getItem:()=>null},addEventListener(){}};
 vm.runInNewContext(fs.readFileSync('place-saves.js','utf8'),ctx);
 assert.equal(link.href,'/discover.html?kind=facilities&shown=40');assert.equal(link.textContent,'목록으로 돌아가기');
 link.listeners.click({button:0,preventDefault(){prevented++;}});assert.equal(backs,1);assert.equal(prevented,1);
 link.listeners.click({button:0,ctrlKey:true,preventDefault(){prevented++;}});assert.equal(backs,1);assert.equal(prevented,1);
});

const {conditionRows}=require('../place-search.js');
test('condition labels split only the explicit source delimiter and preserve unknown facts',()=>{
 assert.deepEqual(conditionRows('미확인 · 방문 전 문의 · 준비물: 목줄 착용'),[['동반 조건','미확인 · 방문 전 문의'],['준비물','목줄 착용']]);
 for(const raw of ['대형견 불가, 이동장 필요','실내 여부 미확인','운영기관 문의'])assert.deepEqual(conditionRows(raw),[['동반 조건',raw]]);
 assert.match(conditionRows(null)[0][1],/미확인/);
});


test('live directory cards keep one record across photo, heading, credits and bottom CTA',()=>{
 const {nodes,data}=directory(),first=nodes['place-results'].children[0];
 assert.equal(first.children.length,7);assert.equal(first.attrs['data-card-source'],data[0].path);
 assert.equal(first.querySelector('.premium-card-title').children[0].textContent,data[0].name);
 assert.equal(first.querySelector('.premium-card-cta').href,data[0].path);
 const media=first.children[0],img=media.children[0].children[0];assert.equal(img.src,data[0].photo.src);assert.equal(img.attrs['data-card-fit'],'contain');
 assert(first.children[5].children[1].children[1].textContent.includes(data[0].photo.licenseScope));assert(first.children[5].children[1].children[1].textContent.includes(data[0].photo.caption));
 assert.equal(nodes['place-results'].children[1].children[0].innerHTML.includes('사진 미등록'),true);
});

test('empty-state relaxation clears only the requested condition and filter chips remain individually actionable',()=>{const {nodes,data}=directory();nodes['place-region'].value='서울';nodes['place-query'].value='없는장소';nodes['place-search'].listeners.submit({preventDefault(){}});const actions=nodes['place-results'].children[0].children.at(-1);actions.children.find(n=>n.textContent==='검색어만 지우기').click();assert.equal(nodes['place-query'].value,'');assert.equal(nodes['place-region'].value,'서울');assert.equal(nodes['place-kind'].value,'facilities');assert.equal(nodes['place-category'].value,'식당카페');const summary=nodes['place-count'].parentElement.sibling;summary.children.find(n=>n.attrs['aria-label']==='지역 서울 조건 해제').click();assert.equal(nodes['place-region'].value,'');assert.equal(nodes['place-category'].value,'식당카페');assert(data.every(r=>r.conditions==='미확인'));});
test('query relevance is automatic only until an explicit sort choice, and shared URLs preserve photos',()=>{const {nodes,history}=directory();nodes['place-query'].value='카페';nodes['place-search'].listeners.submit({preventDefault(){}});assert.equal(nodes['place-sort'].value,'relevance');assert.match(history.url,/sort=relevance/);nodes['place-sort'].value='photos';nodes['place-sort'].listeners.change();assert.match(history.url,/sort=photos/);nodes['place-clear'].click();assert.equal(nodes['place-sort'].value,'photos');});


const courseRows=()=>Array.from({length:45},(_,i)=>({name:'길 '+i,path:'/courses/c'+i+'/',kind:'courses',region:'서울',info:'서울 주소',facts:[{label:'공식 안내 시간',value:(i<30?45:90)+'분'},{label:'등록 난이도',value:i%2?'보통':'쉬움'}]}));
test('course filters restore shared URL, compose with search and remain separate from facility filters',()=>{
 const d=directory(true,{rows:courseRows(),search:'?kind=courses&region=서울&duration=60&difficulty=쉬움&sort=name'}),{nodes,history}=d;
 assert.equal(nodes['place-course-options'].hidden,false);assert.equal(nodes['place-duration'].disabled,false);assert.equal(nodes['place-duration'].value,'60');assert.equal(nodes['place-difficulty'].value,'쉬움');assert.equal(nodes['place-results'].children.length,15);assert.match(history.url,/duration=60/);assert.match(decodeURIComponent(history.url),/difficulty=쉬움/);assert.equal(nodes['place-filter-options'].open,false);
 nodes['place-filter-options'].open=true;nodes['place-duration'].value='120';nodes['place-duration'].listeners.change();assert.equal(nodes['place-results'].children.length,8);assert.equal(nodes['place-filter-options'].open,true);
 nodes['place-kind'].value='facilities';nodes['place-kind'].listeners.change();assert.equal(nodes['place-course-options'].hidden,true);assert.equal(nodes['place-duration'].value,'');assert.equal(nodes['place-difficulty'].value,'');assert(!history.url.includes('duration='));assert(!history.url.includes('difficulty='));
});
test('course chips and no-result relaxation clear only their own condition; full reset clears both',()=>{
 const {nodes,history}=directory(false,{rows:courseRows(),search:'?kind=courses&region=서울&duration=30&difficulty=쉬움'});assert.equal(nodes['place-results'].children[0].className,'directory-empty');
 nodes['place-results'].children[0].children.at(-1).children.find(n=>n.textContent==='시간 조건만 해제').click();assert.equal(nodes['place-duration'].value,'');assert.equal(nodes['place-difficulty'].value,'쉬움');assert.equal(nodes['place-region'].value,'서울');assert.equal(nodes['place-results'].children.length,20);
 nodes['place-count'].parentElement.sibling.children.find(n=>n.attrs['aria-label']==='등록 난이도 쉬움 조건 해제').click();assert.equal(nodes['place-difficulty'].value,'');assert.equal(nodes['place-kind'].value,'courses');
 nodes['place-duration'].value='60';nodes['place-duration'].listeners.change();nodes['place-clear'].click();assert.equal(nodes['place-duration'].value,'');assert.equal(nodes['place-difficulty'].value,'');assert(!history.url.includes('duration='));assert.equal(nodes['place-course-options'].hidden,true);
});
test('time-only URL chooses courses, incompatible and invalid URL conditions are removed safely',()=>{
 let d=directory(false,{rows:courseRows(),search:'?duration=60&difficulty=쉬움'});assert.equal(d.nodes['place-kind'].value,'courses');assert.equal(d.nodes['place-results'].children.length,15);
 d=directory(false,{search:'?kind=facilities&duration=30&difficulty=쉬움'});assert.equal(d.nodes['place-kind'].value,'facilities');assert(!d.history.url.includes('duration='));assert(!d.history.url.includes('difficulty='));
 d=directory(false,{search:'?kind=courses&duration=__proto__&difficulty=초급'});assert.equal(d.nodes['place-duration'].value,'');assert.equal(d.nodes['place-difficulty'].value,'');assert(!d.history.url.includes('duration='));
});
