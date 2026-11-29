// Gravity Yard — shared constants, materials and tool definitions.
// Every value here is tuned for a 1280x800 playfield with gravity in px/s^2.

export const WORLD = {
  width: 1280,
  height: 800,
  gravity: 980,
  lowGravity: 320,
  substeps: 3,
  iterations: 3,
  maxBodies: 220,
  airDrag: 0.12,
  angularDrag: 0.12,
  maxSpeed: 1400,
  groundFriction: 0.6,
};

// Materials: density (mass per area), restitution (bounciness), friction,
// and the colours the renderer uses.
export const MATERIALS = {
  wood: {
    label: 'Wood',
    density: 0.0016,
    restitution: 0.15,
    friction: 0.55,
    fill: '#b07a3f',
    edge: '#7d5527',
    line: '#8a5f2c',
  },
  metal: {
    label: 'Metal',
    density: 0.0042,
    restitution: 0.1,
    friction: 0.35,
    fill: '#9aa3ad',
    edge: '#5f686f',
    line: '#6e7880',
  },
  rubber: {
    label: 'Rubber',
    density: 0.0012,
    restitution: 0.82,
    friction: 0.9,
    fill: '#e05252',
    edge: '#9c2f2f',
    line: '#c04545',
  },
  glass: {
    label: 'Glass',
    density: 0.0011,
    restitution: 0.3,
    friction: 0.2,
    fill: '#a8d8e8',
    edge: '#5f93a8',
    line: '#7fb3c8',
  },
  stone: {
    label: 'Stone',
    density: 0.0034,
    restitution: 0.05,
    friction: 0.7,
    fill: '#8d8d94',
    edge: '#5c5c63',
    line: '#76767d',
  },
  tnt: {
    label: 'TNT',
    density: 0.0014,
    restitution: 0.2,
    friction: 0.5,
    fill: '#c23b2e',
    edge: '#7e2318',
    line: '#e8e8e8',
  },
  balloon: {
    label: 'Balloon',
    density: 0.00012,
    restitution: 0.5,
    friction: 0.3,
    fill: '#f2b234',
    edge: '#b97f14',
    line: '#d99a1e',
  },
};

// Tools on the build toolbar, in order. `key` is the keyboard shortcut,
// `kind` is what a click/drag does, `part` is the part it spawns.
export const TOOLS = [
  { id: 'select', key: '1', label: 'Move', hint: 'Drag parts, throw them' },
  { id: 'plank', key: '2', label: 'Plank', hint: 'Drag to size a wooden beam' },
  { id: 'box', key: '3', label: 'Crate', hint: 'Wooden box' },
  { id: 'metal', key: '4', label: 'Metal', hint: 'Heavy metal block' },
  { id: 'ball', key: '5', label: 'Ball', hint: 'Bouncy rubber ball' },
  { id: 'wheel', key: '6', label: 'Wheel', hint: 'Rolling wheel' },
  { id: 'spring', key: '7', label: 'Spring', hint: 'Click two parts to link' },
  { id: 'rope', key: '8', label: 'Rope', hint: 'Click two parts to tie' },
  { id: 'balloon', key: '9', label: 'Balloon', hint: 'Lifts what it ties to' },
  { id: 'tnt', key: '0', label: 'TNT', hint: 'Explodes after a short fuse' },
  { id: 'erase', key: 'x', label: 'Erase', hint: 'Click a part to remove it' },
];

export const CHALLENGES = {
  free: {
    id: 'free',
    label: 'Free Play',
    goal: 'Build anything. No rules, no timer — just physics.',
  },
  bridge: {
    id: 'bridge',
    label: 'Bridge the Gap',
    goal: 'Span the gap with planks and keep the crate up for 5 seconds.',
  },
  topple: {
    id: 'topple',
    label: 'Topple the Tower',
    goal: 'Knock the star off the tower. You have 3 wrecking balls.',
  },
  launch: {
    id: 'launch',
    label: 'Launch the Ball',
    goal: 'Get the ball into the green goal zone. Build a ramp or a catapult.',
  },
};
