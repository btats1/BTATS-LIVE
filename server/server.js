import http from 'node:http';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = Number(process.env.PORT || 8787);
const TOKEN = process.env.BTATS_COMPOSITOR_TOKEN || '';
const INPUT_URL = process.env.BTATS_INPUT_URL || 'rtmp://mediamtx:1935/live/btats';
const WIDTH = Number(process.env.CANVAS_WIDTH || 1080);
const HEIGHT = Number(process.env.CANVAS_HEIGHT || 1920);
const FPS = Math.max(1, Math.min(15, Number(process.env.FPS || 10)));
let config = { outputUrl: '', outputKey: '', sources: [], width: WIDTH, height: HEIGHT };
let browser;
let page;
let ffmpeg;
let captureTimer;
let stopping = false;
let desired = false;
let watcher;
let lastError = '';

const send = (res, code, body) => {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
  res.end(JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve, reject) => {
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; if (raw.length > 1_000_000) reject(new Error('Request too large')); });
  req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch { reject(new Error('Invalid JSON')); } });
});
const authorized = (req) => !TOKEN || req.headers.authorization === `Bearer ${TOKEN}`;
const validRtmp = (value) => typeof value === 'string' && /^rtmps?:\/\/[^\s]+$/i.test(value);
const validSources = (sources) => Array.isArray(sources) && sources.length <= 12 && sources.every((s) =>
  s && typeof s.url === 'string' && /^https:\/\/[^\s]+$/i.test(s.url) &&
  ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(Number(s[k]))) &&
  Number(s.x) >= 0 && Number(s.y) >= 0 && Number(s.w) > 0 && Number(s.h) > 0 &&
  Number(s.x) + Number(s.w) <= 1.001 && Number(s.y) + Number(s.h) <= 1.001
);

async function stop() {
  desired = false;
  if (watcher) clearInterval(watcher);
  watcher = undefined;
  stopping = true;
  if (captureTimer) clearInterval(captureTimer);
  captureTimer = undefined;
  if (page) { await page.close().catch(() => {}); page = undefined; }
  if (browser) { await browser.close().catch(() => {}); browser = undefined; }
  if (ffmpeg && ffmpeg.exitCode === null) {
    ffmpeg.stdin?.end();
    ffmpeg.kill('SIGTERM');
    await new Promise((resolve) => {
      const t = setTimeout(() => { ffmpeg?.kill('SIGKILL'); resolve(); }, 2500);
      ffmpeg?.once('exit', () => { clearTimeout(t); resolve(); });
    });
  }
  ffmpeg = undefined;
  stopping = false;
}

async function inputReady() {
  return new Promise((resolve) => {
    const probe = spawn('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', INPUT_URL], { stdio: 'ignore' });
    const timer = setTimeout(() => { probe.kill('SIGKILL'); resolve(false); }, 2500);
    probe.on('exit', (code) => { clearTimeout(timer); resolve(code === 0); });
    probe.on('error', () => { clearTimeout(timer); resolve(false); });
  });
}

function watchForInput() {
  if (watcher) clearInterval(watcher);
  watcher = setInterval(async () => {
    if (!desired || (ffmpeg && ffmpeg.exitCode === null)) return;
    if (await inputReady()) {
      try { await start(); } catch (e) { lastError = String(e?.message || e); }
    }
  }, 1500);
}

async function start() {
  await stop();
  if (!validRtmp(config.outputUrl) || !config.outputKey) throw new Error('Set a valid TikTok RTMP URL and stream key first.');
  if (!validSources(config.sources)) throw new Error('The enabled overlay list is invalid.');
  lastError = '';

  // PulseAudio lets Chromium widget audio be mixed with the phone's game audio.
  const pulse = spawn('pulseaudio', ['--start', '--exit-idle-time=-1'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 700));
  spawn('pactl', ['load-module', 'module-null-sink', 'sink_name=alerts'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 300));
  spawn('pactl', ['set-default-sink', 'alerts'], { stdio: 'ignore' });

  browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--no-sandbox'] });
  page = await browser.newPage({ viewport: { width: config.width, height: config.height }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><html><head><style>
    *{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}
    .source{position:absolute;overflow:hidden;background:transparent}iframe{border:0;width:100%;height:100%;background:transparent}
  </style></head><body></body></html>`);
  await page.evaluate((sources) => {
    for (const s of sources) {
      const frame = document.createElement('iframe');
      frame.className = 'source';
      frame.src = s.url;
      frame.allow = 'autoplay; fullscreen';
      Object.assign(frame.style, {
        left: `${s.x * 100}%`, top: `${s.y * 100}%`,
        width: `${s.w * 100}%`, height: `${s.h * 100}%`,
      });
      document.body.appendChild(frame);
    }
  }, config.sources.filter((s) => s.enabled !== false));

  const destination = `${config.outputUrl.replace(/\/$/, '')}/${config.outputKey}`;
  const filter = '[0:v][1:v]overlay=0:0:format=auto[v];[0:a][2:a]amix=inputs=2:duration=first:dropout_transition=2[a]';
  const args = [
    '-hide_banner', '-loglevel', 'warning', '-fflags', 'nobuffer', '-i', INPUT_URL,
    '-f', 'image2pipe', '-framerate', String(FPS), '-vcodec', 'png', '-i', 'pipe:0',
    '-f', 'pulse', '-i', 'alerts.monitor',
    '-filter_complex', filter, '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'veryfast', '-tune', 'zerolatency',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100',
    '-f', 'flv', destination,
  ];
  ffmpeg = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
  ffmpeg.stderr.on('data', (b) => { lastError = b.toString().slice(-1500); });
  ffmpeg.on('exit', (code) => { if (!stopping && code !== 0) lastError = `FFmpeg exited with code ${code}: ${lastError}`; });

  const interval = Math.round(1000 / FPS);
  let capturing = false;
  captureTimer = setInterval(async () => {
    if (!page || !ffmpeg || ffmpeg.exitCode !== null || capturing) return;
    capturing = true;
    try {
      const png = await page.screenshot({ type: 'png', omitBackground: true, animations: 'allow' });
      if (!ffmpeg.stdin.write(png)) await new Promise((resolve) => ffmpeg?.stdin.once('drain', resolve));
    } catch (e) {
      lastError = `Overlay capture failed: ${String(e)}`;
    } finally { capturing = false; }
  }, interval);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,authorization', 'access-control-allow-methods': 'GET,POST,OPTIONS' }); return res.end(); }
  const path = new URL(req.url || '/', 'http://localhost').pathname;
  if (req.method === 'GET' && path === '/health') return send(res, 200, { ok: true, running: !!ffmpeg && ffmpeg.exitCode === null, error: lastError });
  if (!authorized(req)) return send(res, 401, { error: 'Unauthorized' });
  try {
    if (req.method === 'POST' && path === '/configure') {
      const body = await readBody(req);
      const width = Number(body.width || WIDTH), height = Number(body.height || HEIGHT);
      if (![720, 1080, 1280, 1920].includes(width) || ![720, 1080, 1280, 1920].includes(height)) throw new Error('Unsupported canvas size.');
      if (!validRtmp(body.outputUrl) || typeof body.outputKey !== 'string' || !body.outputKey.trim()) throw new Error('TikTok RTMP URL and key are required.');
      if (!validSources(body.sources || [])) throw new Error('Invalid overlay list. Each source must be HTTPS and have a valid position/size.');
      config = { outputUrl: body.outputUrl.trim(), outputKey: body.outputKey.trim(), sources: body.sources, width, height };
      return send(res, 200, { ok: true, sources: config.sources.length, inputUrl: INPUT_URL });
    }
    if (req.method === 'POST' && path === '/start') { desired = true; watchForInput(); return send(res, 202, { ok: true, waitingForPhoneStream: true, inputUrl: INPUT_URL }); }
    if (req.method === 'POST' && path === '/stop') { await stop(); return send(res, 200, { ok: true }); }
    return send(res, 404, { error: 'Not found' });
  } catch (e) { return send(res, 400, { error: String(e?.message || e) }); }
});
server.listen(PORT, '0.0.0.0', () => console.log(`BTATS compositor listening on ${PORT}`));
process.on('SIGTERM', async () => { await stop(); server.close(() => process.exit(0)); });
