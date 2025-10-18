import './style.css'

// Game setup
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');

canvas.width = 800;
canvas.height = 600;

// Game state
let score = 0;
let keys = {};
let gameState = 'playing'; // 'playing', 'gameOver', 'levelComplete', 'paused'
let currentLevel = 1;
let levelTimer = 0;
let health = 3;

// Level configurations
const LEVELS = {
  1: {
    name: 'Water Droplet',
    background: '#E6F3FF',
    cyanobacteriaCount: 8,
    hazards: [],
    targetScore: 50,
    description: 'Navigate the water droplet.'
  },
  2: {
    name: 'Moss Colony',
    background: '#D5E8D4',
    cyanobacteriaCount: 10,
    hazards: ['nematodes'],
    targetScore: 100,
    nematodeCount: 2,
    description: 'Hunt in the moss. Watch for nematode predators!'
  },
  3: {
    name: 'Soil Microworld',
    background: '#E6D5CC',
    cyanobacteriaCount: 12,
    hazards: ['nematodes', 'uvLight'],
    targetScore: 150,
    nematodeCount: 3,
    uvLightCount: 2,
    description: 'Survive the soil. UV zones and predators threaten!'
  }
};

// Player (Tardigrade)
const player = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  width: 40,
  height: 30,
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
const uvLightZones = []; // UV radiation zones
// hydration mechanic removed
// Background particles (static per level to avoid flicker)
const backgroundParticles = [];
// Circular static obstacles (rocks, debris) that entities must move around
const obstacles = [];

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
      vx: (Math.random() - 0.5) * 0.75,
      vy: (Math.random() - 0.5) * 0.75,
      rotationSpeed: (Math.random() - 0.5) * 0.01,
    pulsePhase: Math.random() * Math.PI * 2
  };
}

// Create nematode (predator)
function createNematode() {
  return {
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    width: 60,
    height: 15,
    speed: 2,
    vx: (Math.random() - 0.5) * 2,
    vy: (Math.random() - 0.5) * 2,
    angle: Math.random() * Math.PI * 2,
    wigglePhase: Math.random() * Math.PI * 2,
    huntingPlayer: false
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
  // Add drifting plankton common to all levels for visual life
  for (let i = 0; i < 30; i++) {
    backgroundParticles.push({
      type: 'plankton',
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.3,
      vy: (Math.random() - 0.5) * 0.3,
      alpha: 0.2 + Math.random() * 0.3
    });
  }

  // Create obstacles per level (rocks/debris)
  obstacles.length = 0;
  const obstacleCount = Math.max(3, Math.floor(level.cyanobacteriaCount / 2));
  for (let i = 0; i < obstacleCount; i++) {
    obstacles.push({
      x: Math.random() * (canvas.width - 120) + 60,
      y: Math.random() * (canvas.height - 120) + 60,
      r: 12 + Math.random() * 28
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

  // (hydration pickups removed)

  // Reset player
  player.x = canvas.width / 2;
  player.y = canvas.height / 2;
  player.invulnerable = false;
  player.invulnerableTimer = 0;
  player.vx = 0;
  player.vy = 0;
  player.lastDirX = 1;
  player.lastDirY = 0;

  // Reset game state
  levelTimer = 0;
  gameState = 'playing';
}

// Start first level
initLevel(currentLevel);

// Input handling
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;

  if (e.key === ' ' && !stylet.active && gameState === 'playing') {
    e.preventDefault();
    extendStylet();
  }

  // Restart game
  if (e.key.toLowerCase() === 'r' && (gameState === 'gameOver' || gameState === 'levelComplete')) {
    currentLevel = 1;
    score = 0;
    health = 3;
    scoreElement.textContent = `Score: ${score}`;
    initLevel(currentLevel);
  }

  // Next level
  if (e.key === 'Enter' && gameState === 'levelComplete') {
    if (currentLevel < Object.keys(LEVELS).length) {
      currentLevel++;
      initLevel(currentLevel);
    } else {
      // Beat all levels, restart
      currentLevel = 1;
      score = 0;
      health = 3;
      scoreElement.textContent = `Score: ${score}`;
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
  ctx.save();
  // Translate to player center and rotate to facingAngle so the tardigrade faces last movement
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  ctx.rotate(player.facingAngle || 0);

  const bodyLength = player.width;
  const bodyHeight = player.height;

  // Animation phase for subtle movement
  const time = Date.now() * 0.001;
  const breathe = Math.sin(time * 2) * 0.03 + 1;

  // Swimming bob and tilt
  const swim = Math.sin(player.swimPhase) * 3; // vertical bob
  const tilt = Math.sin(player.swimPhase * 0.9) * 0.08; // small body tilt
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
    { x: -bodyLength * 0.05, width: bodyLength * 0.28, height: bodyHeight * 0.48 },
    { x: bodyLength * 0.13, width: bodyLength * 0.26, height: bodyHeight * 0.45 },
    { x: bodyLength * 0.3, width: bodyLength * 0.22, height: bodyHeight * 0.38 }
  ];

  segments.forEach((seg, index) => {
    // Body segment with realistic gradient
    const segGradient = ctx.createRadialGradient(
      seg.x - seg.width * 0.3, -seg.height * 0.3, 0,
      seg.x, 0, seg.height * 0.8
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

    ctx.fillStyle = segGradient;
    ctx.beginPath();
    ctx.ellipse(seg.x, 0, seg.width * breathe, seg.height * breathe, 0, 0, Math.PI * 2);
    ctx.fill();

    // Segment outline (subtle cuticle edge)
    ctx.strokeStyle = 'rgba(120, 150, 170, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(seg.x, 0, seg.width * breathe, seg.height * breathe, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Wrinkles/folds between segments
    if (index < segments.length - 1) {
      ctx.strokeStyle = 'rgba(100, 130, 150, 0.25)';
      ctx.lineWidth = 1.5;
      const foldX = seg.x + seg.width * 0.8;
      ctx.beginPath();
      ctx.moveTo(foldX, -seg.height * 0.6);
      ctx.lineTo(foldX, seg.height * 0.6);
      ctx.stroke();
    }
  });

  // Draw legs (4 pairs, stubby with claws)
  const legPairs = [
    { bodyX: -bodyLength * 0.2, segmentIndex: 0 },
    { bodyX: -bodyLength * 0.02, segmentIndex: 1 },
    { bodyX: bodyLength * 0.15, segmentIndex: 2 },
    { bodyX: bodyLength * 0.28, segmentIndex: 3 }
  ];

  legPairs.forEach((pair, pairIndex) => {
    const legTime = time * 3 + pairIndex * 0.5;
    const legWave = Math.sin(legTime) * 2;

    [-1, 1].forEach(side => {
      ctx.save();
      ctx.translate(pair.bodyX, side * bodyHeight * 0.35);

      // Leg gradient (translucent with some color)
      const legGradient = ctx.createLinearGradient(0, 0, bodyLength * 0.12, side * bodyHeight * 0.3);
      legGradient.addColorStop(0, 'rgba(190, 210, 225, 0.8)');
      legGradient.addColorStop(0.7, 'rgba(160, 185, 205, 0.75)');
      legGradient.addColorStop(1, 'rgba(140, 165, 185, 0.7)');

      // Upper leg segment
      ctx.strokeStyle = legGradient;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const midX = bodyLength * 0.08;
      const midY = side * (bodyHeight * 0.22 + legWave);
      ctx.lineTo(midX, midY);
      ctx.stroke();

      // Lower leg segment
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(midX, midY);
      const endX = bodyLength * 0.13;
      const endY = side * (bodyHeight * 0.35 + legWave * 0.5);
      ctx.lineTo(endX, endY);
      ctx.stroke();

      // Claws (multiple claws per leg)
      ctx.strokeStyle = 'rgba(100, 120, 140, 0.9)';
      ctx.lineWidth = 1.5;
      for (let c = -1; c <= 1; c++) {
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.lineTo(endX + bodyLength * 0.04, endY + side * bodyHeight * 0.08 + c * 2);
        ctx.stroke();
      }

      // Leg shading
      ctx.strokeStyle = 'rgba(120, 145, 165, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(midX * 0.9, midY * 0.9);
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

    // Eye spot
    const eyeGradient = ctx.createRadialGradient(eyeX, eyeY, 0, eyeX, eyeY, 2.5);
    eyeGradient.addColorStop(0, 'rgba(100, 50, 40, 0.8)');
    eyeGradient.addColorStop(1, 'rgba(140, 90, 80, 0.4)');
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
  const sheathGradient = ctx.createLinearGradient(-c.segments[0].radius, -totalLength/2, c.segments[0].radius, totalLength/2);
  sheathGradient.addColorStop(0, 'rgba(100, 200, 255, 0.15)');
  sheathGradient.addColorStop(0.5, 'rgba(100, 220, 255, 0.25)');
  sheathGradient.addColorStop(1, 'rgba(100, 200, 255, 0.15)');
  ctx.fillStyle = sheathGradient;
  ctx.fillRect(-c.segments[0].radius * 1.5, -c.segments[0].radius,
               c.segments[0].radius * 3, totalLength + c.segments[0].radius * 2);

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
  ctx.strokeStyle = n.huntingPlayer ? '#C44536' : '#8B5A3C';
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

  // Mouth/head
  ctx.fillStyle = n.huntingPlayer ? '#D55548' : '#A0654E';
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

  // Health
  ctx.fillStyle = '#E74C3C';
  ctx.font = 'bold 18px Arial';
  ctx.textAlign = 'left';
  ctx.fillText('❤'.repeat(health), 10, 30);

  // (hydration UI removed)

  // Level progress
  ctx.fillStyle = '#2C3E50';
  ctx.font = 'bold 16px Arial';
  ctx.textAlign = 'right';
  ctx.fillText(`Level ${currentLevel}: ${level.name}`, canvas.width - 10, 30);
  ctx.font = '14px Arial';
  ctx.fillText(`Score: ${score} / ${level.targetScore}`, canvas.width - 10, 50);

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
    ctx.fillText(`Final Score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
    ctx.fillText('Press R to Restart', canvas.width / 2, canvas.height / 2 + 60);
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
    ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);

    if (currentLevel < Object.keys(LEVELS).length) {
      ctx.fillText('Press ENTER for Next Level', canvas.width / 2, canvas.height / 2 + 60);
    } else {
      ctx.fillText('YOU WIN! Press R to Restart', canvas.width / 2, canvas.height / 2 + 60);
    }
  }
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

  // Swimming animation phase advances continuously
  player.swimPhase += 0.08; // controls bobbing speed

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
    // head should move in the direction of movement
    player.x += player.vx;
    player.y += player.vy;
  } else {
    // subtle idle bob
    player.y += Math.sin(player.swimPhase) * 0.2;
  }

  // Update facing angle so the tardigrade always faces the last movement direction
  // Inverted: add PI so the visual head faces the opposite direction of the movement vector
  // If the player hasn't moved yet, lastDir defaults to (1,0) so facingAngle is PI (facing left)
  player.facingAngle = Math.atan2(player.lastDirY, player.lastDirX) + Math.PI;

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
      // push player center out
      const pushX = (dx / dist) * overlap;
      const pushY = (dy / dist) * overlap;
      player.x += pushX;
      player.y += pushY;
      // zero out immediate velocity to avoid tunneling through obstacle
      player.vx = 0;
      player.vy = 0;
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

            // Recalculate offsets for remaining segments
            c.segments.forEach((seg, idx) => {
              seg.offset = idx * (seg.radius * 2 - 1);
            });

            // Award 1 point per segment eaten
            score += 1;
            scoreElement.textContent = `Score: ${score}`;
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

      // Retract stylet if it reaches max length
      if (stylet.length >= stylet.maxLength) {
        stylet.active = false;
      }
    }
        const startY = player.y + player.height / 2 + Math.sin(player.swimPhase) * 0.24;
  // Update cyanobacteria
  cyanobacteria.forEach(c => {
    if (c.segments.length === 0) return; // Skip empty filaments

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
  });

  // Update nematodes
  nematodes.forEach(n => {
    const playerCenterX = player.x + player.width / 2;
    const playerCenterY = player.y + player.height / 2;
    const dx = playerCenterX - n.x;
    const dy = playerCenterY - n.y;
    const distToPlayer = Math.sqrt(dx * dx + dy * dy);

    // Hunt player if close
    if (distToPlayer < 150) {
      n.huntingPlayer = true;
      n.vx += (dx / distToPlayer) * 0.1;
      n.vy += (dy / distToPlayer) * 0.1;
    } else {
      n.huntingPlayer = false;
    }

    // Apply velocity
    n.x += n.vx;
    n.y += n.vy;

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
      takeDamage();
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

  // water droplets removed

  // Check level completion
  // Level completes when all cyanobacteria are eaten OR targetScore reached
  if ((cyanobacteria.length === 0 || score >= level.targetScore) && gameState === 'playing') {
    gameState = 'levelComplete';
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
    } else if (p.type === 'plankton') {
      // drift plankton slightly each frame
      p.x += p.vx;
      p.y += p.vy + Math.sin(Date.now() * 0.001 + p.x * 0.01) * 0.05;

      // wrap around edges
      if (p.x < -10) p.x = canvas.width + 10;
      if (p.x > canvas.width + 10) p.x = -10;
      if (p.y < -10) p.y = canvas.height + 10;
      if (p.y > canvas.height + 10) p.y = -10;

      ctx.fillStyle = `rgba(220,255,230,${p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Draw obstacles (rocks / debris)
  obstacles.forEach(ob => {
    // rock shadow
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.ellipse(ob.x + 3, ob.y + 3, ob.r * 1.05, ob.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();

    // rock body with texture
    const rockGrad = ctx.createRadialGradient(ob.x - ob.r * 0.3, ob.y - ob.r * 0.3, 0, ob.x, ob.y, ob.r);
    rockGrad.addColorStop(0, 'rgba(120,110,100,0.9)');
    rockGrad.addColorStop(1, 'rgba(80,70,65,0.95)');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.arc(ob.x, ob.y, ob.r, 0, Math.PI * 2);
    ctx.fill();

    // small highlight
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(ob.x - ob.r * 0.4, ob.y - ob.r * 0.35, ob.r * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });

  // Draw hazards first (background layer)
  uvLightZones.forEach(drawUVZone);

  // pickups removed

  // Draw cyanobacteria
  cyanobacteria.forEach(drawCyanobacterium);

  // Draw nematodes
  nematodes.forEach(drawNematode);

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
