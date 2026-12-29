const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),crypto=require('node:crypto');
const proof=require('../docs/verified-photos-20261229/proof.json');
const evidence=require('../place-evidence.js'),photos=require('../place-photos.js');
const verifySource=require('./helpers/place-photo-source.cjs');
const address=s=>s.split('(')[0].replace(/^서울시 /,'서울특별시 ').replace(/\s/g,'');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
test('nine verified photos match the exact public venue and licence without changing pet access evidence',()=>{
  assert.equal(proof.length,9);
  assert.equal(new Set(proof.map(r=>r.id)).size,9);
  assert.equal(new Set(proof.map(r=>r.photo.sha256)).size,9);
  assert.equal(proof.filter(r=>r.newRecord).length,6);
  assert.equal(proof.filter(r=>r.photo.photoKind==='shared-course-photo').length,1);
  for(const row of proof){
    const {tourism:t,officialImage:img}=row;
    assert.equal(t.name.replace(/\s/g,''),row.name.replace(/\s/g,''));
    assert.equal(address(row.address),address(t.address));
    assert(Math.hypot(t.lat-row.lat,(t.lng-row.lng)*Math.cos(Math.PI*t.lat/180))*111200<60);
    assert.equal(String(img.contentId),row.contentId);
    const p=photos.get(row);
    assert.equal(String(evidence.get(row).contentId),row.contentId);
    assert.equal(p.original,img.originimgurl.replace(/^http:/,'https:'));
    assert.equal(p.rightsType,img.cpyrhtDivCd);
    assert.equal(p.sha256,hash(fs.readFileSync('.'+p.src)));
    assert.equal(p.photoKind,row.photo.photoKind);
    assert.equal(p.sha256,row.photo.sha256);
    assert.equal(photos.get({...row,address:row.address+' 다른 지점'}),null);
    assert(p.noCrop&&p.width>=400&&p.height>=400);
    if(p.photoKind==='shared-course-photo'){
      const c=require('../assets/course-photos/credits.json').find(c=>c.src===p.src);
      assert.equal(c.sourceSha256,row.originalSha256);
      assert.equal(c.assetSha256,p.sha256);
    }else{
      assert.equal(p.sha256,row.originalSha256);
    }
    verifySource(p);
    assert(photos.credit(p).includes(p.licenseUrl));
  }
});
