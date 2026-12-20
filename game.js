
// =====================================
// PIXEL ADVENTURE
// Original 2D platform runner game
// =====================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

ctx.imageSmoothingEnabled = false;

// ゲーム設定
const GROUND = 430;
const GRAVITY = 0.75;
const JUMP_POWER = -16;

// ゲーム状態
let state = "title";
let frame = 0;
let score = 0;
let coins = 0;
let best = Number(localStorage.getItem("pixelBest") || 0);
let speed = 5;
let distance = 0;
let spawnTimer = 0;
let audio = null;

// プレイヤー
const player = {
  x: 150,
  y: GROUND - 58,
  w: 42,
  h: 58,
  vy: 0,
  onGround: true,
  animation: 0
};

// オブジェクト
let obstacles = [];
let coinItems = [];
let particles = [];
let clouds = [];

// 雲を初期生成
for (let i = 0; i < 8; i++) {
  clouds.push({
    x: Math.random() * W,
    y: 40 + Math.random() * 170,
    size: 25 + Math.random() * 25
  });
}

// 音声
function playSound(frequency, duration = 0.1) {
  try {
    audio ??= new (
      window.AudioContext || window.webkitAudioContext
    )();

    if (audio.state === "suspended") audio.resume();

    const oscillator = audio.createOscillator();
    const gain = audio.createGain();

    oscillator.type = "square";
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.08, audio.currentTime);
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

// ゲーム開始
function startGame() {
  state = "playing";
  frame = 0;
  score = 0;
  coins = 0;
  distance = 0;
  speed = 5;
  spawnTimer = 70;

  obstacles = [];
  coinItems = [];
  particles = [];

  player.y = GROUND - player.h;
  player.vy = 0;
  player.onGround = true;
  player.animation = 0;
}

// ジャンプ
function jump() {
  if (state === "title" || state === "gameover") {
    startGame();
    return;
  }

  if (state === "playing" && player.onGround) {
    player.vy = JUMP_POWER;
    player.onGround = false;
    playSound(350, 0.12);
  }
}

// キーボード操作
document.addEventListener("keydown", e => {
  if (e.code === "Space") {
    e.preventDefault();

    if (!e.repeat) jump();
  }
});

// スクロール対策
window.addEventListener("blur", () => {
  if (state === "playing") state = "paused";
});

// 復帰時は一時停止
window.addEventListener("focus", () => {
  if (state === "paused") state = "playing";
});

// パーティクル
function createParticles(x, y, color, amount = 8) {
  for (let i = 0; i < amount; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.5) * 7,
      life: 25,
      color
    });
  }
}

// 障害物生成
function spawnObstacle() {
  const type = Math.random() < 0.65 ? "rock" : "enemy";

  obstacles.push({
    x: W + 20,
    y: GROUND - (type === "enemy" ? 42 : 35),
    w: type === "enemy" ? 40 : 38,
    h: type === "enemy" ? 42 : 35,
    type
  });

  // コインの配置
  if (Math.random() < 0.75) {
    const count = 3 + Math.floor(Math.random() * 3);

    for (let i = 0; i < count; i++) {
      coinItems.push({
        x: W + 80 + i * 38,
        y: GROUND - 100 - Math.sin(i / 4 * Math.PI) * 25,
        r: 12,
        collected: false
      });
    }
  }
}

// 衝突判定
function collision(a, b) {
  const margin = 5;

  return (
    a.x + margin < b.x + b.w &&
    a.x + a.w - margin > b.x &&
    a.y + margin < b.y + b.h &&
    a.y + a.h - margin > b.y
  );
}

// ゲームオーバー
function endGame() {
  state = "gameover";
  playSound(100, 0.4);

  if (score > best) {
    best = score;
    localStorage.setItem("pixelBest", best);
  }

  createParticles(
    player.x + player.w / 2,
    player.y + player.h / 2,
    "#ffcc33",
    20
  );
}

// プレイヤー描画
function drawPlayer() {
  const x = Math.floor(player.x);
  const y = Math.floor(player.y);

  const running = player.onGround
    ? Math.sin(player.animation * 0.25) * 5
    : 0;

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

// 背景
function drawBackground() {
  // 空
  ctx.fillStyle = "#79d6f5";
  ctx.fillRect(0, 0, W, H);

  // 太陽
  ctx.fillStyle = "#ffe66a";
  ctx.fillRect(770, 55, 65, 65);

  // 雲
  ctx.fillStyle = "#fff";

  clouds.forEach(c => {
    ctx.fillRect(c.x, c.y, c.size * 2, c.size / 2);
    ctx.fillRect(c.x + 12, c.y - 12, c.size, c.size / 2);
    ctx.fillRect(c.x + 30, c.y - 7, c.size, c.size / 2);
  });

  // 山
  ctx.fillStyle = "#75bd75";

  for (let i = -1; i < 5; i++) {
    const x = i * 260 - (distance * 0.2) % 260;

    ctx.beginPath();
    ctx.moveTo(x, GROUND);
    ctx.lineTo(x + 130, 230);
    ctx.lineTo(x + 260, GROUND);
    ctx.fill();
  }

  // 地面
  ctx.fillStyle = "#8c4d2d";
  ctx.fillRect(0, GROUND, W, H - GROUND);

  // 草
  ctx.fillStyle = "#45b947";
  ctx.fillRect(0, GROUND, W, 14);

  ctx.fillStyle = "#a3e65a";

  for (let i = 0; i < 40; i++) {
    const x = (i * 35 - distance) % W;
    ctx.fillRect((x + W) % W, GROUND + 15, 15, 5);
  }
}

// 障害物描画
function drawObstacle(o) {
  if (o.type === "rock") {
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

    ctx.fillStyle = "#fff";
    ctx.fillRect(o.x + 10, o.y + 15, 8, 10);
    ctx.fillRect(o.x + 24, o.y + 15, 8, 10);

    ctx.fillStyle = "#222";
    ctx.fillRect(o.x + 14, o.y + 19, 3, 5);
    ctx.fillRect(o.x + 27, o.y + 19, 3, 5);

    ctx.fillStyle = "#fff";
    ctx.fillRect(o.x + 5, o.y + 38, 12, 4);
    ctx.fillRect(o.x + 24, o.y + 38, 12, 4);
  }
}

// コイン描画
function drawCoin(c) {
  ctx.fillStyle = "#ffb900";
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff27a";
  ctx.fillRect(c.x - 3, c.y - 8, 4, 7);
}

// UI
function drawUI() {
  ctx.fillStyle = "#fff";
  ctx.font = "bold 22px monospace";
  ctx.shadowColor = "#222";
  ctx.shadowBlur = 4;

  ctx.fillText("SCORE: " + score, 25, 40);
  ctx.fillText("COINS: " + coins, 25, 72);
  ctx.fillText("BEST: " + best, 25, 104);

  ctx.textAlign = "right";
  ctx.fillText("SPEED: " + speed.toFixed(1), W - 25, 40);
  ctx.textAlign = "left";

  ctx.shadowBlur = 0;
}

// タイトル画面
function drawTitle() {
  drawBackground();

  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.font = "bold 54px monospace";
  ctx.shadowColor = "#333";
  ctx.shadowBlur = 6;
  ctx.fillText("PIXEL ADVENTURE", W / 2, 190);

  ctx.font = "bold 22px monospace";
  ctx.fillText("SPACE TO START", W / 2, 270);

  ctx.font = "17px monospace";
  ctx.fillText("JUMP OVER OBSTACLES!", W / 2, 320);

  ctx.shadowBlur = 0;
  ctx.textAlign = "left";

  drawPlayer();
}

// ゲームオーバー画面
function drawGameOver() {
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffdf43";
  ctx.font = "bold 52px monospace";
  ctx.fillText("GAME OVER", W / 2, 200);

  ctx.fillStyle = "#fff";
  ctx.font = "24px monospace";
  ctx.fillText("SCORE: " + score, W / 2, 260);
  ctx.fillText("COINS: " + coins, W / 2, 300);

  ctx.fillStyle = "#a9eaff";
  ctx.font = "20px monospace";
  ctx.fillText("SPACE TO RESTART", W / 2, 370);

  ctx.textAlign = "left";
}

// メイン更新処理
function update() {
  if (state !== "playing") return;

  frame++;

  // スコア
  distance += speed;
  score = Math.floor(distance / 100) + coins * 100;

  // 難易度上昇
  speed = Math.min(11, 5 + Math.floor(frame / 600) * 0.5);

  // プレイヤー物理演算
  player.vy += GRAVITY;
  player.y += player.vy;
  player.animation++;

  if (player.y + player.h >= GROUND) {
    player.y = GROUND - player.h;
    player.vy = 0;
    player.onGround = true;
  }

  // 雲の移動
  clouds.forEach(c => {
    c.x -= speed * 0.15;

    if (c.x < -100) {
      c.x = W + 50;
    }
  });

  // 障害物生成
  spawnTimer--;

  if (spawnTimer <= 0) {
    spawnObstacle();
    spawnTimer = Math.max(
      55,
      100 - Math.floor(frame / 600) * 5
    ) + Math.random() * 45;
  }

  // 障害物移動・判定
  obstacles.forEach(o => {
    o.x -= speed;

    if (collision(player, o)) {
      endGame();
    }
  });

  obstacles = obstacles.filter(o => o.x + o.w > -10);

  // コイン移動・取得
  coinItems.forEach(c => {
    c.x -= speed;

    if (!c.collected) {
      const dx = player.x + player.w / 2 - c.x;
      const dy = player.y + player.h / 2 - c.y;

      if (Math.sqrt(dx * dx + dy * dy) < 32) {
        c.collected = true;
        coins++;
        playSound(750, 0.1);
        createParticles(c.x, c.y, "#ffdb38", 6);
      }
    }
  });

  coinItems = coinItems.filter(
    c => c.x > -30 && !c.collected
  );

  // パーティクル
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
  });

  particles = particles.filter(p => p.life > 0);
}

// 描画処理
function draw() {
  drawBackground();

  if (state === "title") {
    drawTitle();
    return;
  }

  coinItems.forEach(drawCoin);
  obstacles.forEach(drawObstacle);

  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });

  drawPlayer();
  drawUI();

  if (state === "gameover") {
    drawGameOver();
  }

  if (state === "paused") {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 35px monospace";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", W / 2, H / 2);
    ctx.textAlign = "left";
  }
}

// ゲームループ
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

gameLoop();


// =========================
// スマホタッチ操作
// =========================

// ゲーム画面を取得
const gameArea = document.getElementById("gameCanvas");

// タッチ操作
gameArea.addEventListener("pointerdown", function(e) {

  // ブラウザの標準動作を防止
  e.preventDefault();

  // 既存のジャンプ関数を使用
  jump();

});

// タッチ時のスクロールを防止
gameArea.addEventListener("touchmove", function(e) {
  e.preventDefault();
}, { passive: false });

// 難易度上昇（経過時間で管理）
const elapsedSeconds =
  (performance.now() - gameStartTime) / 1000;

speed = Math.min(
  11,
  5 + Math.floor(elapsedSeconds / 5) * 0.5
);


