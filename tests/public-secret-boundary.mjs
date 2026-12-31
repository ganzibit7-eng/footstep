import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {gzipSync} from 'node:zlib';
import {secretLocations,privatePath,inspectBlob} from '../scripts/check-public-secrets.mjs';
const jwt=role=>Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({role,fixture:true})).toString('base64url')+'.'+'x'.repeat(43);
test('public publishable and legacy anon keys are distinct from private credentials',()=>{
 assert.deepEqual(secretLocations('sb_publishable_'+'x'.repeat(40)+'\n'+jwt('anon')),[]);
 for(const role of ['service_role','authenticated'])assert.equal(secretLocations(jwt(role))[0].kind,'private-session-or-service-jwt');
});
test('credential guard reports location and kind without disclosing the match',()=>{
 const fixtures=['sb_'+'secret_'+'a'.repeat(32),'gh'+'p_'+'a'.repeat(36),'github_'+'pat_'+'b'.repeat(40),'AK'+'IA'+'A'.repeat(16),'-----BEGIN '+'PRIVATE KEY-----'];
 for(const fixture of fixtures){const found=secretLocations('first\n'+fixture);assert.equal(found.length,1);assert.equal(found[0].line,2);assert(!JSON.stringify(found).includes(fixture));}
 assert.deepEqual(secretLocations('SUPABASE_SERVICE_ROLE_KEY = env.get(name)'),[]);
});

test('private file names are rejected regardless of content, directory or forced add',()=>{
 for(const file of ['.env','web/.ENV.production','edge/.dev.vars.local','tools/.npmrc','.aws/config','id_ed25519','keys/ssh.pem','store.PFX','data/old.db.gz','data/copy.bak','logs/app.log','svc/service-account-dev.json'])assert.ok(privatePath(file),file);
 for(const file of ['.github/workflows/check-app.yml','assets/key.png','docs/environment.md','data/weather.json','index.html'])assert.equal(privatePath(file),false,file);
});
test('credential checks cover compressed files, UTF-16, database URLs and settings without leaking values',()=>{
 const password='dummy'+'-'.repeat(16);
 const examples=[['postgresql://demo',password+'@example.invalid/db'].join(':'),'CLOUDFLARE_API_TOKEN="'+password+'"',JSON.stringify({refresh_token:password}),'-----BEGIN ENCRYPTED '+'PRIVATE KEY-----','gh'+'s_'+'x'.repeat(36),'sb'+'p_'+'1'.repeat(40)];
 for(const sample of examples){
  for(const data of [Buffer.from(sample),Buffer.from('\ufeff'+sample,'utf16le'),gzipSync(sample)]){
   const hits=inspectBlob(data);
   assert.ok(hits.length);
   assert(!JSON.stringify(hits).includes(password));
  }
 }
 assert.equal(inspectBlob(Buffer.from([31,139,0]))[0].kind,'unreadable-gzip');
 assert.deepEqual(inspectBlob(Buffer.from('CLOUDFLARE_API_TOKEN=process.env.CLOUDFLARE_API_TOKEN')),[]);
 assert.deepEqual(inspectBlob(Buffer.from('https://balzaguk.com/places/')),[]);
});

test('automatic publishers check the staged files and the rebased changes before pushing',()=>{
 for(const workflow of ['generate-seo','refresh-weather']){
  const text=readFileSync('.github/workflows/'+workflow+'.yml','utf8');
  assert.ok(text.includes("if: github.ref == 'refs/heads/main'"));
  const order=['git add ','check-public-secrets.mjs --staged','git commit -m','git rebase origin/main','check-public-secrets.mjs --outgoing','git push origin main'];
  let pos=-1;
  for(const step of order){
   const next=text.indexOf(step);
   assert.ok(next>pos,workflow+' '+step);
   pos=next;
  }
 }
 for(const workflow of ['check-app','search-discovery']){
  const text=readFileSync('.github/workflows/'+workflow+'.yml','utf8');
  assert.ok(text.includes('persist-credentials: false'));
  assert.ok(text.includes('node scripts/check-public-secrets.mjs'));
 }
});

test('index guard reads staged blobs, including partial staging, without disclosing the fixture', t=>{
 const cwd=mkdtempSync(join(tmpdir(),'balzaguk-index-'));
 t.after(()=>rmSync(cwd,{recursive:true,force:true}));
 const env={...process.env};
 for(const key of Object.keys(env))if(key.startsWith('GIT_'))delete env[key];
 env.GIT_CONFIG_NOSYSTEM='1';
 env.GIT_CONFIG_GLOBAL=join(cwd,'unused-config');
 const git=(...args)=>execFileSync('git',args,{cwd,env,stdio:'pipe'});
 const scan=mode=>spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/check-public-secrets.mjs',import.meta.url)),mode],{cwd,env,encoding:'utf8',timeout:15000});
 git('init','--quiet','--template=');
 const file=join(cwd,'example.txt');
 writeFileSync(file,'safe');
 git('add','--','example.txt');
 const tree=git('write-tree').toString().trim();
 const base=execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','commit-tree',tree,'-m','baseline'],{cwd,env,encoding:'utf8'}).trim();
 git('update-ref','HEAD',base);
 git('update-ref','refs/remotes/origin/main',base);
 const token='gh'+'p_'+'x'.repeat(36);
 writeFileSync(file,token);
 assert.equal(scan('--staged').status,0);
 git('add','--','example.txt');
 writeFileSync(file,'safe again');
 for(const mode of ['--staged','--outgoing']){
  const result=scan(mode);
  assert.equal(result.status,1);
  assert.match(result.stderr,/github-token/);
  assert(!result.stderr.includes(token)&&!result.stdout.includes(token));
 }
 git('add','--','example.txt');
 assert.equal(scan('--outgoing').status,0);
 writeFileSync(join(cwd,'.env.local'),'no secrets');
 git('add','-f','--','.env.local');
 const blocked=scan('--staged');
 assert.equal(blocked.status,1);
 assert.match(blocked.stderr,/restricted-path-or-mode/);
});
