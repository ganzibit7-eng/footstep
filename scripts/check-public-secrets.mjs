// Read the exact Git index (including partial staging). Never execute repository
// files, follow links, or print credential values. No network or dependencies.
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';

const MiB = 1024 * 1024;
const rules = [
  ['private-key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/g],
  ['supabase-secret', /\bsb_secret_[A-Za-z0-9_-]{20,}/g],
  ['supabase-management-token', /\bsbp_[a-f0-9]{40,}\b/gi],
  ['github-token', /\b(?:gh[pousr]_|github_pat_)[A-Za-z0-9_]{30,}/g],
  ['aws-access-key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
  ['database-password', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s:/@]+:([^\s/@]+)@/gi],
  ['private-setting', /\b(?:SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|SUPABASE_DB_PASSWORD|CLOUDFLARE_API_TOKEN|R2_SECRET_ACCESS_KEY|AWS_SECRET_ACCESS_KEY|GITHUB_TOKEN|GH_TOKEN|JWT_SECRET)["']?\s*[:=]\s*["']?([a-z0-9_+./=-]{12,})(?=["'\s,;}]|$)/gi],
  ['session-token', /["'](?:access_token|refresh_token)["']\s*:\s*["'][a-z0-9_.+/=-]{20,}["']/gi],
];
const placeholder = /^(?:\$\{|<[^>]+>$|YOUR_[A-Z_]+$|REPLACE_ME$|process\.env\.|Deno\.env\.)/;

export function secretLocations(text) {
  const found = [];
  // Most generated pages have none of these markers.
  if (!/PRIVATE KEY|sb_secret_|sbp_|gh[pousr]_|github_pat_|AKIA|ASIA|eyJ|_token|_secret|_key|_password|:\/\/[^\s/:@]+:[^\s/@]+@/i.test(text)) return found;
  // Only keep rule names and line numbers, never credential values or excerpts.
  for (const [kind, pattern] of rules) {
    pattern.lastIndex = 0;
    let line = 1, start = 0;
    for (const match of text.matchAll(pattern)) {
      if (match[1] && placeholder.test(match[1])) continue;
      line += text.slice(start, match.index).split('\n').length - 1;
      start = match.index;
      found.push({kind, line});
      if (found.length >= 8) return found;
    }
  }
  for (const match of text.matchAll(/\beyJ[A-Za-z0-9_-]{8,}\.([A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g)) {
    try {
      const payload = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
      if (['service_role','authenticated'].includes(payload.role)) {
        found.push({kind:'private-session-or-service-jwt', line:text.slice(0,match.index).split('\n').length});
        if (found.length >= 8) break;
      }
    } catch { /* Ignore non-JWT lookalikes. */ }
  }
  return found;
}

export function privatePath(file) {
  return file.split('/').some(part =>
    /^(?:\.env|\.dev\.vars)(?:$|[.-])/i.test(part) ||
    /^(?:\.ssh|\.aws|\.wrangler|\.npmrc|\.netrc|\.pgpass|\.git-credentials|id_(?:rsa|dsa|ecdsa|ed25519)|credentials\.json|service[-_]?account(?:[-_].*)?\.json)$/i.test(part) ||
    /\.(?:pem|key|p12|pfx|jks|kdbx|dump|sqlite3?|db|bak|backup|log)(?:\.gz)?$/i.test(part));
}

export function inspectBlob(bytes) {
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try { bytes = gunzipSync(bytes,{maxOutputLength:64*MiB}); }
    catch { return [{kind:'unreadable-gzip',line:1}]; }
  }
  // Recognise common binary media by content, not by extension.
  const magic = bytes.subarray(0,12).toString('hex');
  if (/^(?:ffd8ff|89504e470d0a1a0a|52494646.{8}57454250|47494638|774f4632|00010000|00000100|424d.{8}00000000)/.test(magic)) return null;
  const encoding = magic.startsWith('fffe') ? 'utf16le' : 'utf8';
  return secretLocations(bytes.toString(encoding).replaceAll('\0',''));
}

function git(args, input, maxBuffer=16*MiB) {
  return execFileSync('git',['--no-replace-objects', ...args], {
    input, maxBuffer, stdio:['pipe','pipe','pipe'], windowsHide:true,
    env:{...process.env, GIT_NO_LAZY_FETCH:'1'}
  });
}

export function scanTrackedTree({staged=false,outgoing=false}={}) {
  const changed = staged || outgoing ? new Set(git(['diff','--cached','--no-ext-diff','--no-renames','--name-only','--diff-filter=ACMT','-z',...(outgoing?['origin/main']:[]),'--']).toString().split('\0')) : null;
  const entries = git(['ls-files','--stage','-z']).toString().split('\0').filter(Boolean);
  const findings = [], blobs = [];
  let scanned = 0, media = 0, checkedPaths = 0;
  for (const entry of entries) {
    const [mode,oid,stage] = entry.slice(0,entry.indexOf('\t')).split(' ');
    const file = entry.slice(entry.indexOf('\t')+1);
    if (changed && !changed.has(file)) continue;
    checkedPaths++;
    if (!/^100(644|755)$/.test(mode) || stage !== '0' || privatePath(file)) {
      findings.push({file,kind:'restricted-path-or-mode',line:1});
    } else {
      blobs.push({file,oid});
    }
  }
  // Amortize subprocess startup for large generated directories. Read Git objects
  // by id only; paths (including spaces and newlines) are never command arguments.
  const ids = list => list.map(b=>b.oid+'\n').join('');
  const sizes = git(['cat-file','--batch-check=%(objectsize)'],ids(blobs)).toString().trim().split('\n').map(Number);
  for (let i=0; i<blobs.length;) {
    const start = i;
    let bytes = 0;
    do {
      if (!Number.isSafeInteger(sizes[i]) || sizes[i]<0 || sizes[i]>32*MiB) throw Error('unreadable or oversized Git object');
      bytes += sizes[i++];
    } while (i<blobs.length && i-start<2048 && bytes+sizes[i]<=16*MiB);
    const batch = git(['cat-file','--batch'],ids(blobs.slice(start,i)),bytes+MiB);
    let cursor = 0;
    for (let j=start; j<i; j++) {
      const {file,oid} = blobs[j];
      const nl = batch.indexOf(10,cursor);
      if (nl<0 || batch.toString('ascii',cursor,nl)!==oid+' blob '+sizes[j]) throw Error('invalid object header');
      cursor = nl+1;
      const hits = inspectBlob(batch.subarray(cursor,cursor+sizes[j]));
      cursor += sizes[j];
      if (batch[cursor++]!==10) throw Error('incomplete object');
      if (hits===null) { media++; continue; }
      scanned++;
      for (const hit of hits) findings.push({file,...hit});
    }
  }
  return {checkedPaths,scanned,media,findings};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    const result = scanTrackedTree({staged:process.argv.includes('--staged'), outgoing:process.argv.includes('--outgoing')});
    for (const {file,line,kind} of result.findings.slice(0,20)) {
      const display = secretLocations(file).length ? '[redacted path]' : JSON.stringify(file);
      console.error('Blocked '+display+':'+line+' ('+kind+')');
    }
    if (result.findings.length) process.exitCode=1;
    else console.log('PASS: '+result.checkedPaths+' Git index paths, '+result.scanned+' text files, '+result.media+' media skipped.');
  } catch {
    console.error('Cannot verify Git index. Check for missing objects, unsupported files or size limits.');
    process.exitCode=1;
  }
}
