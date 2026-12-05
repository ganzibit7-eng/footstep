const fs=require('node:fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),privacy=fs.readFileSync('privacy/index.html','utf8'),terms=fs.readFileSync('terms/index.html','utf8');
for(const s of ['김도윤','010-2130-5797','contact@balzaguk.com','만 14세','90일','30일','Supabase Free','GPS 산책 경로 기록·저장과 인근 산책 인원 집계를 종료'])assert(privacy.includes(s),s);
assert(!privacy.includes('항목별 보관 기한과 자동 파기 주기는 아직 확정되지'));assert(!privacy.includes('법적 운영 주체·보호책임자 정보, 아동 정보 처리 절차는 추가 확정'));
assert(html.includes('만 14세 이상'));assert.equal((terms.match(/id="terms-operator"/g)||[]).length,0);assert(terms.includes('/privacy/'));
assert(/window.location.assign\('\/'\+page\+'\/'\)/.test(html));

for(const name of ['index.html','about/index.html','privacy/index.html','terms/index.html']){
 const page=fs.readFileSync(name,'utf8');
 assert.doesNotMatch(page,/navigator\.geolocation|getCurrentPosition|watchPosition|active_walkers|public_active_walker_counts|from\('walks'\)/,name);
}
assert.match(html,/localStorage\.removeItem\('balzaguk\.walk\.draft\.v1'\)/);
assert.match(fs.readFileSync('location/index.html','utf8'),/\/privacy\/#privacy-item-4/);
assert.doesNotMatch(fs.readFileSync('sw.js','utf8'),/walk-tracker\.js|walk-calendar\.js|\/location\//);
const pagesConfig=fs.readFileSync('_config.yml','utf8');
for(const retired of ['"index .html"','hero-park-preview.html','walk-tracker.js','walk-calendar.js']){
 assert.ok(pagesConfig.split(/\r?\n/).includes('  - '+retired),retired);
}
console.log('PASS: legal policy, public route retirement, and device draft cleanup.');
