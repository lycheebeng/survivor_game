// Which code was tested: shared by tools/sim.js and the stop hook, so the same 5 games are never played twice on the same code.
// codeHash() changes when any file that can change a game or a test changes. A passed `node tools/sim.js 5 1` leaves its hash in PASSED.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const PASSED = path.join(ROOT, '.claude', 'hooks', '.sim-passed.json'); // local, not in git

// The game, its 3D looks, the maps, the tools and the hook. Sprites, sounds and notes don't count.
function codeFiles() {
  const out = [path.join(ROOT, 'index.html'), path.join(ROOT, 'fx3d.js'), path.join(ROOT, '.claude', 'hooks', 'stop-checks.js')];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|json)$/.test(e.name)) out.push(p);
    }
  };
  walk(path.join(ROOT, 'tools')); walk(path.join(ROOT, 'maps'));
  return out;
}
function codeHash() {
  const hash = crypto.createHash('sha1');
  for (const f of codeFiles()) hash.update(path.relative(ROOT, f) + '\0').update(fs.existsSync(f) ? fs.readFileSync(f) : 'missing');
  return hash.digest('hex');
}
function simPassed(hash) { try { return JSON.parse(fs.readFileSync(PASSED, 'utf8')).hash === hash; } catch { return false; } } // no note, or a broken one: play the games
function rememberPass(hash) { fs.writeFileSync(PASSED, JSON.stringify({ hash, at: new Date().toISOString() })); }
module.exports = { ROOT, codeFiles, codeHash, simPassed, rememberPass };
