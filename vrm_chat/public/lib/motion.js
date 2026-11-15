// 体の動きと表情の重みを、時刻と状態から計算する(three.js に依存しない純粋な関数)。
// 骨の回転は VRM の正規化ボーン(T ポーズが 0)のオイラー角 [x, y, z]。
// 向き: x+ で前に倒れる/うつむく、腕の z は「右腕 + / 左腕 -」で下がる。

export const BONES = [
  'hips', 'spine', 'chest', 'neck', 'head',
  'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand',
];

export const MOOD_EXPRESSIONS = ['happy', 'sad', 'angry', 'surprised', 'relaxed'];

// 返事の文から、手の動き(ジェスチャー)を選ぶ。
export function gestureFor(text) {
  if (/こんにちは|こんばんは|おはよう|やっほー|ヤッホー|はじめまして|またね|ばいばい|バイバイ|じゃあね/.test(text)) return 'wave';
  if (/ありがとう|ごめん|よろしく|すみません/.test(text)) return 'bow';
  if (/^(うん|そう|わかる|いいね|たしかに|なるほど)/.test(text)) return 'nod';
  return null;
}

export const GESTURE_SEC = { wave: 2.4, bow: 1.6, nod: 1.0 };
export const IDLE_ACTIONS = ['lookLeft', 'lookRight', 'tilt', 'shift'];
const IDLE_SEC = 2.6;

// 0→1→0 の山。fade 秒で上がり、dur - fade 秒から下がる。
export function envelope(age, dur, fade = 0.3) {
  if (age < 0 || age > dur) return 0;
  const up = Math.min(1, age / fade);
  const down = Math.min(1, (dur - age) / fade);
  const v = Math.min(up, down);
  return v * v * (3 - 2 * v);
}

// 気持ちの強さ。age 秒かけて 0.4 秒で上がる。しゃべっている間は保ち、
// 黙ってから quietFor 秒が hold 秒を過ぎると、1.5 秒で消える。
export function moodWeight(age, talking, quietFor, hold = 3) {
  if (age < 0) return 0;
  const up = Math.min(1, age / 0.4);
  if (talking) return up;
  return Math.max(0, Math.min(up, 1 - (quietFor - hold) / 1.5));
}

function basePose(t) {
  const breath = Math.sin(t * 1.6) * 0.02;
  return {
    hips: [0, 0, 0],
    spine: [breath * 0.5, 0, 0],
    chest: [0, 0, 0],
    neck: [0, 0, 0],
    head: [Math.sin(t * 0.7) * 0.03, Math.sin(t * 0.5) * 0.06, 0],
    leftUpperArm: [0, 0, -1.2 + breath],
    rightUpperArm: [0, 0, 1.2 - breath],
    leftLowerArm: [0, 0, -0.15],
    rightLowerArm: [0, 0, 0.15],
    leftHand: [0, 0, 0],
    rightHand: [0, 0, 0],
  };
}

function add(pose, name, x, y, z, w = 1) {
  const b = pose[name];
  b[0] += x * w; b[1] += y * w; b[2] += z * w;
}

// 両腕を左右対称に動かす(右腕の値で書く。左腕は y と z の向きを逆にする)。
function addArms(pose, upper, lower, w) {
  add(pose, 'rightUpperArm', upper[0], upper[1], upper[2], w);
  add(pose, 'leftUpperArm', upper[0], -upper[1], -upper[2], w);
  add(pose, 'rightLowerArm', lower[0], lower[1], lower[2], w);
  add(pose, 'leftLowerArm', lower[0], -lower[1], -lower[2], w);
}

/**
 * state = {
 *   t,                      // 経過秒
 *   mood, moodAge, moodW,   // 気持ち('happy' など)、始まってからの秒、強さ 0〜1
 *   talking,                // しゃべっているか
 *   thinking,               // 返事を待っているか
 *   gesture, gestureAge,    // 'wave' | 'bow' | 'nod' | null
 *   idle, idleAge,          // 待機中の小さな動き
 * }
 * 返り値: { bones: {name: [x,y,z]}, bodyY }  bodyY は体全体の上下(m)
 */
export function computePose(state) {
  const { t, mood, moodAge = 0, moodW = 0, talking, thinking, gesture, gestureAge = 0, idle, idleAge = 0 } = state;
  const p = basePose(t);
  let bodyY = 0;

  // --- 気持ちごとの姿勢 ---
  const w = moodW;
  if (w > 0) {
    if (mood === 'happy') {
      add(p, 'head', 0, 0, 0.08, w);
      addArms(p, [0, 0.1, -0.15], [0, 0, 0], w);
      if (moodAge < 1.2) bodyY += Math.abs(Math.sin(moodAge * Math.PI * 2.5)) * 0.025 * (1 - moodAge / 1.2);
    } else if (mood === 'sad') {
      add(p, 'head', 0.22, 0, 0, w);
      add(p, 'neck', 0.1, 0, 0, w);
      add(p, 'spine', 0.08, 0, 0, w);
      addArms(p, [0, 0.15, 0.12], [0, 0, 0], w);
    } else if (mood === 'angry') {
      add(p, 'spine', 0.08, 0, 0, w);
      add(p, 'head', 0.05, 0, 0, w);
      addArms(p, [0, -0.2, -0.45], [0, -0.3, 1.1], w); // 腰に手を当てる
      if (moodAge < 0.9) add(p, 'head', 0, Math.sin(moodAge * 14) * 0.1 * (1 - moodAge / 0.9), 0);
    } else if (mood === 'surprised') {
      add(p, 'spine', -0.08, 0, 0, w);
      add(p, 'head', -0.12, 0, 0, w);
      addArms(p, [0, 0.5, -0.2], [0, 1.6, -0.3], w); // ひじを曲げて、手を胸の前に
      if (moodAge < 0.35) bodyY += Math.sin((moodAge / 0.35) * Math.PI) * 0.03;
    } else if (mood === 'relaxed') {
      add(p, 'head', 0, 0, -0.1, w);
      add(p, 'spine', 0, 0, Math.sin(t * 0.8) * 0.04, w);
    }
  }

  // --- 考え中: 首をかしげて少し上を見る ---
  if (thinking) {
    add(p, 'head', -0.08, 0.1, 0.14);
    add(p, 'spine', 0, 0, Math.sin(t * 1.2) * 0.02);
  }

  // --- しゃべっている間: うなずくような頭の揺れと、体の小さな動き ---
  if (talking) {
    add(p, 'head', Math.sin(t * 6) * 0.025 + Math.sin(t * 2.3) * 0.02, Math.sin(t * 1.1) * 0.05, 0);
    add(p, 'spine', 0, Math.sin(t * 1.3) * 0.03, 0);
    add(p, 'rightUpperArm', 0, 0.15, -0.1 * (0.5 + 0.5 * Math.sin(t * 2)));
    add(p, 'rightLowerArm', 0, 0.3 * (0.5 + 0.5 * Math.sin(t * 2)), 0);
  }

  // --- ジェスチャー ---
  if (gesture) {
    const dur = GESTURE_SEC[gesture] || 1;
    const e = envelope(gestureAge, dur, 0.35);
    if (gesture === 'wave') {
      add(p, 'rightUpperArm', 0, 0.4, -0.75, e);
      add(p, 'rightLowerArm', 0, 0, -2.0 + Math.sin(gestureAge * 9) * 0.35, e);
      add(p, 'head', 0, 0, 0.08, e);
    } else if (gesture === 'bow') {
      add(p, 'spine', 0.4, 0, 0, e);
      add(p, 'chest', 0.15, 0, 0, e);
      add(p, 'head', 0.2, 0, 0, e);
      addArms(p, [0, 0.3, 0.1], [0, 0.4, 0], e);
    } else if (gesture === 'nod') {
      add(p, 'head', Math.sin(Math.PI * Math.min(1, gestureAge / 0.5)) ** 2 * 0.2, 0, 0);
      if (gestureAge > 0.5) add(p, 'head', Math.sin(Math.PI * Math.min(1, (gestureAge - 0.5) / 0.5)) ** 2 * 0.15, 0, 0);
    }
  }

  // --- 待機中の小さな動き ---
  if (idle && !talking && !thinking) {
    const e = envelope(idleAge, IDLE_SEC, 0.6);
    if (idle === 'lookLeft') add(p, 'head', 0, 0.35, 0, e);
    else if (idle === 'lookRight') add(p, 'head', 0, -0.35, 0, e);
    else if (idle === 'tilt') add(p, 'head', 0, 0, 0.15, e);
    else if (idle === 'shift') { add(p, 'hips', 0, 0, 0.04, e); add(p, 'spine', 0, 0, -0.05, e); }
  }

  return { bones: p, bodyY };
}

export function idleDone(idleAge) { return idleAge > IDLE_SEC; }
