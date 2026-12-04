import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {nearbyEntries,sameAreaEntries} from '../scripts/place-recommendations.mjs';

const require=createRequire(import.meta.url);
const batch=require('../docs/expansion-20261204/batch.json');
const proof=require('../docs/expansion-20261204/proof.json');
const identity=new Map(batch.facilities.map(row=>[row.id,row]));
const conditions=require('../place-conditions.js');

test('individual mall permissions, floor, telephone and carrier conditions match the specific tenant',()=>{
 const tenants=proof.facilities.filter(e=>e.facilityType==='independent-mall-tenant');
 const malls=new Set(tenants.map(e=>e.mall));
 assert.equal(malls.size,7);
 for(const e of tenants){
  const row=identity.get(e.id),facts=conditions.get(row);
  assert.equal(new URL(e.source).pathname.split('/').at(-1),e.tenant);
  assert.equal(new URL(e.source).hostname,'www.starfield.co.kr');
  assert(e.source.includes('/tenant/tenantDetail/'));
  assert.equal(e.dogEvidence[0].url,e.source);
  assert(e.dogEvidence.some(v=>v.url===e.policyUrl&&v.quote.includes('개')));
  assert(['1','2'].includes(e.petCode)&&e.floor&&e.phone);
  assert(row.name.includes(e.mall)&&row.description.includes(e.phone));
  const required=facts.find(v=>v.label==='필수 준비물').value;
  assert(e.petCode==='2'?required==='캐리어':required.includes('목줄 또는 이동장'));
  assert(facts[0].value.includes('실내 매장'));
  assert(!facts[0].value.includes('위치:'));
 }
 const siblings=tenants.filter(e=>e.mall===tenants[0].mall).slice(0,4).map(e=>identity.get(e.id));
 const reference={...siblings[0],id:'independent-outdoor-location',description:'',lat:siblings[0].lat+0.001};
 assert.equal(nearbyEntries(siblings[0],siblings).length,0);
 assert.equal(sameAreaEntries(siblings[0],siblings).length,0);
 assert.equal(nearbyEntries(reference,siblings).length,1);
 assert.equal(sameAreaEntries(reference,siblings).length,1);
});

test('Jeju travel guide conditions retain source page and date, and bedrooms retain operator evidence',()=>{
 for(const e of proof.facilities){
  const row=identity.get(e.id);
  if(e.bookPage){
   assert(Number.isInteger(Number(e.bookPage))&&Number(e.bookPage)>0);
   assert(e.dogEvidence.length&&e.asOf==='2026-08');
  }
  if(row.category==='숙소')assert(e.operator&&e.dogEvidence.some(v=>v.url===e.operator),row.name);
  if(e.source.startsWith('https://animal.gg.go.kr/pet-playground/')){
   assert.equal(new URL(e.source).pathname.split('/').at(-1),row.id.split('_').at(-1));
   assert(e.dogEvidence.length>=2&&e.dogEvidence.some(v=>v.url===e.source));
  }
 }
});
