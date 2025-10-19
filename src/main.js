import './style.css'

// Game setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
canvas.width = 800;
canvas.height = 600;

// Game state
// score removed — level progression is now solely determined by cyanobacteria depletion
let keys = {};
let gameState = 'playing'; // 'playing', 'gameOver', 'levelComplete', 'paused'
// Start at level 1 by default
let currentLevel = 1;
let levelTimer = 0;
let health = 4;
// Running score across the play session (persists across levels unless player restarts the level)
let score = 0;

// Level configurations
const LEVELS = {
  1: {
    name: 'Backyard Droplet',
    // darker, bluer background for the water droplet level
    background: '#8FBCE6',
  cyanobacteriaCount: 6,
    hazards: [],
    fungusCount: 0,
    targetScore: 50,
    description: 'Navigate the water droplet.'
  },
  2: {
    name: 'Moss Colony',
    background: '#D5E8D4',
  cyanobacteriaCount: 8,
    hazards: [],
    targetScore: 100,
    nematodeCount: 0,
    description: 'Hunt in the moss. Watch for nematode predators!'
  },
  3: {
    // Deep Sea variant
    name: 'Deep Sea',
    // Aegean blue background
    background: '#1CA9C9',
    cyanobacteriaCount: 8,
    // add predators for a bit more challenge in this version
    hazards: ['nematodes'],
    targetScore: 100,
  nematodeCount: 2,
    description: 'Hunt in the moss. Watch for nematode predators!'
  }
  ,
  4: {
    // Level 4: copy of Level 3 (Deep Sea variant)
    name: 'Deep Sea (II)',
    background: '#1CA9C9',
    cyanobacteriaCount: 8,
    hazards: ['nematodes'],
    targetScore: 100,
    nematodeCount: 2,
    description: 'Deep Sea duplicate with the same challenge as Level 3.'
  }
  ,
  5: {
    // Level 5: duplicate of Level 4
    name: 'Soil Microworld (III)',
    background: '#E6D5CC',
    cyanobacteriaCount: 10,
    hazards: ['nematodes', 'uvLight', 'rotifers'],
    targetScore: 150,
    nematodeCount: 3,
    uvLightCount: 2,
    rotiferCount: 2,
    description: 'Copy of Level 4 with identical challenge.'
  }
};

// Gameplay constants
// Previous cyanobacteria random speed used multiplier 0.75. To make their max speed 50% of current, halve it.
const CYANO_MAX_SPEED = 0.75 * 0.5; // 0.375
// Nematode hunt radius (was 75) — increase by 25% per request
const NEMATODE_HUNT_RADIUS = Math.round(75 * 1.25); // ~94
// Nematode cooldown after hitting player (frames; 60fps => 5s = 300 frames)
const NEMATODE_HIT_COOLDOWN_FRAMES = 60 * 5;
// After hitting the tardigrade, nematodes will swim away for this many frames (4s)
const NEMATODE_FLEE_FRAMES = 60 * 4;
// Nematode hunt acceleration (reduced magnitude for gentler pursuit)
const NEMATODE_ACCEL = 0.025;
// Cap nematode maximum speed as a factor of their base 'speed'
const NEMATODE_MAX_SPEED_FACTOR = 0.75;

// If a nematode gives up after traveling too far while hunting, pause hunting for this many frames
const NEMATODE_GIVEUP_COOLDOWN_FRAMES = 60 * 2; // 2 seconds

// Default player (tardigrade) size — used to reset size each level
// Elongated by 24% as requested
const DEFAULT_PLAYER_WIDTH = 42 * 1.24; // 52.08
const DEFAULT_PLAYER_HEIGHT = 15;

// Player (Tardigrade)
const player = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  // start 50% smaller than default; elongate by 40% from current width
  width: DEFAULT_PLAYER_WIDTH, // 30 * 1.4
  height: DEFAULT_PLAYER_HEIGHT,
  speed: 1, // slowed movement (50% slower)
  direction: 1, // 1 for right, -1 for left
  invulnerable: false,
  invulnerableTimer: 0
  // swimming/mouth animation state
  ,swimPhase: 0,
    vx: 0,
    vy: 0,
    // last normalized movement direction (used to point head / stylet)
    lastDirX: 1,
    lastDirY: 0,
    // facing angles for smooth rotation animation
    facingAngle: Math.PI, // initial (inverted as code expects)
    targetFacingAngle: Math.PI,
  mouthOpen: false,
  mouthTimer: 0
};

// Stylet state (feeding tube)
const stylet = {
  active: false,
  x: 0,
  y: 0,
  length: 0,
  maxLength: 50, // Shorter range for realistic feeding
  speed: 15, // Faster extension
  direction: 1,
    // direction as vector
    dirX: 1,
    dirY: 0,
  targetX: 0,
  targetY: 0
};

// Cyanobacteria array
const cyanobacteria = [];

// Hazards
const nematodes = []; // Predators
const rotifers = []; // New rotifer predators
const uvLightZones = []; // UV radiation zones
// hydration mechanic removed
// Background particles (static per level to avoid flicker)
const backgroundParticles = [];
// Circular static obstacles (rocks, debris) that entities must move around
const obstacles = [];
// Fungus cells (level-specific hazard/slow zones)
const fungusCells = [];

// Initialize cyanobacteria
function createCyanobacterium() {
  const segmentCount = Math.floor(Math.random() * 8) + 3; // 3-10 segments
  const segments = [];
  const cellRadius = 5 + Math.random() * 2;
  const startX = Math.random() * canvas.width;
  const startY = Math.random() * canvas.height;
  const baseAngle = Math.random() * Math.PI * 2;

  // Create chain of cells
  for (let i = 0; i < segmentCount; i++) {
    segments.push({
      radius: cellRadius + (Math.random() - 0.5) * 1, // Slight variation
      offset: i * (cellRadius * 2 - 1) // Spacing between cells
    });
  }

  return {
    x: startX,
    y: startY,
    segments: segments,
    angle: baseAngle,
      vx: (Math.random() - 0.5) * CYANO_MAX_SPEED * 2,
      vy: (Math.random() - 0.5) * CYANO_MAX_SPEED * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.01,
    pulsePhase: Math.random() * Math.PI * 2
    ,
    // 20% of filaments are bouncy and will reflect when they hit the player
    bouncy: Math.random() < 0.2,
    // ~5% of filaments will become stuck on fungus when they touch it
    stuckOnFungus: Math.random() < 0.05
  };
}

// Create nematode (predator)
function createNematode() {
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    width: 60,
    height: 15,
    // slowed predator base speed (50% slower)
    speed: 1,
    vx: (Math.random() - 0.5) * 1.0,
    vy: (Math.random() - 0.5) * 1.0,
    angle: Math.random() * Math.PI * 2,
    wigglePhase: Math.random() * Math.PI * 2,
    huntingPlayer: false
    , cooldownTimer: 0
    , fleeTimer: 0
    , fleeDirX: 0
    , fleeDirY: 0
    , dead: false
    , huntedByPlayer: false
  };
}

// Create a fungus cell (slow zone)
function createFungus() {
  return {
    x: Math.random() * (canvas.width - 100) + 50,
    y: Math.random() * (canvas.height - 100) + 50,
    r: 14 + Math.random() * 20,
    pulsePhase: Math.random() * Math.PI * 2
  };
}

// Create UV light zone (hazard)
function createUVZone() {
  return {
    x: Math.random() * (canvas.width - 80) + 40,
    y: Math.random() * (canvas.height - 80) + 40,
    radius: 40 + Math.random() * 20,
    intensity: 0.3 + Math.random() * 0.3,
    pulsePhase: Math.random() * Math.PI * 2
  };
}

// Create a rotifer predator (three-part: head, trunk, foot)
function createRotifer() {
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vx: (Math.random() - 0.5) * 0.6,
    vy: (Math.random() - 0.5) * 0.6,
    angle: 0,
    size: 18 + Math.random() * 10,
    hunting: false,
    cooldown: 0,
    wiggle: Math.random() * Math.PI * 2
  };
}

function drawRotifer(r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.angle || 0);
  const s = r.size;
  // colors: brownish
  const bodyGrad = ctx.createLinearGradient(-s, -s/2, s, s/2);
  bodyGrad.addColorStop(0, 'rgba(120,80,50,0.95)');
  bodyGrad.addColorStop(1, 'rgba(90,60,35,0.95)');

  // Head (rounded)
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(-s*0.3, 0, s*0.35, s*0.3, 0, 0, Math.PI*2);
  ctx.fill();

  // Trunk (elongated)
  ctx.beginPath();
  ctx.ellipse(s*0.15, 0, s*0.5, s*0.35, 0, 0, Math.PI*2);
  ctx.fill();

  // Foot (tail-like) as a small tapered shape
  ctx.beginPath();
  ctx.moveTo(s*0.6, 0);
  ctx.quadraticCurveTo(s*0.9, s*0.25, s*1.2, 0);
  ctx.quadraticCurveTo(s*0.9, -s*0.25, s*0.6, 0);
  ctx.fill();

  ctx.restore();
}

// (hydration pickups removed)

// Initialize level
function initLevel(levelNum) {
  const level = LEVELS[levelNum];
  if (!level) return;

  // Clear all entities
  cyanobacteria.length = 0;
  nematodes.length = 0;
  uvLightZones.length = 0;
  // water droplets removed

  // Create cyanobacteria
  for (let i = 0; i < level.cyanobacteriaCount; i++) {
    cyanobacteria.push(createCyanobacterium());
  }

  // Create static background particles for this level (so they don't flicker)
  backgroundParticles.length = 0;
  // Add drifting plant debris common to all levels for visual life
  for (let i = 0; i < 30; i++) {
    // On levels 3 and 4 use diatom particles (reddish / mustard hues). Otherwise use leaf/twig debris.
    if (levelNum === 3 || levelNum === 4) {
      // small elongated diatom-like particles
      const hue = (Math.random() < 0.5) ? (6 + Math.random() * 20) : (45 + Math.random() * 18); // reddish (6-26) or mustard (45-63)
      backgroundParticles.push({
        type: 'diatom',
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: 2 + Math.random() * 4,
        angle: Math.random() * Math.PI * 2,
        va: (Math.random() - 0.5) * 0.02,
        vx: (Math.random() - 0.5) * 0.12,
        vy: (Math.random() - 0.5) * 0.12,
        alpha: 0.25 + Math.random() * 0.45,
        hue: hue
      });
    } else {
      // leaf fragments and small twigs
      const isLeaf = Math.random() > 0.4;
      if (isLeaf) {
        backgroundParticles.push({
          type: 'debrisLeaf',
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          w: 6 + Math.random() * 12,
          h: 2 + Math.random() * 4,
          angle: Math.random() * Math.PI * 2,
          va: (Math.random() - 0.5) * 0.01,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          alpha: 0.25 + Math.random() * 0.35,
          hue: 80 + Math.random() * 80 // range of green-brown hues
        });
      } else {
        backgroundParticles.push({
          type: 'debrisTwig',
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          length: 8 + Math.random() * 24,
          thickness: 0.8 + Math.random() * 1.8,
          angle: Math.random() * Math.PI * 2,
          va: (Math.random() - 0.5) * 0.02,
          vx: (Math.random() - 0.5) * 0.2,
          vy: (Math.random() - 0.5) * 0.2,
          alpha: 0.2 + Math.random() * 0.3,
          hue: 25 + Math.random() * 30 // brownish hues
        });
      }
    }
  }

  // Create obstacles per level (rocks/debris)
  obstacles.length = 0;
  // Base obstacle count derived from cyanobacteria; increase solids by 25% for denser environment
  const baseObstacleCount = Math.max(3, Math.floor(level.cyanobacteriaCount / 2));
  const obstacleCount = Math.ceil(baseObstacleCount * 1.25);
  for (let i = 0; i < obstacleCount; i++) {
    obstacles.push({
      x: Math.random() * (canvas.width - 120) + 60,
      y: Math.random() * (canvas.height - 120) + 60,
      r: 12 + Math.random() * 28,
      vx: 0,
      vy: 0,
      angle: Math.random() * Math.PI * 2
    });
  }
  if (levelNum === 1) {
    // water droplet bubbles (static positions)
    for (let i = 0; i < 12; i++) {
      backgroundParticles.push({
        type: 'bubble',
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 20 + 8,
        alpha: 0.25 + Math.random() * 0.15
      });
    }
  } else if (levelNum === 2) {
    // moss texture blocks
    for (let i = 0; i < 12; i++) {
      backgroundParticles.push({
        type: 'moss',
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        w: 20 + Math.random() * 30,
        h: 3,
        alpha: 0.08
      });
    }
  } else if (levelNum === 3) {
    // soil particles
    for (let i = 0; i < 20; i++) {
      backgroundParticles.push({
        type: 'soil',
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 5 + 2,
        alpha: 0.2
      });
    }
  }

  // Fungus fields for all levels (use level-specific count if provided)
  fungusCells.length = 0;
  const fungusCount = (typeof level.fungusCount !== 'undefined') ? level.fungusCount : 6;
  if (fungusCount > 0) {
    for (let i = 0; i < fungusCount; i++) fungusCells.push(createFungus());
  }

  // Create hazards
  if (level.hazards.includes('nematodes') && level.nematodeCount) {
    for (let i = 0; i < level.nematodeCount; i++) {
      nematodes.push(createNematode());
    }
  }

  if (level.hazards.includes('uvLight') && level.uvLightCount) {
    for (let i = 0; i < level.uvLightCount; i++) {
      uvLightZones.push(createUVZone());
    }
  }

  if (level.hazards.includes('rotifers') && level.rotiferCount) {
    for (let i = 0; i < level.rotiferCount; i++) rotifers.push(createRotifer());
  }

  // (hydration pickups removed)

  // Reset player
  player.x = canvas.width / 2;
  player.y = canvas.height / 2;
  // Reset size to defaults at the start of each level
  player.width = DEFAULT_PLAYER_WIDTH;
  player.height = DEFAULT_PLAYER_HEIGHT;
  // Reset stylet size to defaults each level
  stylet.maxLength = 50;
  stylet.length = 0;
  player.invulnerable = false;
  player.invulnerableTimer = 0;
  player.vx = 0;
  player.vy = 0;
  player.lastDirX = 1;
  player.lastDirY = 0;

  // Reset game state
  levelTimer = 0;
  // Reset health to 4 hearts at the start of each level
  health = 4;
  // Show a start prompt for every level and wait for the player to press Space to begin
  // This was requested to restore level start prompts; the player can still skip by selecting Play after choosing a level
  gameState = 'levelStart';
  // ensure selector UI reflects the newly active level
  try { renderLevelSelector(); } catch (e) {}
}

// Start first level (begin at currentLevel)
initLevel(currentLevel);
try { renderLevelSelector(); } catch (e) {}

// Level selector and unlock persistence
const LEVEL_STORAGE_KEY = 'tardigrade_unlocked_levels_v1';
function loadUnlockedLevels() {
  try {
    const raw = localStorage.getItem(LEVEL_STORAGE_KEY);
    if (!raw) return new Set([1]);
    const arr = JSON.parse(raw);
    // ensure values are numbers (in case strings were stored previously)
    return new Set((arr || []).map(n => Number(n)));
  } catch (e) {
    return new Set([1]);
  }
}

function saveUnlockedLevels(set) {
  try {
    localStorage.setItem(LEVEL_STORAGE_KEY, JSON.stringify(Array.from(set)));
  } catch (e) {}
}

let unlockedLevels = loadUnlockedLevels();

// Render level selector into #levelsList
function renderLevelSelector() {
  const container = document.getElementById('levelsList');
  if (!container) return;
  container.innerHTML = '';
  const total = Object.keys(LEVELS).length;
  for (let i = 1; i <= total; i++) {
    const lvl = LEVELS[i];
    // wrapper is a div so we can include an inner play button (avoids nested-button issues)
    const btn = document.createElement('div');
    btn.className = 'level-button';
    if (!unlockedLevels.has(i)) btn.classList.add('locked');
    btn.dataset.level = String(i);

    // bind a numeric index for the closure to avoid any loop capture issues
    const idx = Number(i);

  const left = document.createElement('div');
    left.innerHTML = `<div class="name">${i}. ${lvl.name}</div><div class="meta">${lvl.description || ''}</div>`;

    // Right side gets an explicit inner play button (or disabled if locked)
    const right = document.createElement('div');
    const playBtn = document.createElement('button');
    playBtn.className = 'play-btn';
    playBtn.type = 'button';
    const isUnlocked = unlockedLevels.has(idx);
    const playableNow = isUnlocked || (idx === currentLevel);
    playBtn.textContent = playableNow ? 'Play' : 'Locked';
    playBtn.disabled = !playableNow;

    // mark active visually on wrapper
    if (idx === currentLevel) btn.classList.add('active');

    // clicking the wrapper name should also focus the play button
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (playableNow) {
        playBtn.focus();
      }
    });

    playBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      console.debug('Play button clicked', { idx, isUnlocked, currentLevel, unlockedLevels: Array.from(unlockedLevels) });
      if (!playableNow) return;
      currentLevel = idx;
      initLevel(currentLevel);
      gameState = 'playing';
      console.debug('Level selector started level', currentLevel);
      try { renderLevelSelector(); } catch (err) {}
    });

    right.appendChild(playBtn);
    btn.appendChild(left);
    btn.appendChild(right);
    container.appendChild(btn);
  }
}

// Reset unlocks button
const resetBtn = document.getElementById('resetUnlocks');
if (resetBtn) {
  resetBtn.addEventListener('click', () => {
    unlockedLevels = new Set([1]);
    saveUnlockedLevels(unlockedLevels);
    renderLevelSelector();
  });
}

renderLevelSelector();

// Input handling
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;

  if (e.key === ' ' && !stylet.active && gameState === 'playing') {
    e.preventDefault();
    extendStylet();
  }

  // Start level when in levelStart state (Spacebar)
  if (e.key === ' ' && gameState === 'levelStart') {
    e.preventDefault();
    gameState = 'playing';
  }

  // Restart current level: pressing 'r' will reinitialize the current level
  if (e.key.toLowerCase() === 'r') {
    e.preventDefault();
    // Reset health and reinitialize the current level cleanly
    health = 4;
    // Reset running score when restarting the level
    score = 0;
    initLevel(currentLevel);
  }

  // Next level
  if (e.key === 'Enter' && gameState === 'levelComplete') {
    if (currentLevel < Object.keys(LEVELS).length) {
      // Unlock next level and persist
      const next = currentLevel + 1;
      unlockedLevels.add(next);
      saveUnlockedLevels(unlockedLevels);
      renderLevelSelector();
      currentLevel = next;
      initLevel(currentLevel);
    } else {
      // Beat all levels, restart
      currentLevel = 1;
      health = 4;
      score = 0;
      initLevel(currentLevel);
      initLevel(currentLevel);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

// Extend stylet (feeding apparatus)
function extendStylet() {
  stylet.active = true;
  // Stylet comes from the head side based on the tardigrade's facing (player.direction)
  const headOffsetX = (player.direction === 1) ? 0 : player.width;
  stylet.x = player.x + headOffsetX;
  stylet.y = player.y + player.height / 2;
  stylet.length = 0;
  // Make the stylet extend in the direction the tardigrade is facing (use facingAngle)
  const fa = player.facingAngle || 0;
  // Invert stylet direction so it points opposite the visual facing (user requested inversion)
  stylet.dirX = -Math.cos(fa);
  stylet.dirY = -Math.sin(fa);
  stylet.targetX = stylet.x + (stylet.dirX * stylet.maxLength);
  stylet.targetY = stylet.y + (stylet.dirY * stylet.maxLength);

  // trigger mouth chomp animation
  player.mouthOpen = true;
  player.mouthTimer = 14; // frames of animation
}

// Draw tardigrade
function drawTardigrade() {
  // Hunt-mode threshold: used for visuals
  const HUNT_THRESHOLD_MET = (function() {
    // if any nematode exists, use 2x the average nematode width; otherwise default to 120
    if (nematodes.length > 0) {
      const avg = nematodes.reduce((s, n) => s + (n.width || 60), 0) / nematodes.length;
      return avg * 2;
    }
    return 120;
  })();
  const isHuntMode = (currentLevel === 4 && player.width >= HUNT_THRESHOLD_MET);

  ctx.save();
  // Translate to player center and rotate to facingAngle so the tardigrade faces last movement
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.rotate(player.facingAngle || 0);

  const bodyLength = player.width;
  const bodyHeight = player.height;

  // Animation phase for subtle movement
  const time = Date.now() * 0.001;
  const breathe = Math.sin(time * 2) * 0.03 + 1;

  // Draw a subtle aura if hunt mode is active
  if (isHuntMode) {
    ctx.save();
    ctx.translate(0, 0);
    const auraRadius = Math.max(bodyLength, bodyHeight) * 0.9;
    const g = ctx.createRadialGradient(0, 0, auraRadius * 0.2, 0, 0, auraRadius);
    g.addColorStop(0, 'rgba(255, 215, 80, 0.18)');
    g.addColorStop(0.6, 'rgba(255, 200, 60, 0.08)');
    g.addColorStop(1, 'rgba(255, 160, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Swimming wave and tilt (snake-like traveling wave along body)
  const waveAmplitude = 1.5; // half of previous amplitude
  const waveLength = bodyLength * 0.6;
  const swim = Math.sin(player.swimPhase) * waveAmplitude; // vertical bob (reduced)
  const tilt = Math.sin(player.swimPhase * 0.9) * 0.04; // smaller body tilt
  ctx.rotate(tilt);

  // Outer transparent cuticle layer (gives that glassy appearance)
  const cuticleGradient = ctx.createRadialGradient(-bodyLength * 0.1, -bodyHeight * 0.2, 0, 0, 0, bodyLength * 0.6);
  cuticleGradient.addColorStop(0, 'rgba(200, 220, 235, 0.4)');
  cuticleGradient.addColorStop(0.5, 'rgba(180, 200, 220, 0.25)');
  cuticleGradient.addColorStop(1, 'rgba(160, 180, 200, 0.1)');
  ctx.fillStyle = cuticleGradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyLength * 0.55, bodyHeight * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Main body segments (4 segments typical of tardigrades)
  const segments = [
  { x: -bodyLength * 0.25, width: bodyLength * 0.25, height: bodyHeight * 0.42 },
  // second segment enlarged by 30%
  { x: -bodyLength * 0.05, width: bodyLength * 0.28 * 1.3 * 0.75, height: bodyHeight * 0.48 * 1.3 * 0.75 },
    { x: bodyLength * 0.13, width: bodyLength * 0.26 * 0.75, height: bodyHeight * 0.45 * 0.75 },
    // back segment reduced by 40% (smaller posterior)
    { x: bodyLength * 0.3, width: bodyLength * 0.22 * 0.6, height: bodyHeight * 0.38 * 0.6 }
  ];

  // Compute and draw each segment with its own local transform so segments move separately
  const segmentWorld = []; // will hold computed world positions and tilts for leg attachment
  segments.forEach((seg, index) => {
    // compute a small offset and tilt for each segment to create a traveling wave
    const segPhase = player.swimPhase + index * 0.9; // slight phase offset per segment
    const segOffsetY = Math.sin(segPhase) * (waveAmplitude * 0.7);
    const segTilt = Math.sin(segPhase * 0.9) * 0.06; // small rotation per segment
    const segShiftX = Math.cos(segPhase) * (bodyLength * 0.01); // subtle fore/aft shift

    // Save world position for this segment (local coords after player translate/rotate)
    const worldX = seg.x + segShiftX;
    const worldY = segOffsetY;
    segmentWorld.push({ x: worldX, y: worldY, tilt: segTilt, width: seg.width, height: seg.height });

    // Body segment with realistic gradient
    const segGradient = ctx.createRadialGradient(
      worldX - seg.width * 0.3, worldY - seg.height * 0.3, 0,
      worldX, worldY, seg.height * 0.8
    );

    // Translucent body with slight color variation
    if (index === 1 || index === 2) {
      // Middle segments showing internal green (gut with algae/food)
      segGradient.addColorStop(0, 'rgba(220, 235, 245, 0.85)');
      segGradient.addColorStop(0.3, 'rgba(180, 210, 225, 0.75)');
      segGradient.addColorStop(0.6, 'rgba(120, 165, 145, 0.65)');
      segGradient.addColorStop(1, 'rgba(100, 140, 160, 0.7)');
    } else {
      // Head and tail segments
      segGradient.addColorStop(0, 'rgba(230, 240, 250, 0.9)');
      segGradient.addColorStop(0.4, 'rgba(200, 220, 235, 0.8)');
      segGradient.addColorStop(1, 'rgba(140, 170, 190, 0.75)');
    }

    // Draw the segment with its own transform
    ctx.save();
    ctx.translate(worldX, worldY);
    ctx.rotate(segTilt);
    ctx.fillStyle = segGradient;
    ctx.beginPath();
    ctx.ellipse(0, 0, seg.width * breathe, seg.height * breathe, 0, 0, Math.PI * 2);
    ctx.fill();

    // Segment outline (subtle cuticle edge)
    ctx.strokeStyle = 'rgba(120, 150, 170, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, seg.width * breathe, seg.height * breathe, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();

    // Wrinkles/folds between segments (drawn in body-local coords using world positions)
    if (index < segments.length - 1) {
      ctx.strokeStyle = 'rgba(100, 130, 150, 0.25)';
      ctx.lineWidth = 1.5;
      const foldX = worldX + seg.width * 0.8;
      ctx.beginPath();
      ctx.moveTo(foldX, -seg.height * 0.6 + worldY);
      ctx.lineTo(foldX, seg.height * 0.6 + worldY);
      ctx.stroke();
    }
  });

  // Update fungus cells: slow drifting at ~10% of cyanobacteria max speed
  fungusCells.forEach(f => {
    // initialize tiny velocity fields if missing
    if (typeof f.vx === 'undefined') f.vx = (Math.random() - 0.5) * CYANO_MAX_SPEED * 0.1;
    if (typeof f.vy === 'undefined') f.vy = (Math.random() - 0.5) * CYANO_MAX_SPEED * 0.1;

    // gentle random walk / drift
    f.vx += (Math.random() - 0.5) * 0.002;
    f.vy += (Math.random() - 0.5) * 0.002;

    // clamp to slow speed (10% of CYANO_MAX_SPEED)
    const maxF = CYANO_MAX_SPEED * 0.1;
    const fspeed = Math.hypot(f.vx, f.vy) || 0;
    if (fspeed > maxF) {
      const scale = maxF / fspeed;
      f.vx *= scale;
      f.vy *= scale;
    }

    f.x += f.vx;
    f.y += f.vy;

    // keep fungus in bounds
    f.x = Math.max(20, Math.min(canvas.width - 20, f.x));
    f.y = Math.max(20, Math.min(canvas.height - 20, f.y));
  });

  // Draw legs (4 pairs, stubby with claws)
  const legPairs = [
    { bodyX: -bodyLength * 0.2, segmentIndex: 0 },
    { bodyX: -bodyLength * 0.02, segmentIndex: 1 },
    { bodyX: bodyLength * 0.15, segmentIndex: 2 },
    { bodyX: bodyLength * 0.28, segmentIndex: 3 }
  ];

  // Move the back leg pair 40% toward the back edge of the last body segment
  // Calculate posterior edge of last segment (center + half width)
  const lastSegCenterX = bodyLength * 0.3;
  const lastSegHalfWidth = (bodyLength * 0.22) * 0.5; // matches segment definition
  const posteriorEdgeX = lastSegCenterX + lastSegHalfWidth;
  const backLegIndex = legPairs.length - 1;
  // move 40% of the distance from current leg base to posterior edge
  legPairs[backLegIndex].bodyX = legPairs[backLegIndex].bodyX + (posteriorEdgeX - legPairs[backLegIndex].bodyX) * 0.4;

  // Legs act like clawed swimmer-arms that paddle front-to-back.
  legPairs.forEach((pair, pairIndex) => {
    // Only animate legs when the tardigrade is moving
    const isMoving = Math.hypot(player.vx || 0, player.vy || 0) > 0.05 || keys['w'] || keys['a'] || keys['s'] || keys['d'];
    // phase base so front legs lead and back legs follow (zero when idle)
  // make legs 80% slower: reduce the swimPhase multiplier
  const basePhase = isMoving ? (player.swimPhase * 0.48 + pairIndex * 0.9) : 0;

    [-1, 1].forEach(side => {
      ctx.save();
      // position the leg base on the segment that this pair belongs to
      const segPos = segmentWorld[pair.segmentIndex] || { x: pair.bodyX, y: 0 };
      const baseY = side * bodyHeight * 0.35 + segPos.y;
      ctx.translate(segPos.x, baseY);

      // stroke value drives power/recovery: positive -> power stroke (push back), negative -> recovery (sweep forward)
  const legPhase = basePhase + side * 0.25;
  // if not moving, keep stroke 0 so legs don't paddle
  const stroke = isMoving ? Math.sin(legPhase) : 0;

      // define arm geometry
      const shoulderX = 0;
      const shoulderY = 0;
  // how far the claw reaches from shoulder; shorten back leg pair by 50%
  const isBackPair = (pairIndex === backLegIndex);
  // Shorten legs by 25% overall; back pair remain proportionally shorter
  // Shorten legs by 50%
  const reach = bodyLength * 0.18 * (isBackPair ? 0.5 : 1) * 0.75 * 0.5;
      // end point moves from forward (negative x) to backward (positive x)
      const endX = (bodyLength * 0.08) + stroke * reach;
      const endY = side * (bodyHeight * 0.28 + Math.abs(stroke) * 2);

      // Draw the arm as a tapered stroke (powerful stroke thicker)
      const power = Math.max(0, stroke); // power stroke portion
      const armWidth = 2 + power * 3;
      const armGradient = ctx.createLinearGradient(0, 0, endX, endY);
      armGradient.addColorStop(0, 'rgba(180,210,225,0.9)');
      armGradient.addColorStop(1, 'rgba(140,170,190,0.9)');

      ctx.strokeStyle = armGradient;
      ctx.lineWidth = armWidth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      // a subtle curve: control point depends on stroke and side
      const cpX = shoulderX + (endX - shoulderX) * 0.5;
      const cpY = shoulderY + (endY - shoulderY) * 0.3 * -side;
      ctx.quadraticCurveTo(cpX, cpY, endX, endY);
      ctx.stroke();

      // Draw claws at tip (three small curved claws)
  ctx.fillStyle = 'rgba(80,100,120,0.95)';
  // reduce claw spread for back legs to match shorter reach
  const clawSpread = (6 + power * 6) * (isBackPair ? 0.5 : 1);
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath();
        // small triangle/arc for claw
        const tipX = endX + (c * 0.012 * bodyLength) - (stroke * 1.5);
        const tipY = endY + (c * 1.8);
        ctx.moveTo(endX, endY);
        ctx.lineTo(tipX + (side * 3), tipY - 2);
        ctx.lineTo(tipX + (side * 2), tipY + 3);
        ctx.closePath();
        ctx.fill();
      }

      // small highlight along arm
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY - 0.5);
      ctx.quadraticCurveTo(cpX, cpY - 0.8, endX - 1, endY - 1);
      ctx.stroke();

      ctx.restore();
    });
  });

  // Head region details
  ctx.save();
  // translate head a little to follow swim bob
  ctx.translate(-bodyLength * 0.25, swim * 0.08);

  // Mouth opening (pharyngeal bulb visible)
  // Mouth opening - animate chomping by scaling vertical radius when mouthOpen
  const mouthOpenFactor = player.mouthOpen ? (0.6 + Math.sin((player.mouthTimer / 14) * Math.PI) * 0.6) : 0.6;
  ctx.fillStyle = 'rgba(80, 100, 120, 0.6)';
  ctx.beginPath();
  ctx.ellipse(-bodyLength * 0.15, 0, bodyLength * 0.08, bodyHeight * 0.15 * mouthOpenFactor, 0, 0, Math.PI * 2);
  ctx.fill();

  // Mouth ring
  ctx.strokeStyle = 'rgba(100, 120, 140, 0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(-bodyLength * 0.15, 0, bodyLength * 0.08, bodyHeight * 0.15, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Stylets (feeding apparatus) - small dark lines
  ctx.strokeStyle = 'rgba(60, 80, 100, 0.7)';
  ctx.lineWidth = 1;
  [-1, 1].forEach(side => {
    ctx.beginPath();
    ctx.moveTo(-bodyLength * 0.15, side * bodyHeight * 0.08);
    // slightly retract/extend stylets with mouth animation for visual feedback
    const styletAnimOffset = player.mouthOpen ? Math.max(0, (player.mouthTimer / 14) * 2) : 0;
    ctx.lineTo(-bodyLength * 0.2 - styletAnimOffset, side * bodyHeight * 0.12);
    ctx.stroke();
  });

  // Eye spots (simple photoreceptors)
  const eyeX = -bodyLength * 0.08;
  [-1, 1].forEach(side => {
    const eyeY = side * bodyHeight * 0.25;

  // Eye spot (green photoreceptors)
  const eyeGradient = ctx.createRadialGradient(eyeX, eyeY, 0, eyeX, eyeY, 2.5);
  eyeGradient.addColorStop(0, 'rgba(160, 240, 160, 0.95)');
  eyeGradient.addColorStop(1, 'rgba(40, 110, 50, 0.6)');
    ctx.fillStyle = eyeGradient;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();

  // Internal structures visible through translucent body
  // Gut/digestive tract
  ctx.strokeStyle = 'rgba(100, 140, 120, 0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-bodyLength * 0.2, 0);
  ctx.quadraticCurveTo(0, bodyHeight * 0.1, bodyLength * 0.25, 0);
  ctx.stroke();

  // Nerve cord (ventral nerve cord)
  ctx.strokeStyle = 'rgba(120, 140, 160, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-bodyLength * 0.2, bodyHeight * 0.2);
  ctx.lineTo(bodyLength * 0.25, bodyHeight * 0.2);
  ctx.stroke();

  // Texture/granularity for realistic appearance
  for (let i = 0; i < 15; i++) {
    const px = (Math.random() - 0.5) * bodyLength * 0.8;
    const py = (Math.random() - 0.5) * bodyHeight * 0.7;
    ctx.fillStyle = `rgba(140, 160, 180, ${Math.random() * 0.15})`;
    ctx.beginPath();
    ctx.arc(px, py, Math.random() * 1.5 + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight on top (wet/translucent appearance)
  const highlightGradient = ctx.createRadialGradient(
    -bodyLength * 0.1, -bodyHeight * 0.25, 0,
    0, -bodyHeight * 0.15, bodyLength * 0.4
  );
  highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  highlightGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
  highlightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = highlightGradient;
  ctx.beginPath();
  ctx.ellipse(-bodyLength * 0.05, -bodyHeight * 0.2, bodyLength * 0.35, bodyHeight * 0.25, 0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  // after drawing body restore rotation applied earlier
  // (outermost ctx.restore() at end of function handles it)
}

// Draw cyanobacterium
function drawCyanobacterium(c) {
  if (c.segments.length === 0) return; // Skip if all segments eaten

  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);

  // Pulsing effect
  const pulse = Math.sin(Date.now() * 0.003 + c.pulsePhase) * 0.05 + 1;

  // Draw mucilage sheath around entire filament
  const totalLength = c.segments.length > 0 ? c.segments[c.segments.length - 1].offset + c.segments[0].radius * 2 : 0;
  // No solid rectangular backdrop — keep the filament background transparent so cells blend with level

  // Draw each cell segment
  c.segments.forEach((segment, index) => {
    const currentRadius = segment.radius * pulse;
    const yPos = segment.offset;

    // Cell body gradient (blue-green with banding)
    const cellGradient = ctx.createRadialGradient(0, yPos - currentRadius * 0.3, 0, 0, yPos, currentRadius);
    cellGradient.addColorStop(0, '#5DFDCB');
    cellGradient.addColorStop(0.3, '#2DD4BF');
    cellGradient.addColorStop(0.6, '#14B8A6');
    cellGradient.addColorStop(1, '#0D9488');
    ctx.fillStyle = cellGradient;
    ctx.beginPath();
    ctx.arc(0, yPos, currentRadius, 0, Math.PI * 2);
    ctx.fill();

    // Cell wall/membrane
    ctx.strokeStyle = '#0A5F56';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, yPos, currentRadius, 0, Math.PI * 2);
    ctx.stroke();

    // Internal structures (thylakoids) - horizontal bands
    ctx.strokeStyle = 'rgba(10, 80, 70, 0.4)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      const bandY = yPos + (i - 0.5) * (currentRadius * 0.8);
      ctx.beginPath();
      ctx.moveTo(-currentRadius * 0.6, bandY);
      ctx.lineTo(currentRadius * 0.6, bandY);
      ctx.stroke();
    }

    // Heterocyst (specialized cell) - occasionally darker
    if (index % 7 === 0 && c.segments.length > 3) {
      ctx.fillStyle = 'rgba(139, 119, 77, 0.4)';
      ctx.beginPath();
      ctx.arc(0, yPos, currentRadius * 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cell division line between segments
    if (index < c.segments.length - 1) {
      ctx.strokeStyle = 'rgba(10, 60, 55, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const divisionY = yPos + currentRadius * 0.95;
      ctx.moveTo(-currentRadius * 0.8, divisionY);
      ctx.lineTo(currentRadius * 0.8, divisionY);
      ctx.stroke();
    }
  });

  ctx.restore();
}

// Draw stylet (feeding tube)
function drawStylet() {
  if (!stylet.active) return;

  const startX = stylet.x;
  const startY = stylet.y;
  const endX = startX + (stylet.dirX * stylet.length);
  const endY = startY + (stylet.dirY * stylet.length);

  // Stylet is a hollow needle-like structure
  // Outer sheath (translucent)
  ctx.strokeStyle = 'rgba(180, 200, 220, 0.7)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Inner tube (darker, for feeding)
  ctx.strokeStyle = 'rgba(100, 120, 140, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Sharp tip
  ctx.fillStyle = 'rgba(80, 100, 120, 0.9)';
  ctx.beginPath();
  // Pointed tip
  ctx.moveTo(endX, endY);
  ctx.lineTo(endX + stylet.dirX * 4, endY + stylet.dirY * 4);
  ctx.lineTo(endX + stylet.dirX * 2 - stylet.dirY * 2, endY + stylet.dirY * 2 + stylet.dirX * 2);
  ctx.lineTo(endX + stylet.dirX * 2 + stylet.dirY * 2, endY + stylet.dirY * 2 - stylet.dirX * 2);
  ctx.closePath();
  ctx.fill();

  // Highlight on stylet for glassy appearance
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(startX, startY - 1);
  ctx.lineTo(endX - stylet.direction * 2, stylet.y - 1);
  ctx.stroke();
}

// Draw nematode (predator)
function drawNematode(n) {
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.rotate(n.angle);

  const time = Date.now() * 0.001;
  const wiggle = Math.sin(time * 4 + n.wigglePhase) * 3;

  // Body - segmented worm
  const segments = 8;
  // Create a horizontal gradient so the body reads as brown with a light-yellow rim
  const bodyGrad = ctx.createLinearGradient(-n.width / 2, 0, n.width / 2, 0);
  if (n.huntingPlayer) {
    // hunting: slightly reddish-brown core with warm yellow rim
    bodyGrad.addColorStop(0, 'rgba(230,200,120,0.95)'); // light-yellow rim
    bodyGrad.addColorStop(0.5, 'rgba(160,80,60,0.95)'); // core brown
    bodyGrad.addColorStop(1, 'rgba(200,120,90,0.95)');
  } else {
    // normal: yellow rim to brown core
    bodyGrad.addColorStop(0, 'rgba(240,220,140,0.9)'); // light-yellow rim
    bodyGrad.addColorStop(0.5, 'rgba(120,70,40,0.95)');   // core brown
    bodyGrad.addColorStop(1, 'rgba(100,60,35,0.95)');
  }
  ctx.strokeStyle = bodyGrad;
  ctx.lineWidth = n.height;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i < segments; i++) {
    const t = i / segments;
    const x = -n.width / 2 + t * n.width;
    const y = Math.sin(t * Math.PI * 4 + wiggle) * 4;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Mouth/head with rim shading
  const headGrad = ctx.createRadialGradient(n.width / 2 - 2, 0, 1, n.width / 2, 0, n.height);
  if (n.huntingPlayer) {
    headGrad.addColorStop(0, 'rgba(255,180,150,0.95)');
    headGrad.addColorStop(1, 'rgba(180,70,60,0.95)');
  } else {
    headGrad.addColorStop(0, 'rgba(255,240,180,0.9)');
    headGrad.addColorStop(1, 'rgba(160,100,70,0.95)');
  }
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(n.width / 2, 0, n.height / 2 + 2, 0, Math.PI * 2);
  ctx.fill();

  // Eye spots
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  [-1, 1].forEach(side => {
    ctx.beginPath();
    ctx.arc(n.width / 2 - 5, side * 3, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();

  // If this nematode is vulnerable to being hunted, draw a pulsing reticle around it
  const isVulnerable = (currentLevel === 4 && player.width >= ((n.width || 60) * 2));
  if (isVulnerable) {
    const time = Date.now() * 0.001;
    const pulse = (Math.sin(time * 3) * 0.5 + 0.5) * 0.6 + 0.2; // 0.2..0.8
    const r = Math.max(n.width, n.height) * 0.9 + 6;
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(255,220,80,${pulse})`;
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Draw UV light zone
function drawUVZone(zone) {
  const pulse = Math.sin(Date.now() * 0.002 + zone.pulsePhase) * 0.2 + 0.8;
  const currentRadius = zone.radius * pulse;

  // Outer glow
  const gradient = ctx.createRadialGradient(zone.x, zone.y, 0, zone.x, zone.y, currentRadius);
  gradient.addColorStop(0, `rgba(200, 100, 255, ${zone.intensity * 0.4})`);
  gradient.addColorStop(0.5, `rgba(180, 80, 255, ${zone.intensity * 0.2})`);
  gradient.addColorStop(1, 'rgba(160, 60, 255, 0)');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(zone.x, zone.y, currentRadius, 0, Math.PI * 2);
  ctx.fill();

  // Warning symbol
  ctx.fillStyle = `rgba(255, 255, 0, ${pulse * 0.6})`;
  ctx.font = 'bold 20px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠', zone.x, zone.y);
}

// (water droplet drawing removed)

// Draw UI elements
function drawUI() {
  const level = LEVELS[currentLevel];

  // Hunt toast state (one-time notification when player becomes big enough)
  if (typeof window.huntToastShown === 'undefined') window.huntToastShown = false;
  // Compute threshold similar to drawTardigrade
  const HUNT_THRESHOLD_MET_UI = (function() {
    if (nematodes.length > 0) {
      const avg = nematodes.reduce((s, n) => s + (n.width || 60), 0) / nematodes.length;
      return avg * 2;
    }
    return 120;
  })();
  const isHuntModeUI = (currentLevel === 4 && player.width >= HUNT_THRESHOLD_MET_UI);

  // Health
  ctx.fillStyle = '#E74C3C';
  ctx.font = 'bold 18px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('❤'.repeat(health), 10, 30);

  // Running score is shown in the DOM under the title; mirror the value there
  const scoreEl = document.getElementById('score');
  if (scoreEl) scoreEl.textContent = `Score: ${score}`;

  // (hydration UI removed)

  // Level progress
  ctx.fillStyle = '#2C3E50';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(`Level ${currentLevel}: ${level.name}`, canvas.width - 10, 30);
  ctx.font = '14px Arial';
  // Show remaining cyanobacteria filaments and remaining fungus for all levels
  ctx.fillText(`Remaining filaments: ${cyanobacteria.length}  |  Fungus: ${fungusCells.length}`, canvas.width - 10, 50);

  // Game over or level complete
  if (gameState === 'gameOver') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#E74C3C';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 30);

    ctx.fillStyle = '#FFF';
    ctx.font = '24px Arial';
    ctx.fillText(`Final filaments eaten.`, canvas.width / 2, canvas.height / 2 + 20);
  ctx.fillText('Restart: R', canvas.width / 2, canvas.height / 2 + 60);
  }

  if (gameState === 'levelComplete') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#2ECC71';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL COMPLETE!', canvas.width / 2, canvas.height / 2 - 30);

  ctx.fillStyle = '#FFF';
  ctx.font = '24px Arial';
  // When level 2 completes, also report remaining fungus so the player sees both counts
  if (currentLevel === 2) {
    ctx.fillText(`Filaments remaining: ${cyanobacteria.length}  |  Fungus remaining: ${fungusCells.length}`, canvas.width / 2, canvas.height / 2 + 20);
  } else {
    ctx.fillText(`Filaments remaining: ${cyanobacteria.length}`, canvas.width / 2, canvas.height / 2 + 20);
  }
    if (currentLevel < Object.keys(LEVELS).length) {
      ctx.fillText('Press ENTER for Next Level', canvas.width / 2, canvas.height / 2 + 60);
    } else {
  ctx.fillText('YOU WIN! Restart: R', canvas.width / 2, canvas.height / 2 + 60);
    }
  }

  // Ensure level selector reflects unlocked levels in case UI is visible
  try { renderLevelSelector(); } catch (e) {}

  // Level start prompt box (instructions before the level begins)
  if (gameState === 'levelStart') {
    const boxW = Math.min(720, canvas.width - 80);
    const boxH = 160;
    const boxX = (canvas.width - boxW) / 2;
    const boxY = (canvas.height - boxH) / 2;
    const radius = 12;

    // subtle shadow behind the box
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(boxX + 6, boxY + 8, boxW, boxH);

    // rounded box background
    ctx.beginPath();
    ctx.moveTo(boxX + radius, boxY);
    ctx.lineTo(boxX + boxW - radius, boxY);
    ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + radius);
    ctx.lineTo(boxX + boxW, boxY + boxH - radius);
    ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - radius, boxY + boxH);
    ctx.lineTo(boxX + radius, boxY + boxH);
    ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - radius);
    ctx.lineTo(boxX, boxY + radius);
    ctx.quadraticCurveTo(boxX, boxY, boxX + radius, boxY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(18, 24, 30, 0.92)';
    ctx.fill();

    // box border
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Title
    ctx.fillStyle = '#FFF';
    ctx.font = '20px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('Level Start - ' + level.name, boxX + boxW / 2, boxY + 32);

    // Instruction text per level (dynamic)
    ctx.font = '14px Arial';
    // Special override for Level 3 per request
    if (currentLevel === 3) {
      // First, the main instruction line
      ctx.fillText('Go deep sea diving.', boxX + boxW / 2, boxY + 60);
      // Second line: emphasis warning (smaller, lighter)
  ctx.font = '13px Arial';
  ctx.fillStyle = '#E6E6E6';
  ctx.fillText('Beware of the Nematode predators! Get bigger to survive!', boxX + boxW / 2, boxY + 84);
      // restore fill for other UI elements
      ctx.fillStyle = '#FFF';
      ctx.font = '14px Arial';
    } else {
      const desc = level.description || '';
      const lines = [];
      if (desc) lines.push(desc);
      // add hazard hints
      if (level.hazards && level.hazards.length) {
        const hazardHints = [];
        if (level.hazards.includes('nematodes')) hazardHints.push('Watch out for Nematode predators.');
        if (level.hazards.includes('uvLight')) hazardHints.push('Avoid UV light zones or you will take damage.');
        if (level.fungusCount && level.fungusCount > 0) hazardHints.push('Fungus fields affect movement; interact carefully.');
        if (hazardHints.length) lines.push(hazardHints.join(' '));
      }

      // show up to two lines of guidance
      if (lines.length > 0) {
        ctx.fillText(lines[0], boxX + boxW / 2, boxY + 60);
        if (lines[1]) {
          ctx.font = '13px Arial';
          ctx.fillStyle = '#E6E6E6';
          ctx.fillText(lines[1], boxX + boxW / 2, boxY + 84);
          ctx.fillStyle = '#FFF';
        }
      }
    }

    // Start hint
    ctx.font = '14px Arial';
    ctx.fillStyle = '#BFDFFF';
    ctx.fillText('Press SPACE to start', boxX + boxW / 2, boxY + boxH - 28);
  }

  // Hunt mode HUD badge
  if (isHuntModeUI) {
    // small badge top-left under health
    ctx.save();
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 200, 60, 0.95)';
    ctx.fillText('HUNT MODE', 10, 54);
    ctx.restore();

    // show a one-time toast to indicate the mechanic the first time
    if (!window.huntToastShown) {
      window.huntToastShown = true;
      // small translucent toast at center-top
      const toastW = 360;
      const toastH = 36;
      const tx = (canvas.width - toastW) / 2;
      const ty = 70;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      roundRect(ctx, tx, ty, toastW, toastH, 6, true, false);
      ctx.fillStyle = '#FFD88A';
      ctx.font = '16px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('You are big enough to hunt nematodes!', canvas.width / 2, ty + toastH / 2 + 6);
    }
  }
}

// small helper: rounded rect
function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (typeof stroke === 'undefined') stroke = true;
  if (typeof r === 'undefined') r = 5;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// Check collision
function checkCollision(rect1, rect2) {
  return rect1.x < rect2.x + rect2.width &&
         rect1.x + rect1.width > rect2.x &&
         rect1.y < rect2.y + rect2.height &&
         rect1.y + rect1.height > rect2.y;
}

// Circular collision
function checkCircularCollision(x1, y1, r1, x2, y2, r2) {
  const dx = x1 - x2;
  const dy = y1 - y2;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance < r1 + r2;
}

// Take damage
function takeDamage() {
  if (player.invulnerable) return;

  health--;
  player.invulnerable = true;
  player.invulnerableTimer = 120; // 2 seconds at 60fps

  if (health <= 0) {
    gameState = 'gameOver';
  }
}

// Update game
function update() {
  if (gameState !== 'playing') return;

  const level = LEVELS[currentLevel];
  levelTimer++;

  // Swimming animation phase advances continuously (slower for reduced animation)
  player.swimPhase += 0.04; // controls bobbing speed (50% slower)

  // Gentle auto-drift to simulate swimming if no input (keeps life-like motion)
  // Use velocity-based movement so the tardigrade can swim in multiple directions
  let moveX = 0, moveY = 0;
  if (keys['w']) moveY -= 1;
  if (keys['s']) moveY += 1;
  if (keys['a']) moveX -= 1;
  if (keys['d']) moveX += 1;

  if (moveX !== 0 || moveY !== 0) {
    const mag = Math.hypot(moveX, moveY) || 1;
    player.vx = (moveX / mag) * player.speed;
    player.vy = (moveY / mag) * player.speed;
    player.lastDirX = moveX / mag;
    player.lastDirY = moveY / mag;
    player.direction = player.lastDirX >= 0 ? 1 : -1;
    // Update target facing angle based on last movement (inverted by PI earlier)
    player.targetFacingAngle = Math.atan2(player.lastDirY, player.lastDirX) + Math.PI;
    // head should move in the direction of movement
    player.x += player.vx;
    player.y += player.vy;
  } else {
    // subtle idle bob
    player.y += Math.sin(player.swimPhase) * 0.2;
  }

  // Update facing angle so the tardigrade always faces the last movement direction
  // Smoothly interpolate facingAngle toward targetFacingAngle using shortest-path interpolation
  const a = player.facingAngle || 0;
  const b = player.targetFacingAngle || a;
  // compute shortest angular difference
  let diff = (b - a + Math.PI * 3) % (Math.PI * 2) - Math.PI;
  const rotateSpeed = 0.12; // radians per frame smoothing factor
  player.facingAngle = a + diff * rotateSpeed;

  // Mouth chomp timer decrement
  if (player.mouthOpen) {
    player.mouthTimer--;
    if (player.mouthTimer <= 0) {
      player.mouthOpen = false;
      player.mouthTimer = 0;
    }
  }

  // Move player
  if (keys['w']) player.y -= player.speed;
  if (keys['s']) player.y += player.speed;
  if (keys['a']) {
    player.x -= player.speed;
    player.direction = -1;
  }
  if (keys['d']) {
    player.x += player.speed;
    player.direction = 1;
  }

  // Keep player in bounds
  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
  player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));

  // Resolve collisions with circular obstacles to make them solid for the tardigrade
  // Use the player's center as approximate collision point and push the player out of obstacles
  const playerCenterX = player.x + player.width / 2;
  const playerCenterY = player.y + player.height / 2;
  const playerRadius = Math.max(player.width, player.height) * 0.45; // approx

  obstacles.forEach(ob => {
    let dx = playerCenterX - ob.x;
    let dy = playerCenterY - ob.y;
    let dist = Math.hypot(dx, dy);
    if (dist === 0) {
      // nudged slightly to avoid divide by zero
      dx = 1; dy = 0; dist = 1;
    }
    const minDist = ob.r + playerRadius;
    if (dist < minDist) {
      const overlap = minDist - dist;

      const playerLarge = player.width >= DEFAULT_PLAYER_WIDTH * 3; // 300% size

      if (playerLarge) {
        // push obstacle away from player center
        const nx = (ob.x - playerCenterX) / dist;
        const ny = (ob.y - playerCenterY) / dist;
        const pushFactor = 0.65; // how aggressively the player moves obstacles

        // move obstacle out of overlap and give it some velocity
        ob.x += nx * overlap * pushFactor;
        ob.y += ny * overlap * pushFactor;
        ob.vx += nx * overlap * 0.12;
        ob.vy += ny * overlap * 0.12;

        // keep obstacle in bounds
        ob.x = Math.max(ob.r, Math.min(canvas.width - ob.r, ob.x));
        ob.y = Math.max(ob.r, Math.min(canvas.height - ob.r, ob.y));
      } else {
        // regular behavior: push player out of obstacle
        const pushX = (dx / dist) * overlap;
        const pushY = (dy / dist) * overlap;
        player.x += pushX;
        player.y += pushY;
        // zero out immediate velocity to avoid tunneling through obstacle
        player.vx = 0;
        player.vy = 0;
      }
    }
  });

  // integrate obstacle velocities (simple damping)
  obstacles.forEach(ob => {
    if (ob.vx || ob.vy) {
      ob.x += ob.vx;
      ob.y += ob.vy;
      // damping
      ob.vx *= 0.88;
      ob.vy *= 0.88;
      // clamp to bounds
      ob.x = Math.max(ob.r, Math.min(canvas.width - ob.r, ob.x));
      ob.y = Math.max(ob.r, Math.min(canvas.height - ob.r, ob.y));
    }
  });

  // Re-apply bounds after pushing
  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
  player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));

  // Update invulnerability
  if (player.invulnerable) {
    player.invulnerableTimer--;
    if (player.invulnerableTimer <= 0) {
      player.invulnerable = false;
    }
  }

  // dehydration mechanic removed

  // Update stylet
    if (stylet.active) {
  // align to player's head position using facingAngle to compute head offset
  const faceX = Math.cos(player.facingAngle || 0);
  // head offset: project a small forward offset from center to the head side
  const halfW = player.width / 2;
  const halfH = player.height / 2;
  // head world position approximated by adding directional offset from center
  const centerX = player.x + halfW;
  const centerY = player.y + halfH;
  const headWorldX = centerX + (Math.cos(player.facingAngle || 0) * halfW * 0.9);
  const headWorldY = centerY + (Math.sin(player.facingAngle || 0) * halfH * 0.9);
  stylet.x = headWorldX;
  stylet.y = headWorldY + Math.sin(player.swimPhase) * 0.24;
      stylet.length += stylet.speed;

      const styletTipX = stylet.x + stylet.dirX * stylet.length;
      const styletTipY = stylet.y + stylet.dirY * stylet.length;

      // Check if stylet hit a fungus cell (allow eating fungus)
      for (let fi = fungusCells.length - 1; fi >= 0; fi--) {
        const f = fungusCells[fi];
        const fdx = styletTipX - f.x;
        const fdy = styletTipY - f.y;
        const fdist = Math.hypot(fdx, fdy);
        if (fdist < f.r + 4) {
          // shrink fungus gradually (10% per hit)
          f.r *= 0.9;
          // disable stylet after eating
          stylet.active = false;
          // Scale stylet by 0.5% when fungus is eaten
          stylet.maxLength = stylet.maxLength * 1.005;
          stylet.length = Math.min(stylet.length * 1.005, stylet.maxLength);
          // Grow the tardigrade by 2% when it eats fungus, preserving center
          const FUNGUS_GROWTH = 1.005;
          if (typeof centerX !== 'undefined' && typeof centerY !== 'undefined') {
            const oldCenterX = centerX;
            const oldCenterY = centerY;
            player.width = player.width * FUNGUS_GROWTH;
            player.height = player.height * FUNGUS_GROWTH;
            // Reposition so center remains the same
            player.x = oldCenterX - player.width / 2;
            player.y = oldCenterY - player.height / 2;
            // Keep player in bounds after growth
            player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
            player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
          }
          // Slow the tardigrade by 5% when it eats fungus (small penalty)
          player.speed = (player.speed || 1) * 0.95;
          // Prevent speed from becoming impractically small
          player.speed = Math.max(0.3, player.speed);
          // remove fungus if it's very small and award a point
          if (f.r < 6) {
            fungusCells.splice(fi, 1);
            score += 1; // 1 point per fungus eaten
          }
          break;
        }
      }

      // Check if stylet hit cyanobacterium
      for (let i = cyanobacteria.length - 1; i >= 0; i--) {
        const c = cyanobacteria[i];
        if (c.segments.length === 0) continue; // Skip empty filaments

        // Check collision with each segment
        let hitSegment = false;
        for (let j = 0; j < c.segments.length; j++) {
          const segment = c.segments[j];
          // Calculate segment position in world space
          const segmentWorldX = c.x + Math.cos(c.angle + Math.PI / 2) * segment.offset;
          const segmentWorldY = c.y + Math.sin(c.angle + Math.PI / 2) * segment.offset;

          const dx = styletTipX - segmentWorldX;
          const dy = styletTipY - segmentWorldY;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < segment.radius + 5) {
            hitSegment = true;

            // Eat 1 segment for predictable scoring (value = 1 point per segment)
            c.segments.splice(j, 1);

            // Grow the tardigrade by 2% per cyanobacteria segment eaten
            const GROWTH_FACTOR = 1.02;
            // centerX/centerY are defined above in this block as the player's center
            if (typeof centerX !== 'undefined' && typeof centerY !== 'undefined') {
              const oldCenterX = centerX;
              const oldCenterY = centerY;

              player.width = player.width * GROWTH_FACTOR;
              player.height = player.height * GROWTH_FACTOR;

              // As the tardigrade grows, its feeding stylet should scale up slightly (0.5%)
              stylet.maxLength = stylet.maxLength * 1.005;
              // If a stylet is currently extended, scale its current length proportionally and clamp
              stylet.length = Math.min(stylet.length * 1.005, stylet.maxLength);

              // Reposition top-left so the center remains the same
              player.x = oldCenterX - player.width / 2;
              player.y = oldCenterY - player.height / 2;

              // Keep player in bounds after growth
              player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
              player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
            }

            // Recalculate offsets for remaining segments
            c.segments.forEach((seg, idx) => {
              seg.offset = idx * (seg.radius * 2 - 1);
            });

            // Speed up slightly when eating cyanobacteria: +2.5% per segment (only on level 2)
            if (currentLevel === 2) {
              player.speed = (player.speed || 1) * 1.025;
              // Cap maximum speed to avoid runaway (sensible upper bound)
              player.speed = Math.min(3.0, player.speed);
            }

            // Award 1 point per cyanobacteria segment eaten
            score += 1;
            stylet.active = false;

            // If all segments eaten, remove filament (do NOT respawn)
            if (c.segments.length === 0) {
              cyanobacteria.splice(i, 1);
            }

            break;
          }
        }

        if (hitSegment) break;
      }

      // Allow stylet to hit nematodes on Level 4 when player is at least 200% of nematode width
      if (currentLevel === 4) {
        for (let ni = nematodes.length - 1; ni >= 0; ni--) {
          const n = nematodes[ni];
          const ndx = styletTipX - n.x;
          const ndy = styletTipY - n.y;
          const ndist = Math.hypot(ndx, ndy);
          const nemRadius = Math.max(n.width || 1, n.height || 1) / 2;
          if (ndist < nemRadius + 4) {
            if (player.width >= ((n.width || 1) * 2)) {
              // mark nematode as hunted; actual removal and reward happen once after the update loop
              n.huntedByPlayer = true;
              stylet.active = false;
              break;
            }
          }
        }
      }

      // Retract stylet if it reaches max length
      if (stylet.length >= stylet.maxLength) {
        stylet.active = false;
      }
    }
        const startY = player.y + player.height / 2 + Math.sin(player.swimPhase) * 0.24;
  // Update cyanobacteria
  cyanobacteria.forEach(c => {
    if (c.segments.length === 0) return; // Skip empty filaments

    // clamp cyanobacteria velocity to max speed
    const speed = Math.hypot(c.vx, c.vy) || 0;
    if (speed > CYANO_MAX_SPEED) {
      const scale = CYANO_MAX_SPEED / speed;
      c.vx *= scale;
      c.vy *= scale;
    }

    c.x += c.vx;
    c.y += c.vy;
    c.angle += c.rotationSpeed;

    // Calculate bounds based on filament length
    const maxRadius = c.segments.length > 0 ?
      Math.max(...c.segments.map(s => s.radius)) : 10;
    const filamentLength = c.segments.length > 0 ?
      c.segments[c.segments.length - 1].offset + maxRadius : maxRadius;

    const padding = Math.max(maxRadius, filamentLength / 2) + 10;

    // Bounce off walls
    if (c.x < padding || c.x > canvas.width - padding) c.vx *= -1;
    if (c.y < padding || c.y > canvas.height - padding) c.vy *= -1;

    // Keep in bounds
    c.x = Math.max(padding, Math.min(canvas.width - padding, c.x));
    c.y = Math.max(padding, Math.min(canvas.height - padding, c.y));

    // Simple obstacle avoidance: if a filament center is within obstacle radius + buffer, nudge away
    obstacles.forEach(ob => {
      const dx = c.x - ob.x;
      const dy = c.y - ob.y;
      const dist = Math.hypot(dx, dy) || 1;
      const minDist = ob.r + 10;
      if (dist < minDist) {
        // push filament outwards
        const push = (minDist - dist) * 0.05;
        c.vx += (dx / dist) * push;
        c.vy += (dy / dist) * push;
      }
    });

    // Bounce off player for bouncy filaments (20% chance filaments were flagged at creation)
    if (c.bouncy) {
      const playerCenterX = player.x + player.width / 2;
      const playerCenterY = player.y + player.height / 2;
      const dxp = c.x - playerCenterX;
      const dyp = c.y - playerCenterY;
      const distp = Math.hypot(dxp, dyp) || 1;
      const playerRadius = Math.max(player.width, player.height) * 0.45;
      if (distp < playerRadius + (Math.max(...c.segments.map(s=>s.radius)) + 2)) {
        // reflect velocity away from player and give a small speed boost
        const nx = dxp / distp;
        const ny = dyp / distp;
        const dot = c.vx * nx + c.vy * ny;
        // reflect vector
        c.vx = c.vx - 2 * dot * nx;
        c.vy = c.vy - 2 * dot * ny;
        // add small nudge outward
        c.vx += nx * 0.6;
        c.vy += ny * 0.6;
      }
    }

    // Slow effect and potential sticking to fungus cells
    fungusCells.forEach(f => {
      const dx = c.x - f.x;
      const dy = c.y - f.y;
      const dist = Math.hypot(dx, dy) || 1;
      if (dist < f.r + 6) {
        if (c.stuckOnFungus && !c.stuckTo) {
          // Attach this filament to the fungus: zero velocity and snap to perimeter
          const nx = dx / dist;
          const ny = dy / dist;
          c.vx = 0;
          c.vy = 0;
          c.x = f.x + nx * (f.r + 2);
          c.y = f.y + ny * (f.r + 2);
          c.stuckTo = f; // remember attached fungus
        } else if (!c.stuckTo) {
          // Non-sticky filaments are simply slowed
          c.vx *= 0.5;
          c.vy *= 0.5;
        }
      }
      // If fungus moved away or was removed, release attached filaments
      if (c.stuckTo && c.stuckTo !== f) {
        // keep until the original fungus is changed; nothing to do here
      }
    });
  });

  // Update nematodes
  // Collect indices of nematodes that should be removed (hunted) to avoid mutating during iteration
  const nematodesToRemove = [];
  nematodes.forEach((n, nIndex) => {
    // If this nematode was already hunted this frame, skip processing to avoid it getting stuck
    if (n.huntedByPlayer) return;
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const dx = playerCenterX - n.x;
    const dy = playerCenterY - n.y;
    const distToPlayer = Math.sqrt(dx * dx + dy * dy);

    // Decrement cooldown if active
    if (n.cooldownTimer > 0) n.cooldownTimer--;

    // If fleeing from a recent hit, continue swimming away and skip hunting
    if (n.fleeTimer > 0) {
      // apply a flee impulse in fleeDir
      const fleeSpeed = 0.9; // larger impulse to move away quickly
      n.vx += n.fleeDirX * fleeSpeed * 0.12;
      n.vy += n.fleeDirY * fleeSpeed * 0.12;
      n.fleeTimer--;
      // reduce hunting flags while fleeing
      n.huntingPlayer = false;
      n.huntTimer = 0;
      delete n.huntStartX;
      delete n.huntStartY;
    }

    // Hunt player if close and not on cooldown
    // Scale hunt radius with tardigrade size: 1% radius increase per 1% increase in player size
    const sizeRatio = (player.width || DEFAULT_PLAYER_WIDTH) / DEFAULT_PLAYER_WIDTH;
    // Inverted piecewise effective hunt radius:
    // - 100% (sizeRatio=1): 200 px
    // - 200% (sizeRatio=2): 150 px
    // - 300% (sizeRatio=3): 100 px
    // larger than 300% => cap at 100 px
    let effectiveHuntRadius;
    if (sizeRatio <= 1) {
      effectiveHuntRadius = 200;
    } else if (sizeRatio <= 2) {
      // interpolate between 200px and 150px
      const t = (sizeRatio - 1) / (2 - 1); // 0..1
      effectiveHuntRadius = 200 * (1 - t) + 150 * t;
    } else if (sizeRatio <= 3) {
      // interpolate between 150px and 100px
      const t = (sizeRatio - 2) / (3 - 2);
      effectiveHuntRadius = 150 * (1 - t) + 100 * t;
    } else {
      effectiveHuntRadius = 100; // cap
    }
    if (n.cooldownTimer <= 0 && distToPlayer < effectiveHuntRadius) {
      // begin hunting if not already
      if (!n.huntingPlayer) {
        n.huntingPlayer = true;
        n.huntStartX = n.x;
        n.huntStartY = n.y;
        n.huntTimer = 0;
      }

      n.vx += (dx / distToPlayer) * NEMATODE_ACCEL;
      n.vy += (dy / distToPlayer) * NEMATODE_ACCEL;

      // increment hunt timer
      n.huntTimer = (n.huntTimer || 0) + 1;

      // compute distance traveled since hunt start; give up if > half screen diagonal
      const dxStart = n.x - (n.huntStartX || n.x);
      const dyStart = n.y - (n.huntStartY || n.y);
      const distFromStart = Math.hypot(dxStart, dyStart);
      const halfDiagonal = Math.hypot(canvas.width, canvas.height) * 0.5;
      if (distFromStart > halfDiagonal) {
        // give up hunting and apply short cooldown
        n.huntingPlayer = false;
        n.huntTimer = 0;
        n.cooldownTimer = NEMATODE_GIVEUP_COOLDOWN_FRAMES;
        delete n.huntStartX;
        delete n.huntStartY;
      }
    } else {
      // not hunting
      n.huntingPlayer = false;
      if (n.huntTimer > 0) n.huntTimer = Math.max(0, n.huntTimer - 2);
      delete n.huntStartX;
      delete n.huntStartY;
    }

    // Apply velocity
    n.x += n.vx;
    n.y += n.vy;

    // Clamp nematode speed to a fraction of their base speed
    const nemSpd = Math.hypot(n.vx, n.vy) || 0;
    const nemMax = (n.speed || 1) * NEMATODE_MAX_SPEED_FACTOR;
    if (nemSpd > nemMax) {
      const scale = nemMax / nemSpd;
      n.vx *= scale;
      n.vy *= scale;
    }

    // Update angle to face movement direction
    n.angle = Math.atan2(n.vy, n.vx);

    // Bounce off walls
    if (n.x < 0 || n.x > canvas.width) n.vx *= -1;
    if (n.y < 0 || n.y > canvas.height) n.vy *= -1;

    // Keep in bounds
    n.x = Math.max(0, Math.min(canvas.width, n.x));
    n.y = Math.max(0, Math.min(canvas.height, n.y));

    // Check collision with player
    if (checkCollision(
      { x: player.x, y: player.y, width: player.width, height: player.height },
      { x: n.x - n.width / 2, y: n.y - n.height / 2, width: n.width, height: n.height }
    )) {
      // If on Level 4 and player is big enough, the tardigrade hunts the nematode on contact
      if (currentLevel === 4 && player.width >= ((n.width || 1) * 2)) {
        // mark for removal by cleanup after update loop and zero velocity so it doesn't get stuck
        n.huntedByPlayer = true;
        n.vx = 0;
        n.vy = 0;
      } else {
        // Only damage the tardigrade if this nematode's cooldown has expired
        if (!n.cooldownTimer || n.cooldownTimer <= 0) {
          takeDamage();
          // put this nematode on cooldown so it cannot damage again for NEMATODE_HIT_COOLDOWN_FRAMES
          n.cooldownTimer = NEMATODE_HIT_COOLDOWN_FRAMES;
          // stop hunting immediately and clear hunt tracking so it can't resume until cooldown ends
          n.huntingPlayer = false;
          n.huntTimer = 0;
          delete n.huntStartX;
          delete n.huntStartY;
          // set flee behavior: swim opposite the player for a short window
          const px = player.x + player.width / 2;
          const py = player.y + player.height / 2;
          const dx = n.x - px;
          const dy = n.y - py;
          const d = Math.hypot(dx, dy) || 1;
          n.fleeDirX = dx / d;
          n.fleeDirY = dy / d;
          n.fleeTimer = NEMATODE_FLEE_FRAMES;
        }
      }
    }

    // Simple obstacle avoidance for nematodes
    obstacles.forEach(ob => {
      const dx = n.x - ob.x;
      const dy = n.y - ob.y;
      const dist = Math.hypot(dx, dy) || 1;
      const minDist = ob.r + n.height;
      if (dist < minDist) {
        n.vx += (dx / dist) * 0.5;
        n.vy += (dy / dist) * 0.5;
      }
    });

    // Nematodes are no longer affected by fungus (intentional: predators should ignore fungus)
  });

    // Cleanup: remove nematodes flagged as hunted by the player and apply one reward/growth each
    for (let ri = nematodes.length - 1; ri >= 0; ri--) {
      const nn = nematodes[ri];
      if (nn && nn.huntedByPlayer) {
        // Apply reward and growth
        score += 5;
        const oldCX = player.x + player.width / 2;
        const oldCY = player.y + player.height / 2;
        player.width *= 1.03;
        player.height *= 1.03;
        player.x = oldCX - player.width / 2;
        player.y = oldCY - player.height / 2;
        player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
        player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
        // remove nematode
        nematodes.splice(ri, 1);
      }
    }

  // Update rotifers (simple hunter)
  rotifers.forEach(r => {
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const dx = playerCenterX - r.x;
    const dy = playerCenterY - r.y;
    const dist = Math.hypot(dx, dy) || 1;

    // cooldown decrement
    if (r.cooldown > 0) r.cooldown--;

    // simple hunt if within radius
    const huntRadius = 220;
    if (dist < huntRadius && r.cooldown <= 0) {
      // accelerate toward player gently
      r.vx += (dx / dist) * 0.02;
      r.vy += (dy / dist) * 0.02;
      r.hunting = true;
    } else {
      // gentle wandering
      r.vx += (Math.random() - 0.5) * 0.004;
      r.vy += (Math.random() - 0.5) * 0.004;
      r.hunting = false;
    }

    // clamp speed
    const sp = Math.hypot(r.vx, r.vy) || 0;
    const maxSp = 1.2;
    if (sp > maxSp) {
      const sc = maxSp / sp;
      r.vx *= sc;
      r.vy *= sc;
    }

    r.x += r.vx;
    r.y += r.vy;

    // bounce and keep in bounds
    if (r.x < 0) r.x = 0, r.vx *= -0.6;
    if (r.x > canvas.width) r.x = canvas.width, r.vx *= -0.6;
    if (r.y < 0) r.y = 0, r.vy *= -0.6;
    if (r.y > canvas.height) r.y = canvas.height, r.vy *= -0.6;

    // angle for rendering
    r.angle = Math.atan2(r.vy, r.vx);

    // collision with player
    if (checkCollision({ x: player.x, y: player.y, width: player.width, height: player.height }, { x: r.x - r.size/2, y: r.y - r.size/2, width: r.size, height: r.size })) {
      if (r.cooldown <= 0) {
        takeDamage();
        r.cooldown = 60 * 3; // 3s cooldown
      }
    }
  });

  // Update UV zones - check if player is in danger zone
  uvLightZones.forEach(zone => {
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;

    if (checkCircularCollision(playerCenterX, playerCenterY, player.width / 2, zone.x, zone.y, zone.radius)) {
      if (levelTimer % 60 === 0) { // Damage every second
        takeDamage();
      }
    }
  });

  // Push background plant debris when player moves over them
  // Player center used as approximate interaction point (reuse previously computed values)

  backgroundParticles.forEach(p => {
    // allow diatoms to be pushed as well as leaves/twigs
    if (p.type !== 'debrisLeaf' && p.type !== 'debrisTwig' && p.type !== 'diatom') return;

    // simple circular overlap check using particle extents
    const dx = p.x - playerCenterX;
    const dy = p.y - playerCenterY;
    const dist = Math.hypot(dx, dy) || 1;

    // effective particle radius (handle different particle shapes)
    let pr = 6;
    if (p.type === 'debrisLeaf') {
      pr = Math.max(p.w || 0, p.h || 0) * 0.6 + 4;
    } else if (p.type === 'debrisTwig') {
      pr = (p.length || 6) * 0.6 + 4;
    } else if (p.type === 'diatom') {
      const len = (p.r * 3 + 6);
      pr = len * 0.6 + 4;
    }

    if (dist < playerRadius + pr) {
      // compute push direction away from player center
      const pushDirX = dx / dist;
      const pushDirY = dy / dist;
      // use player's current velocity for impulse (if any), fall back to small constant
      const playerVX = player.vx || 0;
      const playerVY = player.vy || 0;
      const impulse = 0.6 + Math.hypot(playerVX, playerVY) * 0.8;

      // apply impulse scaled by overlap
      const overlap = Math.max(0, playerRadius + pr - dist);
      const force = impulse * (overlap / (playerRadius + pr));
      // scale interactions so debris moves only a small fraction of computed force
      const INTERACTION_SPEED_SCALE = 0.05; // 5%

      p.vx += pushDirX * force * INTERACTION_SPEED_SCALE;
      p.vy += pushDirY * force * 0.6 * INTERACTION_SPEED_SCALE; // less vertical push for realism

      // small angular kick for rotation (also scaled)
      if (p.va !== undefined) p.va += (Math.random() - 0.5) * 0.02 * (force * INTERACTION_SPEED_SCALE);

      // clamp particle velocity to avoid extreme speeds
      const maxV = 2.0 * INTERACTION_SPEED_SCALE;
      p.vx = Math.max(-maxV, Math.min(maxV, p.vx));
      p.vy = Math.max(-maxV, Math.min(maxV, p.vy));
    }
  });

  // water droplets removed

  // Check level completion
  if (gameState === 'playing') {
    if (currentLevel === 2) {
      // Level 2 requires both cyanobacteria and fungus to be cleared
      if (cyanobacteria.length === 0 && fungusCells.length === 0) {
        gameState = 'levelComplete';
      }
    } else {
      // Default: level completes when all cyanobacteria are eaten
      if (cyanobacteria.length === 0) gameState = 'levelComplete';
    }
  }
}

// Draw game
function draw() {
  const level = LEVELS[currentLevel];

  // Clear canvas with level-specific background
  ctx.fillStyle = level.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Soft caustics overlay (animated by time)
  const causticsTime = Date.now() * 0.0006;
  const causticsGradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  causticsGradient.addColorStop(0, `rgba(255,255,255,${0.03 + Math.sin(causticsTime) * 0.01})`);
  causticsGradient.addColorStop(1, `rgba(200,230,255,${0.02 + Math.cos(causticsTime * 1.2) * 0.01})`);
  ctx.fillStyle = causticsGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Draw background particles (including drifting plankton)
  backgroundParticles.forEach(p => {
    if (p.type === 'bubble') {
      ctx.fillStyle = `rgba(173,216,230,${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'moss') {
      ctx.fillStyle = `rgba(100,150,80,${p.alpha})`;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    } else if (p.type === 'soil') {
      ctx.fillStyle = `rgba(139,119,101,${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'debrisLeaf') {
      // leaf fragment: rotate and draw an elongated oval with a midrib
      p.angle += p.va;
      p.x += p.vx;
      p.y += p.vy + Math.sin(Date.now() * 0.001 + p.x * 0.01) * 0.03;

      // wrap around edges
      if (p.x < -20) p.x = canvas.width + 20;
      if (p.x > canvas.width + 20) p.x = -20;
      if (p.y < -20) p.y = canvas.height + 20;
      if (p.y > canvas.height + 20) p.y = -20;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      // color based on hue
      ctx.fillStyle = `hsla(${p.hue}, 40%, 35%, ${p.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.w, p.h, 0, 0, Math.PI * 2);
      ctx.fill();
      // midrib
      ctx.strokeStyle = `hsla(${p.hue - 20}, 30%, 20%, ${p.alpha * 0.9})`;
      ctx.lineWidth = Math.max(0.6, p.w * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, -p.h);
      ctx.lineTo(0, p.h);
      ctx.stroke();
      ctx.restore();
    } else if (p.type === 'debrisTwig') {
      // twig: small rotated line with slight curvature
      p.angle += p.va;
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < -30) p.x = canvas.width + 30;
      if (p.x > canvas.width + 30) p.x = -30;
      if (p.y < -30) p.y = canvas.height + 30;
      if (p.y > canvas.height + 30) p.y = -30;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.strokeStyle = `hsla(${p.hue}, 30%, 20%, ${p.alpha})`;
      ctx.lineWidth = p.thickness;
      ctx.lineCap = 'round';
      ctx.beginPath();
      // a slight curve
      ctx.moveTo(-p.length / 2, 0);
      ctx.quadraticCurveTo(0, (Math.random() - 0.5) * p.length * 0.1, p.length / 2, 0);
      ctx.stroke();
      // small offshoots
      ctx.lineWidth = Math.max(0.6, p.thickness * 0.6);
      for (let o = 0; o < 2; o++) {
        const ox = (Math.random() * p.length) - p.length / 2;
        ctx.beginPath();
        ctx.moveTo(ox, 0);
        ctx.lineTo(ox + (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4);
        ctx.stroke();
      }
      ctx.restore();
    }
    else if (p.type === 'diatom') {
      // small elongated diatom-like particle with reddish/mustard hues
      p.angle += p.va;
      p.x += p.vx;
      p.y += p.vy + Math.sin(Date.now() * 0.001 + p.x * 0.01) * 0.01;

      // wrap around edges
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;
      if (p.y < -10) p.y = canvas.height + 10;
      if (p.y > canvas.height + 10) p.y = -10;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      // elongated oval with a thin central band
      const len = p.r * 3 + 6;
      const thick = Math.max(1, p.r * 0.6);
      ctx.fillStyle = `hsla(${p.hue}, 65%, 45%, ${p.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
      ctx.fill();

      // central band highlight/dark band
      ctx.strokeStyle = `hsla(${p.hue - 12}, 45%, 25%, ${Math.min(0.6, p.alpha)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-len * 0.6, 0);
      ctx.lineTo(len * 0.6, 0);
      ctx.stroke();

      ctx.restore();
    }
  });

  // Draw obstacles (oblong rocks / debris)
  obstacles.forEach(ob => {
    // compute oblong axes based on radius with random aspect for variety
    const axisX = ob.r * (0.9 + (Math.sin(ob.x + ob.y) * 0.15));
    const axisY = ob.r * (0.55 + (Math.cos(ob.x - ob.y) * 0.15));
    const rotation = (ob.angle || 0) + 0.3; // give a slight rotated look

    // shadow (flattened ellipse)
    ctx.save();
    ctx.translate(ob.x + 3, ob.y + 4);
    ctx.rotate(rotation);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.ellipse(0, 0, axisX * 1.05, axisY * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // oblong body with gradient (use an off-center radial gradient mapped to the ellipse center)
    const rockGrad = ctx.createRadialGradient(ob.x - axisX * 0.3, ob.y - axisY * 0.25, 0, ob.x, ob.y, Math.max(axisX, axisY));
    rockGrad.addColorStop(0, 'rgba(120,110,100,0.95)');
    rockGrad.addColorStop(1, 'rgba(80,70,65,0.95)');

    ctx.save();
    ctx.translate(ob.x, ob.y);
    ctx.rotate(rotation);
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, axisX, axisY, 0, 0, Math.PI * 2);
    ctx.fill();

    // highlight streak along major axis
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = Math.max(1, axisX * 0.12);
    ctx.beginPath();
    ctx.moveTo(-axisX * 0.45, -axisY * 0.25);
    ctx.quadraticCurveTo(0, -axisY * 0.5, axisX * 0.45, -axisY * 0.15);
    ctx.stroke();

    ctx.restore();
  });

  // Draw hazards first (background layer)
  uvLightZones.forEach(drawUVZone);

  // Draw fungus cells (level 2 slow zones)
  fungusCells.forEach(f => {
    const pulse = Math.sin(Date.now() * 0.004 + f.pulsePhase) * 0.1 + 1;
    const r = f.r * pulse;
    const grad = ctx.createRadialGradient(f.x - r * 0.25, f.y - r * 0.2, 0, f.x, f.y, r);
    if (currentLevel === 3) {
      // Level 3: gray center with tan outer ring
      grad.addColorStop(0, 'rgba(200,200,200,0.95)'); // gray center
      grad.addColorStop(0.6, 'rgba(185,160,120,0.9)'); // tan mid ring
      grad.addColorStop(1, 'rgba(160,130,95,0.85)'); // tan outer ring
    } else {
      // Mustard center -> darker outer ring (default)
      grad.addColorStop(0, 'rgba(245,220,105,0.95)'); // bright mustard
      grad.addColorStop(0.6, 'rgba(200,150,40,0.85)'); // mid mustard
      grad.addColorStop(1, 'rgba(110,70,20,0.8)'); // dark outer ring
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
    ctx.fill();
    // subtle spores
    ctx.fillStyle = 'rgba(255,245,200,0.08)';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Date.now() * 0.0005;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * r * 0.6, f.y + Math.sin(a) * r * 0.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // pickups removed

  // Draw cyanobacteria
  cyanobacteria.forEach(drawCyanobacterium);

  // Draw nematodes (skip those flagged as hunted so they don't visually stick under the player)
  nematodes.filter(n => !n.huntedByPlayer).forEach(drawNematode);

  // Draw rotifers
  rotifers.forEach(drawRotifer);

  // Draw player (with invulnerability flash)
  if (!player.invulnerable || player.invulnerableTimer % 10 > 5) {
    drawTardigrade();
  }

  // Draw stylet (on top so it appears to come from mouth)
  drawStylet();

  // Draw UI overlay
  drawUI();
}

// Game loop
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// Start game
gameLoop();
