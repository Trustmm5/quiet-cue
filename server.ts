import 'dotenv/config';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import QRCode from 'qrcode';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  LiveServerMessage,
  Modality,
  ThinkingLevel,
} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function createGeminiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { ai: null, liveAi: null };
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const liveAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, liveAi };
}

const { ai, liveAi } = createGeminiClients();

interface CompanionRoom {
  hosts: Set<WebSocket>;
  viewers: Set<WebSocket>;
  latestState: unknown | null;
}

const companionRooms = new Map<string, CompanionRoom>();

function getOrCreateRoom(roomCode: string): CompanionRoom {
  let room = companionRooms.get(roomCode);
  if (!room) {
    room = {
      hosts: new Set(),
      viewers: new Set(),
      latestState: null,
    };
    companionRooms.set(roomCode, room);
  }
  return room;
}

function broadcastPresence(roomCode: string) {
  const room = companionRooms.get(roomCode);
  if (!room) return;
  const payload = JSON.stringify({
    type: 'presence',
    roomCode,
    viewerCount: room.viewers.size,
    hostConnected: room.hosts.size > 0,
  });
  for (const ws of room.hosts) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
  for (const ws of room.viewers) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}

function broadcastToRoomViewers(roomCode: string, data: unknown) {
  const room = companionRooms.get(roomCode);
  if (!room) return;
  room.latestState = data;
  const payload = JSON.stringify({ type: 'state_sync', payload: data });
  for (const ws of room.viewers) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API key is missing or invalid. Please check your key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API rate limit reached. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: raw || 'Failed to reach Gemini API.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.use('/api', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/qr', async (req, res) => {
    try {
      const url = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!url || url.length > 500) {
        res.status(400).json({ error: 'A valid URL is required.' });
        return;
      }
      const dataUrl = await QRCode.toDataURL(url, {
        width: 240,
        margin: 1,
        color: {
          dark: '#F8FAFC',
          light: '#0B0F17',
        },
      });
      res.json({ dataUrl });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'QR generation failed.' });
    }
  });

  app.post('/api/answer/stream', async (req, res) => {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    const systemInstruction =
      typeof req.body?.systemInstruction === 'string' ? req.body.systemInstruction : '';
    const userPrompt = typeof req.body?.userPrompt === 'string' ? req.body.userPrompt : question;
    const roomCode = typeof req.body?.roomCode === 'string' ? req.body.roomCode.trim().toUpperCase() : '';

    if (!question) {
      res.status(400).json({ error: 'Question text is required.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets to generate live answers.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    let accumulated = '';

    try {
      const responseStream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of responseStream) {
        const text = chunk.text ?? '';
        if (text) {
          accumulated += text;
          res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
          if (roomCode) {
            broadcastToRoomViewers(roomCode, {
              question,
              rawAnswer: accumulated,
              isStreaming: true,
              updatedAt: Date.now(),
            });
          }
        }
      }

      if (roomCode) {
        broadcastToRoomViewers(roomCode, {
          question,
          rawAnswer: accumulated,
          isStreaming: false,
          updatedAt: Date.now(),
        });
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
      res.end();
    }
  });

  app.post('/api/transcribe-chunk', async (req, res) => {
    const audioBase64 = typeof req.body?.audio === 'string' ? req.body.audio : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType : 'audio/webm';

    if (!audioBase64) {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }

    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            { inlineData: { mimeType, data: audioBase64 } },
            { text: 'Transcribe any spoken English interview dialogue cleanly. Return only the spoken text, or empty string if silent.' },
          ],
        },
      });
      res.json({ transcript: (response.text ?? '').trim() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const server = http.createServer(app);
  const wssCompanion = new WebSocketServer({ noServer: true });
  const wssTranscribe = new WebSocketServer({ noServer: true });

  wssCompanion.on('connection', (ws, req) => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
    const roomCode = (url.searchParams.get('room') ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
    const role = url.searchParams.get('role') === 'viewer' ? 'viewer' : 'host';

    if (!roomCode) {
      ws.close(1008, 'Missing room code');
      return;
    }

    const room = getOrCreateRoom(roomCode);
    if (role === 'viewer') {
      room.viewers.add(ws);
      if (room.latestState) {
        ws.send(JSON.stringify({ type: 'state_sync', payload: room.latestState }));
      }
    } else {
      room.hosts.add(ws);
    }

    broadcastPresence(roomCode);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type?: string; payload?: unknown };
        if (msg.type === 'state_sync' && role === 'host') {
          broadcastToRoomViewers(roomCode, msg.payload);
        }
      } catch {
        // Ignore malformed client payloads
      }
    });

    ws.on('close', () => {
      room.hosts.delete(ws);
      room.viewers.delete(ws);
      broadcastPresence(roomCode);
      if (room.hosts.size === 0 && room.viewers.size === 0) {
        companionRooms.delete(roomCode);
      }
    });
  });

  wssTranscribe.on('connection', async (clientWs) => {
    if (!liveAi) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured. Add it in Settings > Secrets for live transcription.',
        })
      );
      clientWs.close();
      return;
    }

    let session: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let closed = false;

    try {
      session = await liveAi.live.connect({
        model: 'gemini-3.5-transcribe-live',
        config: {
          responseModalities: [Modality.TEXT],
          inputAudioTranscription: {
            languageCodes: [],
          },
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (closed || clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.interimInputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  interimTranscript: content.interimInputTranscription.text,
                })
              );
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({
                  transcript: content.inputTranscription.text,
                })
              );
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const formatted = formatGeminiError(err);
              clientWs.send(JSON.stringify({ error: formatted.message }));
            }
          },
          onclose: () => {
            if (!closed && clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'closed' }));
            }
          },
        },
      });

      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ status: 'ready' }));
      }
    } catch (err) {
      const formatted = formatGeminiError(err);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: formatted.message }));
      }
      clientWs.close();
      return;
    }

    clientWs.on('message', (data) => {
      if (!session || closed) return;
      try {
        const parsed = JSON.parse(data.toString()) as { audio?: string };
        if (parsed.audio) {
          session.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
      } catch {
        // Ignore malformed audio chunk
      }
    });

    clientWs.on('close', () => {
      closed = true;
      try {
        session?.close();
      } catch {
        // Ignore close error
      }
    });
  });

  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`);
    if (url.pathname === '/ws/companion') {
      wssCompanion.handleUpgrade(request, socket, head, (ws) => {
        wssCompanion.emit('connection', ws, request);
      });
      return;
    }
    if (url.pathname === '/ws/transcribe') {
      wssTranscribe.handleUpgrade(request, socket, head, (ws) => {
        wssTranscribe.emit('connection', ws, request);
      });
      return;
    }
    // Leave other upgrade paths (such as Vite's vite-hmr WebSocket) for Vite's own listener
    if (IS_PROD) {
      socket.destroy();
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`QuietCue server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start QuietCue server:', err);
  process.exit(1);
});
