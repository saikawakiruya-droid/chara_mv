import test from 'node:test';
import assert from 'node:assert/strict';
import { timelineFromAudioQuery, timelineFromText, mouthAt } from '../../vrm_chat/public/lib/lipsync.js';

// VOICEVOX の audio_query の形を小さく真似たもの(「こんにちは」の前半)
const query = {
  speedScale: 1,
  prePhonemeLength: 0.1,
  accent_phrases: [
    {
      moras: [
        { text: 'コ', consonant_length: 0.05, vowel: 'o', vowel_length: 0.1 },
        { text: 'ン', consonant_length: null, vowel: 'N', vowel_length: 0.08 },
        { text: 'ニ', consonant_length: 0.04, vowel: 'i', vowel_length: 0.1 },
      ],
      pause_mora: { consonant_length: null, vowel: 'pau', vowel_length: 0.2 },
    },
    { moras: [{ text: 'ハ', consonant_length: 0.06, vowel: 'a', vowel_length: 0.12 }], pause_mora: null },
  ],
};

test('audio_query から母音ごとの口の形と時刻を作る', () => {
  const tl = timelineFromAudioQuery(query);
  assert.deepEqual(tl.map((s) => s.expression), ['oh', 'ou', 'ih', 'aa']);
  assert.ok(Math.abs(tl[0].start - 0.15) < 1e-9); // 前の無音 0.1 + 子音 0.05
  assert.ok(Math.abs(tl[3].start - (0.1 + 0.05 + 0.1 + 0.08 + 0.04 + 0.1 + 0.2 + 0.06)) < 1e-9); // 間の 0.2 を含む
});

test('speedScale が 2 なら時間は半分になる', () => {
  const tl = timelineFromAudioQuery({ ...query, speedScale: 2 });
  assert.ok(Math.abs(tl[0].start - 0.075) < 1e-9);
});

test('無声化した母音(大文字の I や U など)は口を動かさない', () => {
  const tl = timelineFromAudioQuery({
    speedScale: 1,
    accent_phrases: [{ moras: [{ consonant_length: 0.05, vowel: 'U', vowel_length: 0.06 }] }],
  });
  assert.equal(tl.length, 0);
});

test('mouthAt は区間の中だけ値を返し、端では小さくなる', () => {
  const tl = [{ start: 1, end: 1.2, expression: 'aa' }];
  assert.equal(mouthAt(tl, 0.5), null);
  assert.equal(mouthAt(tl, 1.3), null);
  assert.equal(mouthAt(tl, 1.1).weight, 1);
  assert.ok(mouthAt(tl, 1.01).weight < 0.5);
});

test('文章からの目安: かなは母音、句読点は口を閉じる時間', () => {
  const tl = timelineFromText('あい、う', 0.1);
  assert.deepEqual(tl.map((s) => s.expression), ['aa', 'ih', 'ou']);
  assert.ok(tl[2].start > tl[1].end + 0.1); // 「、」で間が空く
});
