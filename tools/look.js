// Takes pictures of the game without slowing the PC down: node tools/look.js <folder> name="code" name="code" ...
// Each code runs inside the game page, then one frame is drawn and saved as <folder>/<name>.png.
// Example: node tools/look.js shots lava="game.seed(1); game.start('emberkit', 'volcano'); game.step(900)"
// How it stays light: Microsoft Edge runs hidden, at low priority, in a small window, and draws ONLY the frames we ask for.
// Exit code 1 if the page had an error. Nothing to install: it uses the Edge that comes with Windows.
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const root = path.join(__dirname, '..'), [folder, ...jobs] = process.argv.slice(2);
if (!folder || !jobs.length || jobs.some(j => !/^[\w-]+=/.test(j))) { console.log('Use: node tools/look.js <folder> name="code" ...'); process.exit(1); }
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
if (!edge) { console.log('Microsoft Edge was not found'); process.exit(1); }
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // Edge inherits this, so your own programs always go first
const wait = ms => new Promise(r => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png' };

async function main() {
  const server = http.createServer((req, res) => { // a tiny web server for the game folder, only reachable from this PC
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(fs.readFileSync(file));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'game-look-')); // an empty Edge profile, so your own Edge is never touched
  const browser = spawn(edge, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1280,720', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  const errors = []; let ws;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) { if (i > 100) throw new Error('Edge did not start'); await wait(100); }
    const pages = await (await fetch(`http://127.0.0.1:${fs.readFileSync(portFile, 'utf8').split('\n')[0].trim()}/json`)).json();
    ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; });
    let id = 0, loaded; const waiting = {}, ready = new Promise(r => { loaded = r; });
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (m.id) { const [ok, no] = waiting[m.id]; m.error ? no(new Error(m.error.message)) : ok(m.result); }
      else if (m.method === 'Page.loadEventFired') loaded();
      else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(m.params.type)) errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
    };
    const send = (method, params = {}) => new Promise((ok, no) => { waiting[++id] = [ok, no]; ws.send(JSON.stringify({ id, method, params })); });
    const run = async code => { const r = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
    await send('Page.enable'); await send('Runtime.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestAnimationFrame = () => 0;' }); // switches off the 60-frames-a-second loop
    await send('Page.navigate', { url: `http://127.0.0.1:${server.address().port}/index.html` }); await ready;
    console.log('graphics:', await run(`(() => { const g = document.createElement('canvas').getContext('webgl'), i = g && g.getExtension('WEBGL_debug_renderer_info'); return i ? g.getParameter(i.UNMASKED_RENDERER_WEBGL) : 'no WebGL'; })()`), '| 3D skills:', await run('fx3d.on'));
    fs.mkdirSync(folder, { recursive: true });
    for (const job of jobs) {
      const cut = job.indexOf('='), name = job.slice(0, cut);
      const value = await run(job.slice(cut + 1)); await run('draw()'); await wait(150); await run('draw()'); // twice: a picture file asked for in the first draw is there for the second
      fs.writeFileSync(path.join(folder, name + '.png'), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
      console.log(`${name}.png`, value === undefined ? '' : JSON.stringify(value));
    }
    await send('Browser.close').catch(() => {});
  } catch (e) { errors.push(e.message); browser.kill(); }
  server.close(); server.closeAllConnections(); if (browser.exitCode === null) await Promise.race([new Promise(r => browser.on('exit', r)), wait(5000)]);
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { console.log('left behind:', profile); }
  console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors'); process.exit(errors.length ? 1 : 0);
}
main();
