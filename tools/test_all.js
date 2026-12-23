// The full round of tests: node tools/test_all.js   (exit code 1 if anything fails)
// Runs the 5 bot games, the arena tests and the combat tests, at low priority and with at most 6 busy processes:
// the games (4) and the arena tests (2) start together, and the combat tests (4) take over when the games are done.
// Prints the games, every test that failed, and one line per part. A part that crashes or reports nothing counts as failed.
const { spawn } = require('child_process'), os = require('os'), path = require('path');
os.setPriority(10); // the parts inherit this, so your own programs always go first
const t0 = Date.now(), secs = from => ((Date.now() - from) / 1000).toFixed(0) + 's';

function run(file, args, parts) {
  return new Promise(done => {
    const from = Date.now(); let out = '';
    const p = spawn(process.execPath, [path.join(__dirname, file), ...args], { env: { ...process.env, PARTS: String(parts) }, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; });
    p.on('error', e => { out += e.message; });
    p.on('close', code => {
      const sim = file === 'sim.js', passed = (out.match(/^PASS /gm) || []).length, reported = sim ? /repeatable: yes \| self-checks failed: 0/.test(out) : passed > 0;
      const ok = code === 0 && reported, rest = out.split('\n').filter(l => l.trim() && !l.startsWith('PASS ')).join('\n');
      if (rest) console.log(rest);
      console.log(`${ok ? 'OK    ' : 'FAILED'} ${file}${sim ? '' : `: ${passed} tests passed`}, ${secs(from)}${code === 0 && !reported ? ' (it gave no result)' : ''}\n`);
      done(ok);
    });
  });
}
Promise.all([run('sim.js', ['5', '1'], 4).then(async ok => [ok, await run('combat_tests.js', [], 4)]), run('arena_tests.js', [], 2)]).then(all => {
  const ok = all.flat().every(Boolean);
  console.log(`${ok ? 'ALL PASSED' : 'SOMETHING FAILED'} in ${secs(t0)}`); process.exit(ok ? 0 : 1);
});
