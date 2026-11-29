// Gravity Yard — boot and main loop. Loads a scene from ?scene=, runs the
// fixed-step simulation, and wires game events to sounds.

import { Game } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Sounds } from './audio.js';
import { makePart } from './parts.js';

const canvas = document.getElementById('game');
canvas.width = 1280;
canvas.height = 800;

const game = new Game();
const renderer = new Renderer(canvas);
const sounds = new Sounds();
const input = new Input(game, canvas);
const ui = new UI(game, input);

game.onEvent = (name, detail) => {
  if (name === 'impact') sounds.thud(detail.speed);
  else if (name === 'explode') sounds.boom();
  else if (name === 'win') sounds.win();
};
input.onPlace = () => sounds.place();
input.onToolChange = (id) => {
  ui.markTool(id);
  sounds.click();
};

// Topple challenge: a click on empty sky drops a wrecking ball there.
input.onEmptyClick = (x, y) => {
  if (game.challenge !== 'topple' || game.challengeState !== 'running') return;
  if (game.ballsLeft <= 0) {
    ui.setStatus('Out of balls — reset the challenge to try again');
    return;
  }
  game.ballsLeft -= 1;
  const ball = makePart('ball', x, 70, { r: 30 });
  ball.vx = x < 820 ? 240 : -240;
  game.addBody(ball);
  sounds.place();
  ui.setStatus(`Ball dropped — ${game.ballsLeft} left`);
};

window.addEventListener('pointerdown', () => sounds.ensure(), { once: true });
window.addEventListener('keydown', () => sounds.ensure(), { once: true });

// Scene driver for screenshots and shared links: ?scene=play|collapse|
// build|result loads a staged yard. Anything else starts free play.
const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');
if (scene) {
  game.loadScene(scene);
  // The build scene pauses on a half-built bridge with the toolbar in view.
  if (scene === 'build') {
    input.setTool('plank');
    input.mouse.x = 700;
    input.mouse.y = 560;
    input.dragStart = { x: 640, y: 600 };
    input.mouse.down = true;
  }
}

// Debug handle for automated play-testing: state and helpers.
window.__yard = {
  game,
  input,
  state() {
    return {
      scene: game.challenge,
      paused: game.paused,
      bodies: game.world.bodies.filter((b) => !b.isStatic).length,
      links: game.world.links.length,
      particles: game.particles.length,
      challengeState: game.challengeState,
      banner: game.banner,
      time: game.time,
    };
  },
};

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= STEP) {
    input.applyDrag(STEP);
    game.step(STEP);
    acc -= STEP;
  }
  renderer.draw(game, ui);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
