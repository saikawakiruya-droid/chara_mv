import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { timelineFromAudioQuery, timelineFromText, mouthAt, MOUTH_EXPRESSIONS } from './lib/lipsync.js';

const MODEL_URL = new URLSearchParams(location.search).get('model') || 'models/VRM1_Constraint_Twist_Sample.vrm';

// ---------- 3D の表示 ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeef1f6);
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 20);
camera.position.set(0, 1.35, 1.6);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.3, 0);
controls.update();

const light = new THREE.DirectionalLight(0xffffff, Math.PI);
light.position.set(1, 1, 1).normalize();
scene.add(light, new THREE.AmbientLight(0xffffff, 0.6));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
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
    setStatus('準備OK。話しかけてください。');
  },
  undefined,
  (err) => setStatus(`モデルを読み込めませんでした: ${err.message || err}`),
);

// ---------- 待機中の動き(腕を下ろす・呼吸・瞬き)と口パク ----------
let speech = null; // { timeline, startTime(秒, clock 基準) }
let nextBlink = 2;
let blinkT = -1;
const clock = new THREE.Clock();

function setBone(name, x, y, z) {
  const bone = vrm.humanoid.getNormalizedBoneNode(name);
  if (bone) bone.rotation.set(x, y, z);
}

function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  if (vrm) {
    const breath = Math.sin(t * 1.6) * 0.02;
    setBone('leftUpperArm', 0, 0, -1.2 + breath);
    setBone('rightUpperArm', 0, 0, 1.2 - breath);
    setBone('leftLowerArm', 0, 0, -0.15);
    setBone('rightLowerArm', 0, 0, 0.15);
    setBone('spine', breath * 0.5, 0, 0);
    setBone('head', Math.sin(t * 0.7) * 0.03, Math.sin(t * 0.5) * 0.06, 0);

    // 瞬き
    const em = vrm.expressionManager;
    if (blinkT < 0 && t > nextBlink) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      const v = blinkT < 0.08 ? blinkT / 0.08 : Math.max(0, 1 - (blinkT - 0.08) / 0.1);
      em.setValue('blink', v);
      if (blinkT > 0.18) { blinkT = -1; nextBlink = t + 2 + Math.random() * 3; }
    }

    // 口パク
    for (const e of MOUTH_EXPRESSIONS) em.setValue(e, 0);
    if (speech) {
      const m = mouthAt(speech.timeline, t - speech.startTime);
      if (m) em.setValue(m.expression, m.weight * 0.8);
    }
    vrm.update(dt);
  }
  renderer.render(scene, camera);
}
animate();

// デバッグ用: 開発者ツールから今の状態を見られるようにする
window.__vrmChat = { get vrm() { return vrm; }, get speech() { return speech; } };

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
  try {
    const r = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: history }),
    });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || `HTTP ${r.status}`);
    history.push({ role: 'assistant', content: data.reply });
    addMsg('assistant', data.reply);
    setStatus('しゃべっています…');
    await speak(data.reply);
    setStatus('準備OK。');
  } catch (e) {
    history.pop();
    addMsg('error', String(e.message || e));
    setStatus('エラーが出ました。');
  } finally {
    sendBtn.disabled = false;
    input.focus();
  }
});
