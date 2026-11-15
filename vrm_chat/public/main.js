import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { timelineFromAudioQuery, timelineFromText, mouthAt, MOUTH_EXPRESSIONS } from './lib/lipsync.js';
import { drawBackground, THEMES } from './lib/background.js';
import { computePose, moodWeight, gestureFor, idleDone, BONES, MOOD_EXPRESSIONS, IDLE_ACTIONS } from './lib/motion.js';

const params = new URLSearchParams(location.search);
const MODEL_URL = params.get('model') || 'models/VRM1_Constraint_Twist_Sample.vrm';
const BG_THEME = THEMES.includes(params.get('bg')) ? params.get('bg') : 'room'; // ?bg=sky で空

// ---------- 3D の表示 ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// 背景の壁紙(canvas に描いて、画面いっぱいに貼る)
const bgCanvas = document.createElement('canvas');
const bgTexture = new THREE.CanvasTexture(bgCanvas);
bgTexture.colorSpace = THREE.SRGBColorSpace;
scene.background = bgTexture;
function paintBackground() {
  const scale = Math.min(window.devicePixelRatio, 2);
  bgCanvas.width = Math.round(window.innerWidth * scale);
  bgCanvas.height = Math.round(window.innerHeight * scale);
  drawBackground(bgCanvas.getContext('2d'), bgCanvas.width, bgCanvas.height, BG_THEME);
  bgTexture.needsUpdate = true;
}
paintBackground();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 20);
camera.position.set(0, 1.25, 2.6); // 腰から上が入り、手の動きも見える
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.15, 0);
controls.update();

const light = new THREE.DirectionalLight(0xffffff, Math.PI);
light.position.set(1, 1, 1).normalize();
scene.add(light, new THREE.AmbientLight(0xffffff, 0.6));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  paintBackground();
});

let vrm = null;
const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));
loader.load(
  MODEL_URL,
  (gltf) => {
    vrm = gltf.userData.vrm;
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    VRMUtils.rotateVRM0(vrm); // VRM 0.x のモデルは向きが逆なので直す(1.0 では何もしない)
    vrm.scene.traverse((o) => { o.frustumCulled = false; });
    scene.add(vrm.scene);
    if (vrm.lookAt) vrm.lookAt.target = camera; // 目線はカメラを追う
    setStatus('準備OK。話しかけてください。');
  },
  undefined,
  (err) => setStatus(`モデルを読み込めませんでした: ${err.message || err}`),
);

// ---------- 体の動き・表情・瞬き・口パク ----------
let speech = null; // { timeline, startTime(秒, clock 基準) }
let nextBlink = 2;
let blinkT = -1;
const clock = new THREE.Clock();

// 動きの状態。時刻はすべて clock.elapsedTime 基準
const act = {
  mood: 'neutral', moodStart: 0, quietFrom: 0,
  thinking: false,
  gesture: null, gestureStart: 0,
  idle: null, idleStart: 0, nextIdle: 4,
};
const current = {}; // 骨ごとの今の角度(目標へなめらかに近づける)

function setMood(mood) { act.mood = mood; act.moodStart = act.quietFrom = clock.elapsedTime; }
function setGesture(g) { if (g) { act.gesture = g; act.gestureStart = clock.elapsedTime; } }

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  if (vrm) {
    const talking = !!speech;

    // 待機中は、ときどき小さな動きを入れる
    if (!talking && !act.thinking && !act.idle && t > act.nextIdle) {
      act.idle = IDLE_ACTIONS[Math.floor(Math.random() * IDLE_ACTIONS.length)];
      act.idleStart = t;
    }
    if (act.idle && idleDone(t - act.idleStart)) { act.idle = null; act.nextIdle = t + 4 + Math.random() * 5; }

    const moodAge = t - act.moodStart;
    const moodW = act.mood === 'neutral' ? 0 : moodWeight(moodAge, talking, t - act.quietFrom);
    const { bones, bodyY } = computePose({
      t, mood: act.mood, moodAge, moodW, talking, thinking: act.thinking,
      gesture: act.gesture, gestureAge: t - act.gestureStart,
      idle: act.idle, idleAge: t - act.idleStart,
    });
    const k = 1 - Math.exp(-dt * 12);
    for (const name of BONES) {
      const bone = vrm.humanoid.getNormalizedBoneNode(name);
      if (!bone) continue;
      const cur = (current[name] ||= [...bones[name]]);
      for (let i = 0; i < 3; i++) cur[i] += (bones[name][i] - cur[i]) * k;
      bone.rotation.set(cur[0], cur[1], cur[2]);
    }
    vrm.scene.position.y += (bodyY - vrm.scene.position.y) * k;

    // 表情
    const em = vrm.expressionManager;
    for (const e of MOOD_EXPRESSIONS) em.setValue(e, e === act.mood ? moodW : 0);

    // 瞬き(笑顔などが強いときは控えめに)
    if (blinkT < 0 && t > nextBlink) blinkT = 0;
    let blink = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      blink = blinkT < 0.08 ? blinkT / 0.08 : Math.max(0, 1 - (blinkT - 0.08) / 0.1);
      if (blinkT > 0.18) { blinkT = -1; nextBlink = t + 2 + Math.random() * 3; }
    }
    em.setValue('blink', blink * (1 - moodW * 0.6));

    // 口パク(表情が強いときは口の動きを少し弱める)
    for (const e of MOUTH_EXPRESSIONS) em.setValue(e, 0);
    if (speech) {
      const m = mouthAt(speech.timeline, t - speech.startTime);
      if (m) em.setValue(m.expression, m.weight * 0.8 * (1 - moodW * 0.3));
    }
    vrm.update(dt);
  }
  renderer.render(scene, camera);
}
animate();

// デバッグ用: 開発者ツールから今の状態を見られるようにする
window.__vrmChat = { get vrm() { return vrm; }, get speech() { return speech; }, act, setMood, setGesture };

// ---------- しゃべる ----------
let audioCtx = null;

async function speak(text) {
  const r = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (r.ok) {
    const { query, wav } = await r.json();
    return playWav(wav, timelineFromAudioQuery(query));
  }
  return speakWithBrowser(text);
}

async function playWav(base64, timeline) {
  audioCtx ||= new AudioContext();
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const buffer = await audioCtx.decodeAudioData(bytes.buffer);
  const src = audioCtx.createBufferSource();
  src.buffer = buffer;
  src.connect(audioCtx.destination);
  return new Promise((resolve) => {
    src.onended = () => { speech = null; resolve(); };
    speech = { timeline, startTime: clock.elapsedTime };
    src.start();
  });
}

// VOICEVOX が無いとき: ブラウザの読み上げ。口パクは文字数からの目安。
function speakWithBrowser(text) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const ja = speechSynthesis.getVoices().find((v) => v.lang.startsWith('ja'));
    if (ja) u.voice = ja;
    const timeline = timelineFromText(text);
    u.onstart = () => { speech = { timeline, startTime: clock.elapsedTime }; };
    u.onend = u.onerror = () => { speech = null; resolve(); };
    speechSynthesis.speak(u);
  });
}

// ---------- 会話 ----------
const history = [];
const logEl = document.getElementById('log');
const form = document.getElementById('form');
const input = document.getElementById('input');
const sendBtn = document.getElementById('send');

function setStatus(s) { document.getElementById('status').textContent = s; }
function addMsg(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  logEl.appendChild(div);
  logEl.scrollTop = logEl.scrollHeight;
}

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  sendBtn.disabled = true;
  addMsg('user', text);
  history.push({ role: 'user', content: text });
  setStatus('考え中…');
  act.thinking = true;
  try {
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: history }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    // 履歴にはタグ付きで残す(LLM が次もタグを付けやすくなる)
    history.push({ role: 'assistant', content: `[${data.emotion || 'neutral'}]${data.reply}` });
    addMsg('assistant', data.reply);
    act.thinking = false;
    setMood(data.emotion || 'neutral');
    setGesture(gestureFor(data.reply));
    setStatus('しゃべっています…');
    await speak(data.reply);
    act.quietFrom = clock.elapsedTime; // しゃべり終わってから数秒は表情を保つ
    setStatus('準備OK。');
  } catch (e) {
    history.pop();
    addMsg('error', String(e.message || e));
    setStatus('エラーが出ました。');
  } finally {
    act.thinking = false;
    sendBtn.disabled = false;
    input.focus();
  }
});
