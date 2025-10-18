# Tardigrade Takeover - AI Agent Instructions

## Project Overview
Photorealistic 2D microscopic survival game where players control a scientifically-accurate tardigrade feeding on filamentous cyanobacteria. Built with vanilla JavaScript and Canvas API, emphasizing biological accuracy over cartoon aesthetics.

## Architecture & Key Components

### Single-File Game Engine (`src/main.js`)
- **No framework dependencies** - pure Canvas 2D rendering with requestAnimationFrame loop
- **Game state** is module-level globals: `player`, `stylet`, `cyanobacteria[]`, `score`, `keys{}`
- **Game loop pattern**: `update()` modifies state → `draw()` renders → `requestAnimationFrame(gameLoop)`
- Canvas size: 800×600px fixed

### Core Game Objects

#### Player (Tardigrade)
```javascript
player = { x, y, width: 40, height: 30, speed: 3, direction: 1/-1 }
```
- **Direction convention**: `1` = right (head faces left in coordinate space), `-1` = left
- **Rendering**: Photorealistic with translucent body segments, visible internal organs, 4 leg pairs with claws
- **Anatomy accuracy**: 4 body segments, pharyngeal bulb, eye spots, nerve cord - see `drawTardigrade()` for full detail

#### Stylet (Feeding Apparatus)
```javascript
stylet = { active, x, y, length, maxLength: 50, speed: 15, direction }
```
- **Critical**: Extends from **mouth/head** (opposite end from direction of travel)
  - Facing right: extends LEFT from `player.x + 0`
  - Facing left: extends RIGHT from `player.x + player.width`
- **Shorter range** (50px vs original 150px) for realism - tardigrades pierce cells, not projectile attacks
- Rendered as translucent hollow tube with sharp tip (`drawStylet()`)

#### Cyanobacteria (Food Source)
```javascript
cyanobacterium = { x, y, segments[], vx, vy, angle, rotationSpeed, pulsePhase }
segment = { radius, offset }
```
- **Filamentous chains** of 3-10 cells modeled after real *Anabaena*/*Oscillatoria*
- **Partial consumption**: Eating removes 1-2 random segments, not entire organism
- **Segment offsets** recalculated after consumption to maintain chain integrity
- **Collision detection**: Circular per-segment (transform world coords considering rotation)

## Biological Accuracy Requirements

When modifying organisms, maintain scientific realism:

1. **Tardigrade anatomy**: 4 body segments, 4 leg pairs, translucent cuticle, visible gut (greenish middle), claws, pharyngeal bulb
2. **Cyanobacteria structure**: Chain of cylindrical cells with mucilage sheath, thylakoid bands, occasional heterocysts (nitrogen-fixing cells every ~7th segment)
3. **Visual style**: Translucent/glassy appearance using radial gradients with alpha channels, NOT solid colors
4. **Terminology**: Use correct scientific terms (stylet not tongue, cyanobacterium not algae, heterocyst not generic cell)

## Rendering Patterns

### Canvas Transform Stack
All organisms use `ctx.save()` → `ctx.translate()` → `ctx.rotate()` → draw → `ctx.restore()` pattern.

**Tardigrade direction handling**:
```javascript
ctx.translate(player.x + player.width / 2, player.y + player.height / 2);
if (player.direction === -1) ctx.scale(-1, 1); // Flip horizontally
```

### Gradients for Translucency
```javascript
// Example: Multi-stop radial gradient for depth
const gradient = ctx.createRadialGradient(x1, y1, r1, x2, y2, r2);
gradient.addColorStop(0, 'rgba(220, 235, 245, 0.85)'); // Light center
gradient.addColorStop(1, 'rgba(100, 140, 160, 0.7)');  // Darker edge
```

### Animation via Time-Based Functions
```javascript
const time = Date.now() * 0.001;
const breathe = Math.sin(time * 2) * 0.03 + 1; // Subtle pulsing
const pulse = Math.sin(Date.now() * 0.003 + entity.pulsePhase) * 0.05 + 1;
```

## Collision Detection Patterns

### Circular Collision (Cyanobacteria Segments)
```javascript
// Transform segment position to world space considering parent rotation
const segmentWorldX = c.x + Math.cos(c.angle + Math.PI / 2) * segment.offset;
const segmentWorldY = c.y + Math.sin(c.angle + Math.PI / 2) * segment.offset;
const distance = Math.sqrt(dx * dx + dy * dy);
if (distance < segment.radius + attackRadius) { /* hit */ }
```

### Stylet Extension Calculation
```javascript
// Start position depends on tardigrade direction
const startX = player.x + (player.direction === 1 ? 0 : player.width);
const endX = startX + (stylet.direction * stylet.length);
```

## Development Workflow

### Running the Game
```bash
pnpm dev           # Starts Vite dev server on http://localhost:5173
pnpm build         # Production build
pnpm preview       # Preview production build
```

### Package Manager: pnpm
- Uses Rolldown-based Vite (`vite: npm:rolldown-vite@7.1.14`) for faster builds
- Lock file: `pnpm-lock.yaml`

### No Build-Time Transpilation
- ES6 modules directly in browser (`type="module"`)
- No TypeScript, no JSX, no preprocessors
- Canvas API and vanilla DOM manipulation only

## Code Style Conventions

1. **Function naming**: Verb-first descriptive names (`createCyanobacterium`, `extendStylet`, `drawTardigrade`)
2. **Constants**: SCREAMING_SNAKE_CASE for counts/limits (`CYANOBACTERIA_COUNT`, `maxLength`)
3. **Entity creation**: Factory functions return plain objects (no classes/constructors)
4. **Comments**: Describe biological structures and their purpose, not code mechanics
5. **Organization**: All related logic grouped (input handling, rendering, update logic) - no file splitting

## Game Progression System

### Level Structure
```javascript
LEVELS = {
  1: { name, background, cyanobacteriaCount, hazards[], targetScore, dehydrationRate, description }
}
```
- **3 levels**: Water Droplet → Moss Colony → Soil Microworld
- Each level increases difficulty with new hazards and higher score targets
- Background color changes per level for visual distinction

### Game States
- `'playing'` - Active gameplay
- `'gameOver'` - Player health reaches 0
- `'levelComplete'` - Score reaches target
- `'paused'` - Future implementation

### Health & Survival Mechanics
- **Health**: 3 hearts, damage from nematodes/UV
- **Invulnerability**: 2-second window after taking damage (flashing visual)

### Hazards Implementation

#### Nematodes (Predators)
```javascript
nematode = { x, y, width: 60, height: 15, speed, vx, vy, angle, wigglePhase, huntingPlayer }
```
- Hunt player within 150px radius
- Sinusoidal movement for realistic worm-like motion
- Color changes when hunting (brown → red)

#### UV Light Zones
```javascript
uvZone = { x, y, radius, intensity, pulsePhase }
```
- Static hazardous areas with pulsing glow
- Damage every 60 frames (~1 second) when player inside
- Purple gradient with warning symbol (⚠)


### Collision Detection Types
1. **Rectangular**: Player vs nematodes (`checkCollision()`)
2. **Circular**: Player vs water droplets, UV zones (`checkCircularCollision()`)
3. **Per-segment circular**: Stylet vs cyanobacteria segments (with rotation transform)

## Future Expansion Considerations

When adding new features:
- **New hazards**: Follow pattern of entity arrays with `update()` and `draw()` functions
- **New levels**: Add to `LEVELS` object with appropriate config
- **Power-ups**: Follow water droplet pickup pattern
- **Boss enemies**: Use composite entity with multiple collision zones
- **Physics**: Currently simple velocity-based; keep collision detection per-shape-type

## Common Pitfalls

1. **Direction confusion**: Tardigrade's `direction` affects both movement AND which end is the head
2. **Segment offset recalculation**: Always update after splicing segments or chain breaks
3. **World space transforms**: Account for parent rotation when checking collisions on child segments
4. **Canvas state leaks**: Always pair `ctx.save()` with `ctx.restore()` to prevent transform stack corruption
5. **Gradient coordinates**: Relative to current transform, not canvas origin
6. **Game state checks**: Always check `gameState === 'playing'` before processing gameplay logic
7. **Entity initialization**: Clear existing arrays when calling `initLevel()` to prevent duplicates
8. **Invulnerability timing**: Use frame counters (60fps) not milliseconds for consistent behavior

## Testing the Visual Accuracy

When modifying rendering:
1. Compare with reference images of tardigrades under microscope
2. Verify translucency layers overlap correctly (cuticle → body → organs)
3. Check leg animation doesn't break at boundaries
4. Ensure cyanobacteria chains maintain visual continuity after partial consumption
