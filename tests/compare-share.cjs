const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {sharedPaths,comparisonUrl}=require('../visit-tools.js');
const origin='https://balzaguk.com',prefix='#visit-compare=';
const a='/places/A_1/',b='/places/b-2/',c='/places/c/';
const rows=[a,b,c].map((path,i)=>({kind:'facilities',name:['가게','나무','다리'][i],info:'서울 · 쇼핑',region:'서울',path}));
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('comparison links contain exactly 2–3 unique place IDs and no search or profile parameters',()=>{
 for(const paths of [[a,b],[a,b,c]]){
  const url=new URL(comparisonUrl(paths,origin+'/discover.html?q=secret&dogs=1#private'));
  assert.equal(url.pathname,'/discover.html');assert.equal(url.search,'?utm_source=share&utm_medium=referral&utm_campaign=venue_compare');
  assert.deepEqual(sharedPaths(url.hash),paths);
 }
 assert.equal(sharedPaths('#visit-compare'),null);
 assert.equal(comparisonUrl([a,b],'file:///local/discover.html'),'');
 assert.equal(comparisonUrl([a,b],'null'),'');
 for(const invalid of ['', 'a','a,a','a,b,c,d','a,,c','a,../b','a,b?dogs=3','a,b&private=1','a,%2Fb','a,'+'z'.repeat(161),'a,<img>']){
  assert.deepEqual(sharedPaths(prefix+invalid),[],invalid);
 }
 for(const invalid of [[a],[a,a],[a,b,c,a],[a,'//example.com/'],[a,'/courses/x/']])assert.equal(comparisonUrl(invalid,origin),'');
});

// Exercise the real discovery controls with a small local DOM, including the
// distinction between previewing and accepting a link in an occupied tab.
function fixture(hash,stored=[c]){
 class Element {
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.dataset={};this.textContent='';this.isConnected=true;}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
  setAttribute(key,value){this[key]=value;}
  removeAttribute(key){delete this[key];}
  get firstChild(){return this.children[0];}
  addEventListener(event,fn){this.events[event]=fn;}
  focus(){this.focused=true;}
  select(){this.selected=true;}
  scrollIntoView(){this.scrolled=true;}
  insertRow(){const row=new Element('tr');this.append(row);return row;}
  get elements(){return {weight:{},dogs:{},area:{},carrier:{}};}
  *walk(){yield this;for(const child of this.children)if(child instanceof Element)yield* child.walk();}
 }
 const form=new Element('form'),kind=new Element('select'),main=new Element('main');
 form.after=node=>main.append(node);
 const document={getElementById:id=>({'place-search':form,'place-kind':kind})[id],head:new Element('head'),createElement:tag=>new Element(tag),querySelectorAll:()=>[]};
 const memory=new Map([['paw.visit.compare',JSON.stringify(stored)]]);
 const window=new Element('window');
 Object.assign(window,{document,location:new URL(origin+'/discover.html?q=private'+hash),requestAnimationFrame:fn=>fn(),
  history:{state:{visitProfile:{weight:10}},replaceState(state,title,url){window.location=new URL(url,origin);}},
  sessionStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}});
 vm.runInNewContext(fs.readFileSync(require.resolve('../visit-tools.js'),'utf8'),{window,URL});
 const find=text=>[...main.walk()].find(x=>x.textContent===text);
 const click=text=>{const button=find(text);assert(button,text);return button.events.click();};
 return {main,window,find,click,current:()=>JSON.parse(memory.get('paw.visit.compare')),connect:fn=>window.VisitTools.connect(fn)};
}

test('a shared preview cannot change the current comparison before explicit replacement',async()=>{
 const app=fixture(prefix+'A_1,b-2,gone');
 app.connect(async()=>[...rows,{kind:'courses',path:'/places/gone/',name:'숨긴 장소'}]);await tick();
 assert(app.find('가게'));assert(app.find('나무'));assert(!app.find('숨긴 장소'));
 assert(app.find('현재 공개 목록에서 찾을 수 없는 장소 1곳을 제외했어요.'));
 assert.deepEqual(app.current(),[c]);
 app.click('기존 목록 대신 불러오기');assert.deepEqual(app.current(),[a,b]);
 assert.equal(app.window.location.hash,'#visit-compare');assert.equal(app.window.location.search,'?q=private');
 assert.equal(app.window.history.state.visitProfile.weight,10);
 let data;
 app.window.PawShare={send:async d=>{data=d;return {state:'copied'};}};
 await app.click('비교 목록 공유');
 assert.equal(data.url,origin+'/discover.html?utm_source=share&utm_medium=referral&utm_campaign=venue_compare#visit-compare=A_1,b-2');
 assert(app.find('비교 목록 링크를 복사했어요.'));
 app.window.PawShare.send=async()=>{throw Error('clipboard blocked');};
 await app.click('비교 목록 공유');
 const field=[...app.main.walk()].find(x=>x.className==='vt-address');
 assert(field.selected&&field.readOnly&&!field.hidden);assert.equal(field.value,data.url);
});

test('preview and saved comparisons keep child policies separate and retain indoor and check-in qualifiers',async()=>{
 const app=fixture(prefix+'A_1,b-2,c',[]);
 app.connect(async()=>[
  {...rows[0],facts:[{label:'동반 구역',value:'별관과 귤밭 가능 · 본관 출입 금지'},{label:'아동 동반',value:'동의서 서명 필요'}]},
  {...rows[1],facts:[{label:'실내 동반 구역',value:'10kg 이하 · 매너벨트와 기저귀 필수'},{label:'운영시간',value:'10:00~21:00'}]},
  {...rows[2],facts:[{label:'동반 객실',value:'지정 예약 · 체크인 시 확인'},{label:'입실 시간',value:'15:00'}]}
 ]);await tick();
 const cells=label=>[...app.main.walk()].find(n=>n.tag==='tr'&&n.firstChild.textContent===label).children.slice(1).map(cell=>cell.firstChild);
 function check(){
  assert.deepEqual(cells('동반 기준'),['동반 구역 · 별관과 귤밭 가능 · 본관 출입 금지','실내 동반 구역 · 10kg 이하 · 매너벨트와 기저귀 필수','동반 객실 · 지정 예약 · 체크인 시 확인']);
  assert.equal(cells('이용 안내')[0],'아동 동반 · 동의서 서명 필요');
  assert.deepEqual(cells('시간'),['정보 없음','10:00~21:00','입실 시간 · 15:00']);
 }
 check();app.click('비교 목록 불러오기');check();
});

test('failed loads retry, missing places cannot overwrite a list, and dismissal preserves it',async()=>{
 const app=fixture(prefix+'gone,b-2');
 let calls=0;
 app.connect(async()=>{if(!calls++)throw Error('offline');return rows;});await tick();
 await app.click('다시 시도');assert(app.find('나무'));assert(!app.find('기존 목록 대신 불러오기'));
 app.click('미리보기 닫기');assert.deepEqual(app.current(),[c]);
 app.window.location.hash=prefix+'A_1,b-2';app.window.events.hashchange();await tick();
 assert(app.find('기존 목록 대신 불러오기'));app.click('미리보기 닫기');
 assert.deepEqual(app.current(),[c]);
});

test('a later share link wins when an older request resolves last',async()=>{
 const app=fixture(prefix+'A_1,b-2',[]);
 let finish;
 app.connect(()=>new Promise(resolve=>{finish=resolve;}));
 const first=finish;
 app.window.location.hash=prefix+'c,b-2';app.window.events.hashchange();
 finish(rows);await tick();first(rows);await tick();
 assert(!app.find('가게'));assert(app.find('다리'));assert.deepEqual(app.current(),[]);
 app.click('비교 목록 불러오기');assert.deepEqual(app.current(),[c,b]);
});

test('a private tab with blocked storage can explicitly compare three venues in memory',async()=>{
 const app=fixture(prefix+'A_1,b-2,c',[]);
 app.window.sessionStorage.setItem=()=>{throw Error('storage unavailable');};
 app.connect(async()=>rows);await tick();
 app.click('비교 목록 불러오기');assert.deepEqual(app.current(),[]);
 assert(app.find('저장할 수 없어 이 화면에서만 비교할 수 있어요.'));
 await app.click('비교 목록 공유');
 const field=[...app.main.walk()].find(x=>x.className==='vt-address');
 assert.equal(field.value,origin+'/discover.html?utm_source=share&utm_medium=referral&utm_campaign=venue_compare#visit-compare=A_1,b-2,c');
});
