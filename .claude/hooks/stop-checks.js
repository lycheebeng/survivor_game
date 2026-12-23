// Stop hook: runs the quick checks whenever Claude tries to finish a turn.
// - Skips if no code changed since the last time the checks passed.
// - Runs at most 3 times in a row (a chain of "fix it" retries); after that it lets Claude stop and warns you.
// - On failure: prints what broke to stderr and exits 2, which sends Claude back to fix it.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const STATE = path.join(__dirname, '.stop-checks-state.json');
const MAX_RUNS_IN_A_ROW = 3;
const BUDGET_MS = 120000; // two minutes in total; keep it under the "timeout" in .claude/settings.json

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch {}

// The code files: the game and the tools. Sprites, sounds and notes don't count.
function codeFiles() {
  const out = [path.join(ROOT, 'index.html')];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|json)$/.test(e.name)) out.push(p);
    }
  })(path.join(ROOT, 'tools'));
  return out;
}
const files = codeFiles();
const hash = crypto.createHash('sha1');
for (const f of files) hash.update(path.relative(ROOT, f) + '\0').update(fs.readFileSync(f));
const codeHash = hash.digest('hex');

let state = {};
try { state = JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch {}
const save = () => fs.writeFileSync(STATE, JSON.stringify(state, null, 2));

// "In a row" = this stop came straight after this hook blocked the last one.
if (!input.stop_hook_active || state.session !== input.session_id) state.runsInARow = 0;
state.session = input.session_id;

if (codeHash === state.lastPassedHash) { state.runsInARow = 0; save(); process.exit(0); } // no code changed

if (state.runsInARow >= MAX_RUNS_IN_A_ROW) {
  state.runsInARow = 0; save();
  console.log(JSON.stringify({ systemMessage: `Stop checks still failing after ${MAX_RUNS_IN_A_ROW} tries in a row; letting Claude stop. Run node tools/sim.js 5 1 to see why.` }));
  process.exit(0);
}
state.runsInARow++; save();

const start = Date.now();
const failures = [];
function run(label, args) {
  const left = BUDGET_MS - (Date.now() - start);
  if (left <= 0) { failures.push(`${label}: not run, out of time`); return; }
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', timeout: left });
  if (r.error?.code === 'ETIMEDOUT') failures.push(`${label}: took too long (over ${BUDGET_MS / 1000}s in total)`);
  else if (r.status !== 0) failures.push(`${label} failed:\n` + `${r.stdout}${r.stderr}`.trim().split('\n').slice(-30).join('\n'));
}

// 1. Lint: every script must at least parse.
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/);
if (!m) failures.push('lint: no <script> found in index.html');
else {
  const tmp = path.join(os.tmpdir(), 'creature-survivors-script.js');
  fs.writeFileSync(tmp, m[1]);
  run('lint index.html <script>', ['--check', tmp]);
}
for (const f of files.filter(f => f.endsWith('.js'))) run(`lint ${path.relative(ROOT, f)}`, ['--check', f]);
for (const f of files.filter(f => f.endsWith('.json'))) {
  try { JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { failures.push(`lint ${path.relative(ROOT, f)}: ${e.message}`); }
}

// 2. Types: the project has no type checker, so there is nothing to run.

// 3. Tests: 5 seeded bot runs of the real game, including its console.assert self-checks.
if (!failures.length) run('tests (node tools/sim.js 5 1)', ['tools/sim.js', '5', '1']);

if (failures.length) {
  console.error(`Stop checks failed (try ${state.runsInARow} of ${MAX_RUNS_IN_A_ROW}). Fix these before finishing:\n\n` + failures.join('\n\n'));
  process.exit(2);
}
state.lastPassedHash = codeHash; state.runsInARow = 0; save();
process.exit(0);
