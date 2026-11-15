// 背景の壁紙を canvas に描く(画像ファイルを使わない)。
// テーマ: 'room'(部屋。既定)/ 'sky'(空)。画面の大きさに合わせて描き直す。

export const THEMES = ['room', 'sky'];

// 毎回同じ絵になるように、決まった並びの乱数を使う
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, s, 0, Math.PI * 2);
  ctx.arc(x + s * 0.9, y - s * 0.4, s * 0.8, 0, Math.PI * 2);
  ctx.arc(x + s * 1.8, y, s * 0.9, 0, Math.PI * 2);
  ctx.arc(x + s * 0.9, y + s * 0.3, s * 0.9, 0, Math.PI * 2);
  ctx.fill();
}

function flower(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff6d8';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
  ctx.fill();
}

// 窓の外の空
function skyGradient(ctx, x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#8fc4f0');
  g.addColorStop(1, '#d8ecfb');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

export function drawRoom(ctx, w, h) {
  const u = Math.min(w, h) / 100; // 画面の大きさに合わせた単位
  const rand = rng(7);
  const floorY = h * 0.92; // 奥の壁と床の境目。カメラの高さから見るとこのあたり
  const wainY = h * 0.62;

  // 壁紙: やわらかいクリーム色に、細いストライプと小花
  ctx.fillStyle = '#fbf3ea';
  ctx.fillRect(0, 0, w, wainY);
  const stripe = 7 * u;
  for (let x = 0; x < w; x += stripe * 2) {
    ctx.fillStyle = 'rgba(244, 214, 214, 0.35)';
    ctx.fillRect(x, 0, stripe, wainY);
  }
  for (let y = 4 * u, row = 0; y < wainY - 2 * u; y += 9 * u, row++) {
    for (let x = (row % 2) * stripe; x < w + stripe; x += stripe * 2) {
      flower(ctx, x + stripe / 2, y, 0.7 * u, rand() < 0.5 ? 'rgba(240, 160, 170, 0.55)' : 'rgba(170, 190, 230, 0.55)');
    }
  }

  // 腰壁(下の板張り)と見切り
  ctx.fillStyle = '#e9d8c4';
  ctx.fillRect(0, wainY, w, floorY - wainY);
  ctx.fillStyle = 'rgba(160, 120, 90, 0.18)';
  for (let x = 0; x < w; x += 6 * u) ctx.fillRect(x, wainY, 0.25 * u, floorY - wainY);
  ctx.fillStyle = '#c9a98a';
  ctx.fillRect(0, wainY - 0.8 * u, w, 1.6 * u);

  // 床(木の板)
  const fg = ctx.createLinearGradient(0, floorY, 0, h);
  fg.addColorStop(0, '#c99a6e');
  fg.addColorStop(1, '#a8784f');
  ctx.fillStyle = fg;
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.strokeStyle = 'rgba(90, 55, 30, 0.25)';
  ctx.lineWidth = 0.2 * u;
  for (let y = floorY + 3 * u; y < h; y += 4 * u) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  ctx.fillStyle = '#8f6646';
  ctx.fillRect(0, floorY - 0.6 * u, w, 1.2 * u); // 幅木

  // 窓(左)。キャラの頭と重ならないよう、画面の端寄りに置く
  const winW = Math.min(w * 0.2, 34 * u), winH = 40 * u;
  const winX = w * 0.08, winY = h * 0.1;
  skyGradient(ctx, winX, winY, winW, winH);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  cloud(ctx, winX + winW * 0.15, winY + winH * 0.3, 3 * u);
  cloud(ctx, winX + winW * 0.55, winY + winH * 0.6, 2.2 * u);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6 * u;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.lineWidth = 0.9 * u;
  ctx.beginPath();
  ctx.moveTo(winX + winW / 2, winY); ctx.lineTo(winX + winW / 2, winY + winH);
  ctx.moveTo(winX, winY + winH / 2); ctx.lineTo(winX + winW, winY + winH / 2);
  ctx.stroke();
  // カーテン
  ctx.fillStyle = 'rgba(246, 190, 200, 0.85)';
  for (const side of [-1, 1]) {
    const cx = side < 0 ? winX - 2 * u : winX + winW + 2 * u;
    ctx.beginPath();
    ctx.moveTo(cx - side * 0, winY - 3 * u);
    ctx.quadraticCurveTo(cx - side * 6 * u, winY + winH * 0.5, cx - side * 1 * u, winY + winH + 4 * u);
    ctx.lineTo(cx + side * 4 * u, winY + winH + 4 * u);
    ctx.lineTo(cx + side * 4 * u, winY - 3 * u);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#b08a6a';
  ctx.fillRect(winX - 7 * u, winY - 4 * u, winW + 14 * u, 1 * u); // カーテンレール

  // 額縁(右上)
  const frW = Math.min(w * 0.12, 20 * u), frH = frW * 0.8;
  const frX = w * 0.8, frY = h * 0.14;
  ctx.fillStyle = '#d6b48c';
  roundRect(ctx, frX - 1.2 * u, frY - 1.2 * u, frW + 2.4 * u, frH + 2.4 * u, 0.8 * u);
  ctx.fill();
  const pg = ctx.createLinearGradient(0, frY, 0, frY + frH);
  pg.addColorStop(0, '#ffe2c4');
  pg.addColorStop(1, '#ffc9d6');
  ctx.fillStyle = pg;
  ctx.fillRect(frX, frY, frW, frH);
  ctx.fillStyle = '#9fcf9a';
  ctx.beginPath();
  ctx.moveTo(frX, frY + frH);
  ctx.quadraticCurveTo(frX + frW * 0.3, frY + frH * 0.45, frX + frW * 0.6, frY + frH * 0.75);
  ctx.quadraticCurveTo(frX + frW * 0.8, frY + frH * 0.5, frX + frW, frY + frH * 0.7);
  ctx.lineTo(frX + frW, frY + frH);
  ctx.fill();
  ctx.fillStyle = '#fff4b0';
  ctx.beginPath();
  ctx.arc(frX + frW * 0.72, frY + frH * 0.3, frW * 0.1, 0, Math.PI * 2);
  ctx.fill();

  // 観葉植物(右下)
  const potX = w * 0.84, potY = floorY;
  ctx.fillStyle = '#5f9e6e';
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.28;
    const len = (10 + rand() * 6) * u;
    ctx.save();
    ctx.translate(potX, potY - 9 * u);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.ellipse(0, -len / 2, 1.6 * u, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e8eef2';
  ctx.beginPath();
  ctx.moveTo(potX - 5 * u, potY - 10 * u);
  ctx.lineTo(potX + 5 * u, potY - 10 * u);
  ctx.lineTo(potX + 3.8 * u, potY);
  ctx.lineTo(potX - 3.8 * u, potY);
  ctx.closePath();
  ctx.fill();

  // 光: 窓から入るやわらかい明るさと、画面の端を少し暗く
  const light = ctx.createRadialGradient(winX + winW / 2, winY + winH, 0, winX + winW / 2, winY + winH, w * 0.6);
  light.addColorStop(0, 'rgba(255, 250, 230, 0.35)');
  light.addColorStop(1, 'rgba(255, 250, 230, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, w, h);
  const vig = ctx.createRadialGradient(w / 2, h * 0.45, Math.min(w, h) * 0.3, w / 2, h * 0.45, Math.max(w, h) * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(60, 40, 30, 0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}

export function drawSky(ctx, w, h) {
  const u = Math.min(w, h) / 100;
  const rand = rng(11);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#6fb2ec');
  g.addColorStop(0.65, '#cfe7fb');
  g.addColorStop(1, '#fdf1e2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 9; i++) cloud(ctx, rand() * w, rand() * h * 0.6, (2 + rand() * 4) * u);
  // 遠くの丘
  ctx.fillStyle = '#a9d59b';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.82);
  ctx.quadraticCurveTo(w * 0.25, h * 0.72, w * 0.5, h * 0.8);
  ctx.quadraticCurveTo(w * 0.75, h * 0.88, w, h * 0.76);
  ctx.lineTo(w, h);
  ctx.fill();
  ctx.fillStyle = '#8cc47e';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.9);
  ctx.quadraticCurveTo(w * 0.4, h * 0.82, w, h * 0.92);
  ctx.lineTo(w, h);
  ctx.fill();
}

export function drawBackground(ctx, w, h, theme = 'room') {
  if (theme === 'sky') drawSky(ctx, w, h);
  else drawRoom(ctx, w, h);
}
