// Gravity Yard — the DOM chrome around the canvas: toolbar, challenge
// picker, sim controls, gravity slider, and the status line.

import { TOOLS, CHALLENGES } from './config.js';

export class UI {
  constructor(game, input) {
    this.game = game;
    this.input = input;
    this.statusEl = document.getElementById('status');
    this.toolEl = document.getElementById('toolbar');
    this.challengeEl = document.getElementById('challenge');
    this.buildToolbar();
    this.buildChallenges();
    this.buildControls();
    input.onToolChange = (id) => this.markTool(id);
    input.onAction = (text) => this.setStatus(text);
    this.markTool(input.tool);
  }

  buildToolbar() {
    for (const tool of TOOLS) {
      const b = document.createElement('button');
      b.className = 'tool';
      b.dataset.tool = tool.id;
      b.innerHTML = `<span class="key">${tool.key}</span><span class="name">${tool.label}</span>`;
      b.title = `${tool.label} — ${tool.hint}`;
      b.addEventListener('click', () => this.input.setTool(tool.id));
      this.toolEl.appendChild(b);
    }
  }

  buildChallenges() {
    const select = this.challengeEl;
    for (const [id, c] of Object.entries(CHALLENGES)) {
      const o = document.createElement('option');
      o.value = id;
      o.textContent = c.label;
      select.appendChild(o);
    }
    select.addEventListener('change', () => {
      const id = select.value;
      if (id === 'free') this.game.loadFreePlay();
      else this.game.loadChallenge(id);
      this.setStatus(CHALLENGES[id].goal);
    });
  }

  buildControls() {
    const pause = document.getElementById('pause');
    pause.addEventListener('click', () => {
      this.game.paused = !this.game.paused;
      pause.textContent = this.game.paused ? '▶ Play' : '⏸ Pause';
      this.setStatus(this.game.paused ? 'Paused' : 'Running');
    });
    document.getElementById('reset').addEventListener('click', () => {
      const id = this.game.challenge;
      if (id === 'free') this.game.loadFreePlay();
      else this.game.loadChallenge(id);
      this.setStatus('Reset');
    });
    document.getElementById('clear').addEventListener('click', () => {
      const keep = this.game.world.bodies.filter((b) => b.isStatic);
      this.game.world.bodies = keep;
      this.game.world.links = [];
      this.setStatus('Cleared — empty yard');
    });
    const gravity = document.getElementById('gravity');
    gravity.addEventListener('input', () => {
      const v = Number(gravity.value);
      this.game.world.gravity = v;
      document.getElementById('gravity-val').textContent = `${Math.round((v / 980) * 100)}%`;
    });
    document.getElementById('help').addEventListener('click', () => {
      const help = document.getElementById('help-panel');
      help.classList.toggle('hidden');
    });
  }

  markTool(id) {
    for (const b of this.toolEl.querySelectorAll('.tool')) {
      b.classList.toggle('active', b.dataset.tool === id);
    }
    const tool = TOOLS.find((t) => t.id === id);
    if (tool) this.setStatus(`${tool.label} — ${tool.hint}`);
  }

  setStatus(text) {
    if (this.statusEl) this.statusEl.textContent = text;
  }

  // Called every frame with the canvas context: draws the ghost preview
  // and the challenge progress readout.
  drawOverlay(ctx) {
    this.input.drawOverlay(ctx);
    if (this.game.challenge === 'bridge' && this.game.challengeState === 'running') {
      const t = Math.max(0, this.game.challengeTimer);
      ctx.save();
      ctx.font = 'bold 18px sans-serif';
      ctx.fillStyle = 'rgba(20, 30, 40, 0.75)';
      ctx.beginPath();
      ctx.roundRect(1080, 16, 180, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(`Hold: ${t.toFixed(1)} / 5.0s`, 1170, 38);
      ctx.restore();
    }
    if (this.game.challenge === 'topple' && this.game.challengeState === 'running') {
      ctx.save();
      ctx.font = 'bold 18px sans-serif';
      ctx.fillStyle = 'rgba(20, 30, 40, 0.75)';
      ctx.beginPath();
      ctx.roundRect(1080, 16, 180, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.fillText(`Balls left: ${this.game.ballsLeft}`, 1170, 38);
      ctx.restore();
    }
  }
}
