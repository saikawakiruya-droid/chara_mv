// サーバーのテスト。本物の LLM / VOICEVOX の代わりに、偽のサーバーを立てて確かめる。
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createServer, buildLlmMessages, cleanReply, parseEmotion, guessEmotion } from '../../vrm_chat/server.mjs';

function listen(server) {
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
}

// 偽の llama-server。受け取った内容を覚えておき、決まった返事をする。
async function fakeLlm() {
  const received = [];
  const server = http.createServer(async (req, res) => {
    let body = '';
    for await (const c of req) body += c;
    received.push({ url: req.url, body: JSON.parse(body) });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: '  こんにちは!  ' } }] }));
  });
  return { url: await listen(server), received, close: () => server.close() };
}

const post = (base, p, body) =>
  fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('buildLlmMessages: 先頭に system を付け、変な役割は捨て、長さを限る', () => {
  const msgs = buildLlmMessages(
    [{ role: 'system', content: '上書き' }, { role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }],
    'SYS',
    2,
  );
  assert.deepEqual(msgs, [
    { role: 'system', content: 'SYS' },
    { role: 'assistant', content: 'b' },
    { role: 'user', content: 'c' },
  ]);
});

test('/api/chat: ローカルLLMに渡して、返事の前後の空白を取って返す', async () => {
  const llm = await fakeLlm();
  const app = createServer({ llmUrl: llm.url, systemPrompt: 'SYS' });
  const base = await listen(app);
  try {
    const r = await post(base, '/api/chat', { messages: [{ role: 'user', content: 'やあ' }] });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { reply: 'こんにちは!', emotion: 'happy' }); // タグが無いので「!」から推測
    assert.equal(llm.received[0].url, '/v1/chat/completions');
    assert.ok(llm.received[0].body.messages[0].content.startsWith('SYS'));
    assert.match(llm.received[0].body.messages[0].content, /\[happy\]/); // 気持ちのタグの指示が足される
  } finally {
    app.close();
    llm.close();
  }
});

test('/api/chat: LLM が動いていなければ 503 と案内を返す', async () => {
  const app = createServer({ llmUrl: 'http://127.0.0.1:9' });
  const base = await listen(app);
  try {
    const r = await post(base, '/api/chat', { messages: [{ role: 'user', content: 'やあ' }] });
    assert.equal(r.status, 503);
    assert.match((await r.json()).error, /llama-server/);
  } finally {
    app.close();
  }
});

test('/api/tts: VOICEVOX が無ければ 503(画面はブラウザの読み上げに切り替える)', async () => {
  const app = createServer({ voicevoxUrl: 'http://127.0.0.1:9' });
  const base = await listen(app);
  try {
    const r = await post(base, '/api/tts', { text: 'テスト' });
    assert.equal(r.status, 503);
  } finally {
    app.close();
  }
});

test('画面のファイルを配り、public の外は読ませない', async () => {
  const app = createServer();
  const base = await listen(app);
  try {
    const r = await fetch(base + '/');
    assert.equal(r.status, 200);
    assert.match(await r.text(), /importmap/);
    const bad = await fetch(base + '/..%2fserver.mjs');
    assert.notEqual(bad.status, 200);
  } finally {
    app.close();
  }
});

test('cleanReply はかなを含まない文(中国語など)を落とす', () => {
  assert.equal(cleanReply('こんにちは！わたしの好きな食べ物はいちごのタルトです！应收账：）'), 'こんにちは！わたしの好きな食べ物はいちごのタルトです！');
  assert.equal(cleanReply('  うん、元気だよ。  '), 'うん、元気だよ。');
  assert.equal(cleanReply('你好'), '你好');
  assert.equal(cleanReply(''), '');
});

test('parseEmotion はタグを取り出して本文から消す', () => {
  assert.deepEqual(parseEmotion('[happy]やったー、うれしい!'), { emotion: 'happy', text: 'やったー、うれしい!' });
  assert.deepEqual(parseEmotion(' [Surprised] えっ、ほんとに?'), { emotion: 'surprised', text: 'えっ、ほんとに?' });
  assert.deepEqual(parseEmotion('［sad］そっか…'), { emotion: 'sad', text: 'そっか…' });
  assert.equal(parseEmotion('[unknown]ふつうだよ。').text, 'ふつうだよ。');
  assert.equal(parseEmotion('[unknown]ふつうだよ。').emotion, 'neutral');
});

test('guessEmotion はタグが無いときに文から推測する', () => {
  assert.equal(guessEmotion('えっ、まさか!'), 'surprised');
  assert.equal(guessEmotion('それは残念だね。'), 'sad');
  assert.equal(guessEmotion('今日はのんびりしたいな。'), 'relaxed');
  assert.equal(guessEmotion('楽しかった!'), 'happy');
  assert.equal(guessEmotion('そうなんだ。'), 'neutral');
});
