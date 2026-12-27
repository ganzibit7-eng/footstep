import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const read = path => readFileSync(path,'utf8');
const review = require('../data/pet-access-review-holds-20261111.json');
const {isExcluded} = require('../facility-info.js');
const counts = require('../data/public-counts.json');
const decisions = read('docs/pet-access-full-20261111/decisions.jsonl').trim().split('\n').map(row=>JSON.parse(row));
const laterPlaces = require('../docs/expansion-20261112/proof.json').places;
const reviewed = require('../docs/walks-route-review-20261113/batch.json');
const latestWalks = require('../docs/walks-evidence-20261114/batch.json');
const publicTrails = require('../docs/walks-public-trails-20261114/batch.json');
const followupWalks = require('../docs/walks-followup-20261114/batch.json');
const pedestrianWalks = require('../docs/walks-pedestrian-20261114/batch.json');
const expansion = require('../docs/expansion-20261201/batch.json');
const changedRoutes = new Map([reviewed,latestWalks,publicTrails,followupWalks,pedestrianWalks].flatMap(batch=>batch.updates.map(x=>[x.after.id,x.after])));
const laterCourses = ['../docs/verified-walks-20261113/batch.json','../docs/municipal-walks-20261113/batch.json','../docs/regional-walks-20261113/batch.json','../docs/operator-walks-20261113/batch.json'].flatMap(file=>require(file).courses).map(c=>changedRoutes.get(c.id)||c).concat(reviewed.courses,latestWalks.courses,publicTrails.courses,followupWalks.courses,pedestrianWalks.courses);
const previousReview = require('../docs/place-enrichment-20261113/verification.json');
const nextReview = require('../docs/place-enrichment-followup-20261113/verification.json');
const followup = {conditions:[...previousReview.conditions,...nextReview.conditions],holds:[...previousReview.holds,...nextReview.holds],photos:[...previousReview.photos,...nextReview.photos]};
const publicResults = require('./search-records.cjs')();
const pathFor = row => '/'+(row.category==='course'?'courses':'places')+'/'+row.id+'/';

test('every reviewed course and place is accounted for across publication and search',()=>{
 assert.equal(new Set(decisions.map(row=>row.id)).size,review.reviewed.courses+review.reviewed.facilities);
 const paths = new Set(publicResults.map(row=>row.path));
 const sitemap = new Set([...read('sitemap.xml').matchAll(/<loc>https:\/\/balzaguk\.com(\/[^<]+)<\/loc>/g)].map(match=>match[1]));
 const home = read('index.html');
 const featured = new Set([...home.matchAll(/data-place-id="([^"]+)"/g)].map(match=>match[1]));
 const booking = new Set(require('../trip-stays.json').map(row=>row.id));
 const withdrawn = [];
 for (const row of decisions) {
  const approved = row.status==='keep';
  if (approved) assert.match(row.source,/^https:\/\//,row.id+' evidence');
  const removed = row.category!=='course' && isExcluded(row.id);
  if (approved && removed) withdrawn.push([row.id,row.name]);
  const published = approved && !removed;
  const path = pathFor(row);
  assert.equal(paths.has(path),published,row.id+' search');
  assert.equal(sitemap.has(path),published,row.id+' sitemap');
  assert.equal(existsSync('.'+path+'index.html'),published,row.id+' detail');
  if (!published) {
   assert(!featured.has(row.id),row.id+' featured');
   assert(!booking.has(row.id),row.id+' booking');
  }
 }
 // A later operator correction supersedes the original approval. Require an
 // explicit record for any change to the previously approved population.
 // See docs/dalbitsae-correction-20261215.md (operator prohibits pets).
 const latestHolds = require('../docs/expansion-20261227-review/batch.json').withdrawn;
 assert.deepEqual(withdrawn.sort(),[['kto_new_20261020_2830203','달빛새 베이커리앤카페'],...latestHolds.map(x=>[x.id,x.name])].sort());
 assert.deepEqual(review.courses,decisions.filter(r=>r.category==='course'&&r.status!=='keep').map(r=>r.id).sort());
 assert.deepEqual(review.facilities,decisions.filter(r=>r.category!=='course'&&r.status!=='keep').map(r=>r.id).sort());
 assert.equal(expansion.baseline.courses,review.reviewed.courses-review.courses.length+laterCourses.length);
 assert.equal(expansion.baseline.facilities,review.reviewed.facilities-review.facilities.length+laterPlaces.length-followup.holds.length);
 assert.equal(require('../docs/expansion-20261204/batch.json').baseline.courses,expansion.baseline.courses+expansion.courses.length);
 assert.equal(require('../docs/expansion-20261204/batch.json').baseline.facilities,expansion.baseline.facilities+expansion.facilities.length);
});

test('reviewed hotel conditions bind to their operator evidence and current display',()=>{
 const evidence = require('../place-evidence.js');
 const amendments = require('../docs/pet-access-full-20261111/amendments.json');
 const photos = require('../place-photos.js');
 const home = read('index.html');
 for(const change of amendments) {
  const html = read('places/'+change.id+'/index.html');
  assert(html.includes(change.source.replaceAll('&','&amp;')),change.id);
  assert(!html.includes('9kg 이하')&&!html.includes('12Kg이하')&&!html.includes('10kg 이하'),change.id);
  if(change.oldCondition)assert(home.includes(change.cardCondition),change.id);
 }
 const replacement='kto_new_20261020_397938';
 assert(home.includes('data-place-id="'+replacement+'"'));
 const row=JSON.parse(read('place-evidence.js').match(/const records=(\[[\s\S]*?\]);\r?\n/)[1]).find(row=>row.id===replacement);
 assert(evidence.get(row)?.photo?.noCrop);
 assert(home.includes(photos.url(evidence.get(row).photo)));
});
