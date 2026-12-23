// Author: Minakus
// Drives a local Chrome, Edge or Chromium over the DevTools protocol. Used by the browser test and the GIF recorder only.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const CANDIDATES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];

exports.findChrome = () => CANDIDATES.find((p) => p && fs.existsSync(p));

exports.openPage = async function openPage(url, { width = 1280, height = 900 } = {}) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wakelist-chrome-'));
  const chrome = spawn(exports.findChrome(), [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-sandbox',
    `--user-data-dir=${profile}`, `--window-size=${width},${height}`, 'about:blank',
  ]);
  const port = await new Promise((resolve, reject) => {
    let log = '';
    chrome.stderr.on('data', (chunk) => {
      log += chunk;
      const match = log.match(/ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) resolve(match[1]);
    });
    chrome.on('exit', (code) => reject(new Error(`Chrome exited with ${code}: ${log.slice(-400)}`)));
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));

  let nextId = 0;
  const waiting = new Map();
  const messages = [];
  socket.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message)); else resolve(msg.result);
    } else messages.push(msg);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++nextId, { resolve, reject });
    socket.send(JSON.stringify({ id: nextId, method, params }));
  });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until = async (expression, ms = 10000) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 50))) {
      if (await evaluate(expression)) return;
    }
    throw new Error(`Timed out waiting for: ${expression}`);
  };
  const drag = (type, x, y, files) => send('Input.dispatchDragEvent', { type, x, y, data: { items: [], files, dragOperationsMask: 1 } });

  for (const domain of ['Page', 'Runtime', 'Log', 'Network']) await send(`${domain}.enable`);
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  await until('document.readyState === "complete"');

  return {
    send, evaluate, until, drag, messages,
    drop: async (files, x = 300, y = 300) => {
      for (const type of ['dragEnter', 'dragOver', 'drop']) await drag(type, x, y, files);
    },
    screenshot: async (file, params = {}) => {
      const { data } = await send('Page.captureScreenshot', { format: 'png', ...params });
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    },
    close: async () => {
      const gone = new Promise((resolve) => chrome.once('exit', resolve));
      await send('Browser.close').catch(() => {});
      await gone;
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    },
  };
};
