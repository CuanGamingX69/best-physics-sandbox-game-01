// Gravity Yard — game state: the world, the challenges, explosions,
// particles, and the win conditions. The physics engine does the moving;
// this file decides what the game means.

import { World, Body } from './physics.js';
import { makePart, addGround, addCliff, scenePlay, sceneCollapse, sceneBuild, sceneResult } from './parts.js';
import { WORLD, CHALLENGES } from './config.js';

export class Particle {
  constructor(x, y, vx, vy, life, size, color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color = color;
    this.gravity = 500;
  }

  step(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vy += this.gravity * dt;
    this.life -= dt;
  }
}

export class Game {
  constructor() {
    this.world = new World({ gravity: WORLD.gravity });
    this.particles = [];
    this.shake = 0;
    this.paused = false;
    this.challenge = 'free';
    this.challengeState = 'idle'; // idle | running | won
    this.challengeTimer = 0;
    this.ballsLeft = 0;
    this.banner = '';
    this.bannerUntil = 0;
    this.time = 0;
    this.goalBall = null;
    this.goalZone = null;
    this.crate = null;
    this.star = null;
    this.onEvent = null; // (name, detail) => void, wired to sounds
    this.world.onImpact = (body, speed) => {
      if (this.onEvent) this.onEvent('impact', { body, speed });
      if (speed > 500) this.burst(body.x, body.y, 6, '#c9b18a', 160);
    };
    this.world.onExplode = (x, y, radius) => {
      this.shake = 14;
      this.burst(x, y, 42, '#ff7a2e', 520);
      this.burst(x, y, 24, '#3a3a3a', 260);
      this.burst(x, y, 16, '#ffd23e', 380);
      if (this.onEvent) this.onEvent('explode', { x, y });
    };
    this.loadFreePlay();
  }

  burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.particles.push(new Particle(
        x, y,
        Math.cos(a) * v, Math.sin(a) * v - speed * 0.25,
        0.5 + Math.random() * 0.7,
        2 + Math.random() * 4,
        color,
      ));
    }
  }

  confetti(x, y) {
    const colors = ['#ff5a5a', '#ffd23e', '#4ecb71', '#4aa8ff', '#c77dff'];
    for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const v = 260 + Math.random() * 420;
      const p = new Particle(x, y, Math.cos(a) * v, Math.sin(a) * v, 1.4 + Math.random(), 3 + Math.random() * 4, colors[i % colors.length]);
      p.gravity = 620;
      this.particles.push(p);
    }
  }

  showBanner(text, seconds = 3) {
    this.banner = text;
    this.bannerUntil = this.time + seconds;
  }

  clearWorld() {
    this.world = new World({ gravity: WORLD.gravity });
    this.demoCar = null;
    this.world.onImpact = (body, speed) => {
      if (this.onEvent) this.onEvent('impact', { body, speed });
      if (speed > 500) this.burst(body.x, body.y, 6, '#c9b18a', 160);
    };
    this.world.onExplode = (x, y, radius) => {
      this.shake = 14;
      this.burst(x, y, 42, '#ff7a2e', 520);
      this.burst(x, y, 24, '#3a3a3a', 260);
      this.burst(x, y, 16, '#ffd23e', 380);
      if (this.onEvent) this.onEvent('explode', { x, y });
    };
    this.particles = [];
    this.goalBall = null;
    this.goalZone = null;
    this.crate = null;
    this.star = null;
    this.challengeState = 'idle';
    this.challengeTimer = 0;
  }

  loadFreePlay() {
    this.clearWorld();
    this.challenge = 'free';
    addGround(this.world, WORLD.width, WORLD.height - 60);
    this.showBanner('Free Play — build anything', 2.5);
  }

  loadChallenge(id) {
    this.clearWorld();
    this.challenge = id;
    this.challengeState = 'running';
    const groundY = WORLD.height - 60;
    if (id === 'bridge') {
      addCliff(this.world, 0, 520, groundY);
      addCliff(this.world, 760, WORLD.width, groundY);
      this.crate = makePart('box', 300, groundY - 200, { size: 48 });
      this.world.addBody(this.crate);
      this.showBanner('Bridge the Gap — span it, hold the crate 5s', 4);
    } else if (id === 'topple') {
      addGround(this.world, WORLD.width, groundY);
      const cx = 820;
      for (let row = 0; row < 5; row++) {
        const y = groundY - 24 - row * 48;
        const n = row % 2 === 0 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const x = cx + (i - (n - 1) / 2) * 50;
          this.world.addBody(makePart('box', x, y, { size: 46, material: row % 2 ? 'wood' : 'metal' }));
        }
      }
      this.star = makePart('star', cx, groundY - 24 - 5 * 48, {});
      this.world.addBody(this.star);
      this.ballsLeft = 3;
      this.showBanner('Topple the Tower — knock the star down (3 balls)', 4);
    } else if (id === 'launch') {
      addGround(this.world, WORLD.width, groundY);
      this.goalZone = { x: 1080, y: groundY - 90, w: 130, h: 90 };
      this.goalBall = makePart('ball', 180, groundY - 120, { r: 20, role: 'goal-ball' });
      this.world.addBody(this.goalBall);
      // A wall the player must get over or around.
      const wall = new Body({
        shape: 'box', x: 640, y: groundY - 90, w: 26, h: 180,
        material: 'stone', isStatic: true,
      });
      this.world.addBody(wall);
      this.showBanner('Launch the Ball — get it into the green goal', 4);
    }
  }

  // Preset scenes used by the screenshot driver (?scene=...).
  loadScene(name) {
    this.clearWorld();
    this.challenge = 'free';
    this.paused = false;
    if (name === 'play') {
      const s = scenePlay(this.world, WORLD.width, WORLD.height);
      this.demoCar = s.car;
    } else if (name === 'collapse') sceneCollapse(this.world, WORLD.width, WORLD.height);
    else if (name === 'build') {
      sceneBuild(this.world, WORLD.width, WORLD.height);
      this.paused = true;
    } else if (name === 'result') {
      sceneResult(this.world, WORLD.width, WORLD.height);
      this.challengeState = 'won';
      this.showBanner('Bridge holds! Challenge complete!', 9999);
    } else {
      this.loadFreePlay();
    }
  }

  addBody(body) {
    if (this.world.bodies.length >= WORLD.maxBodies) return null;
    return this.world.addBody(body);
  }

  detonate(body) {
    if (!body || body.role !== 'tnt') return;
    this.world.removeBody(body);
    this.world.explode(body.x, body.y, 230, 9000);
    this.burst(body.x, body.y, 10, '#c23b2e', 200);
  }

  step(dt) {
    this.time += dt;
    // TNT fuses count down, then blow. A fuse is armed at placement
    // (body.armed = true); it fires once it has counted down to zero.
    for (const b of [...this.world.bodies]) {
      if (b.role === 'tnt' && b.armed && b.fuse <= 0) {
        this.detonate(b);
      }
    }
    if (!this.paused) {
      this.world.step(Math.min(dt, 1 / 30));
    }
    // The demo car patrols the open stretch left of the bridge, turning
    // around before it reaches the bridge post or the wall.
    if (this.demoCar && !this.demoCar.dead) {
      if (this.demoCar.x > 460) this.demoCar.drive = -170;
      else if (this.demoCar.x < 150) this.demoCar.drive = 170;
    }
    for (const p of this.particles) p.step(dt);
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    this.checkChallenge(dt);
  }

  checkChallenge(dt) {
    if (this.challenge === 'bridge' && this.challengeState === 'running' && this.crate) {
      // The crate must stay above the gap (not fallen into it) for 5 seconds.
      const inGap = this.crate.x > 520 && this.crate.x < 760;
      const highEnough = this.crate.y < WORLD.height - 60;
      if (inGap && highEnough && Math.abs(this.crate.vy) < 120) {
        this.challengeTimer += dt;
        if (this.challengeTimer >= 5) this.winChallenge('Bridge holds!');
      } else {
        this.challengeTimer = Math.max(0, this.challengeTimer - dt * 2);
      }
    } else if (this.challenge === 'topple' && this.challengeState === 'running' && this.star) {
      if (this.star.y > WORLD.height - 130) this.winChallenge('Star down! Tower toppled!');
    } else if (this.challenge === 'launch' && this.challengeState === 'running' && this.goalBall && this.goalZone) {
      const g = this.goalZone;
      const b = this.goalBall;
      if (b.x > g.x - g.w / 2 && b.x < g.x + g.w / 2 && b.y > g.y - g.h / 2 && b.y < g.y + g.h / 2) {
        this.winChallenge('Goal! The ball is in!');
      }
    }
  }

  winChallenge(text) {
    this.challengeState = 'won';
    this.showBanner(text, 5);
    this.confetti(640, 260);
    if (this.onEvent) this.onEvent('win', {});
  }
}
