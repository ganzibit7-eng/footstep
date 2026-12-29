const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../scripts/generate-seo.mjs'),'utf8');const ctx={HomeExplore:require('../home-explore.js'),compact:s=>String(s||'').replace(/\s+/g,' ').trim(),CourseInfo:require('../course-info'),BinInfo:{get:()=>null}};vm.createContext(ctx);
vm.runInContext(source.slice(source.indexOf('const REGIONS ='),source.indexOf('const coordinateMetroRegion'))+'\nthis.regionFor=regionFor;',ctx);
const expected={경남:'gyeongnam',충남:'chungnam',전남:'jeonnam',경기:'gyeonggi',강원:'gangwon',경북:'gyeongbuk',제주:'jeju',울산:'ulsan'};
for(const c of require('../docs/course-expansion-20261012b/manifest.json').courses)assert.equal(ctx.regionFor(c)?.[0],expected[c.tags[0]],c.name);
assert.equal(ctx.regionFor({address:'부산광역시 해운대구',tags:['서울']})?.[0],'busan','Known official address wins');
for(const district of ['동구','서구','남구','북구','광산구']){
 assert.equal(ctx.regionFor({address:'전남광주통합특별시 '+district+' 예시로 15'})?.[0],'gwangju');
}
assert.equal(ctx.regionFor({address:'전남광주통합특별시 해남군'})?.[0],'jeonnam');
assert.equal(ctx.regionFor({address:'분류되지 않은 주소',tags:['애견동반']}),undefined,'Do not guess a region');
console.log('PASS: official-address priority, explicit regional-tag fallback, 13 new region assignments and unknown address exclusion');
