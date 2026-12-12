import { normalizeRoomCode } from './interviewLogic';
import { buildZipArchive, ZipEntryInput } from './zipBuilder';

export interface ExtensionBuildConfig {
  serverOrigin: string;
  roomCode: string;
}

function sanitizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function createExtensionFiles(config: ExtensionBuildConfig): ZipEntryInput[] {
  const serverOrigin = sanitizeOrigin(config.serverOrigin) || 'http://localhost:3000';
  const roomCode = normalizeRoomCode(config.roomCode) || 'CUE123';

  const manifest = {
    manifest_version: 3,
    name: 'QuietCue — Live Interview Side Panel',
    version: '1.0.0',
    description:
      'Gaze-aligned live interview teleprompter inside Chrome Side Panel. Excluded when sharing a specific meeting tab.',
    permissions: ['sidePanel', 'activeTab', 'storage'],
    host_permissions: [
      `${serverOrigin}/*`,
      'https://meet.google.com/*',
      'https://*.zoom.us/*',
      'https://teams.microsoft.com/*',
      'https://teams.live.com/*',
    ],
    background: {
      service_worker: 'background.js',
    },
    side_panel: {
      default_path: 'sidepanel.html',
    },
    action: {
      default_title: 'Open QuietCue Side Panel',
    },
    content_scripts: [
      {
        matches: [
          'https://meet.google.com/*',
          'https://*.zoom.us/*',
          'https://teams.microsoft.com/*',
          'https://teams.live.com/*',
        ],
        js: ['content.js'],
        run_at: 'document_idle',
      },
    ],
  };

  const backgroundJs = `chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(() => {});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message && message.type === 'QUIETCUE_CAPTION') {
    chrome.runtime.sendMessage(message).catch(() => {});
  }
  sendResponse({ ok: true });
});
`;

  const contentJs = `(() => {
  let lastSent = '';
  let debounceTimer = null;

  const CAPTION_SELECTORS = [
    '[jsname="tgaKEf"]',
    '.a4cQT',
    '[data-tid="closed-caption-text"]',
    '[data-tid="closed-caption-renderer-wrapper"]',
    '[class*="caption-text"]',
    '[class*="live-transcription"]'
  ];

  function extractCaptionText() {
    for (const sel of CAPTION_SELECTORS) {
      const nodes = document.querySelectorAll(sel);
      if (nodes.length > 0) {
        const latest = nodes[nodes.length - 1];
        const text = (latest.textContent || '').trim().replace(/\\s+/g, ' ');
        if (text.length >= 12) {
          return text;
        }
      }
    }
    return '';
  }

  function scheduleCheck() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const text = extractCaptionText();
      if (text && text !== lastSent) {
        lastSent = text;
        chrome.runtime.sendMessage({
          type: 'QUIETCUE_CAPTION',
          text,
          url: location.hostname,
          timestamp: Date.now()
        }).catch(() => {});
      }
    }, 900);
  }

  const observer = new MutationObserver(scheduleCheck);
  if (document.body) {
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
})();
`;

  const sidepanelHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>QuietCue Side Panel</title>
    <link rel="stylesheet" href="sidepanel.css" />
  </head>
  <body>
    <header class="topbar">
      <div class="brand-wrap">
        <span class="brand">QuietCue</span>
        <span id="status-line" class="status">Connecting...</span>
      </div>
      <div class="actions">
        <button id="font-dec" type="button" title="Smaller text">A-</button>
        <button id="font-inc" type="button" title="Larger text">A+</button>
        <button id="hide-btn" type="button" title="Hide screen (Esc)">Hide</button>
      </div>
    </header>

    <section class="config-bar">
      <label class="field">
        <span>Server URL</span>
        <input id="server-url" type="url" placeholder="https://..." />
      </label>
      <label class="field room-field">
        <span>Room</span>
        <input id="room-code" type="text" maxlength="8" />
      </label>
      <button id="connect-btn" type="button" class="btn-secondary">Sync</button>
    </section>

    <section class="prompt-bar">
      <div class="style-row">
        <select id="answer-style" aria-label="Answer style">
          <option value="concise">Concise</option>
          <option value="star">STAR</option>
          <option value="technical">Technical</option>
          <option value="executive">Executive</option>
        </select>
        <label class="caption-toggle">
          <input id="auto-captions" type="checkbox" checked />
          <span>Auto-cue tab captions</span>
        </label>
      </div>
      <form id="manual-form" class="manual-form">
        <input id="manual-input" type="text" placeholder="Ask or paste interview question..." />
        <button type="submit" class="btn-primary">Cue</button>
      </form>
    </section>

    <main id="stage" class="stage">
      <div class="empty-box">
        <p class="empty-title">Side Panel Ready</p>
        <p class="empty-desc">
          Chrome's Side Panel sits outside your shared Meet/Zoom/Teams tab. Turn on captions in your meeting tab or trigger cues from the QuietCue website.
        </p>
      </div>
    </main>

    <script src="sidepanel.js"></script>
  </body>
</html>
`;

  const sidepanelCss = `:root {
  color-scheme: dark;
  --bg: #0b0f17;
  --surface: #111827;
  --border: #1e293b;
  --text: #f8fafc;
  --muted: #94a3b8;
  --emerald: #10b981;
  --sky: #38bdf8;
  --amber: #f59e0b;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 14px;
  line-height: 1.5;
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  position: sticky;
  top: 0;
  z-index: 10;
}

.brand-wrap {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.brand {
  font-weight: 700;
  font-size: 14px;
  letter-spacing: -0.01em;
}

.status {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.actions {
  display: flex;
  gap: 6px;
}

button {
  cursor: pointer;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  padding: 5px 9px;
  font-size: 12px;
  font-weight: 500;
}

button:hover {
  border-color: #334155;
}

.btn-primary {
  background: #059669;
  border-color: #059669;
  color: #ffffff;
  font-weight: 600;
}

.btn-primary:hover {
  background: #10b981;
}

.config-bar, .prompt-bar {
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.config-bar {
  flex-direction: row;
  align-items: flex-end;
  gap: 6px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.room-field {
  flex: 0 0 82px;
}

.field span {
  font-size: 11px;
  color: var(--muted);
}

input, select {
  width: 100%;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--text);
  padding: 6px 8px;
  font-size: 12px;
  outline: none;
}

input:focus, select:focus {
  border-color: var(--emerald);
}

.style-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.style-row select {
  width: 120px;
}

.caption-toggle {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--muted);
  cursor: pointer;
}

.caption-toggle input {
  width: auto;
}

.manual-form {
  display: flex;
  gap: 6px;
}

.stage {
  flex: 1;
  padding: 12px;
  overflow-y: auto;
}

.empty-box, .card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 14px;
}

.empty-title {
  margin: 0 0 6px;
  font-weight: 600;
}

.empty-desc {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.section {
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px solid var(--border);
}

.section:first-child {
  padding-top: 0;
  margin-top: 0;
  border-top: none;
}

.label-hook { color: var(--emerald); font-size: 11px; font-weight: 600; margin-bottom: 4px; }
.label-points { color: var(--sky); font-size: 11px; font-weight: 600; margin-bottom: 4px; }
.label-example { color: var(--muted); font-size: 11px; font-weight: 600; margin-bottom: 4px; }
.label-watchout { color: var(--amber); font-size: 11px; font-weight: 600; margin-bottom: 4px; }
.question-text { font-weight: 600; font-size: 13px; margin: 0; }

ul.points {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
`;

  const sidepanelJs = `const DEFAULT_SERVER_URL = ${JSON.stringify(serverOrigin)};
const DEFAULT_ROOM_CODE = ${JSON.stringify(roomCode)};

let fontSize = 15;
let isConcealed = false;
let currentState = { question: '', rawAnswer: '', isStreaming: false };
let ws = null;
let lastCaptionTriggered = '';

const serverInput = document.getElementById('server-url');
const roomInput = document.getElementById('room-code');
const connectBtn = document.getElementById('connect-btn');
const statusLine = document.getElementById('status-line');
const stage = document.getElementById('stage');
const styleSelect = document.getElementById('answer-style');
const autoCaptions = document.getElementById('auto-captions');
const manualForm = document.getElementById('manual-form');
const manualInput = document.getElementById('manual-input');
const hideBtn = document.getElementById('hide-btn');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBold(str) {
  return escapeHtml(str).replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>');
}

function parseAnswer(raw) {
  const norm = (raw || '').replace(/\\r\\n/g, '\\n');
  const getSection = (heading, next) => {
    const nextPattern = next.length ? '(?:' + next.map((h) => '###\\\\s*' + h).join('|') + ')|' : '';
    const re = new RegExp('###\\\\s*' + heading + '\\\\s*\\\\n([\\\\s\\\\S]*?)(?=' + nextPattern + '$)', 'i');
    const m = norm.match(re);
    return m ? m[1].trim() : '';
  };
  const hook = getSection('HOOK', ['POINTS', 'EXAMPLE', 'WATCHOUT']);
  const pointsRaw = getSection('POINTS', ['EXAMPLE', 'WATCHOUT']);
  const example = getSection('EXAMPLE', ['WATCHOUT']);
  const watchout = getSection('WATCHOUT', []);
  const points = pointsRaw
    ? pointsRaw.split('\\n').map((l) => l.replace(/^\\s*(?:[-•]|\\*(?!\\*)|\\d+[.)])\\s+/, '').trim()).filter(Boolean)
    : [];
  return { hook, points, example, watchout };
}

function render() {
  if (isConcealed) {
    stage.innerHTML = '<div class="card"><p class="empty-title">Meeting Notes</p><p class="empty-desc">Press Esc or click Show to restore live teleprompter.</p></div>';
    hideBtn.textContent = 'Show';
    return;
  }
  hideBtn.textContent = 'Hide';
  if (!currentState.question && !currentState.rawAnswer) {
    stage.innerHTML = '<div class="empty-box"><p class="empty-title">Side Panel Ready</p><p class="empty-desc">Chrome\\'s Side Panel sits outside your shared Meet/Zoom/Teams tab. Turn on captions in your meeting tab or trigger cues from the QuietCue website.</p></div>';
    return;
  }

  const parsed = parseAnswer(currentState.rawAnswer);
  const parts = [];
  if (currentState.question) {
    parts.push('<div class="section"><div class="label-example">Detected Question' + (currentState.isStreaming ? ' · Streaming' : '') + '</div><p class="question-text">' + escapeHtml(currentState.question) + '</p></div>');
  }
  if (parsed.hook) {
    parts.push('<div class="section"><div class="label-hook">01. Opening Hook</div><div style="font-size:' + fontSize + 'px;font-weight:500;">' + formatBold(parsed.hook) + '</div></div>');
  }
  if (parsed.points.length) {
    parts.push('<div class="section"><div class="label-points">02. Key Talking Points</div><ul class="points" style="font-size:' + Math.max(13, fontSize - 1) + 'px;">' + parsed.points.map((p) => '<li>' + formatBold(p) + '</li>').join('') + '</ul></div>');
  }
  if (parsed.example) {
    parts.push('<div class="section"><div class="label-example">03. Concrete Example</div><div style="font-size:' + Math.max(13, fontSize - 1) + 'px;">' + formatBold(parsed.example) + '</div></div>');
  }
  if (parsed.watchout) {
    parts.push('<div class="section"><div class="label-watchout">04. Follow-Up Guard</div><div style="font-size:' + Math.max(12, fontSize - 2) + 'px;">' + formatBold(parsed.watchout) + '</div></div>');
  }
  stage.innerHTML = '<div class="card">' + parts.join('') + '</div>';
}

function connectSocket() {
  if (ws) {
    ws.close();
    ws = null;
  }
  const base = serverInput.value.trim().replace(/\\/+$/, '');
  const room = roomInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!base || !room) {
    statusLine.textContent = 'Enter server URL and room';
    return;
  }
  const wsUrl = base.replace(/^http/, 'ws') + '/ws/companion?room=' + encodeURIComponent(room) + '&role=viewer';
  statusLine.textContent = 'Connecting to ' + room + '...';
  try {
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      statusLine.textContent = 'Synced · Room ' + room;
    };
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'state_sync' && msg.payload) {
          currentState = {
            question: msg.payload.question || '',
            rawAnswer: msg.payload.rawAnswer || '',
            isStreaming: Boolean(msg.payload.isStreaming)
          };
          render();
        }
      } catch {}
    };
    ws.onclose = () => {
      statusLine.textContent = 'Disconnected · Click Sync';
    };
  } catch {
    statusLine.textContent = 'Connection failed';
  }
}

async function askQuestion(question) {
  const base = serverInput.value.trim().replace(/\\/+$/, '');
  const room = roomInput.value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const style = styleSelect.value;
  if (!base || !question) return;

  currentState = { question, rawAnswer: '', isStreaming: true };
  isConcealed = false;
  render();

  const sysPrompt =
    'You are QuietCue, a concise live interview teleprompter. Style: ' + style + '. ' +
    'Format strictly with ### HOOK, ### POINTS (3 bullets), ### EXAMPLE, ### WATCHOUT.';

  try {
    const res = await fetch(base + '/api/answer/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        userPrompt: 'Interviewer question: ' + question,
        systemInstruction: sysPrompt,
        roomCode: room
      })
    });
    if (!res.ok) throw new Error('Server returned ' + res.status);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const blocks = buf.split('\\n\\n');
      buf = blocks.pop() || '';
      for (const block of blocks) {
        const line = block.split('\\n').find((l) => l.startsWith('data: '));
        if (!line) continue;
        const evt = JSON.parse(line.slice(6));
        if (evt.chunk) {
          currentState.rawAnswer += evt.chunk;
          render();
        }
      }
    }
    currentState.isStreaming = false;
    render();
  } catch (err) {
    currentState.isStreaming = false;
    stage.innerHTML = '<div class="card"><p class="empty-title">Could not reach QuietCue server</p><p class="empty-desc">' + escapeHtml(err.message || 'Check Server URL') + '</p></div>';
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === 'QUIETCUE_CAPTION' && autoCaptions.checked) {
    const text = (msg.text || '').trim();
    if (text.length >= 16 && text !== lastCaptionTriggered && /[?]|\\b(tell me|walk me|how|why|what|describe|explain)\\b/i.test(text)) {
      lastCaptionTriggered = text;
      askQuestion(text);
    }
  }
});

chrome.storage.local.get(['serverUrl', 'roomCode'], (saved) => {
  serverInput.value = saved.serverUrl || DEFAULT_SERVER_URL;
  roomInput.value = saved.roomCode || DEFAULT_ROOM_CODE;
  connectSocket();
});

connectBtn.addEventListener('click', () => {
  chrome.storage.local.set({
    serverUrl: serverInput.value.trim(),
    roomCode: roomInput.value.trim().toUpperCase()
  });
  connectSocket();
});

manualForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const q = manualInput.value.trim();
  if (!q) return;
  manualInput.value = '';
  askQuestion(q);
});

document.getElementById('font-dec').addEventListener('click', () => {
  fontSize = Math.max(12, fontSize - 2);
  render();
});

document.getElementById('font-inc').addEventListener('click', () => {
  fontSize = Math.min(24, fontSize + 2);
  render();
});

hideBtn.addEventListener('click', () => {
  isConcealed = !isConcealed;
  render();
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    isConcealed = !isConcealed;
    render();
  }
});
`;

  const readmeTxt = `QuietCue Browser Extension (Chrome / Edge Manifest V3)
======================================================

1. Open chrome://extensions (or edge://extensions).
2. Enable "Developer mode" in the top-right corner.
3. Click "Load unpacked" and select this unzipped folder.
4. Pin QuietCue to your toolbar and click it while on Google Meet, Zoom Web, or Microsoft Teams to open the Side Panel.

Pre-configured Server: ${serverOrigin}
Pre-configured Room:   ${roomCode}
`;

  return [
    { name: 'manifest.json', data: JSON.stringify(manifest, null, 2) },
    { name: 'background.js', data: backgroundJs },
    { name: 'content.js', data: contentJs },
    { name: 'sidepanel.html', data: sidepanelHtml },
    { name: 'sidepanel.css', data: sidepanelCss },
    { name: 'sidepanel.js', data: sidepanelJs },
    { name: 'README.txt', data: readmeTxt },
  ];
}

export function buildExtensionZip(config: ExtensionBuildConfig): Uint8Array {
  const files = createExtensionFiles(config);
  return buildZipArchive(files);
}
