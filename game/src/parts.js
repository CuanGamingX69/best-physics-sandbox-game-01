// Gravity Yard — part factory and the preset scenes the game ships with.
// Parts are plain physics bodies with a material and a role; scenes are
// functions that fill a world with a starting layout.

import { Body, Link } from './physics.js';
import { MATERIALS } from './config.js';

export function makePart(kind, x, y, opts = {}) {
  const mat = MATERIALS[opts.material || 'wood'];
  switch (kind) {
    case 'plank': {
      const len = opts.len || 120;
      return new Body({
        shape: 'box', x, y,
        w: len, h: 16,
        angle: opts.angle || 0,
        material: 'wood',
        density: mat.density,
        restitution: mat.restitution,
        friction: mat.friction,
      });
    }
    case 'box': {
      const s = opts.size || 44;
      return new Body({
        shape: 'box', x, y, w: s, h: s,
        angle: opts.angle || 0,
        material: opts.material || 'wood',
        density: (MATERIALS[opts.material || 'wood']).density,
        restitution: (MATERIALS[opts.material || 'wood']).restitution,
        friction: (MATERIALS[opts.material || 'wood']).friction,
        role: opts.role || '',
      });
    }
    case 'metal': {
      const s = opts.size || 46;
      return new Body({
        shape: 'box', x, y, w: s, h: s,
        angle: opts.angle || 0,
        material: 'metal',
        density: MATERIALS.metal.density,
        restitution: MATERIALS.metal.restitution,
        friction: MATERIALS.metal.friction,
      });
    }
    case 'car': {
      // A car is one rigid body (120x56) with its wheels drawn on it:
      // a body + separate wheel bodies on soft rod axles tipped over
      // whenever it hit anything, so the car is a single stable body.
      return new Body({
        shape: 'box', x, y, w: 120, h: 56,
        material: 'metal',
        density: MATERIALS.metal.density,
        restitution: MATERIALS.metal.restitution,
        friction: MATERIALS.metal.friction,
        role: 'car',
      });
    }
    case 'ball': {
      return new Body({
        shape: 'circle', x, y,
        r: opts.r || 20,
        material: 'rubber',
        density: MATERIALS.rubber.density,
        restitution: MATERIALS.rubber.restitution,
        friction: MATERIALS.rubber.friction,
        role: opts.role || '',
      });
    }
    case 'wheel': {
      return new Body({
        shape: 'circle', x, y,
        r: opts.r || 26,
        material: 'stone',
        density: 0.0022,
        restitution: 0.25,
        friction: 0.95,
      });
    }
    case 'balloon': {
      const b = new Body({
        shape: 'circle', x, y,
        r: opts.r || 30,
        material: 'balloon',
        density: MATERIALS.balloon.density,
        restitution: MATERIALS.balloon.restitution,
        friction: MATERIALS.balloon.friction,
        gravityScale: 0.2,
        drag: 0.6,
      });
      return b;
    }
    case 'wreck': {
      // A heavy steel wrecking ball for smashing towers.
      return new Body({
        shape: 'circle', x, y,
        r: opts.r || 30,
        material: 'metal',
        density: 0.0042,
        restitution: 0.15,
        friction: 0.4,
        role: 'wreck',
      });
    }
    case 'tnt': {
      const b = new Body({
        shape: 'box', x, y, w: 34, h: 34,
        angle: opts.angle || 0,
        material: 'tnt',
        density: MATERIALS.tnt.density,
        restitution: MATERIALS.tnt.restitution,
        friction: MATERIALS.tnt.friction,
        role: 'tnt',
      });
      b.fuse = 0;
      return b;
    }
    case 'star': {
      return new Body({
        shape: 'circle', x, y,
        r: 18,
        material: 'glass',
        density: 0.001,
        restitution: 0.4,
        friction: 0.4,
        role: 'star',
      });
    }
    default:
      throw new Error(`unknown part kind: ${kind}`);
  }
}

// Weld two bodies together with three rigid rods between offset anchors:
// one on the joint line and one each side of it, so the set resists
// rotation like a real weld. (A single offset rod scaled to the anchor gap
// collapses to nothing when the anchors nearly touch, which made bridges
// fall apart.)
export function weld(world, a, b, ax, ay, bx, by) {
  const p1 = a.toWorld(ax, ay);
  const p2 = b.toWorld(bx, by);
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy);
  world.addLink(new Link(a, b, ax, ay, bx, by, 'rod', len));
  const ux = len > 0.001 ? dx / len : 1;
  const uy = len > 0.001 ? dy / len : 0;
  for (const off of [14, -14]) {
    const px = -uy * off;
    const py = ux * off;
    const ca = Math.cos(-a.angle);
    const sa = Math.sin(-a.angle);
    const cb = Math.cos(-b.angle);
    const sb = Math.sin(-b.angle);
    const ax2 = ax + px * ca - py * sa;
    const ay2 = ay + px * sa + py * ca;
    const bx2 = bx + px * cb - py * sb;
    const by2 = by + px * sb + py * cb;
    const q1 = a.toWorld(ax2, ay2);
    const q2 = b.toWorld(bx2, by2);
    const len2 = Math.hypot(q2.x - q1.x, q2.y - q1.y);
    world.addLink(new Link(a, b, ax2, ay2, bx2, by2, 'rod', len2));
  }
}

export function connectSpring(world, a, b, ax, ay, bx, by) {
  const pa = a.toWorld(ax, ay);
  const pb = b.toWorld(bx, by);
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
  return world.addLink(new Link(a, b, ax, ay, bx, by, 'spring', rest));
}

export function connectRope(world, a, b, ax, ay, bx, by, slack = 6) {
  const pa = a.toWorld(ax, ay);
  const pb = b.toWorld(bx, by);
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y) + slack;
  return world.addLink(new Link(a, b, ax, ay, bx, by, 'rope', rest));
}

// ---- Preset scenes -------------------------------------------------------

// A busy playground: a car, a bridge, a balloon lifting a crate, balls rolling.
export function scenePlay(world, W, H) {
  const groundY = H - 60;
  addGround(world, W, groundY);
  // A small car driving back and forth (one rigid body; see makePart).
  const car = makePart('car', 300, groundY - 28, {});
  world.addBody(car);
  car.vx = 120;
  car.drive = 170;
  car.angDamp = 3;
  car.upright = true;
  // A plank bridge over two posts.
  const post1 = makePart('box', 620, groundY - 40, { size: 80, material: 'stone' });
  post1.isStatic = true;
  post1.invMass = 0;
  post1.invInertia = 0;
  const post2 = makePart('box', 860, groundY - 40, { size: 80, material: 'stone' });
  post2.isStatic = true;
  post2.invMass = 0;
  post2.invInertia = 0;
  world.addBody(post1);
  world.addBody(post2);
  // One long deck plank resting on both posts: a welded chain of short
  // planks sags and slides off, a single deck reads as a bridge.
  const deck = makePart('plank', 756, groundY - 78, { len: 280 });
  world.addBody(deck);
  // Balloon lifting a crate.
  const crate = makePart('box', 1060, 300, { size: 48 });
  const bal = makePart('balloon', 1060, 190, { r: 30 });
  world.addBody(crate);
  world.addBody(bal);
  connectRope(world, bal, crate, 0, 28, 0, -22, 10);
  // Loose balls rolling in from the left, away from the car's path.
  const b1 = makePart('ball', 120, 200, { r: 22 });
  b1.vx = -260;
  const b2 = makePart('ball', 60, 120, { r: 16 });
  b2.vx = -300;
  world.addBody(b1);
  world.addBody(b2);
  // A springy tower that wobbles (kept clear of the car's path).
  const t1 = makePart('box', 950, groundY - 24, { size: 48 });
  const t2 = makePart('box', 950, groundY - 72, { size: 48 });
  world.addBody(t1);
  world.addBody(t2);
  connectSpring(world, t1, t2, 0, -20, 0, 20);
  return { car, crate, bal };
}

// A tower about to be smashed by a swinging wrecking ball.
export function sceneCollapse(world, W, H) {
  const groundY = H - 60;
  addGround(world, W, groundY);
  const cx = 640;
  const tower = [];
  for (let row = 0; row < 5; row++) {
    const y = groundY - 24 - row * 48;
    const n = row % 2 === 0 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * 50;
      const b = makePart('box', x, y, { size: 46, material: row % 2 ? 'wood' : 'metal' });
      world.addBody(b);
      tower.push(b);
    }
  }
  const star = makePart('star', cx, groundY - 24 - 5 * 48, {});
  world.addBody(star);
  tower.push(star);
  // A heavy wrecking ball fired from the left, straight at the tower.
  const wreck = makePart('wreck', 140, groundY - 100, { r: 30 });
  wreck.vx = 780;
  world.addBody(wreck);
  // A second ball mid-flight on the right.
  const fly = makePart('ball', 980, 180, { r: 20 });
  fly.vx = -260;
  fly.vy = 120;
  world.addBody(fly);
  return { tower, wreck };
}

// A half-built bridge with the toolbar in view: the build moment.
export function sceneBuild(world, W, H) {
  const groundY = H - 60;
  // Two cliffs with a gap between them.
  addCliff(world, 0, 520, groundY);
  addCliff(world, 760, W, groundY);
  const p1 = makePart('plank', 470, groundY - 20, { len: 130, angle: -0.06 });
  const p2 = makePart('plank', 560, groundY - 40, { len: 130, angle: 0.1 });
  world.addBody(p1);
  world.addBody(p2);
  weld(world, p1, p2, 60, 0, -60, 0);
  const crate = makePart('box', 200, groundY - 120, { size: 48 });
  crate.vy = 40;
  world.addBody(crate);
  const bal = makePart('balloon', 1000, 260, { r: 30 });
  const box2 = makePart('box', 1000, 360, { size: 44 });
  world.addBody(bal);
  world.addBody(box2);
  connectRope(world, bal, box2, 0, 28, 0, -20, 8);
  return { p1, p2, crate };
}

// The finished result: a bridge holding the crate, goal banner moment.
export function sceneResult(world, W, H) {
  const groundY = H - 60;
  addCliff(world, 0, 520, groundY);
  addCliff(world, 760, W, groundY);
  // A completed bridge deck spanning the gap, holding the crate.
  // (One long deck: a welded chain of short planks sags and slides off
  // the cliff edges, a single deck reads as a finished bridge.)
  const deck = makePart('plank', 640, groundY - 26, { len: 300 });
  world.addBody(deck);
  const crate = makePart('box', 640, groundY - 90, { size: 48 });
  world.addBody(crate);
  // A ball resting on the deck and a flag on the far cliff.
  const b = makePart('ball', 700, groundY - 50, { r: 20 });
  world.addBody(b);
  const flag = makePart('box', 1120, groundY - 120, { size: 40, material: 'glass' });
  world.addBody(flag);
  return { crate };
}

export function addGround(world, W, groundY) {
  const g = new Body({
    shape: 'box', x: W / 2, y: groundY + 30, w: W + 40, h: 60,
    material: 'stone', isStatic: true,
  });
  world.addBody(g);
  // Side walls keep parts in view.
  const left = new Body({
    shape: 'box', x: -20, y: 400, w: 40, h: 900,
    material: 'stone', isStatic: true,
  });
  const right = new Body({
    shape: 'box', x: W + 20, y: 400, w: 40, h: 900,
    material: 'stone', isStatic: true,
  });
  world.addBody(left);
  world.addBody(right);
  // Ceiling keeps balloons and high throws in view.
  const top = new Body({
    shape: 'box', x: W / 2, y: -30, w: W + 40, h: 60,
    material: 'stone', isStatic: true,
  });
  world.addBody(top);
  return g;
}

export function addCliff(world, x0, x1, groundY) {
  const w = x1 - x0;
  const g = new Body({
    shape: 'box', x: x0 + w / 2, y: groundY + 30, w, h: 60,
    material: 'stone', isStatic: true,
  });
  world.addBody(g);
  return g;
}
