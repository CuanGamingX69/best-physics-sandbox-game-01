// Gravity Yard — canvas renderer: sky, ground, bodies with material looks,
// stress glow, links, particles, ghost previews and the goal zone.

import { MATERIALS } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(game, ui) {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    ctx.save();
    if (game.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    }
    this.drawSky(ctx, W, H);
    this.drawGround(ctx, W, H, game);
    if (game.goalZone) this.drawGoalZone(ctx, game.goalZone);
    this.drawLinks(ctx, game.world.links);
    for (const b of game.world.bodies) {
      if (b.dead) continue;
      this.drawBody(ctx, b, game.time);
    }
    for (const p of game.particles) this.drawParticle(ctx, p);
    if (ui) ui.drawOverlay(ctx);
    ctx.restore();
    this.drawBanner(ctx, game, W);
  }

  drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7ec3ee');
    g.addColorStop(0.6, '#bfe3f7');
    g.addColorStop(1, '#e8f4fb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1120, 90, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath();
    ctx.arc(1120, 90, 62, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    this.cloud(ctx, 200, 90, 1);
    this.cloud(ctx, 560, 60, 0.7);
    this.cloud(ctx, 880, 140, 0.85);
    // Dotted build grid.
    ctx.fillStyle = 'rgba(70, 110, 140, 0.18)';
    for (let x = 40; x < W; x += 40) {
      for (let y = 40; y < H - 60; y += 40) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  cloud(ctx, x, y, s) {
    ctx.beginPath();
    ctx.ellipse(x, y, 46 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 32 * s, y + 6 * s, 32 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGround(ctx, W, H, game) {
    // Grass strip on top of the floor bodies.
    ctx.fillStyle = '#6fbf5a';
    ctx.fillRect(0, H - 60, W, 14);
    ctx.fillStyle = '#5da84e';
    for (let x = 8; x < W; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, H - 60);
      ctx.lineTo(x + 5, H - 70);
      ctx.lineTo(x + 10, H - 60);
      ctx.fill();
    }
    ctx.fillStyle = '#8a6a45';
    ctx.fillRect(0, H - 46, W, 46);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let x = 0; x < W; x += 90) {
      ctx.fillRect(x, H - 46, 2, 46);
    }
  }

  drawGoalZone(ctx, g) {
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#4ecb71';
    ctx.fillRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
    ctx.strokeStyle = '#2e8b47';
    ctx.lineWidth = 4;
    ctx.strokeRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL', g.x, g.y + 7);
    ctx.restore();
  }

  drawLinks(ctx, links) {
    for (const l of links) {
      if (l.dead) continue;
      const [pa, pb] = l.endpoints();
      if (l.kind === 'spring') {
        ctx.strokeStyle = '#3f6fb5';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const segs = 8;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const x = pa.x + (pb.x - pa.x) * t;
          const y = pa.y + (pb.y - pa.y) * t;
          const off = (i % 2 === 0 ? 1 : -1) * 7 * Math.sin(t * Math.PI);
          const nx = -(pb.y - pa.y);
          const ny = pb.x - pa.x;
          const nl = Math.hypot(nx, ny) || 1;
          const ox = (nx / nl) * off;
          const oy = (ny / nl) * off;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x + ox, y + oy);
        }
        ctx.stroke();
      } else if (l.kind === 'rope') {
        ctx.strokeStyle = '#7a5a34';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      } else {
        // Rod: a steel bar with bolts at both ends.
        ctx.strokeStyle = '#4a4f55';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.fillStyle = '#2c3034';
        ctx.beginPath();
        ctx.arc(pa.x, pa.y, 4, 0, Math.PI * 2);
        ctx.arc(pb.x, pb.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBody(ctx, b, time) {
    const mat = MATERIALS[b.material] || MATERIALS.wood;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    if (b.shape === 'circle') {
      this.drawCircleBody(ctx, b, mat, time);
    } else {
      this.drawBoxBody(ctx, b, mat, time);
    }
    ctx.restore();
    // Stress glow: hot joints show red where the force is.
    if (b.stress > 4) {
      const a = Math.min(0.55, b.stress / 90);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = '#ff2e1f';
      ctx.lineWidth = 4;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      if (b.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 2, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(-b.w / 2 - 2, -b.h / 2 - 2, b.w + 4, b.h + 4);
      }
      ctx.restore();
    }
  }

  drawCircleBody(ctx, b, mat, time) {
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fillStyle = mat.fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.edge;
    ctx.stroke();
    if (b.material === 'balloon') {
      // Balloon shine + knot + string.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-b.r * 0.35, -b.r * 0.4, b.r * 0.28, b.r * 0.16, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.moveTo(-6, b.r - 2);
      ctx.lineTo(6, b.r - 2);
      ctx.lineTo(0, b.r + 8);
      ctx.closePath();
      ctx.fill();
    } else if (b.role === 'star') {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? b.r : b.r * 0.45;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b97f14';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      // Spokes so rolling is visible.
      ctx.strokeStyle = mat.line;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(b.r * 0.8, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(-b.r * 0.5, b.r * 0.6);
      ctx.moveTo(0, 0);
      ctx.lineTo(-b.r * 0.5, -b.r * 0.6);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(-b.r * 0.3, -b.r * 0.35, b.r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBoxBody(ctx, b, mat, time) {
    const hw = b.w / 2;
    const hh = b.h / 2;
    ctx.fillStyle = mat.fill;
    ctx.fillRect(-hw, -hh, b.w, b.h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = mat.edge;
    ctx.strokeRect(-hw, -hh, b.w, b.h);
    if (b.role === 'car') {
      // Cabin + two wheels drawn on the body; the wheels spin with the
      // distance driven, so the car reads as rolling while it slides.
      ctx.fillStyle = '#7ec8f7';
      ctx.beginPath();
      ctx.roundRect(-34, -hh - 2, 68, 22, 8);
      ctx.fill();
      ctx.strokeStyle = mat.edge;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(-30, -hh + 2, 60, 5);
      const wa = b.x / 26;
      for (const wx of [-38, 38]) {
        ctx.save();
        ctx.translate(wx, hh - 14);
        ctx.rotate(wa);
        ctx.fillStyle = '#22262b';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4a5058';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#9aa3ad';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(11, 0);
        ctx.moveTo(0, 0);
        ctx.lineTo(-5.5, 9.5);
        ctx.moveTo(0, 0);
        ctx.lineTo(-5.5, -9.5);
        ctx.stroke();
        ctx.restore();
      }
    } else if (b.material === 'wood') {
      // Plank grain lines.
      ctx.strokeStyle = mat.line;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 4, -hh / 2);
      ctx.lineTo(hw - 4, -hh / 2);
      ctx.moveTo(-hw + 4, hh / 2);
      ctx.lineTo(hw - 4, hh / 2);
      ctx.stroke();
      // Bolts at the ends.
      ctx.fillStyle = mat.edge;
      ctx.beginPath();
      ctx.arc(-hw + 9, 0, 3, 0, Math.PI * 2);
      ctx.arc(hw - 9, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.material === 'metal') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(-hw + 4, -hh + 4, b.w - 8, 8);
      ctx.fillStyle = mat.edge;
      for (const [cx, cy] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (b.material === 'tnt') {
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.min(20, b.h * 0.5)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TNT', 0, 0);
      if (b.armed && b.fuse > 0) {
        ctx.fillStyle = '#ffd23e';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(b.fuse.toFixed(1), 0, -hh - 12);
      }
    } else if (b.material === 'glass') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.moveTo(-hw + 6, hh - 6);
      ctx.lineTo(-hw + 18, -hh + 6);
      ctx.lineTo(-hw + 26, -hh + 6);
      ctx.lineTo(-hw + 14, hh - 6);
      ctx.closePath();
      ctx.fill();
    } else if (b.isStatic) {
      // Stone blocks get a chiselled look.
      ctx.strokeStyle = mat.line;
      ctx.lineWidth = 2;
      ctx.strokeRect(-hw + 6, -hh + 6, b.w - 12, b.h - 12);
    }
  }

  drawParticle(ctx, p) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    ctx.globalAlpha = 1;
  }

  drawBanner(ctx, game, W) {
    if (!game.banner || game.time > game.bannerUntil) return;
    ctx.save();
    ctx.font = 'bold 26px sans-serif';
    const tw = ctx.measureText(game.banner).width;
    const x = (W - tw) / 2;
    ctx.fillStyle = 'rgba(20, 30, 40, 0.82)';
    ctx.beginPath();
    ctx.roundRect(x - 18, 64, tw + 36, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(game.banner, x, 88);
    ctx.restore();
  }
}
