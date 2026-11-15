// 背景の壁紙(public/lib/background.js)のテスト。canvas の代わりに、呼び出しを数えるだけの偽物を使う。
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawBackground, THEMES } from '../../vrm_chat/public/lib/background.js';

function fakeCtx() {
  const calls = { fill: 0, fillRect: 0, bad: [] };
  const gradient = { addColorStop() {} };
  const ctx = new Proxy({}, {
    get(_, key) {
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      if (key in calls && typeof calls[key] === 'number') return () => { calls[key]++; };
      if (key === 'calls') return calls;
      return (...args) => { if (args.some((a) => typeof a === 'number' && !Number.isFinite(a))) calls.bad.push(key); };
    },
    set() { return true; },
  });
  return ctx;
}

for (const theme of THEMES) {
  test(`${theme} の壁紙を、横長・縦長どちらの画面でも描ける`, () => {
    for (const [w, h] of [[1600, 800], [400, 900]]) {
      const ctx = fakeCtx();
      drawBackground(ctx, w, h, theme);
      assert.ok(ctx.calls.fill + ctx.calls.fillRect > 10);
      assert.deepEqual(ctx.calls.bad, []); // NaN や Infinity を渡していない
    }
  });
}
