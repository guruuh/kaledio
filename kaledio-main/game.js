(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const dialCanvas = document.getElementById("anemometer-dial");
  const dialCtx = dialCanvas.getContext("2d");

  // UI Elements
  const hud = document.getElementById("hud");
  const heartsContainer = document.getElementById("hearts-container");
  const shardCountEl = document.getElementById("shard-count");
  const levelNameEl = document.getElementById("level-name");
  const levelTimeEl = document.getElementById("level-time");
  const windSpeedEl = document.getElementById("wind-speed");
  const windGaugeBarEl = document.getElementById("wind-gauge-bar");
  const dashBarEl = document.getElementById("dash-bar");

  const startScreen = document.getElementById("start-screen");
  const pauseScreen = document.getElementById("pause-screen");
  const levelCompleteScreen = document.getElementById("level-complete-screen");
  const gameoverScreen = document.getElementById("gameover-screen");
  const victoryScreen = document.getElementById("victory-screen");

  const levelCompleteTitle = document.getElementById("level-complete-title");
  const levelCompleteStats = document.getElementById("level-complete-stats");
  const victoryStats = document.getElementById("victory-stats");

  const muteBtn = document.getElementById("mute-btn");
  const pauseBtn = document.getElementById("pause-btn");

  // Audio System (Web Audio API)
  let audioCtx = null;
  let isMuted = false;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playSound(type) {
    if (isMuted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "jump") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(560, now + 0.14);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.start(now);
      osc.stop(now + 0.16);
    } else if (type === "dash") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.18);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "pulse") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === "shard") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.06);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === "shrine") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.08);
      osc.frequency.setValueAtTime(659, now + 0.16);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (type === "hurt") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === "beacon") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      osc.frequency.setValueAtTime(1046, now + 0.3);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.start(now);
      osc.stop(now + 0.56);
    }
  }

  // Input State
  const keys = {};
  const justPressed = {};

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (!keys[code]) justPressed[code] = true;
    keys[code] = true;

    if (
      ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)
    ) {
      e.preventDefault();
    }

    if ((code === "KeyP" || code === "Escape") && (gameState === "playing" || gameState === "paused")) {
      togglePause();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  // Mouse Controls on Canvas (Left Click = Pulse, Right Click = Wind Dash)
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("mousedown", (e) => {
    if (gameState !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * canvas.width + camera.x;
    player.facing = clickX >= player.x + player.w / 2 ? 1 : -1;

    if (e.button === 0) {
      justPressed["MouseLeft"] = true;
    } else if (e.button === 2) {
      justPressed["MouseRight"] = true;
    }
  });

  function clearJustPressed() {
    for (const k in justPressed) {
      justPressed[k] = false;
    }
  }

  // Level Definitions
  const LEVELS = [
    {
      name: "1: Sky Meadow (Easy)",
      skyTop: "#13294b",
      skyBottom: "#2b6cb0",
      width: 2400,
      height: 700,
      baseWind: 12,
      spawn: { x: 80, y: 420 },
      platforms: [
        { x: 0, y: 500, w: 540, h: 200 },
        { x: 590, y: 450, w: 240, h: 26 },
        { x: 890, y: 390, w: 260, h: 26 },
        { x: 1210, y: 470, w: 340, h: 230 },
        { x: 1610, y: 400, w: 200, h: 26 },
        { x: 1870, y: 320, w: 210, h: 26 },
        { x: 2130, y: 250, w: 270, h: 450 }
      ],
      windZones: [
        { x: 540, y: 240, w: 60, h: 280, vx: 0, vy: -0.65 },
        { x: 1550, y: 200, w: 65, h: 280, vx: 0, vy: -0.7 }
      ],
      shards: [
        { x: 260, y: 450 },
        { x: 700, y: 400 },
        { x: 1010, y: 340 },
        { x: 1380, y: 420 },
        { x: 1700, y: 350 },
        { x: 1970, y: 270 }
      ],
      shrines: [{ x: 1380, y: 470 }],
      enemies: [
        { x: 1300, y: 435, minX: 1240, maxX: 1500, speed: 1.2 }
      ],
      spikes: [],
      beacon: { x: 2260, y: 250 }
    },
    {
      name: "2: Crystal Canyon (Medium)",
      skyTop: "#1f1235",
      skyBottom: "#5b21b6",
      width: 2700,
      height: 740,
      baseWind: 22,
      spawn: { x: 70, y: 440 },
      platforms: [
        { x: 0, y: 520, w: 360, h: 220 },
        { x: 440, y: 450, w: 180, h: 26, falling: true },
        { x: 700, y: 380, w: 190, h: 26 },
        { x: 970, y: 310, w: 220, h: 26 },
        { x: 1270, y: 440, w: 280, h: 300 },
        { x: 1640, y: 360, w: 180, h: 26, falling: true },
        { x: 1900, y: 290, w: 220, h: 26 },
        { x: 2210, y: 380, w: 170, h: 26 },
        { x: 2440, y: 260, w: 260, h: 480 }
      ],
      windZones: [
        { x: 370, y: 250, w: 60, h: 280, vx: 0, vy: -0.72 },
        { x: 1195, y: 180, w: 70, h: 260, vx: 0.45, vy: -0.35 },
        { x: 2130, y: 160, w: 70, h: 260, vx: 0, vy: -0.75 }
      ],
      shards: [
        { x: 210, y: 470 },
        { x: 520, y: 400 },
        { x: 790, y: 330 },
        { x: 1080, y: 260 },
        { x: 1410, y: 390 },
        { x: 1730, y: 310 },
        { x: 2010, y: 240 },
        { x: 2290, y: 330 }
      ],
      shrines: [
        { x: 1080, y: 310 },
        { x: 2010, y: 290 }
      ],
      enemies: [
        { x: 740, y: 345, minX: 710, maxX: 860, speed: 1.8 },
        { x: 1340, y: 405, minX: 1290, maxX: 1520, speed: 2.1 },
        { x: 1940, y: 255, minX: 1910, maxX: 2090, speed: 2.0 }
      ],
      spikes: [
        { x: 260, y: 504, w: 64 },
        { x: 1470, y: 424, w: 60 }
      ],
      beacon: { x: 2560, y: 260 }
    },
    {
      name: "3: Storm Spire (Hard)",
      skyTop: "#090d16",
      skyBottom: "#0f766e",
      width: 2800,
      height: 780,
      baseWind: 34,
      spawn: { x: 70, y: 500 },
      platforms: [
        { x: 0, y: 580, w: 320, h: 200 },
        { x: 400, y: 500, w: 170, h: 24 },
        { x: 650, y: 420, w: 170, h: 24 },
        { x: 900, y: 340, w: 200, h: 24 },
        { x: 1180, y: 260, w: 220, h: 24 },
        { x: 1490, y: 390, w: 260, h: 390 },
        { x: 1840, y: 310, w: 180, h: 24 },
        { x: 2100, y: 230, w: 200, h: 24 },
        { x: 2390, y: 170, w: 360, h: 610 }
      ],
      windZones: [
        { x: 330, y: 300, w: 60, h: 280, vx: 0, vy: -0.78 },
        { x: 1410, y: 150, w: 70, h: 280, vx: 0.5, vy: -0.4 },
        { x: 2030, y: 100, w: 65, h: 250, vx: 0, vy: -0.8 }
      ],
      shards: [
        { x: 190, y: 530 },
        { x: 480, y: 450 },
        { x: 730, y: 370 },
        { x: 1000, y: 290 },
        { x: 1290, y: 210 },
        { x: 1620, y: 340 },
        { x: 1930, y: 260 },
        { x: 2200, y: 180 }
      ],
      shrines: [
        { x: 1290, y: 260 },
        { x: 1620, y: 390 }
      ],
      enemies: [
        { x: 940, y: 305, minX: 910, maxX: 1070, speed: 2.2 },
        { x: 1520, y: 355, minX: 1500, maxX: 1720, speed: 2.4 },
        { x: 2130, y: 195, minX: 2110, maxX: 2270, speed: 2.3 }
      ],
      spikes: [
        { x: 220, y: 564, w: 64 },
        { x: 1680, y: 374, w: 56 },
        { x: 2430, y: 154, w: 64 }
      ],
      beacon: { x: 2620, y: 170 }
    }
  ];

  // Game State
  let gameState = "start"; // start, playing, paused, levelComplete, gameover, victory
  let currentLevelIdx = 0;
  let totalShardsCollected = 0;
  let level = null;
  let camera = { x: 0, y: 0 };
  let particles = [];
  let pulses = [];
  let dialAngle = 0;
  let currentWindSpeed = 12;
  let globalTime = 0;
  let levelElapsed = 0;
  let accumulator = 0;
  let screenShake = 0;
  let damageFlash = 0;

  // Player
  const player = {
    x: 80,
    y: 400,
    w: 28,
    h: 40,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: false,
    jumpsLeft: 2,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    hp: 3,
    maxHp: 3,
    invulnTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    pulseCooldown: 0,
    anemometerSpin: 0,
    walkCycle: 0
  };

  function loadLevel(idx) {
    currentLevelIdx = idx;
    const src = LEVELS[idx];
    level = {
      ...src,
      platforms: src.platforms.map((p) => ({
        ...p,
        origY: p.y,
        triggered: false,
        fallTimer: 2.0,
        fallingNow: false,
        vy: 0,
        respawnTimer: 0
      })),
      shards: src.shards.map((s) => ({ ...s, collected: false })),
      shrines: src.shrines.map((s) => ({ ...s, active: false })),
      enemies: src.enemies.map((e) => ({ ...e, dir: 1, stunTimer: 0 }))
    };

    player.x = level.spawn.x;
    player.y = level.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.onGround = false;
    player.jumpsLeft = 2;
    player.invulnTimer = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.pulseCooldown = 0;

    particles = [];
    pulses = [];
    levelElapsed = 0;
    accumulator = 0;
    camera.x = Math.max(0, player.x - canvas.width / 2);
    camera.y = Math.max(0, player.y - canvas.height / 2);

    updateHUD();
  }

  function startNewGame() {
    initAudio();
    player.hp = player.maxHp;
    totalShardsCollected = 0;
    loadLevel(0);
    setGameState("playing");
  }

  function setGameState(newState) {
    gameState = newState;
    startScreen.classList.add("hidden");
    pauseScreen.classList.add("hidden");
    levelCompleteScreen.classList.add("hidden");
    gameoverScreen.classList.add("hidden");
    victoryScreen.classList.add("hidden");

    if (newState === "playing") {
      hud.classList.remove("hidden");
    } else if (newState === "paused") {
      pauseScreen.classList.remove("hidden");
    } else if (newState === "levelComplete") {
      levelCompleteScreen.classList.remove("hidden");
    } else if (newState === "gameover") {
      gameoverScreen.classList.remove("hidden");
    } else if (newState === "victory") {
      victoryScreen.classList.remove("hidden");
    }
  }

  function togglePause() {
    if (gameState === "playing") setGameState("paused");
    else if (gameState === "paused") setGameState("playing");
  }

  function updateHUD() {
    heartsContainer.innerHTML = "";
    for (let i = 0; i < player.maxHp; i++) {
      const span = document.createElement("span");
      span.textContent = i < player.hp ? "❤️" : "🖤";
      heartsContainer.appendChild(span);
    }

    const collected = level.shards.filter((s) => s.collected).length;
    shardCountEl.textContent = `${collected} / ${level.shards.length}`;
    levelNameEl.textContent = level.name;
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function spawnParticles(x, y, count, colors, speed = 3) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 1,
        decay: 0.02 + Math.random() * 0.03,
        size: 2.5 + Math.random() * 3.5,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  function damagePlayer() {
    if (player.invulnTimer > 0 || player.dashTimer > 0) return;
    player.hp -= 1;
    player.invulnTimer = 1.2;
    player.vy = -6.5;
    screenShake = 9;
    damageFlash = 0.32;
    playSound("hurt");
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 18, [
      "#fb7185",
      "#f43f5e",
      "#fde047"
    ]);
    updateHUD();

    if (player.hp <= 0) {
      setGameState("gameover");
    }
  }

  function update(dt) {
    globalTime += dt;
    levelElapsed += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - 24 * dt);
    if (damageFlash > 0) damageFlash = Math.max(0, damageFlash - 1.8 * dt);

    // Horizontal Movement
    const moveLeft = keys["KeyA"] || keys["ArrowLeft"];
    const moveRight = keys["KeyD"] || keys["ArrowRight"];
    const jumpPressed =
      justPressed["Space"] || justPressed["KeyW"] || justPressed["ArrowUp"];
    const dashPressed =
      justPressed["ShiftLeft"] || justPressed["ShiftRight"] || justPressed["KeyJ"] || justPressed["MouseRight"];
    const pulsePressed = justPressed["KeyE"] || justPressed["KeyK"] || justPressed["MouseLeft"];

    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.pulseCooldown > 0) player.pulseCooldown = Math.max(0, player.pulseCooldown - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);

    // Dash
    if (dashPressed && player.dashCooldown <= 0 && player.dashTimer <= 0) {
      player.dashTimer = 0.16;
      player.dashCooldown = 1.1;
      player.vx = player.facing * 12.5;
      player.vy = 0;
      playSound("dash");
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 14, [
        "#38bdf8",
        "#c084fc",
        "#f472b6"
      ], 4);
    }

    // Anemometer Pulse
    if (pulsePressed && player.pulseCooldown <= 0) {
      player.pulseCooldown = 0.65;
      playSound("pulse");
      pulses.push({
        x: player.x + player.w / 2,
        y: player.y + player.h / 2,
        r: 12,
        maxR: 135,
        life: 1
      });

      // Activate nearby Wind Shrines
      for (const shrine of level.shrines) {
        const dx = shrine.x - (player.x + player.w / 2);
        const dy = shrine.y - 24 - (player.y + player.h / 2);
        if (!shrine.active && Math.hypot(dx, dy) < 140) {
          shrine.active = true;
          playSound("shrine");
          spawnParticles(shrine.x, shrine.y - 24, 24, [
            "#67e8f9",
            "#fde047",
            "#c084fc"
          ], 4.5);
        }
      }

      // Stun nearby Storm Wisps
      for (const enemy of level.enemies) {
        const dx = enemy.x - (player.x + player.w / 2);
        const dy = enemy.y - (player.y + player.h / 2);
        if (Math.hypot(dx, dy) < 145) {
          enemy.stunTimer = 2.5;
        }
      }

      // Symmetry Shard Mechanism: attune & pull nearby Prism Shards
      for (const shard of level.shards) {
        if (shard.collected) continue;
        const dx = shard.x - (player.x + player.w / 2);
        const dy = shard.y - (player.y + player.h / 2);
        if (Math.hypot(dx, dy) < 175) {
          shard.attracted = true;
          spawnParticles(shard.x, shard.y, 10, ["#67e8f9", "#c084fc", "#fde047"], 3);
        }
      }
    }

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      spawnParticles(player.x + player.w / 2, player.y + player.h / 2, 2, [
        "#67e8f9",
        "#c084fc"
      ], 1.5);
    } else {
      const accel = 0.85;
      const maxSpeed = 5.2;
      if (moveLeft) {
        player.vx = Math.max(-maxSpeed, player.vx - accel);
        player.facing = -1;
      } else if (moveRight) {
        player.vx = Math.min(maxSpeed, player.vx + accel);
        player.facing = 1;
      } else {
        player.vx *= 0.8;
        if (Math.abs(player.vx) < 0.1) player.vx = 0;
      }

      // Gravity
      player.vy += 0.48;
      if (player.vy > 11) player.vy = 11;
    }

    // Wind Zones
    let inWind = false;
    for (const wz of level.windZones) {
      if (
        player.x + player.w > wz.x &&
        player.x < wz.x + wz.w &&
        player.y + player.h > wz.y &&
        player.y < wz.y + wz.h
      ) {
        player.vx += wz.vx;
        player.vy += wz.vy;
        if (player.vy < -8.5) player.vy = -8.5;
        inWind = true;
      }
    }

    // Jump & Double Jump (with Jump Buffering, Variable Height & Air-Glide)
    const jumpHeld = keys["Space"] || keys["KeyW"] || keys["ArrowUp"];
    if (jumpPressed) {
      player.jumpBufferTimer = 0.12;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    if (player.onGround) {
      player.coyoteTimer = 0.12;
      player.jumpsLeft = 2;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    if (player.jumpBufferTimer > 0) {
      if (player.coyoteTimer > 0) {
        player.vy = -9.6;
        player.onGround = false;
        player.coyoteTimer = 0;
        player.jumpBufferTimer = 0;
        player.jumpsLeft = 1;
        playSound("jump");
        spawnParticles(player.x + player.w / 2, player.y + player.h, 8, [
          "#bae6fd",
          "#ffffff"
        ], 2);
      } else if (player.jumpsLeft > 0) {
        player.vy = -8.6;
        player.jumpsLeft -= 1;
        player.jumpBufferTimer = 0;
        playSound("jump");
        spawnParticles(player.x + player.w / 2, player.y + player.h, 12, [
          "#67e8f9",
          "#c084fc",
          "#f472b6"
        ], 2.5);
      }
    }

    // Variable jump height & gentle air-glide
    if (!jumpHeld && player.vy < -3.5) {
      player.vy *= 0.85;
    } else if (jumpHeld && player.vy > 1.8 && !player.onGround) {
      player.vy = Math.min(player.vy, 2.4);
    }

    if (player.onGround && Math.abs(player.vx) > 0.3) {
      player.walkCycle += Math.abs(player.vx) * 0.14;
    } else {
      player.walkCycle = 0;
    }

    // Move & Collide X
    player.x += player.vx;
    if (player.x < 0) player.x = 0;
    if (player.x + player.w > level.width) player.x = level.width - player.w;

    for (const p of level.platforms) {
      if (p.fallingNow) continue;
      if (
        player.x + player.w > p.x &&
        player.x < p.x + p.w &&
        player.y + player.h > p.y &&
        player.y < p.y + p.h
      ) {
        if (player.vx > 0) player.x = p.x - player.w;
        else if (player.vx < 0) player.x = p.x + p.w;
        player.vx = 0;
      }
    }

    // Move & Collide Y
    player.y += player.vy;
    player.onGround = false;

    for (const p of level.platforms) {
      if (p.fallingNow) continue;
      if (
        player.x + player.w > p.x &&
        player.x < p.x + p.w &&
        player.y + player.h > p.y &&
        player.y < p.y + p.h
      ) {
        if (player.vy > 0) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.onGround = true;
          if (p.falling && !p.triggered) {
            p.triggered = true;
            p.fallTimer = 2.0;
          }
        } else if (player.vy < 0) {
          player.y = p.y + p.h;
          player.vy = 0;
        }
      }
    }

    // Update Falling Floor Tiles (2-second delay)
    for (const p of level.platforms) {
      if (!p.falling) continue;
      if (p.triggered && !p.fallingNow) {
        p.fallTimer -= dt;
        if (p.fallTimer <= 0) {
          p.fallingNow = true;
          p.vy = 1.5;
          p.respawnTimer = 3.5;
        }
      } else if (p.fallingNow) {
        p.vy += 0.35;
        p.y += p.vy;
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.y = p.origY;
          p.triggered = false;
          p.fallingNow = false;
          p.fallTimer = 2.0;
          p.vy = 0;
        }
      }
    }

    // Fall into abyss
    if (player.y > level.height + 60) {
      damagePlayer();
      if (player.hp > 0) {
        player.x = level.spawn.x;
        player.y = level.spawn.y;
        player.vx = 0;
        player.vy = 0;
        for (const s of level.shards) {
          if (!s.collected) s.attracted = false;
        }
      }
    }

    // Collect & Symmetry-Attract Shards
    for (const s of level.shards) {
      if (!s.collected) {
        if (s.attracted) {
          const tx = player.x + player.w / 2;
          const ty = player.y + player.h / 2;
          s.x += (tx - s.x) * 0.18;
          s.y += (ty - s.y) * 0.18;
        }
        const dx = s.x - (player.x + player.w / 2);
        const dy = s.y - (player.y + player.h / 2);
        if (Math.hypot(dx, dy) < 28) {
          s.collected = true;
          totalShardsCollected += 1;
          playSound("shard");
          spawnParticles(s.x, s.y, 14, ["#67e8f9", "#fde047", "#f472b6"], 3.5);
          updateHUD();
        }
      }
    }

    // Spikes
    for (const sp of level.spikes) {
      if (
        player.x + player.w > sp.x + 4 &&
        player.x < sp.x + sp.w - 4 &&
        player.y + player.h > sp.y &&
        player.y < sp.y + 16
      ) {
        damagePlayer();
      }
    }

    // Enemies (Storm Wisps)
    for (const e of level.enemies) {
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
      } else {
        e.x += e.speed * e.dir;
        if (e.x >= e.maxX) e.dir = -1;
        if (e.x <= e.minX) e.dir = 1;

        const dx = e.x - (player.x + player.w / 2);
        const dy = e.y - (player.y + player.h / 2);
        if (Math.hypot(dx, dy) < 26) {
          if (player.dashTimer > 0) {
            e.stunTimer = 2.5;
            spawnParticles(e.x, e.y, 12, ["#c084fc", "#38bdf8"], 3);
          } else {
            damagePlayer();
          }
        }
      }
    }

    // Beacon Check
    const allShrinesActive = level.shrines.every((s) => s.active);
    if (allShrinesActive) {
      const bx = level.beacon.x;
      const by = level.beacon.y - 36;
      const dx = bx - (player.x + player.w / 2);
      const dy = by - (player.y + player.h / 2);
      if (Math.hypot(dx, dy) < 42) {
        playSound("beacon");
        if (currentLevelIdx < LEVELS.length - 1) {
          const collected = level.shards.filter((s) => s.collected).length;
          levelCompleteTitle.textContent = `${level.name} Cleared!`;
          levelCompleteStats.textContent = `Prism Shards collected: ${collected} / ${level.shards.length}  •  Time: ${formatTime(levelElapsed)}`;
          setGameState("levelComplete");
        } else {
          victoryStats.textContent = `You restored all 3 Sky Realms, collected ${totalShardsCollected} Prism Shards, and finished in ${formatTime(levelElapsed)} on the final realm!`;
          setGameState("victory");
        }
      }
    }

    // Update Pulses
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i];
      p.r += (p.maxR - p.r) * 0.16;
      p.life -= 0.045;
      if (p.life <= 0) pulses.splice(i, 1);
    }

    // Update Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update Anemometer & Wind Speed
    const targetWind =
      level.baseWind +
      (inWind ? 28 : 0) +
      (player.dashTimer > 0 ? 40 : 0) +
      Math.round(Math.abs(player.vx) * 2.2);
    currentWindSpeed += (targetWind - currentWindSpeed) * 0.12;
    const roundedWind = Math.round(currentWindSpeed);
    windSpeedEl.textContent = `${roundedWind} kt`;
    const windPct = Math.min(100, Math.round((currentWindSpeed / 80) * 100));
    windGaugeBarEl.style.width = `${windPct}%`;
    dialAngle += (0.04 + currentWindSpeed * 0.0045);
    player.anemometerSpin += 0.08 + currentWindSpeed * 0.005;

    // Dash Bar
    const dashReady = 1 - Math.min(1, player.dashCooldown / 1.1);
    dashBarEl.style.width = `${dashReady * 100}%`;
    levelTimeEl.textContent = formatTime(levelElapsed);

    // Smooth Camera
    const targetCamX = Math.max(
      0,
      Math.min(level.width - canvas.width, player.x - canvas.width * 0.4)
    );
    const targetCamY = Math.max(
      0,
      Math.min(level.height - canvas.height, player.y - canvas.height * 0.55)
    );
    camera.x += (targetCamX - camera.x) * 0.1;
    camera.y += (targetCamY - camera.y) * 0.1;
  }

  function drawAnemometerDial() {
    dialCtx.clearRect(0, 0, 44, 44);
    const cx = 22;
    const cy = 22;

    dialCtx.strokeStyle = "rgba(125, 211, 252, 0.25)";
    dialCtx.lineWidth = 3;
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, 18, 0, Math.PI * 2);
    dialCtx.stroke();

    // Wind Speed Gauge Arc
    const gaugeRatio = Math.min(1, currentWindSpeed / 80);
    dialCtx.strokeStyle = gaugeRatio > 0.65 ? "#f472b6" : "#38bdf8";
    dialCtx.lineWidth = 3;
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * gaugeRatio);
    dialCtx.stroke();

    const colors = ["#38bdf8", "#c084fc", "#f472b6", "#fde047"];
    for (let i = 0; i < 4; i++) {
      const a = dialAngle + (i * Math.PI) / 2;
      const x2 = cx + Math.cos(a) * 14;
      const y2 = cy + Math.sin(a) * 14;
      dialCtx.strokeStyle = colors[i];
      dialCtx.lineWidth = 2.5;
      dialCtx.beginPath();
      dialCtx.moveTo(cx, cy);
      dialCtx.lineTo(x2, y2);
      dialCtx.stroke();

      dialCtx.fillStyle = colors[i];
      dialCtx.beginPath();
      dialCtx.arc(x2, y2, 3, 0, Math.PI * 2);
      dialCtx.fill();
    }

    dialCtx.fillStyle = "#e0f2fe";
    dialCtx.beginPath();
    dialCtx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    dialCtx.fill();
  }

  function drawRoseWindow() {
    const cx = canvas.width * 0.5 - (camera.x * 0.08) % 120;
    const cy = canvas.height * 0.44;
    const outerR = 210;
    const petals = 12;
    const jewelColors = [
      "rgba(56, 189, 248, 0.14)",
      "rgba(192, 132, 252, 0.14)",
      "rgba(244, 114, 182, 0.14)",
      "rgba(253, 224, 71, 0.12)"
    ];

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(globalTime * 0.04);

    // Outer stained-glass ring
    ctx.strokeStyle = "rgba(186, 230, 253, 0.18)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Radial stained-glass petals
    for (let i = 0; i < petals; i++) {
      const a0 = (i * Math.PI * 2) / petals;
      const a1 = ((i + 1) * Math.PI * 2) / petals;
      ctx.fillStyle = jewelColors[i % jewelColors.length];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, outerR, a0, a1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(15, 23, 42, 0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Inner concentric rose rings
    [outerR * 0.65, outerR * 0.35, outerR * 0.14].forEach((r, idx) => {
      ctx.strokeStyle = "rgba(224, 242, 254, 0.22)";
      ctx.lineWidth = idx === 2 ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.restore();
  }

  function drawSymmetryAxes() {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    const axisLen = 90;

    ctx.save();
    ctx.translate(px, py);
    ctx.strokeStyle = "rgba(103, 232, 249, 0.22)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);

    // 4-fold kaleidoscopic symmetry axes around Zephyr
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * axisLen, -Math.sin(a) * axisLen);
      ctx.lineTo(Math.cos(a) * axisLen, Math.sin(a) * axisLen);
      ctx.stroke();
    }
    ctx.restore();

    // Alignment guides to unactivated Wind Shrines
    for (const sh of level.shrines) {
      if (sh.active) continue;
      const dx = Math.abs(px - sh.x);
      const dy = Math.abs(py - (sh.y - 24));
      if (dx < 16 || dy < 16) {
        ctx.save();
        ctx.strokeStyle = "rgba(253, 224, 71, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sh.x, sh.y - 24);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function render() {
    // Sky Gradient
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, level.skyTop);
    grad.addColorStop(1, level.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Stained Glass Rose Window Backdrop
    drawRoseWindow();

    // Parallax Clouds
    ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
    for (let i = 0; i < 8; i++) {
      const cx = ((i * 280 - camera.x * 0.25) % (canvas.width + 200)) - 100;
      const cy = 70 + (i % 3) * 65;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    const shakeX = screenShake > 0 ? (Math.random() - 0.5) * screenShake : 0;
    const shakeY = screenShake > 0 ? (Math.random() - 0.5) * screenShake * 0.6 : 0;
    ctx.translate(-camera.x + shakeX, -camera.y + shakeY);

    // Wind Zones
    for (const wz of level.windZones) {
      const wGrad = ctx.createLinearGradient(wz.x, wz.y + wz.h, wz.x, wz.y);
      wGrad.addColorStop(0, "rgba(56, 189, 248, 0.05)");
      wGrad.addColorStop(0.5, "rgba(192, 132, 252, 0.18)");
      wGrad.addColorStop(1, "rgba(56, 189, 248, 0.04)");
      ctx.fillStyle = wGrad;
      ctx.fillRect(wz.x, wz.y, wz.w, wz.h);

      // Animated wind streaks
      ctx.strokeStyle = "rgba(186, 230, 253, 0.45)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const sx = wz.x + 12 + i * 14;
        const offset = ((globalTime * 140 + i * 60) % wz.h);
        const sy = wz.y + wz.h - offset;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx, Math.max(wz.y, sy - 26));
        ctx.stroke();
      }
    }

    // Platforms & Falling Floor Tiles
    for (const p of level.platforms) {
      const shakeX = p.triggered && !p.fallingNow ? (Math.random() - 0.5) * 3 : 0;
      ctx.fillStyle = p.falling ? "#334155" : "#1e293b";
      ctx.fillRect(p.x + shakeX, p.y, p.w, p.h);

      ctx.fillStyle = p.falling
        ? p.triggered
          ? "#f43f5e"
          : "#fbbf24"
        : "#38bdf8";
      ctx.fillRect(p.x + shakeX, p.y, p.w, 5);
    }

    // Spikes
    ctx.fillStyle = "#f43f5e";
    for (const sp of level.spikes) {
      const count = Math.floor(sp.w / 12);
      for (let i = 0; i < count; i++) {
        const sx = sp.x + i * 12;
        ctx.beginPath();
        ctx.moveTo(sx, sp.y + 16);
        ctx.lineTo(sx + 6, sp.y);
        ctx.lineTo(sx + 12, sp.y + 16);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Wind Shrines
    for (const sh of level.shrines) {
      if (sh.active) {
        ctx.fillStyle = "rgba(253, 224, 71, 0.16)";
        ctx.beginPath();
        ctx.arc(sh.x, sh.y - 52, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = sh.active ? "#38bdf8" : "#475569";
      ctx.fillRect(sh.x - 12, sh.y - 44, 24, 44);
      ctx.beginPath();
      ctx.arc(sh.x, sh.y - 52, 10, 0, Math.PI * 2);
      ctx.fillStyle = sh.active ? "#fde047" : "#94a3b8";
      ctx.fill();
      if (!sh.active) {
        ctx.fillStyle = "rgba(255,255,255,0.7)";
        ctx.font = "11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Press E", sh.x, sh.y - 70);
      }
    }

    // Beacon
    const allShrinesActive = level.shrines.every((s) => s.active);
    const bx = level.beacon.x;
    const by = level.beacon.y;
    if (allShrinesActive) {
      ctx.fillStyle = "rgba(253, 224, 71, 0.18)";
      ctx.beginPath();
      ctx.arc(bx, by - 82, 26 + Math.sin(globalTime * 4) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = allShrinesActive ? "#c084fc" : "#334155";
    ctx.fillRect(bx - 16, by - 70, 32, 70);
    ctx.beginPath();
    ctx.arc(bx, by - 82, 16, 0, Math.PI * 2);
    ctx.fillStyle = allShrinesActive ? "#fde047" : "#64748b";
    ctx.fill();

    // Prism Shards (with Symmetry Aura when attuned)
    for (const s of level.shards) {
      if (s.collected) continue;
      const bob = Math.sin(globalTime * 4 + s.x) * 4;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      if (s.attracted) {
        ctx.strokeStyle = "rgba(192, 132, 252, 0.75)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.rotate(globalTime * 2);
      ctx.fillStyle = s.attracted ? "#fde047" : "#67e8f9";
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Enemies (Storm Wisps)
    for (const e of level.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y + Math.sin(globalTime * 5 + e.x) * 4);
      ctx.fillStyle = e.stunTimer > 0 ? "#94a3b8" : "#f43f5e";
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(-4, -3, 3, 0, Math.PI * 2);
      ctx.arc(4, -3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Pulses
    for (const p of pulses) {
      ctx.strokeStyle = `rgba(103, 232, 249, ${p.life})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Symmetry Axes & Shrine Alignment Guides
    drawSymmetryAxes();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Player (Zephyr + Flowing Cape + Kaleido Anemometer)
    if (player.invulnTimer <= 0 || Math.floor(globalTime * 16) % 2 === 0) {
      const px = player.x + player.w / 2;
      const py = player.y;

      if (player.onGround) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
        ctx.beginPath();
        ctx.ellipse(px, py + player.h, 12, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flowing Scarf / Cape
      ctx.fillStyle = "#c084fc";
      ctx.beginPath();
      ctx.moveTo(px - player.facing * 4, py + 16);
      ctx.lineTo(px - player.facing * (18 + Math.abs(player.vx) * 2), py + 22 + Math.sin(globalTime * 10) * 3);
      ctx.lineTo(px - player.facing * 6, py + 28);
      ctx.closePath();
      ctx.fill();

      // Animated Legs
      const legOffset = player.onGround ? Math.sin(player.walkCycle) * 4 : 3;
      ctx.fillStyle = "#0284c7";
      ctx.fillRect(px - 7, py + 30 + legOffset * 0.4, 5, 10);
      ctx.fillRect(px + 2, py + 30 - legOffset * 0.4, 5, 10);

      // Torso
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.roundRect(player.x + 3, py + 14, player.w - 6, 18, 6);
      ctx.fill();

      // Head & Goggles
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(px, py + 10, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(px + player.facing * 2 - 4, py + 7, 9, 4);
      ctx.fillStyle = "#67e8f9";
      ctx.fillRect(px + player.facing * 3 - 2, py + 8, 5, 2);

      // Kaleido Anemometer Staff
      const staffX = px + player.facing * 15;
      const staffY = py + 16;
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(px, py + 22);
      ctx.lineTo(staffX, staffY);
      ctx.stroke();

      const bladeColors = ["#38bdf8", "#c084fc", "#f472b6", "#fde047"];
      for (let i = 0; i < 4; i++) {
        const a = player.anemometerSpin + (i * Math.PI) / 2;
        ctx.fillStyle = bladeColors[i];
        ctx.beginPath();
        ctx.arc(staffX + Math.cos(a) * 6, staffY + Math.sin(a) * 6, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();

    if (damageFlash > 0) {
      ctx.fillStyle = `rgba(244, 63, 94, ${damageFlash})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    drawAnemometerDial();
  }

  let lastTime = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (gameState === "playing") {
      accumulator += dt;
      let steps = 0;
      while (accumulator >= 1 / 60 && steps < 4) {
        update(1 / 60);
        accumulator -= 1 / 60;
        steps++;
      }
      render();
    } else if (level) {
      render();
    }

    clearJustPressed();
    requestAnimationFrame(gameLoop);
  }

  // Button Listeners
  document.getElementById("start-btn").addEventListener("click", startNewGame);
  document.getElementById("resume-btn").addEventListener("click", () => setGameState("playing"));
  document.getElementById("restart-level-btn").addEventListener("click", () => {
    player.hp = player.maxHp;
    loadLevel(currentLevelIdx);
    setGameState("playing");
  });
  document.getElementById("next-level-btn").addEventListener("click", () => {
    loadLevel(currentLevelIdx + 1);
    setGameState("playing");
  });
  document.getElementById("retry-btn").addEventListener("click", () => {
    player.hp = player.maxHp;
    loadLevel(currentLevelIdx);
    setGameState("playing");
  });
  document.getElementById("play-again-btn").addEventListener("click", startNewGame);

  pauseBtn.addEventListener("click", togglePause);
  muteBtn.addEventListener("click", () => {
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "🔇" : "🔊";
  });

  document.querySelectorAll("[data-key]").forEach((button) => {
    const code = button.dataset.key;
    const press = (event) => {
      event.preventDefault();
      if (!keys[code]) justPressed[code] = true;
      keys[code] = true;
      button.classList.add("active");
    };
    const release = (event) => {
      event.preventDefault();
      keys[code] = false;
      button.classList.remove("active");
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
  });

  document.querySelectorAll("[data-action]").forEach((button) => {
    const action = button.dataset.action;
    const press = (event) => {
      event.preventDefault();
      if (action === "jump") {
        justPressed["Space"] = true;
        keys["Space"] = true;
      }
      if (action === "dash") justPressed["ShiftLeft"] = true;
      if (action === "pulse") justPressed["KeyE"] = true;
      button.classList.add("active");
    };
    const release = (event) => {
      event.preventDefault();
      if (action === "jump") keys["Space"] = false;
      button.classList.remove("active");
    };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && gameState === "playing") togglePause();
  });

  // Initialize
  loadLevel(0);
  requestAnimationFrame(gameLoop);
})();
