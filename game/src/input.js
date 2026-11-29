// Gravity Yard — mouse and keyboard: tools, dragging, placement ghosts,
// and the spring / rope linking gestures.

import { makePart, weld, connectSpring, connectRope } from './parts.js';
import { TOOLS } from './config.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.tool = 'select';
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null; // {x, y} where a placement drag began
    this.dragBody = null; // body being thrown with the Move tool
    this.dragPoint = null; // body-local grab point
    this.dragAnchor = null; // mouse position the drag spring pulls toward
    this.linkFirst = null; // {body, x, y} first click of a spring/rope
    this.ghostAngle = 0;
    this.onToolChange = null;
    this.onPlace = null; // (kind) => void, wired to sounds
    this.onAction = null; // (name) => void, for UI feedback
    this.onEmptyClick = null; // (x, y) => void, click on empty space
    this.bind();
  }

  setTool(id) {
    if (!TOOLS.some((t) => t.id === id)) return;
    this.tool = id;
    this.linkFirst = null;
    this.dragBody = null;
    if (this.onToolChange) this.onToolChange(id);
  }

  toWorld(e) {
    const r = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / r.width;
    const scaleY = this.canvas.height / r.height;
    return {
      x: (e.clientX - r.left) * scaleX,
      y: (e.clientY - r.top) * scaleY,
    };
  }

  bind() {
    this.canvas.addEventListener('mousedown', (e) => {
      const p = this.toWorld(e);
      this.mouse.down = true;
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.press(p.x, p.y);
    });
    this.canvas.addEventListener('mousemove', (e) => {
      const p = this.toWorld(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      if (this.mouse.down) this.drag(p.x, p.y);
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      const p = this.toWorld(e);
      this.release(p.x, p.y);
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const tool = TOOLS.find((t) => t.key === e.key.toLowerCase());
      if (tool) {
        this.setTool(tool.id);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        this.game.paused = !this.game.paused;
        if (this.onAction) this.onAction(this.game.paused ? 'Paused' : 'Running');
      } else if (e.key === 'r' || e.key === 'R') {
        this.ghostAngle += Math.PI / 12;
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (this.dragBody) {
          this.game.world.removeBody(this.dragBody);
          this.dragBody = null;
        }
      }
    });
  }

  press(x, y) {
    const world = this.game.world;
    const tool = this.tool;
    if (tool === 'select') {
      const b = world.bodyAt(x, y);
      if (b) {
        this.dragBody = b;
        const local = b.toLocal(x, y);
        this.dragPoint = local;
        this.dragAnchor = { x, y };
      } else if (this.onEmptyClick) {
        this.onEmptyClick(x, y);
      }
      return;
    }
    if (tool === 'erase') {
      const b = world.bodyAt(x, y);
      if (b) world.removeBody(b);
      return;
    }
    if (tool === 'spring' || tool === 'rope') {
      const b = world.bodyAt(x, y);
      if (!b) {
        this.linkFirst = null;
        return;
      }
      if (!this.linkFirst) {
        this.linkFirst = { body: b, x, y };
        if (this.onAction) this.onAction('Pick a second part to link');
        return;
      }
      const first = this.linkFirst;
      this.linkFirst = null;
      if (first.body === b) return;
      const la = first.body.toLocal(first.x, first.y);
      const lb = b.toLocal(x, y);
      if (tool === 'spring') connectSpring(world, first.body, b, la.x, la.y, lb.x, lb.y);
      else connectRope(world, first.body, b, la.x, la.y, lb.x, lb.y);
      if (this.onPlace) this.onPlace(tool);
      return;
    }
    if (tool === 'plank') {
      this.dragStart = { x, y };
      return;
    }
    // Single-click parts.
    this.placePart(tool, x, y);
  }

  drag(x, y) {
    if (this.tool === 'select' && this.dragBody) {
      this.dragAnchor = { x, y };
    }
  }

  release(x, y) {
    if (this.tool === 'plank' && this.dragStart) {
      const dx = x - this.dragStart.x;
      const dy = y - this.dragStart.y;
      const len = Math.hypot(dx, dy);
      if (len >= 24) {
        const angle = Math.atan2(dy, dx);
        const clamped = Math.max(40, Math.min(260, len));
        const mx = this.dragStart.x + (dx / len) * (clamped / 2);
        const my = this.dragStart.y + (dy / len) * (clamped / 2);
        const p = makePart('plank', mx, my, { len: clamped, angle });
        this.game.addBody(p);
        if (this.onPlace) this.onPlace('plank');
      }
      this.dragStart = null;
      return;
    }
    if (this.tool === 'select' && this.dragBody) {
      // Throw: keep the velocity from the last mouse movement.
      this.dragBody = null;
      this.dragPoint = null;
    }
  }

  placePart(tool, x, y) {
    const world = this.game.world;
    let body = null;
    if (tool === 'box') body = makePart('box', x, y, { size: 46 });
    else if (tool === 'metal') body = makePart('metal', x, y, { size: 46 });
    else if (tool === 'ball') body = makePart('ball', x, y, { r: 20 });
    else if (tool === 'wheel') body = makePart('wheel', x, y, { r: 26 });
    else if (tool === 'balloon') body = makePart('balloon', x, y, { r: 30 });
    else if (tool === 'tnt') {
      body = makePart('tnt', x, y, {});
      body.fuse = 2.5;
      body.armed = true;
    }
    if (body) {
      this.game.addBody(body);
      if (this.onPlace) this.onPlace(tool);
    }
  }

  // Called every frame while the Move tool drags a body: a soft spring
  // between the cursor and the grab point, so throws feel weighty.
  applyDrag(dt) {
    if (!this.dragBody || !this.dragAnchor || !this.dragPoint) return;
    const b = this.dragBody;
    if (b.dead) {
      this.dragBody = null;
      return;
    }
    const grab = b.toWorld(this.dragPoint.x, this.dragPoint.y);
    const dx = this.dragAnchor.x - grab.x;
    const dy = this.dragAnchor.y - grab.y;
    const k = 0.09;
    const damp = 0.86;
    b.vx = b.vx * damp + dx * k * 60 * dt * 8;
    b.vy = b.vy * damp + dy * k * 60 * dt * 8;
    b.angVel *= 0.9;
  }

  // The ghost preview: what a placement would look like right now.
  drawOverlay(ctx) {
    const m = this.mouse;
    if (this.tool === 'plank' && this.dragStart && this.mouse.down) {
      const dx = m.x - this.dragStart.x;
      const dy = m.y - this.dragStart.y;
      const len = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      ctx.save();
      ctx.globalAlpha = 0.6;
      ctx.translate(this.dragStart.x, this.dragStart.y);
      ctx.rotate(angle);
      ctx.fillStyle = '#b07a3f';
      ctx.fillRect(0, -8, Math.max(0, len), 16);
      ctx.strokeStyle = '#7d5527';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, -8, Math.max(0, len), 16);
      ctx.restore();
      return;
    }
    if (this.tool === 'spring' || this.tool === 'rope') {
      if (this.linkFirst) {
        ctx.save();
        ctx.strokeStyle = this.tool === 'spring' ? '#3f6fb5' : '#7a5a34';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(this.linkFirst.x, this.linkFirst.y);
        ctx.lineTo(m.x, m.y);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }
    if (this.tool === 'select' && this.dragBody) {
      const grab = this.dragBody.toWorld(this.dragPoint.x, this.dragPoint.y);
      ctx.save();
      ctx.strokeStyle = 'rgba(40, 90, 160, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(grab.x, grab.y);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      ctx.restore();
    }
  }
}
