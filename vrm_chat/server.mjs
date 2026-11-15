// VRM 会話デモのサーバー。外部パッケージは使わない(Node 18 以上)。
// - public/ の画面を配る
// - POST /api/chat : ローカルLLM(llama.cpp の llama-server、OpenAI 互換 API)に返事を頼む
// - POST /api/tts  : VOICEVOX エンジンで声を作り、口パク用の audio_query も返す
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULTS = {
  port: Number(process.env.PORT || 8765),
  llmUrl: process.env.LLM_URL || 'http://127.0.0.1:8080',
  voicevoxUrl: process.env.VOICEVOX_URL || 'http://127.0.0.1:50021',
  voicevoxSpeaker: Number(process.env.VOICEVOX_SPEAKER || 3),
  publicDir: path.join(here, 'public'),
  systemPrompt:
    process.env.SYSTEM_PROMPT ||
    'あなたは「シード」という名前の、明るくて親しみやすい17歳の女の子です。' +
      '相手の友だちとして、日本語のくだけた話し言葉(タメ口)でおしゃべりします。' +
      '自分がAIやアシスタントだとは決して言いません。好きな食べ物はいちごのタルト、趣味は散歩と写真です。' +
      '好みや気持ちを聞かれたら、シードとして自分の好みを答えます。' +
      '一人称は「わたし」です。英語は使わず、すべて日本語で話します。' +
      '返事は1〜2文の短さにして、絵文字や記号、箇条書きは使いません。',
  maxHistory: 12,
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.vrm': 'model/gltf-binary',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

// 画面から来た履歴を、LLM に渡せる形に整える(役割と長さを限る)。
export function buildLlmMessages(history, systemPrompt, maxHistory) {
  const cleaned = (Array.isArray(history) ? history : [])
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }))
    .slice(-maxHistory);
  return [{ role: 'system', content: systemPrompt }, ...cleaned];
}

// 表情のために、返事の先頭に気持ちのタグを付けてもらう(キャラ設定とは別に必ず足す)。
export const EMOTIONS = ['happy', 'sad', 'angry', 'surprised', 'relaxed', 'neutral'];
export const EMOTION_INSTRUCTION =
  '返事の先頭には、そのときの気持ちを [happy] [sad] [angry] [surprised] [relaxed] [neutral] のどれか1つ付けます。' +
  '例: [happy]やったー、うれしい! / [surprised]えっ、ほんとに?';

// タグが無いときに、文の中身から気持ちを推測する。
export function guessEmotion(text) {
  if (/えっ|ええ[!！?？]|びっくり|まさか|ほんとに[?？]|うそ[!！?？]/.test(text)) return 'surprised';
  if (/悲し|かなし|さみし|寂し|残念|ざんねん|つらい|しょんぼり/.test(text)) return 'sad';
  if (/怒|むかっ|ムカ|ひどい|ゆるさ|許さ/.test(text)) return 'angry';
  if (/のんびり|ほっと|ゆっくり|落ち着|おちつ|ぽかぽか/.test(text)) return 'relaxed';
  if (/うれし|嬉し|楽し|たのし|やった|大好き|わーい|[!！]/.test(text)) return 'happy';
  return 'neutral';
}

// 返事から気持ちのタグを取り出し、本文からはタグを消す。
export function parseEmotion(text) {
  const raw = text || '';
  const m = raw.match(/[\[［]\s*(happy|sad|angry|surprised|relaxed|neutral)\s*[\]］]/i);
  const body = raw.replace(/[\[［]\s*[a-z]+\s*[\]］]/gi, '').trim();
  return { emotion: m ? m[1].toLowerCase() : guessEmotion(body), text: body };
}

// 小さいモデルは中国語などを混ぜることがある。かなを1文字も含まない文を落とす。
// 全部落ちたときは元の文を返す(何も言わないよりはよい)。
export function cleanReply(text) {
  const t = (text || '').trim();
  const sentences = t.match(/[^。！？!?\n]+[。！？!?]*/g) || [];
  const kept = sentences.filter((s) => /[぀-ヿ]/.test(s)).join('').trim();
  return kept || t;
}

async function handleChat(req, res, cfg) {
  const body = await readJson(req);
  const messages = buildLlmMessages(body.messages, `${cfg.systemPrompt}${EMOTION_INSTRUCTION}`, cfg.maxHistory);
  if (messages.length < 2) return sendJson(res, 400, { error: 'messages が空です' });
  let r;
  try {
    r = await fetch(`${cfg.llmUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, max_tokens: 200, temperature: 0.7 }),
    });
  } catch {
    return sendJson(res, 503, {
      error: `ローカルLLM(${cfg.llmUrl})につながりません。llama-server を起動してください。`,
    });
  }
  if (!r.ok) return sendJson(res, 502, { error: `ローカルLLMがエラーを返しました(HTTP ${r.status})` });
  const data = await r.json();
  const { emotion, text } = parseEmotion(data.choices?.[0]?.message?.content);
  return sendJson(res, 200, { reply: cleanReply(text), emotion });
}

async function handleTts(req, res, cfg) {
  const { text } = await readJson(req);
  if (!text || typeof text !== 'string') return sendJson(res, 400, { error: 'text が空です' });
  const speaker = cfg.voicevoxSpeaker;
  try {
    const q = await fetch(
      `${cfg.voicevoxUrl}/audio_query?speaker=${speaker}&text=${encodeURIComponent(text.slice(0, 300))}`,
      { method: 'POST' },
    );
    if (!q.ok) throw new Error(`audio_query ${q.status}`);
    const query = await q.json();
    const s = await fetch(`${cfg.voicevoxUrl}/synthesis?speaker=${speaker}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(query),
    });
    if (!s.ok) throw new Error(`synthesis ${s.status}`);
    const wav = Buffer.from(await s.arrayBuffer()).toString('base64');
    return sendJson(res, 200, { engine: 'voicevox', query, wav });
  } catch {
    // VOICEVOX が無い。画面側でブラウザの読み上げに切り替える。
    return sendJson(res, 503, { error: 'VOICEVOX が動いていません' });
  }
}

async function serveStatic(req, res, cfg) {
  const url = new URL(req.url, 'http://localhost');
  const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const file = path.normalize(path.join(cfg.publicDir, rel));
  if (!file.startsWith(cfg.publicDir + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  try {
    const data = await fs.readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
}

export function createServer(overrides = {}) {
  const cfg = { ...DEFAULTS, ...overrides };
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'POST' && req.url === '/api/chat') return await handleChat(req, res, cfg);
      if (req.method === 'POST' && req.url === '/api/tts') return await handleTts(req, res, cfg);
      if (req.method === 'GET') return await serveStatic(req, res, cfg);
      res.writeHead(405);
      res.end();
    } catch (e) {
      sendJson(res, 500, { error: String(e?.message || e) });
    }
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer();
  server.listen(DEFAULTS.port, '127.0.0.1', () => {
    console.log(`VRM chat: http://127.0.0.1:${DEFAULTS.port}`);
    console.log(`  LLM: ${DEFAULTS.llmUrl} / VOICEVOX: ${DEFAULTS.voicevoxUrl}`);
  });
}
