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

// Player (Tardigrade)
const player = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  width: 40,
  height: 30,
  speed: 3,
  direction: 1 // 1 for right, -1 for left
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
  targetX: 0,
  targetY: 0
};

// Cyanobacteria array
const cyanobacteria = [];
const CYANOBACTERIA_COUNT = 8;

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
    vx: (Math.random() - 0.5) * 1.5,
    vy: (Math.random() - 0.5) * 1.5,
    angle: baseAngle,
    rotationSpeed: (Math.random() - 0.5) * 0.02,
    pulsePhase: Math.random() * Math.PI * 2
  };
}

for (let i = 0; i < CYANOBACTERIA_COUNT; i++) {
  cyanobacteria.push(createCyanobacterium());
}

// Input handling
window.addEventListener('keydown', (e) => {
  keys[e.key.toLowerCase()] = true;

  if (e.key === ' ' && !stylet.active) {
    e.preventDefault();
    extendStylet();
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
});

// Extend stylet (feeding apparatus)
function extendStylet() {
  stylet.active = true;
  // Stylet comes from the mouth (opposite end - front of tardigrade)
  stylet.x = player.x + (player.direction === 1 ? 0 : player.width);
  stylet.y = player.y + player.height / 2;
  stylet.length = 0;
  stylet.direction = player.direction;
  stylet.targetX = stylet.x + (stylet.direction * stylet.maxLength);
  stylet.targetY = stylet.y;
}

// Draw tardigrade
function drawTardigrade() {
  ctx.save();
  ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
  if (player.direction === -1) {
    ctx.scale(-1, 1);
  }

  const bodyLength = player.width;
  const bodyHeight = player.height;

  // Animation phase for subtle movement
  const time = Date.now() * 0.001;
  const breathe = Math.sin(time * 2) * 0.03 + 1;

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
  ctx.translate(-bodyLength * 0.25, 0);

  // Mouth opening (pharyngeal bulb visible)
  ctx.fillStyle = 'rgba(80, 100, 120, 0.6)';
  ctx.beginPath();
  ctx.ellipse(-bodyLength * 0.15, 0, bodyLength * 0.08, bodyHeight * 0.15, 0, 0, Math.PI * 2);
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
    ctx.lineTo(-bodyLength * 0.2, side * bodyHeight * 0.12);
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

  const startX = player.x + (player.direction === 1 ? 0 : player.width);
  const startY = player.y + player.height / 2;
  const endX = startX + (stylet.direction * stylet.length);

  // Stylet is a hollow needle-like structure
  // Outer sheath (translucent)
  ctx.strokeStyle = 'rgba(180, 200, 220, 0.7)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, stylet.y);
  ctx.stroke();

  // Inner tube (darker, for feeding)
  ctx.strokeStyle = 'rgba(100, 120, 140, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, stylet.y);
  ctx.stroke();

  // Sharp tip
  ctx.fillStyle = 'rgba(80, 100, 120, 0.9)';
  ctx.beginPath();
  // Pointed tip
  ctx.moveTo(endX, stylet.y);
  ctx.lineTo(endX + stylet.direction * 4, stylet.y);
  ctx.lineTo(endX + stylet.direction * 2, stylet.y - 2);
  ctx.lineTo(endX + stylet.direction * 2, stylet.y + 2);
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

// Check collision
function checkCollision(rect1, rect2) {
  return rect1.x < rect2.x + rect2.width &&
         rect1.x + rect1.width > rect2.x &&
         rect1.y < rect2.y + rect2.height &&
         rect1.y + rect1.height > rect2.y;
}

// Update game
function update() {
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

  // Update stylet
  if (stylet.active) {
    stylet.length += stylet.speed;

    const styletEndX = player.x + (player.direction === 1 ? 0 : player.width) + (stylet.direction * stylet.length);

    // Check if stylet hit cyanobacterium
    for (let i = cyanobacteria.length - 1; i >= 0; i--) {
      const c = cyanobacteria[i];
      if (c.segments.length === 0) continue; // Skip empty filaments

      const styletTipX = styletEndX;
      const styletTipY = stylet.y;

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

          // Eat 1-2 segments randomly
          const segmentsToEat = Math.random() < 0.5 ? 1 : 2;
          const actualSegmentsEaten = Math.min(segmentsToEat, c.segments.length);

          // Remove segments from a random position
          const removeFrom = Math.floor(Math.random() * (c.segments.length - actualSegmentsEaten + 1));
          c.segments.splice(removeFrom, actualSegmentsEaten);

          // Recalculate offsets for remaining segments
          c.segments.forEach((seg, idx) => {
            seg.offset = idx * (seg.radius * 2 - 1);
          });

          // Award points
          score += actualSegmentsEaten * 5;
          scoreElement.textContent = `Score: ${score}`;
          stylet.active = false;

          // If all segments eaten, create new filament
          if (c.segments.length === 0) {
            cyanobacteria.splice(i, 1);
            cyanobacteria.push(createCyanobacterium());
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
  });
}

// Draw game
function draw() {
  // Clear canvas
  ctx.fillStyle = '#E6F3FF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Draw water effect
  ctx.fillStyle = 'rgba(173, 216, 230, 0.3)';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * canvas.width, Math.random() * canvas.height, Math.random() * 20 + 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw cyanobacteria
  cyanobacteria.forEach(drawCyanobacterium);

  // Draw player
  drawTardigrade();

  // Draw stylet (on top so it appears to come from mouth)
  drawStylet();
}

// Game loop
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// Start game
gameLoop();
