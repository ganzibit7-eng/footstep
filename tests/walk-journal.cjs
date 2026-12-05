const fs=require('node:fs'), assert=require('node:assert/strict');
const home=fs.readFileSync('index.html','utf8');
assert.doesNotMatch(home,/id="(?:walk-map|walk-calendar|my-walks-list|walk-location-agree|walk-presence-agree|walk-cloud-agree|walk-start-btn)"/);
assert.match(home,/id="walk-preparation-heading"/);
assert.match(home,/id="walk-prep-items"/);
