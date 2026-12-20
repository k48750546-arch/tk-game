
// ==========================================
// PIXEL ADVENTURE - COMPLETE EDITION
// PC / Smartphone Compatible
// 日本語コメント付き
// ==========================================

// HTML内のcanvas要素を取得します。ゲーム画面の描画はこのcanvas上で行います。
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// ゲーム内部の描画サイズ
const W = 960;
const H = 540;
const GROUND = 430;

// ピクセルアートの輪郭をぼかさずに描画します。
ctx.imageSmoothingEnabled = false;

// ---------- GAME SETTINGS ----------
// 重力・ジャンプ力・ランキング保存先など、ゲーム全体で使う基本設定です。

const GRAVITY = 0.75;
const JUMP_POWER = -16;
const RANKING_KEY = "pixelAdventureRanking";

// ゲームの状態を管理します。
// title：タイトル画面 / playing：プレイ中 / gameover：ゲーム終了
let state = "title";
let frame = 0;
let score = 0;
let coins = 0;
let best = 0;
let distance = 0;
let speed = 5;
let baseSpeed = 5;
let gameStartTime = 0;
let lastTime = 0;
let stage = 0;
let stageMessageTimer = 0;
let spawnTimer = 0;
let audio = null;
let resultSaved = false;

// パワーアップの残り時間を管理します。
let invincibleTimer = 0;
let boostTimer = 0;

// ---------- STAGES ----------
// ステージごとの背景色や地面・障害物の色を定義します。
// 走行距離に応じて草原→地下→城の順に切り替わります。

const stages = [
  {
    name: "WORLD 1 - GRASSLAND",
    background: "#79d6f5",
    ground: "#8c4d2d",
    grass: "#45b947",
    mountain: "#75bd75",
    obstacle: ["rock", "enemy"]
  },
  {
    name: "WORLD 2 - UNDERGROUND",
    background: "#252344",
    ground: "#50416d",
    grass: "#9775b9",
    mountain: "#41345e",
    obstacle: ["rock", "enemy"]
  },
  {
    name: "WORLD 3 - CASTLE",
    background: "#5c2945",
    ground: "#493044",
    grass: "#b84d50",
    mountain: "#763b58",
    obstacle: ["rock", "enemy"]
  }
];

// ---------- PLAYER ----------
// プレイヤーの位置・大きさ・ジャンプ速度・走行アニメーションを管理します。

const player = {
  x: 150,
  y: GROUND - 58,
  w: 42,
  h: 58,
  vy: 0,
  onGround: true,
  animation: 0
};

// ゲーム中に登場するオブジェクトを格納する配列です。
let obstacles = [];
let coinItems = [];
let powerItems = [];
let particles = [];
let clouds = [];

// ---------- RANKING ----------
// ランキングはブラウザのlocalStorageに保存します。
// 同じ端末・ブラウザであれば記録を引き継げます。

// 保存済みランキングを読み込みます。
// 保存データがない場合や読み込みに失敗した場合は空配列を返します。
function getRanking() {
  try {
    return JSON.parse(localStorage.getItem(RANKING_KEY)) || [];
  } catch {
    return [];
  }
}

// 今回のスコアをランキングに追加し、上位5件だけ保存します。
function saveRanking() {
  if (resultSaved) return;
  resultSaved = true;

  const ranking = getRanking();

  ranking.push({
    score,
    coins,
    stage: stage + 1,
    date: new Date().toLocaleDateString("ja-JP")
  });

  // スコアの高い順に並べ替えます。
  ranking.sort((a, b) => b.score - a.score);

  // 上位5件をブラウザに保存します。
  localStorage.setItem(
    RANKING_KEY,
    JSON.stringify(ranking.slice(0, 5))
  );

  best = Math.max(best, score);
}

// タイトル画面にランキング上位5件を描画します。
function drawRanking() {
  const ranking = getRanking();

  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "bold 23px monospace";
  ctx.fillText("TOP 5 RANKING", W / 2, 365);

  ctx.font = "17px monospace";

  if (ranking.length === 0) {
    ctx.fillText("NO RECORD YET", W / 2, 400);
  } else {
    ranking.forEach((item, i) => {
      ctx.fillText(
        `${i + 1}. ${item.score} PTS`,
        W / 2,
        400 + i * 25
      );
    });
  }

  ctx.textAlign = "left";
}

// ---------- SOUND ----------
// Web Audio APIで簡単な電子音を作ります。
// 外部の音声ファイルは必要ありません。

// 指定した周波数と長さで効果音を再生します。
function playSound(frequency, duration = 0.1) {
  try {
    audio ??= new (
      window.AudioContext || window.webkitAudioContext
    )();

    // 停止中の音声コンテキストを再開します。
    if (audio.state === "suspended") audio.resume();

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = "square";
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.07, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audio.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audio.destination);

    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  } catch (e) {}
}

// ---------- START GAME ----------
// 新しいゲームを開始し、スコアやプレイヤーの状態を初期化します。

function startGame() {
  state = "playing";

  frame = 0;
  score = 0;
  coins = 0;
  distance = 0;
  speed = 5;
  baseSpeed = 5;
  stage = 0;

  // ゲーム開始時刻を記録します。
  gameStartTime = performance.now();

  spawnTimer = 75;
  stageMessageTimer = 150;

  // パワーアップ効果をリセットします。
  invincibleTimer = 0;
  boostTimer = 0;
  resultSaved = false;

  // 以前のゲームで残ったオブジェクトを削除します。
  obstacles = [];
  coinItems = [];
  powerItems = [];
  particles = [];

  // プレイヤーを初期位置に戻します。
  player.y = GROUND - player.h;
  player.vy = 0;
  player.onGround = true;
  player.animation = 0;

  // 背景に表示する雲をランダムに配置します。
  clouds = Array.from({ length: 8 }, () => ({
    x: Math.random() * W,
    y: 40 + Math.random() * 170,
    size: 25 + Math.random() * 25
  }));
}

// ---------- INPUT ----------
// PCのスペースキー、スマホのタップ、ジャンプボタンを受け付けます。

// タイトル画面ではゲーム開始、プレイ中はジャンプします。
function jump() {
  if (state === "title" || state === "gameover") {
    startGame();
    return;
  }

  // 地面にいるときだけジャンプできるようにします。
  if (state === "playing" && player.onGround) {
    player.vy = JUMP_POWER;
    player.onGround = false;
    playSound(350, 0.12);
  }
}

// PCのスペースキーでジャンプします。
document.addEventListener("keydown", e => {
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) jump();
  }
});

// スマートフォンの画面タップでジャンプします。
canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  jump();
});

// HTMLにjumpButtonがある場合は、そのボタンでも操作できます。
const jumpButton = document.getElementById("jumpButton");

if (jumpButton) {
  jumpButton.addEventListener("pointerdown", e => {
    e.preventDefault();
    e.stopPropagation();
    jump();
  });
}

// ---------- PARTICLES ----------
// コイン取得やアイテム使用時に表示する演出用の粒を生成します。

function createParticles(x, y, color, amount = 8) {
  for (let i = 0; i < amount; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.5) * 7,
      life: 30,
      color
    });
  }
}

// ---------- SPAWN OBJECTS ----------
// 障害物・コイン・パワーアップアイテムをランダムに出現させます。

function spawnObstacle() {
  // 岩または敵をランダムに選びます。
  const type = Math.random() < 0.65 ? "rock" : "enemy";

  obstacles.push({
    x: W + 30,
    y: GROUND - (type === "enemy" ? 42 : 35),
    w: type === "enemy" ? 40 : 38,
    h: type === "enemy" ? 42 : 35,
    type
  });

  // 75%の確率でコインを出現させます。
  if (Math.random() < 0.75) {
    const count = 3 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i++) {
      coinItems.push({
        x: W + 90 + i * 38,
        y: GROUND - 100 - Math.sin(i / 4 * Math.PI) * 25,
        collected: false
      });
    }
  }

  // 22%の確率でパワーアップアイテムを出現させます。
  if (Math.random() < 0.22) {
    powerItems.push({
      x: W + 230,
      y: GROUND - 115,
      type: Math.random() < 0.5 ? "star" : "boost",
      collected: false
    });
  }
}

// ---------- COLLISION ----------
// 2つの四角形が重なっているかを判定します。

function collision(a, b) {
  const margin = 5;

  return (
    a.x + margin < b.x + b.w &&
    a.x + a.w - margin > b.x &&
    a.y + margin < b.y + b.h &&
    a.y + a.h - margin > b.y
  );
}

// ---------- GAME OVER ----------
// プレイヤーが障害物にぶつかったときにゲームを終了します。

function endGame() {
  if (state !== "playing") return;

  state = "gameover";
  playSound(100, 0.4);

  // 最終スコアをランキングに保存します。
  saveRanking();

  // ゲーム終了時のエフェクトを生成します。
  createParticles(
    player.x + player.w / 2,
    player.y + player.h / 2,
    "#ffcc33",
    20
  );
}

// ---------- PLAYER DRAW ----------
// プレイヤーをピクセル風の四角形で描画します。

function drawPlayer() {
  const x = Math.floor(player.x);
  const y = Math.floor(player.y);

  // 地面にいる間は足を動かして走っているように見せます。
  const running = player.onGround
    ? Math.sin(player.animation * 0.25) * 5
    : 0;

  // 無敵状態のときは黄色と白のオーラを表示します。
  if (invincibleTimer > 0) {
    ctx.fillStyle = frame % 12 < 6
      ? "#ffe44d"
      : "#fff";

    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(x + 21, y + 29, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // スピードアップ中はオレンジ色の残像を表示します。
  if (boostTimer > 0) {
    ctx.fillStyle = "#ff9d35";
    ctx.globalAlpha = 0.5;
    ctx.fillRect(x - 16, y + 15, 12, 5);
    ctx.fillRect(x - 22, y + 28, 16, 5);
    ctx.globalAlpha = 1;
  }

  // 足
  ctx.fillStyle = "#49312a";
  ctx.fillRect(x + 5, y + 43 + Math.max(0, running), 13, 15);
  ctx.fillRect(x + 25, y + 43 + Math.max(0, -running), 13, 15);

  // 靴
  ctx.fillStyle = "#5b3020";
  ctx.fillRect(x + 2, y + 53 + Math.max(0, running), 19, 5);
  ctx.fillRect(x + 23, y + 53 + Math.max(0, -running), 19, 5);

  // 体
  ctx.fillStyle = "#ed4545";
  ctx.fillRect(x + 6, y + 21, 30, 25);

  // オーバーオール
  ctx.fillStyle = "#2874d0";
  ctx.fillRect(x + 9, y + 30, 24, 16);

  // 顔
  ctx.fillStyle = "#ffbd80";
  ctx.fillRect(x + 9, y + 7, 27, 20);

  // 帽子
  ctx.fillStyle = "#e52e36";
  ctx.fillRect(x + 5, y + 3, 32, 9);
  ctx.fillRect(x + 12, y, 23, 8);

  // 目
  ctx.fillStyle = "#222";
  ctx.fillRect(x + 29, y + 14, 3, 5);

  // 鼻
  ctx.fillStyle = "#ed9960";
  ctx.fillRect(x + 33, y + 19, 6, 5);

  // ボタン
  ctx.fillStyle = "#ffdb43";
  ctx.fillRect(x + 14, y + 34, 4, 4);
  ctx.fillRect(x + 27, y + 34, 4, 4);
}

// ---------- BACKGROUND ----------
// 現在のステージに合わせて背景・雲・山・地面を描画します。

function drawBackground() {
  const s = stages[stage];

  // 空や洞窟など、ステージごとの背景色を設定します。
  ctx.fillStyle = s.background;
  ctx.fillRect(0, 0, W, H);

  if (stage === 0) {
    // 草原ステージの太陽
    ctx.fillStyle = "#ffe66a";
    ctx.fillRect(770, 55, 65, 65);
  } else if (stage === 1) {
    // 地下ステージの照明
    ctx.fillStyle = "#ffd86a";
    for (let i = 0; i < 8; i++) {
      ctx.fillRect(80 + i * 125, 90 + Math.sin(frame * 0.03 + i) * 8, 8, 8);
    }
  } else {
    // 城ステージの月
    ctx.fillStyle = "#ffe8bd";
    ctx.beginPath();
    ctx.arc(780, 100, 38, 0, Math.PI * 2);
    ctx.fill();

    // 城の塔を描画します。
    ctx.fillStyle = "#39273c";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(40 + i * 250, 230, 70, 200);
      ctx.fillRect(55 + i * 250, 200, 40, 30);
    }
  }

  // 草原ステージでは雲を表示します。
  if (stage === 0) {
    ctx.fillStyle = "#fff";

    clouds.forEach(c => {
      ctx.fillRect(c.x, c.y, c.size * 2, c.size / 2);
      ctx.fillRect(c.x + 12, c.y - 12, c.size, c.size / 2);
      ctx.fillRect(c.x + 30, c.y - 7, c.size, c.size / 2);
    });
  }

  // 遠くの山を描画します。
  ctx.fillStyle = s.mountain;

  for (let i = -1; i < 5; i++) {
    const x = i * 260 - (distance * 0.2) % 260;

    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x + 130, 230);
    ctx.lineTo(x + 260, GROUND);
    ctx.fill();
  }

  // 地面
  ctx.fillStyle = s.ground;
  ctx.fillRect(0, GROUND, W, H - GROUND);

  // 地面の草や表面
  ctx.fillStyle = s.grass;
  ctx.fillRect(0, GROUND, W, 14);

  // 地面の模様を走行距離に合わせて動かします。
  ctx.fillStyle = "#d6c18a";

  for (let i = 0; i < 40; i++) {
    const x = ((i * 35 - distance) % W + W) % W;
    ctx.fillRect(x, GROUND + 18, 12, 5);
  }
}

// ---------- OBSTACLES ----------
// 障害物の種類に応じて、岩または敵キャラクターを描画します。

function drawObstacle(o) {
  if (o.type === "rock") {
    // 岩
    ctx.fillStyle = "#777";
    ctx.fillRect(o.x + 5, o.y + 10, 28, 25);
    ctx.fillRect(o.x + 12, o.y, 18, 15);

    ctx.fillStyle = "#aaa";
    ctx.fillRect(o.x + 12, o.y + 8, 8, 5);
  } else {
    // 敵キャラクター
    ctx.fillStyle = "#9a452a";
    ctx.fillRect(o.x + 3, o.y + 8, 34, 30);
    ctx.fillRect(o.x + 8, o.y, 24, 12);

    // 白目
    ctx.fillStyle = "#fff";
    ctx.fillRect(o.x + 10, o.y + 15, 8, 10);
    ctx.fillRect(o.x + 24, o.y + 15, 8, 10);

    // 黒目
    ctx.fillStyle = "#222";
    ctx.fillRect(o.x + 14, o.y + 19, 3, 5);
    ctx.fillRect(o.x + 27, o.y + 19, 3, 5);

    // 足
    ctx.fillStyle = "#fff";
    ctx.fillRect(o.x + 5, o.y + 38, 12, 4);
    ctx.fillRect(o.x + 24, o.y + 38, 12, 4);
  }
}

// ---------- COINS ----------
// コインを上下に揺らしながら描画します。

function drawCoin(c) {
  const y = c.y + Math.sin(frame * 0.1 + c.x * 0.02) * 4;

  ctx.fillStyle = "#ffb900";
  ctx.beginPath();
  ctx.ellipse(c.x, y, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // コインの光沢
  ctx.fillStyle = "#fff27a";
  ctx.fillRect(c.x - 3, y - 8, 4, 7);
}

// ---------- POWER-UPS ----------
// スターとスピードアップアイテムを描画します。

function drawPowerItem(p) {
  // アイテムを上下に揺らします。
  const y = p.y + Math.sin(frame * 0.08) * 6;

  if (p.type === "star") {
    // 無敵スター
    ctx.fillStyle = "#ffe32e";

    ctx.beginPath();

    // 10個の頂点を使って星形を描きます。
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 17 : 8;
      const a = -Math.PI / 2 + i * Math.PI / 5;

      const px = p.x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;

      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }

    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    // スピードアップアイテム
    ctx.fillStyle = "#ff8c24";
    ctx.fillRect(p.x - 13, y - 13, 26, 26);

    ctx.fillStyle = "#fff";
    ctx.font = "bold 17px monospace";
    ctx.textAlign = "center";
    ctx.fillText("S", p.x, y + 6);
    ctx.textAlign = "left";
  }
}

// ---------- UI ----------
// スコア・コイン数・最高記録・速度・ステージ名を画面に表示します。

function drawUI() {
  ctx.fillStyle = "#fff";
  ctx.font = "bold 21px monospace";
  ctx.shadowColor = "#222";
  ctx.shadowBlur = 4;

  // 左上の情報
  ctx.fillText("SCORE: " + score, 22, 38);
  ctx.fillText("COINS: " + coins, 22, 68);
  ctx.fillText("BEST: " + best, 22, 98);

  // 右上の情報
  ctx.textAlign = "right";
  ctx.fillText("SPEED: " + speed.toFixed(1), W - 22, 38);
  ctx.fillText(stages[stage].name, W - 22, 68);

  ctx.textAlign = "left";
  ctx.shadowBlur = 0;

  // 無敵効果の残り時間
  if (invincibleTimer > 0) {
    ctx.fillStyle = "#ffe44d";
    ctx.fillText("STAR: " + Math.ceil(invincibleTimer / 60), 22, 128);
  }

  // スピードアップ効果の残り時間
  if (boostTimer > 0) {
    ctx.fillStyle = "#ffad45";
    ctx.fillText("BOOST: " + Math.ceil(boostTimer / 60), 22, 158);
  }
}

// ---------- TITLE SCREEN ----------
// タイトル・操作案内・アイテム案内・ランキングを表示します。

function drawTitle() {
  drawBackground();

  // タイトル文字を上下に動かす演出
  const pulse = Math.sin(frame * 0.06) * 5;

  ctx.textAlign = "center";
  ctx.shadowColor = "#333";
  ctx.shadowBlur = 7;

  ctx.fillStyle = "#ffdf43";
  ctx.font = "bold 54px monospace";
  ctx.fillText("PIXEL ADVENTURE", W / 2, 175 + pulse);

  ctx.fillStyle = "#fff";
  ctx.font = "bold 23px monospace";
  ctx.fillText("THE THREE WORLDS", W / 2, 230);

  // 操作案内を点滅させます。
  ctx.font = "bold 22px monospace";
  if (Math.floor(frame / 35) % 2 === 0) {
    ctx.fillStyle = "#fff";
    ctx.fillText("SPACE / TAP TO START", W / 2, 305);
  }

  ctx.font = "16px monospace";
  ctx.fillText("COLLECT COINS & POWER-UPS!", W / 2, 345);

  ctx.shadowBlur = 0;
  ctx.textAlign = "left";

  // プレイヤーとランキングを表示します。
  drawPlayer();
  drawRanking();
}

// ---------- STAGE MESSAGE ----------
// ステージが切り替わった直後に、現在のWORLD名を表示します。

function drawStageMessage() {
  if (stageMessageTimer <= 0) return;

  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillRect(220, 185, 520, 75);

  ctx.fillStyle = "#ffdf43";
  ctx.font = "bold 30px monospace";
  ctx.textAlign = "center";
  ctx.fillText(stages[stage].name, W / 2, 232);
  ctx.textAlign = "left";
}

// ---------- RESULT SCREEN ----------
// ゲーム終了時に最終スコアや到達ステージを表示します。

function drawGameOver() {
  // 背景を暗くして結果画面を見やすくします。
  ctx.fillStyle = "rgba(0,0,0,0.78)";
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";

  ctx.fillStyle = "#ffdf43";
  ctx.font = "bold 50px monospace";
  ctx.fillText("GAME OVER", W / 2, 115);

  ctx.fillStyle = "#fff";
  ctx.font = "bold 25px monospace";
  ctx.fillText("FINAL SCORE: " + score, W / 2, 185);

  ctx.font = "21px monospace";
  ctx.fillText("COINS: " + coins, W / 2, 225);
  ctx.fillText("REACHED: WORLD " + (stage + 1), W / 2, 265);
  ctx.fillText("BEST: " + best, W / 2, 305);

  ctx.fillStyle = "#a9eaff";
  ctx.font = "bold 20px monospace";
  ctx.fillText("SPACE / TAP TO RETRY", W / 2, 340);

  ctx.textAlign = "left";
}

// ---------- UPDATE ----------
// 毎フレーム呼び出される更新処理です。
// 物理演算・速度・出現・取得・衝突などを管理します。

function update(delta) {
  // プレイ中以外はゲーム内の動きを更新しません。
  if (state !== "playing") return;

  // 端末ごとのフレームレート差を補正します。
  const dt = Math.min(delta / 16.667, 2);

  frame += dt;

  // ゲーム開始からの経過時間を秒単位で取得します。
  const elapsed = (performance.now() - gameStartTime) / 1000;

  // 5秒経過するごとに基本速度を0.5ずつ上げ、最大11にします。
  baseSpeed = Math.min(11, 5 + Math.floor(elapsed / 5) * 0.5);

  // スピードアップ中は基本速度に3を加算します。
  speed = baseSpeed + (boostTimer > 0 ? 3 : 0);

  // 走行距離とスコアを更新します。
  distance += speed * dt;

  // 100距離ごとに1点、コイン1枚につき100点を加算します。
  score = Math.floor(distance / 100) + coins * 100;

  // ---------- STAGE TRANSITIONS ----------
  // 走行距離5000ごとにステージを進めます。

  const nextStage = Math.min(2, Math.floor(distance / 5000));

  if (nextStage !== stage) {
    stage = nextStage;
    stageMessageTimer = 150;
    playSound(600, 0.3);
  }

  if (stageMessageTimer > 0) stageMessageTimer -= dt;

  // ---------- PLAYER PHYSICS ----------
  // 重力で落下速度を増やし、プレイヤーの位置を更新します。

  player.vy += GRAVITY * dt;
  player.y += player.vy * dt;
  player.animation += dt;

  // 地面に到達したら着地状態にします。
  if (player.y + player.h >= GROUND) {
    player.y = GROUND - player.h;
    player.vy = 0;
    player.onGround = true;
  }

  // ---------- POWER-UP TIMERS ----------
  // 無敵・スピードアップの残り時間を減らします。

  if (invincibleTimer > 0) invincibleTimer -= dt;
  if (boostTimer > 0) boostTimer -= dt;

  // ---------- CLOUDS ----------
  // 雲を左へ動かし、画面外に出たら右端へ戻します。

  clouds.forEach(c => {
    c.x -= speed * 0.15 * dt;

    if (c.x < -100) c.x = W + 50;
  });

  // ---------- OBSTACLE SPAWNING ----------
  // タイマーが0になったら障害物を生成します。
  // 経過時間に応じて出現間隔も短くなります。

  spawnTimer -= dt;

  if (spawnTimer <= 0) {
    spawnObstacle();

    spawnTimer = Math.max(55, 100 - Math.floor(elapsed / 10) * 5)
      + Math.random() * 45;
  }

  // ---------- OBSTACLES ----------
  // 障害物を左へ移動させ、プレイヤーとの衝突を判定します。

  obstacles.forEach(o => {
    o.x -= speed * dt;

    if (collision(player, o) && invincibleTimer <= 0) {
      // 無敵でなければゲームオーバーにします。
      endGame();
    } else if (collision(player, o) && invincibleTimer > 0) {
      // 無敵中なら障害物を破壊します。
      o.x = -100;
      createParticles(o.x, o.y, "#ffe44d", 8);
    }
  });

  // 画面外に出た障害物を削除します。
  obstacles = obstacles.filter(o => o.x + o.w > -10);

  // ---------- COINS ----------
  // コインを移動させ、プレイヤーとの距離で取得を判定します。

  coinItems.forEach(c => {
    c.x -= speed * dt;

    const dx = player.x + player.w / 2 - c.x;
    const dy = player.y + player.h / 2 - c.y;

    if (!c.collected && Math.sqrt(dx * dx + dy * dy) < 32) {
      c.collected = true;
      coins++;

      playSound(750, 0.1);
      createParticles(c.x, c.y, "#ffdb38", 6);
    }
  });

  // 取得済み、または画面外に出たコインを削除します。
  coinItems = coinItems.filter(c => c.x > -30 && !c.collected);

  // ---------- POWER-UPS ----------
  // アイテムを移動させ、取得した種類に応じて効果を発動します。

  powerItems.forEach(p => {
    p.x -= speed * dt;

    const dx = player.x + player.w / 2 - p.x;
    const dy = player.y + player.h / 2 - p.y;

    if (!p.collected && Math.sqrt(dx * dx + dy * dy) < 38) {
      p.collected = true;

      if (p.type === "star") {
        // スター取得後、約10秒間（60FPS換算）無敵になります。
        invincibleTimer = 600;

        playSound(950, 0.3);
        createParticles(p.x, p.y, "#ffe44d", 20);
      } else {
        // スピードアップ取得後、約8秒間移動速度に3を加算します。
        boostTimer = 480;

        playSound(500, 0.3);
        createParticles(p.x, p.y, "#ff8c24", 20);
      }
    }
  });

  // 取得済み、または画面外に出たアイテムを削除します。
  powerItems = powerItems.filter(p => p.x > -50 && !p.collected);

  // ---------- PARTICLES ----------
  // パーティクルを移動させ、寿命が尽きたものを削除します。

  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });

  particles = particles.filter(p => p.life > 0);
}

// ---------- DRAW ----------
// 現在のゲーム状態に応じて画面全体を描画します。

function draw() {
  drawBackground();

  // タイトル画面の場合はタイトル専用の描画を行います。
  if (state === "title") {
    drawTitle();
    return;
  }

  // コイン・アイテム・障害物を描画します。
  coinItems.forEach(drawCoin);
  powerItems.forEach(drawPowerItem);
  obstacles.forEach(drawObstacle);

  // パーティクルを描画します。
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });

  // プレイヤー・UI・ステージ表示を描画します。
  drawPlayer();
  drawUI();
  drawStageMessage();

  // ゲームオーバーの場合は結果画面を重ねて表示します。
  if (state === "gameover") {
    drawGameOver();
  }
}

// ---------- MAIN LOOP ----------
// requestAnimationFrameで繰り返し実行するゲーム全体のメインループです。

function gameLoop(timestamp) {
  // 初回フレームでは前回時刻を現在時刻に設定します。
  if (!lastTime) lastTime = timestamp;

  // 前回のフレームからの経過時間を計算します。
  const delta = Math.min(timestamp - lastTime, 50);
  lastTime = timestamp;

  // タイトル画面では演出用のフレーム数だけを進めます。
  if (state === "title") {
    frame++;
  }

  // ゲーム状態を更新してから画面を描画します。
  update(delta);
  draw();

  // 次のフレームを予約してゲームを継続します。
  requestAnimationFrame(gameLoop);
}

// 保存されているランキングの1位を最高記録として読み込みます。
best = getRanking()[0]?.score || 0;

// ゲームループを開始します。
requestAnimationFrame(gameLoop);
