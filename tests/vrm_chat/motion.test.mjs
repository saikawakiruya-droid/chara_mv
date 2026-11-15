// 体の動きの計算(public/lib/motion.js)のテスト。
import test from 'node:test';
import assert from 'node:assert/strict';
import { computePose, moodWeight, envelope, gestureFor, BONES } from '../../vrm_chat/public/lib/motion.js';

test('gestureFor はあいさつで手を振り、お礼でおじぎ、相づちでうなずく', () => {
  assert.equal(gestureFor('こんにちは!元気?'), 'wave');
  assert.equal(gestureFor('またね!'), 'wave');
  assert.equal(gestureFor('ありがとう、うれしい!'), 'bow');
  assert.equal(gestureFor('うん、そうだね。'), 'nod');
  assert.equal(gestureFor('今日は晴れだよ。'), null);
});

test('envelope は 0 から上がって最後に 0 へ戻る', () => {
  assert.equal(envelope(-0.1, 2), 0);
  assert.equal(envelope(0, 2), 0);
  assert.equal(envelope(1, 2), 1);
  assert.equal(envelope(2.1, 2), 0);
});

test('moodWeight はしゃべっている間は保ち、黙って数秒で消える', () => {
  assert.equal(moodWeight(0.2, true, 0), 0.5);
  assert.equal(moodWeight(10, true, 0), 1);
  assert.equal(moodWeight(10, false, 1), 1);
  assert.equal(moodWeight(10, false, 5), 0);
});

test('computePose はすべての骨の角度を返し、値は有限', () => {
  const states = [
    { t: 1 },
    { t: 2, mood: 'happy', moodAge: 0.5, moodW: 1, talking: true },
    { t: 3, mood: 'angry', moodAge: 0.3, moodW: 1 },
    { t: 4, mood: 'surprised', moodAge: 0.1, moodW: 1, gesture: 'wave', gestureAge: 1 },
    { t: 5, thinking: true, idle: 'lookLeft', idleAge: 1 },
  ];
  for (const s of states) {
    const { bones, bodyY } = computePose(s);
    for (const name of BONES) {
      assert.equal(bones[name].length, 3, name);
      for (const v of bones[name]) assert.ok(Number.isFinite(v), name);
    }
    assert.ok(Number.isFinite(bodyY));
  }
});

test('悲しいときはうつむき、手を振るときは右手が上がる', () => {
  const base = computePose({ t: 0 }).bones;
  const sad = computePose({ t: 0, mood: 'sad', moodW: 1 }).bones;
  assert.ok(sad.head[0] > base.head[0] + 0.1);
  const wave = computePose({ t: 0, gesture: 'wave', gestureAge: 1 }).bones;
  assert.ok(wave.rightUpperArm[2] < base.rightUpperArm[2] - 0.5);
});
