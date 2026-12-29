
// ==========================================
// PIXEL ADVENTURE - COMPLETE EDITION
// PC / Smartphone Compatible
// ==========================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = 960;
const H = 540;
const GROUND = 430;

ctx.imageSmoothingEnabled = false;

// ---------- GAME SETTINGS ----------

const GRAVITY = 0.75;
const JUMP_POWER = -16;
const RANKING_KEY = "pixelAdventureRanking";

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

// Power-ups
let invincibleTimer = 0;
let boostTimer = 0;

// ---------- STAGES ----------


const stages = [
  {
    name: "WORLD 1 - GRASSLAND",
    background: "#79d6f5",
    ground: "#8c4d2d",
    grass: "#45b947",
    mountain: "#75bd75",
    type: "grassland"
  },
  {
    name: "WORLD 2 - UNDERGROUND",
    background: "#252344",
    ground: "#50416d",
    grass: "#9775b9",
    mountain: "#41345e",
    type: "underground"
  },
  {
    name: "WORLD 3 - CASTLE",
    background: "#5c2945",
    ground: "#493044",
    grass: "#b84d50",
    mountain: "#763b58",
    type: "castle"
  },
  {
    name: "WORLD 4 - DESERT",
    background: "#f4c879",
    ground: "#bd813b",
    grass: "#e8b84f",
    mountain: "#d69a4c",
    type: "desert"
  },
  {
    name: "WORLD 5 - SNOW MOUNTAIN",
    background: "#a9dff5",
    ground: "#7b9fb5",
    grass: "#e9f7ff",
    mountain: "#d5e8f2",
    type: "snow"
  },
  {
    name: "WORLD 6 - VOLCANO",
    background: "#421d29",
    ground: "#38232b",
    grass: "#e34b26",
    mountain: "#792d32",
    type: "volcano"
  },
  {
    name: "WORLD 7 - SKY",
    background: "#62b9f5",
    ground: "#b9dff2",
    grass: "#ffffff",
    mountain: "#e3f4ff",
    type: "sky"
  }
];


// ---------- PLAYER ----------

const player = {
  x: 150,
  y: GROUND - 58,
  w: 42,
  h: 58,
  vy: 0,
  onGround: true,
  animation: 0,
  jumpCount: 0, // 現在のジャンプ回数
  maxJumps: 2,   // 最大2回ジャンプ可能
};

let obstacles = [];
let pits = []; // 地面に開く落とし穴を管理する配列
let coinItems = [];
let powerItems = [];
let particles = [];
let clouds = [];
let stageHazards = []; // ステージ専用障害物

// ---------- BOSS SYSTEM ----------

let boss = null;
let bossProjectiles = [];
let bossDefeatedStage = -1;
let bossWarningTimer = 0;
let bossMessageTimer = 0;

// ボスを出現させる距離
const BOSS_DISTANCE = 4000;

// ボスのHP
const BOSS_MAX_HP = 3;

// ボスを生成する
function spawnBoss() {
  boss = {
    x: W + 100,
    y: 245,
    w: 150,
    h: 110,
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    attackTimer: 90,
    moveTimer: 0,
    defeated: false,
    flashTimer: 0
  };

  bossProjectiles = [];
  bossMessageTimer = 150;

  // ボス戦中は通常障害物を片付ける
  obstacles = [];
  pits = [];
  stageHazards = [];

  playSound(180, 0.5);
}

// ボスの攻撃弾を生成する
function spawnBossProjectile() {
  if (!boss) return;

  bossProjectiles.push({
    x: boss.x + 10,
    y: boss.y + 55,
    w: 24,
    h: 20,
    vx: -7,
    vy: -1,
    life: 180
  });

  playSound(260, 0.12);
}

// ボスを撃破する
function defeatBoss() {
  if (!boss || boss.defeated) return;

  boss.defeated = true;
  bossDefeatedStage = stage;

  // 撃破報酬
  coins += 10;
  score += 1000;

  createParticles(
    boss.x + boss.w / 2,
    boss.y + boss.h / 2,
    "#ffe44d",
    35
  );

  playSound(900, 0.5);

  bossMessageTimer = 180;
  bossProjectiles = [];
}

// ボスの移動・攻撃・当たり判定
function updateBoss(dt) {
  if (!boss) return;

  // 撃破したボスを画面外へ退場させる
  if (boss.defeated) {
    boss.x += 8 * dt;

    if (boss.x > W + 200) {
      boss = null;
    }

    return;
  }

  // ボスが画面内に入る
  if (boss.x > 185) {
    boss.x -= 4 * dt;
  }

  // 攻撃タイマー
  boss.attackTimer -= dt;

  if (boss.attackTimer <= 0 && boss.x <= 185) {
    spawnBossProjectile();
    boss.attackTimer = 100 + Math.random() * 45;
  }

  // ダメージ時の点滅
  if (boss.flashTimer > 0) {
    boss.flashTimer -= dt;
  }

  // ボス本体との接触判定
  if (collision(player, boss)) {
    const playerBottom = player.y + player.h;

    // 上から踏みつけた場合はボスにダメージ
    if (
      player.vy > 0 &&
      playerBottom < boss.y + 35
    ) {
      boss.hp--;
      boss.flashTimer = 12;

      player.y = boss.y - player.h;
      player.vy = -10;
      player.onGround = false;
      player.jumpCount = 1;

      createParticles(
        boss.x + boss.w / 2,
        boss.y + 10,
        "#ffe44d",
        15
      );

      playSound(500, 0.2);

      if (boss.hp <= 0) {
        defeatBoss();
      }

    } else if (invincibleTimer > 0) {
      // スター無敵中はボスにダメージを与える
      boss.hp--;
      boss.flashTimer = 12;

      createParticles(
        boss.x + boss.w / 2,
        boss.y + boss.h / 2,
        "#ffe44d",
        12
      );

      if (boss.hp <= 0) {
        defeatBoss();
      }

    } else {
      endGame();
      return;
    }
  }

  // ボスの攻撃弾を移動させる
  bossProjectiles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    if (collision(player, p)) {
      if (invincibleTimer > 0) {
        p.life = 0;
        createParticles(p.x, p.y, "#ffe44d", 8);
      } else {
        endGame();
      }
    }
  });

  // 画面外に出た攻撃弾を削除
  bossProjectiles = bossProjectiles.filter(
    p => p.life > 0 && p.x + p.w > -20
  );
}

// ボスを描画する
function drawBoss() {
  if (!boss) return;

  ctx.save();

  // ダメージ時の点滅
  if (boss.flashTimer > 0 && frame % 4 < 2) {
    ctx.globalAlpha = 0.35;
  }

  const x = boss.x;
  const y = boss.y;
  const type = stages[stage].type;

  let bodyColor = "#8b3e9b";
  let detailColor = "#e85c65";

  if (type === "grassland") {
    bodyColor = "#348b45";
    detailColor = "#9be34d";
  } else if (type === "underground") {
    bodyColor = "#77708d";
    detailColor = "#b8aeca";
  } else if (type === "castle") {
    bodyColor = "#922d42";
    detailColor = "#ff7a1a";
  } else if (type === "desert") {
    bodyColor = "#bd813b";
    detailColor = "#f5d15b";
  } else if (type === "snow") {
    bodyColor = "#8ac8e8";
    detailColor = "#ffffff";
  } else if (type === "volcano") {
    bodyColor = "#9e3022";
    detailColor = "#ff9d24";
  } else if (type === "sky") {
    bodyColor = "#526bc4";
    detailColor = "#fff36b";
  }

  // 体
  ctx.fillStyle = bodyColor;
  ctx.fillRect(x + 15, y + 25, 120, 80);
  ctx.fillRect(x + 35, y + 8, 80, 30);

  // 角
  ctx.fillStyle = detailColor;
  ctx.fillRect(x + 25, y, 18, 25);
  ctx.fillRect(x + 110, y, 18, 25);

  // 目
  ctx.fillStyle = "#fff";
  ctx.fillRect(x + 42, y + 42, 22, 22);
  ctx.fillRect(x + 95, y + 42, 22, 22);

  ctx.fillStyle = "#222";
  ctx.fillRect(x + 52, y + 48, 8, 12);
  ctx.fillRect(x + 105, y + 48, 8, 12);

  // 弱点
  ctx.fillStyle = "#ffe44d";
  ctx.fillRect(x + 67, y + 76, 20, 18);

  ctx.fillStyle = "#fff";
  ctx.fillRect(x + 73, y + 80, 8, 8);

  ctx.restore();

  // ボスのHP表示
  ctx.fillStyle = "#222";
  ctx.fillRect(W / 2 - 125, 105, 250, 20);

  ctx.fillStyle = "#e53c45";
  ctx.fillRect(
    W / 2 - 122,
    108,
    244 * (boss.hp / boss.maxHp),
    14
  );

  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.strokeRect(W / 2 - 125, 105, 250, 20);

  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "center";
  ctx.fillText("BOSS HP", W / 2, 95);
  ctx.textAlign = "left";
}

// ボスの攻撃弾を描画する
function drawBossProjectiles() {
  bossProjectiles.forEach(p => {
    ctx.fillStyle = "#ff7138";
    ctx.fillRect(p.x, p.y, p.w, p.h);

    ctx.fillStyle = "#ffe44d";
    ctx.fillRect(p.x + 5, p.y + 5, 10, 8);
  });
}

// ---------- RANKING ----------

// 保存されているランキングを取得する
function getRanking() {
  try {
    return JSON.parse(localStorage.getItem(RANKING_KEY)) || [];
  } catch {
    return [];
  }
}

// ゲーム終了時のスコアをランキングに保存する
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

  ranking.sort((a, b) => b.score - a.score);

  localStorage.setItem(
    RANKING_KEY,
    JSON.stringify(ranking.slice(0, 5))
  );

  best = Math.max(best, score);
}

// タイトル画面にランキングを表示する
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

// Web Audio APIで効果音を再生する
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

// ゲーム開始時にスコアやプレイヤーの状態を初期化する
function startGame() {
  state = "playing";

  frame = 0;
  score = 0;
  coins = 0;
  distance = 0;
  speed = 5;
  baseSpeed = 5;
  stage = 0;
  player.jumpCount = 0;

  gameStartTime = performance.now();

  spawnTimer = 75;
  stageMessageTimer = 150;

  invincibleTimer = 0;
  boostTimer = 0;
  resultSaved = false;

  obstacles = [];
  pits = []; // 前回のゲームの落とし穴を消去します。
  coinItems = [];
  powerItems = [];
  particles = [];
  stageHazards = [];

  // ボス情報を初期化
  boss = null;
  bossProjectiles = [];
  bossDefeatedStage = -1;
  bossWarningTimer = 0;
  bossMessageTimer = 0;

  player.y = GROUND - player.h;
  player.vy = 0;
  player.onGround = true;
  player.animation = 0;

  clouds = Array.from({ length: 8 }, () => ({
    x: Math.random() * W,
    y: 40 + Math.random() * 170,
    size: 25 + Math.random() * 25
  }));
}

// ---------- INPUT ----------

// スペースキー・画面タップでジャンプする
function jump() {
  if (state === "title" || state === "gameover") {
    startGame();
    return;
  }

  if (
    state === "playing" &&
    player.jumpCount < player.maxJumps
  ) {
    player.vy = JUMP_POWER;
    player.onGround = false;
    player.jumpCount++;

    playSound(player.jumpCount === 2 ? 550 : 350, 0.12);
  }
}

// PCのスペースキー操作
document.addEventListener("keydown", e => {
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) jump();
  }
});

// Smartphone tap
canvas.addEventListener("pointerdown", e => {
  e.preventDefault();
  jump();
});

// Optional existing jump button
const jumpButton = document.getElementById("jumpButton");

if (jumpButton) {
  jumpButton.addEventListener("pointerdown", e => {
    e.preventDefault();
    e.stopPropagation();
    jump();
  });
}

// ---------- PARTICLES ----------

// アイテム取得や衝突時のエフェクトを生成する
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


// 専用障害物の生成・描画・当たり判定
// ステージ専用障害物を生成する
function spawnStageHazard() {
  const type = stages[stage].type;

  const h = {
    x: W + 40,
    y: GROUND - 48,
    w: 42,
    h: 48,
    type,
    timer: 0,
    active: true,
    vy: 0,
    rotation: 0
  };

  switch (type) {
    case "grassland":
      // 草原：サボテン
      h.w = 38;
      h.h = 58;
      h.y = GROUND - h.h;
      break;

    case "underground":
      // 地下：落下する岩
      h.w = 48;
      h.h = 48;
      h.y = -60;
      h.active = false;
      h.timer = 35;
      break;

    case "castle":
      // 城：炎の柱
      h.w = 48;
      h.h = 72;
      h.y = GROUND - h.h;
      break;

    case "desert":
      // 砂漠：回転するサボテンボール
      h.w = 46;
      h.h = 46;
      h.y = GROUND - h.h;
      break;

    case "snow":
      // 雪山：氷のトゲ
      h.w = 54;
      h.h = 52;
      h.y = GROUND - h.h;
      h.active = false;
      h.timer = 25;
      break;

    case "volcano":
      // 火山：噴き出す溶岩
      h.w = 58;
      h.h = 105;
      h.y = GROUND - h.h;
      h.active = false;
      h.timer = 45;
      break;

    case "sky":
      // 天空：落雷
      h.w = 46;
      h.h = 150;
      h.y = GROUND - h.h;
      h.active = false;
      h.timer = 55;
      break;
  }

  // 他の障害物と重ならない場合だけ生成する
  if (canSpawnAt(h.x, h.w, 180)) {
    stageHazards.push(h);
  }
}

// ステージ専用障害物を描画する
function drawStageHazard(h) {
  if (!h.active) return;

  ctx.save();

  if (h.type === "grassland") {
    // サボテン
    ctx.fillStyle = "#238b45";
    ctx.fillRect(h.x + 13, h.y + 8, 14, 50);
    ctx.fillRect(h.x + 2, h.y + 22, 12, 10);
    ctx.fillRect(h.x + 2, h.y + 13, 7, 17);
    ctx.fillRect(h.x + 26, h.y + 31, 12, 10);
    ctx.fillRect(h.x + 31, h.y + 22, 7, 18);

  } else if (h.type === "underground") {
    // 落下する岩
    ctx.fillStyle = "#77708d";
    ctx.fillRect(h.x + 5, h.y + 12, 38, 30);
    ctx.fillRect(h.x + 13, h.y + 3, 23, 15);

    ctx.fillStyle = "#b8aeca";
    ctx.fillRect(h.x + 12, h.y + 17, 9, 5);

  } else if (h.type === "castle") {
    // 炎の柱
    ctx.fillStyle = "#d72f22";
    ctx.fillRect(h.x + 7, h.y + 25, 34, 47);

    ctx.fillStyle = "#ff7a1a";
    ctx.fillRect(h.x + 13, h.y + 10, 22, 55);

    ctx.fillStyle = "#ffe34d";
    ctx.fillRect(h.x + 19, h.y + 27, 11, 38);

  } else if (h.type === "desert") {
    // 回転するサボテンボール
    ctx.translate(h.x + h.w / 2, h.y + h.h / 2);
    ctx.rotate(h.rotation);

    ctx.fillStyle = "#388b43";
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#d8ff9b";

    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.fillRect(
        Math.cos(a) * 15 - 2,
        Math.sin(a) * 15 - 2,
        5,
        5
      );
    }

  } else if (h.type === "snow") {
    // 氷のトゲ
    ctx.fillStyle = "#9beaff";
    ctx.beginPath();
    ctx.moveTo(h.x, GROUND);
    ctx.lineTo(h.x + h.w / 2, h.y);
    ctx.lineTo(h.x + h.w, GROUND);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.fillRect(h.x + 25, h.y + 12, 5, 22);

  } else if (h.type === "volcano") {
    // 溶岩
    ctx.fillStyle = "#d92b16";
    ctx.fillRect(h.x + 8, h.y + 25, h.w - 16, h.h - 25);

    ctx.fillStyle = "#ff7a1a";
    ctx.fillRect(h.x + 15, h.y + 8, h.w - 30, h.h - 8);

    ctx.fillStyle = "#ffe34d";
    ctx.fillRect(h.x + 23, h.y, 12, h.h - 15);

  } else if (h.type === "sky") {
    // 雷
    ctx.fillStyle = "#fff36b";
    ctx.beginPath();
    ctx.moveTo(h.x + 22, 88);
    ctx.lineTo(h.x + 5, 145);
    ctx.lineTo(h.x + 24, 145);
    ctx.lineTo(h.x + 13, GROUND);
    ctx.lineTo(h.x + 43, 128);
    ctx.lineTo(h.x + 25, 128);
    ctx.lineTo(h.x + 38, 88);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

// ステージ専用障害物の移動と当たり判定
function updateStageHazards(dt) {
  stageHazards.forEach(h => {
    h.x -= speed * dt;

    if (h.type === "underground") {
      h.timer -= dt;

      if (h.timer <= 0 && !h.active) {
        h.active = true;
        h.vy = 2;
      }

      if (h.active) {
        h.vy += 0.45 * dt;
        h.y += h.vy * dt;
      }

      if (h.y > GROUND) {
        h.x = -200;
      }

    } else if (h.type === "snow") {
      h.timer -= dt;

      if (h.timer <= 0) {
        h.active = true;
      }

    } else if (h.type === "volcano") {
      h.timer += dt;

      if (h.timer > 85) {
        h.active = !h.active;
        h.timer = 0;
      }

    } else if (h.type === "sky") {
      h.timer -= dt;

      if (h.timer <= 0) {
        h.active = !h.active;
        h.timer = h.active ? 24 : 55;
      }

    } else if (h.type === "desert") {
      h.rotation += 0.12 * dt;
    }

    // 当たり判定
    if (h.active && collision(player, h)) {
      if (invincibleTimer > 0) {
        h.x = -200;
        createParticles(h.x, h.y, "#ffe44d", 10);
      } else {
        endGame();
      }
    }
  });

  // 画面外に出た障害物を削除
  stageHazards = stageHazards.filter(
    h => h.x + h.w > -20
  );
}

// ---------- SPAWN OBJECTS ----------

// 障害物同士が近すぎないか確認する
function canSpawnAt(x, width, minGap = 180) {

  // 通常の障害物を確認
  for (const o of obstacles) {
    const distance = Math.abs(x - o.x);

    if (distance < width + o.w + minGap) {
      return false;
    }
  }

  // 落とし穴を確認
  for (const p of pits) {
    const distance = Math.abs(x - p.x);

    if (distance < width + p.w + minGap) {
      return false;
    }
  }

  // ステージ専用障害物を確認
  for (const h of stageHazards) {
    const distance = Math.abs(x - h.x);

    if (distance < width + h.w + minGap) {
      return false;
    }
  }

  return true;
}


// 岩・敵・コイン・パワーアップを生成する
function spawnObstacle() {

  // ゲームの経過時間に応じて敵の出現率を上げる
  const elapsed = (performance.now() - gameStartTime) / 1000;
  const enemyRate = Math.min(0.65, 0.35 + elapsed * 0.005);

  // 約16%の確率で落とし穴を生成する
  if (Math.random() < 0.16) {

    const pitWidth = 95 + Math.random() * 35;
    const pitX = W + 30;

    // 他の障害物と重ならない場合だけ生成
    if (canSpawnAt(pitX, pitWidth, 180)) {
      pits.push({
        x: pitX,
        w: pitWidth,
        y: GROUND,
        h: H - GROUND
      });
    }

  } else {

    // 岩または敵を指定した位置に生成する
    function createObstacle(x) {
      const type = Math.random() < enemyRate ? "enemy" : "rock";

      const width = type === "enemy" ? 40 : 38;
      const height = type === "enemy" ? 42 : 35;

      // 他の障害物と重ならない場合だけ生成
      if (!canSpawnAt(x, width, 180)) return;

      obstacles.push({
        x,
        y: GROUND - height,
        w: width,
        h: height,
        type
      });
    }

    // 45%の確率でステージ専用障害物を生成
    if (Math.random() < 0.45) {

      // 専用障害物だけを生成し、通常障害物は生成しない
      spawnStageHazard();

    } else {

      // 1個目の障害物
      const firstX = W + 30;
      createObstacle(firstX);

      // 約35%の確率で2個目を追加
      const secondX = W + 30 + 300 + Math.random() * 50;

      if (Math.random() < 0.35) {
        createObstacle(secondX);
      }

      // 約12%の確率で3個目を追加
      const thirdX = W + 30 + 600 + Math.random() * 50;

      if (Math.random() < 0.12) {
        createObstacle(thirdX);
      }
    }
  }

  // コインを生成する
  if (Math.random() < 0.85) {
    const count = 3 + Math.floor(Math.random() * 4);

    for (let i = 0; i < count; i++) {
      coinItems.push({
        x: W + 90 + i * 38,
        y: GROUND - 100 - Math.sin(i / 4 * Math.PI) * 25,
        collected: false
      });
    }
  }

  // スターまたはブーストアイテムを生成する
  if (Math.random() < 0.25) {
    powerItems.push({
      x: W + 230,
      y: GROUND - 115,
      type: Math.random() < 0.5 ? "star" : "boost",
      collected: false
    });
  }
}


// ---------- COLLISION ----------

// 2つの物体が接触しているか判定する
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

// ゲームオーバー時の処理
function endGame() {
  if (state !== "playing") return;

  state = "gameover";
  playSound(100, 0.4);
  saveRanking();

  createParticles(
    player.x + player.w / 2,
    player.y + player.h / 2,
    "#ffcc33",
    20
  );
}

// ---------- PLAYER DRAW ----------

// プレイヤーのドット絵を描画する
function drawPlayer() {
  const x = Math.floor(player.x);
  const y = Math.floor(player.y);

  const running = player.onGround
    ? Math.sin(player.animation * 0.25) * 5
    : 0;

  // スター取得中の無敵エフェクト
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

  // ブースト中のスピードエフェクト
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

// ステージに応じた背景を描画する

function drawBackground() {
  const s = stages[stage];

  // 空の背景
  ctx.fillStyle = s.background;
  ctx.fillRect(0, 0, W, H);

  // WORLD 1：草原
  if (s.type === "grassland") {
    ctx.fillStyle = "#ffe66a";
    ctx.fillRect(770, 55, 65, 65);

    ctx.fillStyle = "#fff";
    clouds.forEach(c => {
      ctx.fillRect(c.x, c.y, c.size * 2, c.size / 2);
      ctx.fillRect(c.x + 12, c.y - 12, c.size, c.size / 2);
      ctx.fillRect(c.x + 30, c.y - 7, c.size, c.size / 2);
    });
  }

  // WORLD 2：地下
  else if (s.type === "underground") {
    ctx.fillStyle = "#ffd86a";

    for (let i = 0; i < 8; i++) {
      ctx.fillRect(
        80 + i * 125,
        90 + Math.sin(frame * 0.03 + i) * 8,
        8,
        8
      );
    }

    // 天井の岩
    ctx.fillStyle = "#55446f";

    for (let i = 0; i < 8; i++) {
      ctx.fillRect(i * 130, 0, 90, 35);
    }
  }

  // WORLD 3：城
  else if (s.type === "castle") {
    ctx.fillStyle = "#ffe8bd";
    ctx.beginPath();
    ctx.arc(780, 100, 38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#39273c";

    for (let i = 0; i < 4; i++) {
      ctx.fillRect(40 + i * 250, 230, 70, 200);
      ctx.fillRect(55 + i * 250, 200, 40, 30);
    }
  }

  // WORLD 4：砂漠
  else if (s.type === "desert") {
    // 太陽
    ctx.fillStyle = "#fff0a0";
    ctx.beginPath();
    ctx.arc(790, 95, 48, 0, Math.PI * 2);
    ctx.fill();

    // 砂丘
    ctx.fillStyle = "#e4a94e";

    for (let i = 0; i < 4; i++) {
      const x = i * 280 - (distance * 0.15) % 280;

      ctx.beginPath();
      ctx.ellipse(x + 140, 390, 180, 65, 0, Math.PI, 0);
      ctx.fill();
    }

    // サボテン
    ctx.fillStyle = "#39864a";

    for (let i = 0; i < 5; i++) {
      const x = ((i * 230 - distance * 0.3) % (W + 100) + W + 100) % (W + 100);

      ctx.fillRect(x, 340, 15, 65);
      ctx.fillRect(x - 13, 355, 13, 12);
      ctx.fillRect(x - 13, 342, 8, 13);
      ctx.fillRect(x + 15, 365, 13, 12);
      ctx.fillRect(x + 20, 350, 8, 15);
    }
  }

  // WORLD 5：雪山
  else if (s.type === "snow") {
    // 雪山
    ctx.fillStyle = "#d8edf8";

    for (let i = 0; i < 5; i++) {
      const x = i * 240 - (distance * 0.15) % 240;

      ctx.beginPath();
      ctx.moveTo(x, GROUND);
      ctx.lineTo(x + 120, 170);
      ctx.lineTo(x + 240, GROUND);
      ctx.fill();
    }

    // 雪の結晶
    ctx.fillStyle = "#fff";

    for (let i = 0; i < 35; i++) {
      const x = (i * 83 + frame * 0.3) % W;
      const y = (i * 47 + frame * 0.7) % 400;

      ctx.fillRect(x, y, 4, 4);
    }

    // 雲
    ctx.fillStyle = "#fff";

    for (let i = 0; i < 4; i++) {
      const x = (i * 260 - distance * 0.2) % (W + 150);

      ctx.fillRect(x, 100 + i * 30, 100, 15);
      ctx.fillRect(x + 20, 88 + i * 30, 55, 15);
    }
  }

  // WORLD 6：火山
  else if (s.type === "volcano") {
    // 火山の山
    ctx.fillStyle = "#762d32";

    for (let i = 0; i < 4; i++) {
      const x = i * 280 - (distance * 0.18) % 280;

      ctx.beginPath();
      ctx.moveTo(x, GROUND);
      ctx.lineTo(x + 140, 175);
      ctx.lineTo(x + 280, GROUND);
      ctx.fill();
    }

    // 火口
    ctx.fillStyle = "#ff7b24";

    for (let i = 0; i < 4; i++) {
      const x = i * 280 - (distance * 0.18) % 280;

      ctx.fillRect(x + 112, 180, 56, 8);
    }

    // 空中の火の粉
    ctx.fillStyle = "#ffb52e";

    for (let i = 0; i < 30; i++) {
      const x = (i * 71 + frame * 0.5) % W;
      const y = (i * 37 - frame * 1.2) % 380;

      ctx.fillRect(x, (y + 380) % 380, 4, 4);
    }
  }

  // WORLD 7：天空
  else if (s.type === "sky") {
    // 太陽
    ctx.fillStyle = "#fff4a8";
    ctx.beginPath();
    ctx.arc(780, 90, 45, 0, Math.PI * 2);
    ctx.fill();

    // 浮島
    for (let i = 0; i < 5; i++) {
      const x = (i * 230 - distance * 0.2) % (W + 200);
      const y = 180 + Math.sin(frame * 0.02 + i) * 18;

      ctx.fillStyle = "#fff";
      ctx.fillRect(x, y, 115, 20);
      ctx.fillRect(x + 15, y - 13, 80, 15);

      ctx.fillStyle = "#78b77b";
      ctx.fillRect(x + 20, y + 20, 75, 12);

      ctx.fillStyle = "#a77954";
      ctx.fillRect(x + 35, y + 32, 45, 35);
    }

    // 空の星
    ctx.fillStyle = "#fff";

    for (let i = 0; i < 30; i++) {
      const x = (i * 97) % W;
      const y = (i * 53) % 160;

      ctx.fillRect(x, y, 3, 3);
    }
  }

  // 山の背景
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

  // 地面の表面
  ctx.fillStyle = s.grass;
  ctx.fillRect(0, GROUND, W, 14);

  // 地面の模様
  ctx.fillStyle = "#d6c18a";

  for (let i = 0; i < 40; i++) {
    const x = ((i * 35 - distance) % W + W) % W;
    ctx.fillRect(x, GROUND + 18, 12, 5);
  }

  // 火山ステージは地面に溶岩の模様を追加
  if (s.type === "volcano") {
    ctx.fillStyle = "#ff6a1a";

    for (let i = 0; i < 15; i++) {
      const x = ((i * 85 - distance * 0.8) % W + W) % W;
      ctx.fillRect(x, GROUND + 35, 25, 4);
    }
  }

  // 雪山ステージは地面に雪の模様を追加
  if (s.type === "snow") {
    ctx.fillStyle = "#fff";

    for (let i = 0; i < 30; i++) {
      const x = ((i * 37 - distance) % W + W) % W;
      ctx.fillRect(x, GROUND + 20, 15, 4);
    }
  }
}


// ---------- PIT DRAW ----------
// 地面に開いた落とし穴を描画します。
// 黒い穴と左右の地面の縁で、穴の位置を分かりやすくします。

function drawPit(p) {
  // 穴の内部
  ctx.fillStyle = "#17131f";
  ctx.fillRect(p.x, p.y, p.w, p.h);

  // 穴の奥の暗い部分
  ctx.fillStyle = "#08070c";
  ctx.fillRect(p.x + 8, p.y + 12, Math.max(0, p.w - 16), p.h);

  // 穴の左右にある地面の縁
  ctx.fillStyle = stages[stage].grass;
  ctx.fillRect(p.x - 5, GROUND, 7, 14);
  ctx.fillRect(p.x + p.w - 2, GROUND, 7, 14);

  // 穴の縁の土
  ctx.fillStyle = "#49312a";
  ctx.fillRect(p.x - 5, GROUND + 14, 7, 10);
  ctx.fillRect(p.x + p.w - 2, GROUND + 14, 7, 10);
}

// ---------- OBSTACLES ----------

// 岩と敵を描画する
function drawObstacle(o) {
  if (o.type === "rock") {
    ctx.fillStyle = "#777";
    ctx.fillRect(o.x + 5, o.y + 10, 28, 25);
    ctx.fillRect(o.x + 12, o.y, 18, 15);

    ctx.fillStyle = "#aaa";
    ctx.fillRect(o.x + 12, o.y + 8, 8, 5);
  } else {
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

// ---------- COINS ----------

// コインを描画する
function drawCoin(c) {
  const y = c.y + Math.sin(frame * 0.1 + c.x * 0.02) * 4;

  ctx.fillStyle = "#ffb900";
  ctx.beginPath();
  ctx.ellipse(c.x, y, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff27a";
  ctx.fillRect(c.x - 3, y - 8, 4, 7);
}

// ---------- POWER-UPS ----------

// スターとブーストアイテムを描画する
function drawPowerItem(p) {
  const y = p.y + Math.sin(frame * 0.08) * 6;

  if (p.type === "star") {
    ctx.fillStyle = "#ffe32e";

    ctx.beginPath();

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

// スコア・コイン・速度・ステージ情報を表示する
function drawUI() {
  ctx.fillStyle = "#fff";
  ctx.font = "bold 21px monospace";
  ctx.shadowColor = "#222";
  ctx.shadowBlur = 4;

  ctx.fillText("SCORE: " + score, 22, 38);
  ctx.fillText("COINS: " + coins, 22, 68);
  ctx.fillText("BEST: " + best, 22, 98);

  ctx.textAlign = "right";
  ctx.fillText("SPEED: " + speed.toFixed(1), W - 22, 38);
  ctx.fillText(stages[stage].name, W - 22, 68);

  ctx.textAlign = "left";
  ctx.shadowBlur = 0;

  if (invincibleTimer > 0) {
    ctx.fillStyle = "#ffe44d";
    ctx.fillText("STAR: " + Math.ceil(invincibleTimer / 60), 22, 128);
  }

  if (boostTimer > 0) {
    ctx.fillStyle = "#ffad45";
    ctx.fillText("BOOST: " + Math.ceil(boostTimer / 60), 22, 158);
  }
}

// ---------- TITLE SCREEN ----------

// タイトル画面と操作説明を描画する
function drawTitle() {
  drawBackground();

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

  ctx.font = "bold 22px monospace";
  if (Math.floor(frame / 35) % 2 === 0) {
    ctx.fillStyle = "#fff";
    ctx.fillText("SPACE / TAP TO START", W / 2, 305);
  }

  ctx.font = "16px monospace";
  ctx.fillText("COLLECT COINS & POWER-UPS!", W / 2, 345);

  ctx.shadowBlur = 0;
  ctx.textAlign = "left";

  drawPlayer();
  drawRanking();
}

// ---------- STAGE MESSAGE ----------

// ステージが切り替わったときのメッセージを表示する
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

// ゲームオーバー画面を描画する
function drawGameOver() {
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

// ゲーム中の移動・当たり判定・アイテム処理を行う
function update(delta) {
  if (state !== "playing") return;

  const dt = Math.min(delta / 16.667, 2);

  frame += dt;

  const elapsed = (performance.now() - gameStartTime) / 1000;

  // 時間経過でゲーム速度を上げる（最大11）
  baseSpeed = Math.min(11, 5 + Math.floor(elapsed / 5) * 0.5);

  // ブースト中は通常速度に3を加算する
  speed = baseSpeed + (boostTimer > 0 ? 3 : 0);

  distance += speed * dt;
  score = Math.floor(distance / 100) + coins * 100;

  // 距離5000ごとにステージを切り替える
  const nextStage = Math.min(stages.length - 1, Math.floor(distance / 5000));

  if (nextStage !== stage) {
    stage = nextStage;
    stageMessageTimer = 150;
    playSound(600, 0.3);
  }

  if (stageMessageTimer > 0) stageMessageTimer -= dt;

    // 各ステージの終盤でボスを出現させる
  const bossTriggerDistance = stage * 5000 + BOSS_DISTANCE;

  if (
    !boss &&
    bossDefeatedStage !== stage &&
    distance >= bossTriggerDistance
  ) {
    spawnBoss();
  }

  if (bossMessageTimer > 0) {
    bossMessageTimer -= dt;
  }

  // プレイヤーの重力・落下処理
  player.vy += GRAVITY * dt;
  player.y += player.vy * dt;
  player.animation += dt;

  // プレイヤーの足元が落とし穴の範囲に重なっているか調べます。
  const overPit = pits.some(p =>
    player.x + player.w > p.x &&
    player.x < p.x + p.w
  );

  // 落とし穴の上では着地させず、そのまま下へ落下させます。
  if (player.y + player.h >= GROUND && !overPit) {
    player.y = GROUND - player.h;
    player.vy = 0;
    player.onGround = true;

    // 着地したらジャンプ回数をリセット
    player.jumpCount = 0;

  } else {
    player.onGround = false;
  }

  // 穴に落ちて画面下まで到達したらゲームオーバーです。
  if (player.y > H + 20) {
    endGame();
    return;
  }

  // 無敵時間とブースト時間を減らす
  if (invincibleTimer > 0) invincibleTimer -= dt;
  if (boostTimer > 0) boostTimer -= dt;

  // 雲を移動させる
  clouds.forEach(c => {
    c.x -= speed * 0.15 * dt;

    if (c.x < -100) c.x = W + 50;
  });

    // ボス戦中は通常障害物を出現させない
  if (!boss) {
    spawnTimer -= dt;

    if (spawnTimer <= 0) {
      spawnObstacle();

      spawnTimer = Math.max(
        35,
        65 - Math.floor(elapsed / 10) * 4
      ) + Math.random() * 25;
    }
  }

  // 落とし穴を左へ移動させ、画面外に出たものを削除します。
  pits.forEach(p => {
    p.x -= speed * dt;
  });

  pits = pits.filter(p => p.x + p.w > -10);

  // 岩・敵を移動させ、接触判定を行う
  obstacles.forEach(o => {
    o.x -= speed * dt;

    if (collision(player, o) && invincibleTimer <= 0) {
      endGame();
    } else if (collision(player, o) && invincibleTimer > 0) {
      o.x = -100;
      createParticles(o.x, o.y, "#ffe44d", 8);
    }
  });

  obstacles = obstacles.filter(o => o.x + o.w > -10);

  // ステージ専用障害物を移動・判定する
  updateStageHazards(dt);

    // ボスとボスの攻撃を更新
  if (boss) {
    updateBoss(dt);

    // ゲームオーバーになった場合は以降の処理を停止
    if (state !== "playing") return;
  }

  // コインを移動させ、取得判定を行う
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

  coinItems = coinItems.filter(c => c.x > -30 && !c.collected);

  // パワーアップアイテムを移動させ、取得判定を行う
  powerItems.forEach(p => {
    p.x -= speed * dt;

    const dx = player.x + player.w / 2 - p.x;
    const dy = player.y + player.h / 2 - p.y;

    if (!p.collected && Math.sqrt(dx * dx + dy * dy) < 38) {
      p.collected = true;

      if (p.type === "star") {
        invincibleTimer = 600;
        playSound(950, 0.3);
        createParticles(p.x, p.y, "#ffe44d", 20);
      } else {
        boostTimer = 480;
        playSound(500, 0.3);
        createParticles(p.x, p.y, "#ff8c24", 20);
      }
    }
  });

  powerItems = powerItems.filter(p => p.x > -50 && !p.collected);

  // パーティクルを移動させ、寿命が切れたものを削除する
  particles.forEach(p => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  });

  particles = particles.filter(p => p.life > 0);
}

// ---------- DRAW ----------

// ゲーム画面全体を描画する
function draw() {
  drawBackground();

  if (state === "title") {
    drawTitle();
    return;
  }

  // 背景の地面より手前に落とし穴を描画します。
  pits.forEach(drawPit);

  coinItems.forEach(drawCoin);
  powerItems.forEach(drawPowerItem);
  obstacles.forEach(drawObstacle);


  // ステージ専用障害物を描画
  stageHazards.forEach(drawStageHazard);

    // ボスとボスの攻撃弾を描画
  if (boss) {
    drawBoss();
    drawBossProjectiles();
  }

  // パーティクルを描画する
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 5, 5);
  });

  drawPlayer();
  drawUI();
  drawStageMessage();
  drawBossMessage();

  // ---------- BOSS MESSAGE ----------

  function drawBossMessage() {
    if (bossMessageTimer <= 0) return;

    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillRect(250, 175, 460, 90);

    ctx.textAlign = "center";
    ctx.font = "bold 32px monospace";

    if (boss && !boss.defeated) {
      ctx.fillStyle = "#ff5555";
      ctx.fillText("WARNING!", W / 2, 215);

      ctx.fillStyle = "#fff";
      ctx.font = "bold 20px monospace";
      ctx.fillText("BOSS BATTLE", W / 2, 245);

    } else {
      ctx.fillStyle = "#ffe44d";
      ctx.fillText("BOSS DEFEATED!", W / 2, 230);
    }

    ctx.textAlign = "left";
  }

  if (state === "gameover") {
    drawGameOver();
  }
}

// ---------- MAIN LOOP ----------

// 毎フレーム、ゲームの更新と描画を繰り返す
function gameLoop(timestamp) {
  if (!lastTime) lastTime = timestamp;

  const delta = Math.min(timestamp - lastTime, 50);
  lastTime = timestamp;

  if (state === "title") {
    frame++;
  }

  update(delta);
  draw();

  requestAnimationFrame(gameLoop);
}

// 保存されている最高スコアを読み込む
best = getRanking()[0]?.score || 0;

// ゲームループを開始する
requestAnimationFrame(gameLoop);
