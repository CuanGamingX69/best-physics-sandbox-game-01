// Gravity Yard — a small 2D rigid-body engine: circles and boxes, gravity,
// sequential-impulse collisions, and spring / rod / rope constraints.
// Written for this game; no library is used.

export function vec(x = 0, y = 0) {
  return { x, y };
}

function rotate(px, py, cos, sin) {
  return { x: px * cos - py * sin, y: px * sin + py * cos };
}

let nextBodyId = 1;

export class Body {
  constructor(opts) {
    this.id = nextBodyId++;
    this.shape = opts.shape; // 'circle' | 'box'
    this.x = opts.x;
    this.y = opts.y;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.angle = opts.angle || 0;
    this.angVel = opts.angVel || 0;
    this.r = opts.r || 0; // circle radius
    this.w = opts.w || 0; // box width
    this.h = opts.h || 0; // box height
    this.material = opts.material || 'wood';
    this.restitution = opts.restitution ?? 0.2;
    this.friction = opts.friction ?? 0.5;
    this.isStatic = !!opts.isStatic;
    this.gravityScale = opts.gravityScale ?? 1;
    this.drag = opts.drag ?? 0;
    this.label = opts.label || '';
    this.role = opts.role || ''; // 'crate' | 'star' | 'goal-ball' | 'tnt' ...
    this.fuse = opts.fuse ?? 0; // >0: counts down to an explosion
    this.stress = 0; // max contact impulse this frame, for the renderer
    this.dead = false;

    const density = opts.density ?? 0.0016;
    const area = this.shape === 'circle'
      ? Math.PI * this.r * this.r
      : this.w * this.h;
    this.mass = this.isStatic ? 0 : Math.max(0.05, area * density);
    this.invMass = this.isStatic ? 0 : 1 / this.mass;
    let inertia;
    if (this.shape === 'circle') inertia = 0.5 * this.mass * this.r * this.r;
    else inertia = (this.mass * (this.w * this.w + this.h * this.h)) / 12;
    this.invInertia = this.isStatic || inertia === 0 ? 0 : 1 / inertia;
  }

  get boundRadius() {
    return this.shape === 'circle' ? this.r : Math.hypot(this.w, this.h) / 2;
  }

  // World-space vertices for a box, in order.
  vertices() {
    const hw = this.w / 2;
    const hh = this.h / 2;
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const local = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ];
    return local.map(([px, py]) => {
      const r = rotate(px, py, cos, sin);
      return { x: this.x + r.x, y: this.y + r.y };
    });
  }

  // Box-local axes (unit vectors).
  axes() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    return [
      { x: cos, y: sin },
      { x: -sin, y: cos },
    ];
  }

  toLocal(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    const cos = Math.cos(-this.angle);
    const sin = Math.sin(-this.angle);
    return rotate(dx, dy, cos, sin);
  }

  toWorld(lx, ly) {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    const r = rotate(lx, ly, cos, sin);
    return { x: this.x + r.x, y: this.y + r.y };
  }

  pointVelocity(px, py) {
    const rx = px - this.x;
    const ry = py - this.y;
    return {
      x: this.vx - this.angVel * ry,
      y: this.vy + this.angVel * rx,
    };
  }

  applyImpulse(ix, iy, px, py) {
    if (this.invMass === 0) return;
    this.vx += ix * this.invMass;
    this.vy += iy * this.invMass;
    const rx = px - this.x;
    const ry = py - this.y;
    this.angVel += this.invInertia * (rx * iy - ry * ix);
  }
}

// A link between two bodies: 'spring' (soft, bouncy), 'rod' (rigid) or
// 'rope' (holds only when pulled taut). Anchors are body-local points.
export class Link {
  constructor(a, b, ax, ay, bx, by, kind, restLength) {
    this.a = a;
    this.b = b;
    this.ax = ax;
    this.ay = ay;
    this.bx = bx;
    this.by = by;
    this.kind = kind; // 'spring' | 'rod' | 'rope'
    this.rest = restLength;
    this.dead = false;
  }

  endpoints() {
    const pa = this.a.toWorld(this.ax, this.ay);
    const pb = this.b.toWorld(this.bx, this.by);
    return [pa, pb];
  }
}

export class World {
  constructor(opts = {}) {
    this.gravity = opts.gravity ?? 980;
    this.bodies = [];
    this.links = [];
    this.onImpact = null; // (body, speed) => void
    this.onExplode = null; // (x, y, radius) => void
  }

  addBody(body) {
    this.bodies.push(body);
    return body;
  }

  addLink(link) {
    this.links.push(link);
    return link;
  }

  removeBody(body) {
    body.dead = true;
    this.links = this.links.filter((l) => l.a !== body && l.b !== body);
  }

  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.isStatic || b.dead) continue;
      if (b.shape === 'circle') {
        if (Math.hypot(x - b.x, y - b.y) <= b.r) return b;
      } else {
        const l = b.toLocal(x, y);
        if (Math.abs(l.x) <= b.w / 2 && Math.abs(l.y) <= b.h / 2) return b;
      }
    }
    return null;
  }

  explode(x, y, radius, power) {
    for (const b of this.bodies) {
      if (b.isStatic || b.dead) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d > radius + b.boundRadius) continue;
      const falloff = Math.max(0, 1 - d / (radius + b.boundRadius));
      const dir = d > 1 ? { x: (b.x - x) / d, y: (b.y - y) / d } : { x: 0, y: -1 };
      const j = power * falloff;
      b.applyImpulse(dir.x * j, dir.y * j - j * 0.35, b.x, b.y);
      b.stress = Math.max(b.stress, 40 * falloff);
    }
    if (this.onExplode) this.onExplode(x, y, radius);
  }

  step(dt, substeps = 3, iterations = 3) {
    const h = dt / substeps;
    for (let s = 0; s < substeps; s++) {
      this.integrateForces(h);
      // Two link passes per substep: rod/rope joints are soft constraints
      // and need the extra pass to hold a beam rigid.
      this.solveLinks(h);
      this.solveLinks(h);
      const contacts = this.findContacts();
      for (let i = 0; i < iterations; i++) this.solveContacts(contacts);
      this.correctPositions(contacts);
      this.integratePositions(h);
    }
    for (const b of this.bodies) {
      b.stress *= 0.86;
      if (b.fuse > 0) b.fuse -= dt;
    }
    this.bodies = this.bodies.filter((b) => !b.dead);
    this.links = this.links.filter((l) => !l.dead && !l.a.dead && !l.b.dead);
  }

  integrateForces(h) {
    for (const b of this.bodies) {
      if (b.isStatic || b.dead) continue;
      b.vy += this.gravity * b.gravityScale * h;
      if (b.material === 'balloon') {
        // A fixed upward lift force, strong enough to hoist a crate.
        b.vy -= 4000 * b.invMass * h;
      }
      // A motor: accelerates toward a target speed (used by the demo car).
      // The target may be negative (driving left); approach it at 700/s^2.
      if (b.drive) {
        const dv = b.drive - b.vx;
        b.vx += Math.max(-700 * h, Math.min(700 * h, dv));
      }
      // Upright spring: a vehicle body is pulled back to level instead of
      // tipping over after a knock (used by the demo car).
      if (b.upright) b.angVel += (-b.angle * 12 - b.angVel * 4) * h;
      const drag = 1 - Math.min(0.9, (0.12 + b.drag) * h);
      b.vx *= drag;
      b.vy *= drag;
      b.angVel *= 1 - Math.min(0.9, 0.12 * h);
      // Extra angular damping for bodies that should stay upright
      // (the demo car: its axles sit at its centre of mass, so any
      // pitch is a transient that should die out, not grow).
      if (b.angDamp) b.angVel *= 1 - Math.min(0.9, b.angDamp * h);
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 1400) {
        b.vx *= 1400 / sp;
        b.vy *= 1400 / sp;
      }
    }
  }

  integratePositions(h) {
    for (const b of this.bodies) {
      if (b.isStatic || b.dead) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.angVel * h;
    }
  }

  solveLinks(h) {
    for (const link of this.links) {
      if (link.dead || link.a.dead || link.b.dead) continue;
      const [pa, pb] = link.endpoints();
      let dx = pb.x - pa.x;
      let dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const nx = dx / dist;
      const ny = dy / dist;
      const stretch = dist - link.rest;

      if (link.kind === 'spring') {
        // Force-based spring with damping, applied as impulses.
        const va = link.a.pointVelocity(pa.x, pa.y);
        const vb = link.b.pointVelocity(pb.x, pb.y);
        const rel = (vb.x - va.x) * nx + (vb.y - va.y) * ny;
        const f = 1400 * stretch + 9 * rel;
        const j = f * h;
        link.a.applyImpulse(nx * j, ny * j, pa.x, pa.y);
        link.b.applyImpulse(-nx * j, -ny * j, pb.x, pb.y);
      } else if (link.kind === 'rod') {
        // Rigid bar: positional correction split by inverse mass.
        const total = link.a.invMass + link.b.invMass;
        if (total === 0) continue;
        const corr = stretch * 0.5;
        const ka = link.a.invMass / total;
        const kb = link.b.invMass / total;
        link.a.x += nx * corr * ka;
        link.a.y += ny * corr * ka;
        link.b.x -= nx * corr * kb;
        link.b.y -= ny * corr * kb;
        // Velocity level: a position fix alone leaves the radial velocity
        // alive, so a rod's load would keep accelerating. Remove the
        // relative velocity along the bar's axis.
        const va2 = link.a.pointVelocity(pa.x, pa.y);
        const vb2 = link.b.pointVelocity(pb.x, pb.y);
        const rv = (vb2.x - va2.x) * nx + (vb2.y - va2.y) * ny;
        const raX = pa.x - link.a.x;
        const raY = pa.y - link.a.y;
        const rbX = pb.x - link.b.x;
        const rbY = pb.y - link.b.y;
        const raCn = raX * ny - raY * nx;
        const rbCn = rbX * ny - rbY * nx;
        const invSum = link.a.invMass + link.b.invMass
          + link.a.invInertia * raCn * raCn
          + link.b.invInertia * rbCn * rbCn;
        if (invSum > 0) {
          const j = -rv / invSum;
          link.a.applyImpulse(-nx * j, -ny * j, pa.x, pa.y);
          link.b.applyImpulse(nx * j, ny * j, pb.x, pb.y);
        }
      } else if (link.kind === 'rope') {
        // Holds only when pulled taut.
        if (stretch <= 0) continue;
        const total = link.a.invMass + link.b.invMass;
        if (total === 0) continue;
        const corr = stretch * 0.5;
        const ka = link.a.invMass / total;
        const kb = link.b.invMass / total;
        link.a.x += nx * corr * ka;
        link.a.y += ny * corr * ka;
        link.b.x -= nx * corr * kb;
        link.b.y -= ny * corr * kb;
        // Velocity level: without this the load free-falls at the speed
        // cap while the rope only fixes its position. Remove the
        // separating velocity along the rope axis.
        const va2 = link.a.pointVelocity(pa.x, pa.y);
        const vb2 = link.b.pointVelocity(pb.x, pb.y);
        const rv = (vb2.x - va2.x) * nx + (vb2.y - va2.y) * ny;
        if (rv > 0) {
          const raX = pa.x - link.a.x;
          const raY = pa.y - link.a.y;
          const rbX = pb.x - link.b.x;
          const rbY = pb.y - link.b.y;
          const raCn = raX * ny - raY * nx;
          const rbCn = rbX * ny - rbY * nx;
          const invSum = link.a.invMass + link.b.invMass
            + link.a.invInertia * raCn * raCn
            + link.b.invInertia * rbCn * rbCn;
          if (invSum > 0) {
            const j = -rv / invSum;
            link.a.applyImpulse(-nx * j, -ny * j, pa.x, pa.y);
            link.b.applyImpulse(nx * j, ny * j, pb.x, pb.y);
          }
        }
      }
    }
  }

  findContacts() {
    const contacts = [];
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead) continue;
        if (a.invMass === 0 && b.invMass === 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const rr = a.boundRadius + b.boundRadius;
        if (dx * dx + dy * dy > rr * rr) continue;
        const c = this.collide(a, b);
        if (c) contacts.push(c);
      }
    }
    return contacts;
  }

  collide(a, b) {
    if (a.shape === 'circle' && b.shape === 'circle') return this.circleCircle(a, b);
    // circleBox always returns a=box, b=circle with the normal pointing
    // from the box toward the circle, whichever order the pair came in.
    if (a.shape === 'circle' && b.shape === 'box') return this.circleBox(a, b);
    if (a.shape === 'box' && b.shape === 'circle') return this.circleBox(b, a);
    return this.boxBox(a, b);
  }

  circleCircle(a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy);
    const pen = a.r + b.r - dist;
    if (pen <= 0) return null;
    const n = dist > 0.001 ? { x: dx / dist, y: dy / dist } : { x: 0, y: -1 };
    return {
      a, b,
      nx: n.x, ny: n.y,
      px: a.x + n.x * (a.r - pen / 2),
      py: a.y + n.y * (a.r - pen / 2),
      pen,
    };
  }

  circleBox(circle, box) {
    const local = box.toLocal(circle.x, circle.y);
    const hw = box.w / 2;
    const hh = box.h / 2;
    const cx = Math.max(-hw, Math.min(hw, local.x));
    const cy = Math.max(-hh, Math.min(hh, local.y));
    let dx = local.x - cx;
    let dy = local.y - cy;
    let dist = Math.hypot(dx, dy);
    let inside = false;
    if (dist < 0.001) {
      // Centre inside the box: push out along the smallest axis.
      const ox = hw - Math.abs(local.x);
      const oy = hh - Math.abs(local.y);
      if (ox < oy) {
        dx = local.x >= 0 ? 1 : -1;
        dy = 0;
        dist = ox;
      } else {
        dx = 0;
        dy = local.y >= 0 ? 1 : -1;
        dist = oy;
      }
      inside = true;
    }
    const pen = circle.r - dist;
    if (pen <= 0 && !inside) return null;
    const nLocal = { x: dx / (dist || 1), y: dy / (dist || 1) };
    const cos = Math.cos(box.angle);
    const sin = Math.sin(box.angle);
    const nWorld = rotate(nLocal.x, nLocal.y, cos, sin);
    const closest = box.toWorld(cx, cy);
    // The normal points from the box toward the circle; a is the box,
    // b is the circle, as the solver expects.
    return {
      a: box, b: circle,
      nx: nWorld.x, ny: nWorld.y,
      px: closest.x, py: closest.y,
      pen: inside ? circle.r + dist : pen,
    };
  }

  boxBox(a, b) {
    const axes = [...a.axes(), ...b.axes()];
    let minPen = Infinity;
    let minAxis = null;
    for (const axis of axes) {
      const pa = this.project(a, axis);
      const pb = this.project(b, axis);
      const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
      if (overlap <= 0) return null;
      if (overlap < minPen) {
        minPen = overlap;
        minAxis = axis;
      }
    }
    // Normal points from a to b.
    let nx = minAxis.x;
    let ny = minAxis.y;
    if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    // Contact point: average of the vertices of each box inside the other.
    const pts = [];
    for (const v of a.vertices()) if (this.pointInBox(v, b)) pts.push(v);
    for (const v of b.vertices()) if (this.pointInBox(v, a)) pts.push(v);
    let px;
    let py;
    if (pts.length > 0) {
      px = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      py = pts.reduce((s, p) => s + p.y, 0) / pts.length;
    } else {
      px = (a.x + b.x) / 2;
      py = (a.y + b.y) / 2;
    }
    return { a, b, nx, ny, px, py, pen: minPen };
  }

  project(box, axis) {
    let min = Infinity;
    let max = -Infinity;
    for (const v of box.vertices()) {
      const d = v.x * axis.x + v.y * axis.y;
      if (d < min) min = d;
      if (d > max) max = d;
    }
    return { min, max };
  }

  pointInBox(p, box) {
    const l = box.toLocal(p.x, p.y);
    return Math.abs(l.x) <= box.w / 2 + 0.5 && Math.abs(l.y) <= box.h / 2 + 0.5;
  }

  solveContacts(contacts) {
    for (const c of contacts) {
      const { a, b } = c;
      const va = a.pointVelocity(c.px, c.py);
      const vb = b.pointVelocity(c.px, c.py);
      const rvx = vb.x - va.x;
      const rvy = vb.y - va.y;
      const vn = rvx * c.nx + rvy * c.ny;
      if (vn >= 0) continue;
      const raX = c.px - a.x;
      const raY = c.py - a.y;
      const rbX = c.px - b.x;
      const rbY = c.py - b.y;
      const raCn = raX * c.ny - raY * c.nx;
      const rbCn = rbX * c.ny - rbY * c.nx;
      const invMassSum =
        a.invMass + b.invMass +
        a.invInertia * raCn * raCn +
        b.invInertia * rbCn * rbCn;
      if (invMassSum === 0) continue;
      const restitution = vn < -90 ? Math.min(a.restitution, b.restitution) : 0;
      const jn = (-(1 + restitution) * vn) / invMassSum;
      const ix = c.nx * jn;
      const iy = c.ny * jn;
      a.applyImpulse(-ix, -iy, c.px, c.py);
      b.applyImpulse(ix, iy, c.px, c.py);
      const impact = Math.abs(vn);
      if (impact > 60) {
        const s = Math.min(60, impact * 0.02);
        a.stress = Math.max(a.stress, s);
        b.stress = Math.max(b.stress, s);
        if (this.onImpact && impact > 240) this.onImpact(impact > 700 ? b : a, impact);
      }
      // Friction.
      const tx = -c.ny;
      const ty = c.nx;
      const va2 = a.pointVelocity(c.px, c.py);
      const vb2 = b.pointVelocity(c.px, c.py);
      const vt = (vb2.x - va2.x) * tx + (vb2.y - va2.y) * ty;
      const mu = Math.sqrt(a.friction * b.friction);
      let jt = (-vt / invMassSum);
      jt = Math.max(-mu * jn, Math.min(mu * jn, jt));
      a.applyImpulse(-tx * jt, -ty * jt, c.px, c.py);
      b.applyImpulse(tx * jt, ty * jt, c.px, c.py);
    }
  }

  correctPositions(contacts) {
    for (const c of contacts) {
      const { a, b } = c;
      const total = a.invMass + b.invMass;
      if (total === 0) continue;
      const slop = 0.5;
      const corr = Math.max(0, c.pen - slop) * 0.45;
      const ka = a.invMass / total;
      const kb = b.invMass / total;
      a.x -= c.nx * corr * ka;
      a.y -= c.ny * corr * ka;
      b.x += c.nx * corr * kb;
      b.y += c.ny * corr * kb;
    }
  }
}
