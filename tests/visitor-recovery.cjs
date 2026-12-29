const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const snippet=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
const Form=require('../correction-request.js');

test('a guest course favorite rolls back on a blocked write or silent failure, including removal',async()=>{
  const notice={hidden:true},alerts=[];
  for(const initial of [[],['c1']])for(const reason of ['blocked','ignored']){
    const ctx=vm.createContext({myDeviceId:null,localStorage:{
      getItem:()=>JSON.stringify(initial),setItem(){if(reason==='blocked')throw Error('quota');}
    },document:{getElementById:()=>notice},toast:text=>alerts.push(text)});
    vm.runInContext(snippet('  function favoriteStorageKey','  async function syncFavoritesFromServer('),ctx);
    await ctx.toggleFavorite('c1');
    assert.deepEqual(Array.from(vm.runInContext('favoriteIds',ctx)),initial);
    assert(notice.hidden);assert.match(alerts.at(-1),/변경하지 못/);
  }
  assert.equal(alerts.length,4);
});

test('the explicit saved-places destination displays empty guidance while an ordinary home stays unchanged',()=>{
  const section={},empty={},listeners={};
  const selectors={'[data-place-saved-section]':[section],'[data-place-saved-empty]':[empty]};
  const ctx=vm.createContext({document:{querySelectorAll:q=>selectors[q]||[],querySelector:q=>selectors[q]?.[0]},location:{hash:'#home'},localStorage:{getItem:()=>null},addEventListener:(key,fn)=>listeners[key]=fn});
  vm.runInContext(fs.readFileSync('place-saves.js','utf8'),ctx);
  assert(section.hidden&&empty.hidden);
  ctx.location.hash='#saved-places';listeners.hashchange();
  assert(!section.hidden&&!empty.hidden);
  assert.match(html,/data-place-saved-empty[^>]*>[^<]*<br><a href="\/discover\.html\?kind=facilities#find-place"/);
  ctx.localStorage.getItem=()=>JSON.stringify([{id:'f1',name:'첫 장소'}]);
  listeners.pageshow({persisted:true});assert(!section.hidden&&empty.hidden);
});

test('registration arriving after map search ranks exact names first while preserving the provider result and dismissals',async()=>{
  const field={value:'소풍',textContent:'검색',style:{},setAttribute(){},removeAttribute(){},querySelectorAll:()=>[]};
  const nodes=Object.fromEntries(['place-search-input','place-search-btn','place-search-results','place-search-status','map-search-clear'].map(id=>[id,{...field}]));
  const entry=(id,name)=>({name,id,lat:37,lng:127,address:'서산',description:'소풍'});
  const rows=[entry('omit','소풍'),...Array.from({length:6},(_,i)=>entry('p'+i,'후보 '+i)),entry('prefix','소풍공원'),entry('exact','소풍')];
  let resolve;
  const ctx=vm.createContext({document:{getElementById:id=>nodes[id]},CourseInfo:require('../course-info.js'),CourseAddresses:require('../course-addresses.js'),
    allCourses:()=>[],facilities:[],isHidden:(_,id)=>id==='omit',escapeHtml:String,console,
    FacilityInfo:{isExcluded:()=>false},renderStats(){},fetchAllRows:()=>new Promise(done=>resolve=done),
    kakaoKeywordSearch:async()=>[{place_name:'외부 결과'}]});
  vm.runInContext(snippet('  let courseDataState=','  async function loadData(')+snippet('  function registeredPlaceLabel(','  function goToPlace('),ctx);
  const loading=ctx.ensureFacilityData();
  await ctx.runPlaceSearch();
  assert.match(nodes['place-search-status'].textContent,/등록 정보를 불러오고/);
  resolve(rows);await loading;
  const out=nodes['place-search-results'];
  assert.match(out.innerHTML,/<strong>소풍<\/strong>.*<strong>소풍공원<\/strong>.*외부 결과/);
  assert.deepEqual(Array.from(ctx.localMapSearch('소풍'),r=>r.item.id),['exact','prefix','p0','p1']);
  ctx.cancelMapPlaceSearch();
  const retry=ctx.ensureFacilityData(true);resolve(rows);await retry;
  assert.equal(out.style.display,'none');
});

test('operator self-report stays unverified and optional within the existing bounded correction message',()=>{
  const fields={category:'hours',message:'다음 달부터 휴무일을 변경합니다.',source:'',acknowledged:true};
  for(const path of ['/places/f1/','/pet-care/places/p1/']){
    const draft={...fields,path,operator:true},result=Form.validate(draft);
    assert.deepEqual(Object.keys(result).sort(),['acknowledged','category','message','source']);
    assert.match(result.message,/^\[업체 직접 제보 · 본인 진술, 검토 전\]\n/);
    assert(result.message.endsWith(fields.message));assert.equal(result.source,null);
    assert.throws(()=>Form.validate({...draft,message:'단문'}));
    assert.throws(()=>Form.validate({...draft,message:'가'.repeat(2000)}));
    assert.equal(Form.validate({...draft,operator:false,message:'가'.repeat(2000)}).message.length,2000);
  }
  for(const path of ['/courses/c1/','/bins/b1/','/places/../']){
    assert.equal(Form.validate({...fields,path,operator:true}).message,fields.message);
  }
});

test('skip link precedes site navigation and moves keyboard focus into the active section without changing routing',()=>{
  assert(html.indexOf('<a class="app-skip"')>0&&html.indexOf('<a class="app-skip"')<html.indexOf('<header>'));
  let press,focused=false,scrolled=false,prevented=false;
  const heading={focus(){focused=true;},scrollIntoView(){scrolled=true;}};
  vm.runInNewContext(snippet("  document.querySelector('.app-skip')","  let draftCheckedOnce ="),{document:{querySelector:q=>q==='.app-skip'?{addEventListener:(event,fn)=>press=fn}:q.includes('.app-page.active')?heading:null}});
  press({preventDefault(){prevented=true;}});
  assert(focused&&scrolled&&prevented&&heading.tabIndex===-1);
});
