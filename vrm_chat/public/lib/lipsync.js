// 口パクの時間割を作る。ブラウザとテスト(Node)の両方から読み込む。
// VRM の口の表情: aa(あ) ih(い) ou(う) ee(え) oh(お)

const VOWEL_TO_EXPRESSION = { a: 'aa', i: 'ih', u: 'ou', e: 'ee', o: 'oh', N: 'ou' };

// VOICEVOX の audio_query の結果から、[{ start, end, expression }] (秒) を作る。
// speedScale で時間が縮むので割り戻す。prePhonemeLength の分だけ後ろにずらす。
export function timelineFromAudioQuery(query) {
  const speed = query.speedScale || 1;
  let t = (query.prePhonemeLength || 0) / speed;
  const timeline = [];
  for (const phrase of query.accent_phrases || []) {
    for (const mora of phrase.moras || []) {
      t += (mora.consonant_length || 0) / speed;
      const len = (mora.vowel_length || 0) / speed;
      const expression = VOWEL_TO_EXPRESSION[mora.vowel];
      if (expression && len > 0) timeline.push({ start: t, end: t + len, expression });
      t += len;
    }
    if (phrase.pause_mora) {
      t += ((phrase.pause_mora.consonant_length || 0) + (phrase.pause_mora.vowel_length || 0)) / speed;
    }
  }
  return timeline;
}

// ある時刻に、どの口の形をどれだけ開くか。母音の前後を少し滑らかにする。
export function mouthAt(timeline, time) {
  for (const seg of timeline) {
    if (time >= seg.start && time < seg.end) {
      const len = seg.end - seg.start;
      const edge = Math.min(0.04, len / 2);
      const fromStart = time - seg.start;
      const toEnd = seg.end - time;
      const weight = Math.min(1, fromStart / edge, toEnd / edge);
      return { expression: seg.expression, weight: Math.max(0, weight) };
    }
  }
  return null;
}

// VOICEVOX が無いとき用: 文章から大まかな時間割を作る(1文字あたり charSec 秒)。
// ひらがな・カタカナはその母音、それ以外は「あ」で代用する。
const KANA_ROWS = [
  ['a', 'あかさたなはまやらわがざだばぱぁゃアカサタナハマヤラワガザダバパァャ'],
  ['i', 'いきしちにひみりぎじぢびぴぃイキシチニヒミリギジヂビピィ'],
  ['u', 'うくすつぬふむゆるぐずづぶぷぅゅゥュウクスツヌフムユルグズヅブプヴ'],
  ['e', 'えけせてねへめれげぜでべぺぇエケセテネヘメレゲゼデベペェ'],
  ['o', 'おこそとのほもよろをごぞどぼぽぉょオコソトノホモヨロヲゴゾドボポォョ'],
  ['N', 'んン'],
];
const KANA_TO_VOWEL = new Map();
for (const [vowel, chars] of KANA_ROWS) for (const c of chars) KANA_TO_VOWEL.set(c, vowel);

export function timelineFromText(text, charSec = 0.13) {
  const timeline = [];
  let t = 0;
  for (const c of text) {
    if (/[\s、。,.!?！？「」『』()（）…ー〜]/.test(c)) {
      t += /[、。,.!?！？…]/.test(c) ? charSec * 2 : charSec / 2;
      continue;
    }
    const vowel = KANA_TO_VOWEL.get(c) || 'a';
    timeline.push({ start: t, end: t + charSec * 0.85, expression: VOWEL_TO_EXPRESSION[vowel] });
    t += charSec;
  }
  return timeline;
}

export const MOUTH_EXPRESSIONS = ['aa', 'ih', 'ou', 'ee', 'oh'];
