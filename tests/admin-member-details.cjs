const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('../admin-member-details.js');
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function client(overrides={}){const reads=[];return {reads,auth:{getUser:async()=>({data:{user:{id:'admin'}}})},rpc:async()=>({data:true}),from(table){const read={table};reads.push(read);const q={select(columns,options){Object.assign(read,{columns,options});return q;},eq(key,id){Object.assign(read,{key,id});return q;},order(column,options){Object.assign(read,{order:column,ascending:options.ascending});return q;},limit(n){read.limit=n;return q;},then(ok,bad){return Promise.resolve(overrides[table]||{data:[],count:0}).then(ok,bad);}};return q;}};}
function controller(c=client()){let viewer='admin',admin=true,snapshot=true;const events=[];const control=api.createController({client:c,viewer:()=>viewer,isAdmin:()=>admin,getSnapshot:id=>snapshot?{id}:null,view:{begin(){events.push('begin');},basic(m){events.push(m.id);},result(r){events.push(r);},error(){events.push('error');},settled(){events.push('settled');}}});return {control,events,setViewer:v=>viewer=v,setAdmin:v=>admin=v,setSnapshot:v=>snapshot=v};}
test('member detail reads only selected owner, count-only walks, bounded courses and signed points',async()=>{const c=client({walks:{count:3},points_log:{data:[{amount:-20,reason:'정정'}]}});const data=await api.readActivity(c,'member');assert.equal(data.walks.count,3);assert.equal(data.points.rows[0].amount,-20);assert.deepEqual(c.reads.map(r=>[r.table,r.id]),[['walks','member'],['courses','member'],['points_log','member']]);assert.deepEqual(c.reads[0].options,{count:'exact',head:true});assert.equal(c.reads[0].columns,'id');assert.equal(c.reads[1].limit,21);assert.equal(c.reads[2].limit,21);assert(!JSON.stringify(c.reads).includes('coordinates'));});
test('partial failure remains unknown, retains healthy blocks and escapes user content',async()=>{const data=await api.readActivity(client({walks:{error:Error('denied')},courses:{data:[{name:'<img onerror=bad>',status:'approved'}],count:1},points_log:{data:[{reason:'<script>',amount:-3}]}}),'member');assert.equal(data.walks.ok,false);assert.equal(data.courses.ok,true);const html=api.activityHTML(data);assert.match(html,/조회하지 못/);assert.match(html,/&lt;img/);assert.match(html,/-3P/);assert(!html.includes('<script>'));assert.match(api.basics({nickname:'<img>',activityReady:false}),/미확인/);assert.equal(api.integer(null),null);assert.equal(api.integer(''),null);assert.match(api.dateTime('2026-10-24T16:00:00Z'),/2026.*10.*25/);});
test('server identity and role rejection prevent all activity reads',async()=>{for(const change of [c=>c.rpc=async()=>({data:false}),c=>c.auth.getUser=async()=>({data:{user:{id:'other'}}})]){const c=client();change(c);const h=controller(c);assert.equal(await h.control.open('member'),false);assert.equal(c.reads.length,0);assert(h.events.includes('error'));}});
test('duplicate pending detail loads coalesce and close suppresses late private content',async()=>{const c=client(),gate=deferred();c.auth.getUser=()=>gate.promise;const h=controller(c),a=h.control.open('member');assert.equal(h.control.open('member'),a);h.control.close();gate.resolve({data:{user:{id:'admin'}}});assert.equal(await a,false);assert.equal(c.reads.length,0);assert.deepEqual(h.events,['begin']);});
test('latest member selection wins; logout and disposal invalidate pending reads',async()=>{const c=client(),gate=deferred();c.auth.getUser=()=>gate.promise;const h=controller(c),a=h.control.open('first'),b=h.control.open('second');gate.resolve({data:{user:{id:'admin'}}});assert.equal(await a,false);assert.equal(await b,true);assert(!h.events.includes('first'));assert(h.events.includes('second'));h.control.dispose();assert.equal(await h.control.open('third'),false);const c2=client(),gate2=deferred();c2.auth.getUser=()=>gate2.promise;const h2=controller(c2),pending=h2.control.open('member');h2.setViewer(null);gate2.resolve({data:{user:{id:'admin'}}});assert.equal(await pending,false);assert.equal(c2.reads.length,0);});
test('missing member snapshot or local role never starts a detail request',async()=>{const c=client(),h=controller(c);h.setSnapshot(false);assert.equal(await h.control.open('missing'),false);h.setSnapshot(true);h.setAdmin(false);assert.equal(await h.control.open('member'),false);assert.equal(c.reads.length,0);});
function lifetimeHarness(response, {previous=false, current=true, catalog={courses:555,facilities:4147,places:21844}}={}){
  const source=fs.readFileSync(require.resolve('../admin-panel.js'),'utf8');
  const start=source.indexOf('  async function renderAdminTotals(){');
  const end=source.indexOf("  document.getElementById('admin-lifetime-retry')",start);
  const nodes={
    'admin-stats':{innerHTML:previous?'previous valid cards':'',querySelectorAll:()=>[]},
    'admin-lifetime-period':{hidden:true},'admin-lifetime-retry':{hidden:true}
  };
  const states=[],calls=[];
  const context={
    document:{getElementById:id=>nodes[id]},beginAdminSection:()=>()=>current,
    sectionChecks:new Map(previous?[['admin-stats',new Date()]]:[]),
    markAdminSection:(_,state)=>states.push(state),
    sb:{rpc(name){calls.push(name);return{abortSignal(signal){assert.equal(signal.aborted,false);return Promise.resolve(response);}};}},
    fetch:async url=>{assert.equal(url,'/data/public-counts.json');return {ok:!!catalog,json:async()=>catalog};},
    context:{courses:[],reviews:{},facilities:[]},allCourses:()=>[],allBins:()=>[],
    adminDayKey:value=>new Date(Date.parse(value)+9*3600000).toISOString().slice(0,10),
    AbortController,setTimeout,clearTimeout,console:{warn(){}}
  };
  vm.createContext(context);vm.runInContext(source.slice(start,end),context);
  return {render:context.renderAdminTotals,nodes,states,calls};
}
test('all retained traffic is rendered using one aggregate and the recorded KST period',async()=>{
  const h=lifetimeHarness({data:{views:120000,visitors:10237,engaged_visitors:5601,members:25,
    points_issued:1800,first_at:'2026-08-30T16:00:00Z',as_of:'2026-11-29T13:00:00Z'}});
  assert.equal(await h.render(),true);
  assert.deepEqual(h.calls,['admin_lifetime_stats']);
  assert.match(h.nodes['admin-stats'].innerHTML,/120,000/);
  assert.match(h.nodes['admin-stats'].innerHTML,/10,237/);
  assert.match(h.nodes['admin-stats'].innerHTML,/4,147.*공개 동반장소/);
  assert.match(h.nodes['admin-stats'].innerHTML,/555.*공개 산책코스/);
  assert.match(h.nodes['admin-stats'].innerHTML,/21,844.*공개 반려생활 장소/);
  assert.match(h.nodes['admin-lifetime-period'].textContent,/2026-08-31 ~ 2026-11-29/);
  assert.equal(h.nodes['admin-lifetime-retry'].hidden,true);
  assert.deepEqual(h.states,['ready']);
});
test('unavailable public counts stay unknown while the real cumulative traffic is still displayed',async()=>{
  const h=lifetimeHarness({data:{views:10,visitors:7,engaged_visitors:3,members:5,
    points_issued:9,first_at:'2026-09-01T00:00:00Z',as_of:'2026-11-29T13:00:00Z'}},{catalog:null});
  assert.equal(await h.render(),true);
  assert.match(h.nodes['admin-stats'].innerHTML,/확인 불가.*공개 동반장소/);
  assert.match(h.nodes['admin-stats'].innerHTML,/>10<.*누적 집계 포함 조회/);
  assert.equal(h.nodes['admin-lifetime-retry'].hidden,false);
});
test('lifetime failure offers retry and preserves a previously verified result',async()=>{
  for(const response of [{error:Error('network')},{data:{views:null}}]){
    const h=lifetimeHarness(response,{previous:true});
    assert.equal(await h.render(),false);
    assert.equal(h.nodes['admin-stats'].innerHTML,'previous valid cards');
    assert.equal(h.nodes['admin-lifetime-retry'].hidden,false);
    assert.equal(h.nodes['admin-lifetime-retry'].disabled,false);
    assert.deepEqual(h.states,['error']);
  }
  const h=lifetimeHarness({error:Error('network')},{current:false});
  assert.equal(await h.render(),false);
  assert.deepEqual(h.states,[]);
});
test('late activity after logout cannot render private member history',async()=>{const c=client(),gate=deferred();c.from=()=>{const q={select(){return q},eq(){return q},order(){return q},limit(){return q},then(ok){return gate.promise.then(ok)}};return q;};const h=controller(c),pending=h.control.open('member');for(let i=0;i<10;i++)await Promise.resolve();h.setAdmin(false);gate.resolve({data:[],count:0});assert.equal(await pending,false);assert(!h.events.some(x=>typeof x==='object'));});
test('refresh reports failed sections explicitly and blocks duplicate runs',async()=>{const src=fs.readFileSync(require.resolve('../admin-panel.js'),'utf8'),a=src.indexOf('  async function refreshAdminDashboard(){'),b=src.indexOf("  document.getElementById('admin-refresh-btn')",a);const button={disabled:false},status={textContent:''},gate=deferred();let calls=0;const ctx={context:{myDeviceId:'admin'},isAdminUser:()=>true,isSuperAdmin:()=>true,document:{getElementById:id=>id==='admin-refresh-btn'?button:id==='admin-last-refreshed'?status:{hidden:true}},loadData:()=>{calls++;return gate.promise;},renderAllMemberList:async()=>false,renderAdminTraffic:async()=>true,renderAdminSummary:async()=>true,renderAdminStats:async()=>false,renderLiveVisitorCount:async()=>true,renderAdminList(){},renderPendingApprovals(){},renderManagerList:async()=>true,AdminAnalytics:{kstTime:()=> '12:00 KST'},toast(){}};vm.createContext(ctx);vm.runInContext(src.slice(a,b),ctx);const first=ctx.refreshAdminDashboard();await ctx.refreshAdminDashboard();assert.equal(calls,1);assert.equal(button.disabled,true);gate.resolve();await first;assert.match(status.textContent,/표시 중 활동 통계/);assert.match(status.textContent,/회원 집계/);assert.equal(button.disabled,false);});
