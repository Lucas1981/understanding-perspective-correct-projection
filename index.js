const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const WORLD_RANGE = 7;

// ─── Scene configuration ─────────────────────────────────────────────────────

// The camera sits at the origin looking along the +z axis (bird's-eye view).
const CAMERA = { x: 0, z: 0 };

// Perspective: x_proj = (D * x) / z.  With D=1 this simplifies to x / z.
const D = 1;

// 90° FOV → half-angle = 45° → tan(45°) = 1.
// At distance z the frustum spans x ∈ [-z, z].
const FOV_DEG = 90;
const TAN_HALF_FOV = Math.tan((FOV_DEG / 2) * (Math.PI / 180)); // = 1.0

// The view/projection plane sits at z = D.  Near and far clip planes.
const VIEW_PLANE_Z = D;    // z = 1
const FAR_Z        = 7;

// World-space line to project.
const line = { a: { x: 1, z: 6 }, b: { x: 2, z: 3 } };

// Project a world point onto the view plane (z = D).
//   x_proj = (D * x) / z
//   orig_z  = original world depth, carried alongside for interpolation
function project(pt) {
  return { x: (D * pt.x) / pt.z, z: VIEW_PLANE_Z, orig_z: pt.z };
}

const projA = project(line.a); // { x: 1/6 ≈ 0.167, z: 1, orig_z: 6 }
const projB = project(line.b); // { x: 2/3 ≈ 0.667, z: 1, orig_z: 3 }

// ─── Interpolation ───────────────────────────────────────────────────────────

// Naive linear interpolation of z in screen space (non-perspective-correct).
// Equivalent to: z1 + ((z2 - z1) / (x2 - x1)) * (x - x1)
// Written in t-form to separate "where along the segment" from "what to mix".
function nonPerspectiveCorrectZ(x, pa, pb) {
  const t = (x - pa.x) / (pb.x - pa.x); // position along projected segment [0,1]
  return pa.orig_z + t * (pb.orig_z - pa.orig_z);  // lerp(z1, z2, t)
}

// Perspective-correct z at a given projected x.
// Because 1/z is linear in screen space, we interpolate the reciprocals:
//   1/z(t) = (1-t)/z_a + t/z_b    where t is the screen-space parameter.
// Rearranging for z gives the correct world depth at any projected x.
function perspectiveCorrectZ(x, pa, pb) {
  const t     = (x - pa.x) / (pb.x - pa.x);          // screen-space t ∈ [0,1]
  const inv_z = (1 - t) / pa.orig_z + t / pb.orig_z;  // linear in 1/z
  return 1 / inv_z;
}

// Screen-space midpoint of the projected segment — the sample point for the demo.
const SAMPLE_X    = (projA.x + projB.x) / 2;           // 5/12 ≈ 0.417

const wrongZ      = nonPerspectiveCorrectZ(SAMPLE_X, projA, projB); // 4.5
const wrongPoint  = { x: SAMPLE_X * wrongZ,   z: wrongZ   };       // ≈ (1.875, 4.5)

const correctZ    = perspectiveCorrectZ(SAMPLE_X, projA, projB);    // 4.0
const correctPoint = { x: SAMPLE_X * correctZ, z: correctZ };      // ≈ (1.667, 4.0)

// ─── Canvas helpers ──────────────────────────────────────────────────────────

function getScale() {
  return Math.min(canvas.width, canvas.height) / 2 / (WORLD_RANGE + 1.5);
}

// World (x, z) → canvas pixel.  Positive z = upward on screen.
function toCanvas(wx, wz) {
  const s  = getScale();
  const cx = canvas.width  / 2;
  const cy = canvas.height / 2;
  return { x: cx + wx * s, y: cy - wz * s };
}

function resize() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  draw();
}

// ─── Grid / axes ─────────────────────────────────────────────────────────────

function drawGrid() {
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1;
  for (let i = -WORLD_RANGE; i <= WORLD_RANGE; i++) {
    if (i === 0) continue;

    const { x: x0, y: y0 } = toCanvas(i, -WORLD_RANGE);
    const { x: x1, y: y1 } = toCanvas(i,  WORLD_RANGE);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

    const { x: ax, y: ay } = toCanvas(-WORLD_RANGE, i);
    const { x: bx, y: by } = toCanvas( WORLD_RANGE, i);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
}

function drawAxes() {
  ctx.strokeStyle = '#555';
  ctx.lineWidth = 1.5;

  const { x: x0, y: y0 } = toCanvas(-WORLD_RANGE, 0);
  const { x: x1, y: y1 } = toCanvas( WORLD_RANGE, 0);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();

  const { x: zx0, y: zy0 } = toCanvas(0, -WORLD_RANGE);
  const { x: zx1, y: zy1 } = toCanvas(0,  WORLD_RANGE);
  ctx.beginPath(); ctx.moveTo(zx0, zy0); ctx.lineTo(zx1, zy1); ctx.stroke();
}

function drawTicksAndLabels() {
  const s = getScale();
  ctx.fillStyle = '#666';
  ctx.font = `${Math.max(10, s * 0.35)}px monospace`;

  for (let i = -WORLD_RANGE; i <= WORLD_RANGE; i++) {
    if (i === 0) continue;

    const { x, y } = toCanvas(i, 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.fillText(i, x, y + 4);

    const { x: zx, y: zy } = toCanvas(0, i);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(i, zx - 4, zy);
  }

  ctx.fillStyle = '#999';
  ctx.font = `bold ${Math.max(12, s * 0.45)}px monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

  const xl = toCanvas(WORLD_RANGE + 0.8, 0);
  ctx.fillText('x', xl.x, xl.y);

  const zl = toCanvas(0, WORLD_RANGE + 0.8);
  ctx.fillText('z', zl.x, zl.y);

  const o = toCanvas(0, 0);
  ctx.fillStyle = '#555';
  ctx.font = `${Math.max(10, s * 0.35)}px monospace`;
  ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  ctx.fillText('0', o.x - 4, o.y + 4);
}

// ─── Perspective elements ─────────────────────────────────────────────────────

function drawFrustum() {
  const farRight = { x:  TAN_HALF_FOV * FAR_Z, z: FAR_Z }; // (10, 10)
  const farLeft  = { x: -TAN_HALF_FOV * FAR_Z, z: FAR_Z }; // (-10, 10)
  const nearRight = { x:  TAN_HALF_FOV * VIEW_PLANE_Z, z: VIEW_PLANE_Z }; // (1, 1)
  const nearLeft  = { x: -TAN_HALF_FOV * VIEW_PLANE_Z, z: VIEW_PLANE_Z }; // (-1, 1)

  const cam    = toCanvas(CAMERA.x, CAMERA.z);
  const fr     = toCanvas(farRight.x,  farRight.z);
  const fl     = toCanvas(farLeft.x,   farLeft.z);
  const nr     = toCanvas(nearRight.x, nearRight.z);
  const nl     = toCanvas(nearLeft.x,  nearLeft.z);

  // Filled frustum region (very faint blue tint)
  ctx.beginPath();
  ctx.moveTo(cam.x, cam.y);
  ctx.lineTo(fr.x, fr.y);
  ctx.lineTo(fl.x, fl.y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(80, 140, 255, 0.05)';
  ctx.fill();

  // Boundary rays
  ctx.strokeStyle = '#3a6fcc';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);

  ctx.beginPath(); ctx.moveTo(cam.x, cam.y); ctx.lineTo(fr.x, fr.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cam.x, cam.y); ctx.lineTo(fl.x, fl.y); ctx.stroke();

  ctx.setLineDash([]);

  // Near clip line (solid blue)
  ctx.beginPath(); ctx.moveTo(nl.x, nl.y); ctx.lineTo(nr.x, nr.y); ctx.stroke();

  // Far clip line (solid blue)
  ctx.beginPath(); ctx.moveTo(fl.x, fl.y); ctx.lineTo(fr.x, fr.y); ctx.stroke();

  // Labels
  const s = getScale();
  ctx.fillStyle = '#3a6fcc';
  ctx.font = `${Math.max(9, s * 0.32)}px monospace`;
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(`near z=${VIEW_PLANE_Z}`, nl.x - 4, nl.y);

  const farMid = toCanvas(0, FAR_Z);
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText(`far z=${FAR_Z}`, farMid.x, farMid.y - 4);
}

function drawViewPlane() {
  // The projection plane sits at z = VIEW_PLANE_Z = 1.
  // Draw it slightly wider than the frustum clipping boundary to show it extends
  // beyond the visible region.
  const extendX = TAN_HALF_FOV * VIEW_PLANE_Z * 4; // extends to x = ±4
  const left  = toCanvas(-extendX, VIEW_PLANE_Z);
  const right = toCanvas( extendX, VIEW_PLANE_Z);

  ctx.strokeStyle = '#bb44ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();

  const s = getScale();
  ctx.fillStyle = '#bb44ff';
  ctx.font = `${Math.max(9, s * 0.32)}px monospace`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  const labelPos = toCanvas(extendX + 0.1, VIEW_PLANE_Z);
  ctx.fillText(`view plane (z=${VIEW_PLANE_Z})`, labelPos.x, labelPos.y - 4);
}

function drawProjectionRays() {
  const cam = toCanvas(CAMERA.x, CAMERA.z);
  const s   = getScale();
  const dotR = Math.max(4, s * 0.18);

  const points = [
    { world: line.a, proj: projA, label: 'A' },
    { world: line.b, proj: projB, label: 'B' },
  ];

  points.forEach(({ world, proj, label }, i) => {
    const pw = toCanvas(world.x, world.z);
    const pp = toCanvas(proj.x,  proj.z);

    // Ray from camera through projected point to world point (dashed green)
    ctx.strokeStyle = 'rgba(50, 200, 100, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(cam.x, cam.y);
    ctx.lineTo(pw.x, pw.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Projected point on view plane
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, dotR, 0, Math.PI * 2);
    ctx.fillStyle = '#32c864';
    ctx.fill();

    // Alternate labels above/below to avoid overlap
    const above = i % 2 === 0;
    ctx.fillStyle = '#88ffaa';
    ctx.font = `${Math.max(10, s * 0.35)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = above ? 'bottom' : 'top';
    const xRounded = Math.round(proj.x * 1000) / 1000;
    ctx.fillText(`${label}' (${xRounded}, ${proj.z})`, pp.x, pp.y + (above ? -dotR - 3 : dotR + 3));
  });

  // Line between projected points (solid green)
  const ppA = toCanvas(projA.x, projA.z);
  const ppB = toCanvas(projB.x, projB.z);
  ctx.strokeStyle = '#32c864';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ppA.x, ppA.y);
  ctx.lineTo(ppB.x, ppB.y);
  ctx.stroke();
}

function drawWorldLine() {
  const p1   = toCanvas(line.a.x, line.a.z);
  const p2   = toCanvas(line.b.x, line.b.z);
  const s    = getScale();
  const dotR = Math.max(4, s * 0.18);

  ctx.strokeStyle = '#ff3333';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();

  [{ p: p1, pt: line.a }, { p: p2, pt: line.b }].forEach(({ p, pt }) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
    ctx.fillStyle = '#ff3333';
    ctx.fill();

    ctx.fillStyle = '#ff9999';
    ctx.font = `${Math.max(11, s * 0.38)}px monospace`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    ctx.fillText(`(${pt.x}, ${pt.z})`, p.x + dotR + 3, p.y - 3);
  });
}

function drawNonPerspectiveCorrectArc() {
  const SAMPLES = 20;
  const s       = getScale();

  // Build world-space positions by sampling uniformly in screen space,
  // naively interpolating z, then reconstructing x_world = x_proj * z.
  const pts = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t     = i / SAMPLES;
    const x_proj = projA.x + t * (projB.x - projA.x);
    const z      = nonPerspectiveCorrectZ(x_proj, projA, projB);
    pts.push({ x: x_proj * z, z });
  }

  // Filled polyline (arc)
  ctx.strokeStyle = 'rgba(180, 90, 20, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const start = toCanvas(pts[0].x, pts[0].z);
  ctx.moveTo(start.x, start.y);
  for (let i = 1; i < pts.length; i++) {
    const { x, y } = toCanvas(pts[i].x, pts[i].z);
    ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Highlight the midpoint sample we've been discussing
  const mid = toCanvas(wrongPoint.x, wrongPoint.z);
  const midDotR = Math.max(5, s * 0.2);
  ctx.beginPath();
  ctx.arc(mid.x, mid.y, midDotR, 0, Math.PI * 2);
  ctx.fillStyle = '#8b4513';
  ctx.fill();
  ctx.strokeStyle = '#c87941';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Label only the highlighted midpoint
  const xR = Math.round(wrongPoint.x * 1000) / 1000;
  const zR = Math.round(wrongPoint.z * 1000) / 1000;
  ctx.fillStyle = '#c87941';
  ctx.font = `${Math.max(10, s * 0.35)}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`wrong z (${xR}, ${zR})`, mid.x + midDotR + 4, mid.y - 3);
}

function drawPerspectiveCorrectPoint() {
  const p    = toCanvas(correctPoint.x, correctPoint.z);
  const s    = getScale();
  const dotR = Math.max(5, s * 0.2);

  // Dashed line from the shared view-plane sample up to the correct 3D position
  const onPlane = toCanvas(SAMPLE_X, VIEW_PLANE_Z);
  ctx.strokeStyle = 'rgba(255, 140, 0, 0.5)';
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(onPlane.x, onPlane.y);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Correct 3D point
  ctx.beginPath();
  ctx.arc(p.x, p.y, dotR, 0, Math.PI * 2);
  ctx.fillStyle = '#ff8c00';
  ctx.fill();
  ctx.strokeStyle = '#ffbe55';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Label
  const xR = Math.round(correctPoint.x * 1000) / 1000;
  const zR = Math.round(correctPoint.z * 1000) / 1000;
  ctx.fillStyle = '#ffbe55';
  ctx.font = `${Math.max(10, s * 0.35)}px monospace`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(`correct z (${xR}, ${zR})`, p.x - dotR - 4, p.y - 3);
}

function drawCamera() {
  const cam  = toCanvas(CAMERA.x, CAMERA.z);
  const s    = getScale();
  const dotR = Math.max(5, s * 0.22);

  ctx.beginPath();
  ctx.arc(cam.x, cam.y, dotR, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe066';
  ctx.fill();
  ctx.strokeStyle = '#aa9900';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#ffe066';
  ctx.font = `bold ${Math.max(10, s * 0.38)}px monospace`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
  ctx.fillText('camera (0,0)', cam.x + dotR + 4, cam.y - 4);
}

// ─── Main draw ───────────────────────────────────────────────────────────────

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawAxes();
  drawTicksAndLabels();
  drawFrustum();      // blue  – frustum boundaries + near/far clips
  drawViewPlane();    // purple – projection plane at z=1
  drawProjectionRays(); // green  – rays + projected points + projected line
  drawWorldLine();               // red    – original 3D line
  drawNonPerspectiveCorrectArc();    // brown  – naive linear arc (wrong)
  drawPerspectiveCorrectPoint();     // orange – 1/z interpolation (correct)
  drawCamera();                      // yellow – viewpoint
}

window.addEventListener('resize', resize);
resize();
