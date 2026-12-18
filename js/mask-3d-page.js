import * as THREE from '/vendor/three-0.160.0/build/three.module.min.js';
import { RoomEnvironment } from '/vendor/three-0.160.0/examples/jsm/environments/RoomEnvironment.js?v=2';
import { overheadRoom } from '/js/product-overhead-page.js?v=1';
import { mergeVertices } from '/vendor/three-0.160.0/examples/jsm/utils/BufferGeometryUtils.js?v=2';

const stage = document.getElementById('stage');
const hint = document.getElementById('hint');
const params = new URLSearchParams(location.search);
const STILL = params.has('still');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
} catch (e) {
  document.getElementById('fallback').style.display = 'flex';
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
const room = overheadRoom(new RoomEnvironment());
scene.environment = pmrem.fromScene(room, 0.04).texture;
room.dispose();
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 100);
// Fit the whole mask (strap loop included) inside the frame at any aspect —
// on a portrait phone the fixed distance used to crop the strap ends hard.
function fitCamera() {
  camera.aspect = window.innerWidth / window.innerHeight;
  const t = Math.tan(THREE.MathUtils.degToRad(19)); // half the 38° vertical fov
  const dist = Math.max(1.35 / t, 2.28 / (t * camera.aspect)) * 1.03;
  camera.position.set(0, 0, dist);
  camera.updateProjectionMatrix();
}
fitCamera();

// One parallel light does the modelling, dead-center above the front,
// so whatever it does on the right side it does on the left — the
// shading mirrors. Its downward rake still registers relief: the
// embroidery shades with a lit side and a shadow side. The shadow is
// the VIP card's: same softness (radius 6), same darkness, same
// high-front angle so it sits behind the object. The room environment
// stays low, as fill only.
const key = new THREE.DirectionalLight(0xfff2e2, 1.48);
key.position.set(0, 8.3, 3.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.radius = 6;
key.shadow.camera.left = -3.4; key.shadow.camera.right = 3.4;
key.shadow.camera.top = 4.4; key.shadow.camera.bottom = -3.2;
key.shadow.camera.near = 1; key.shadow.camera.far = 24;
key.shadow.bias = -0.0002;
scene.add(key);
const rim = new THREE.DirectionalLight(0xdfe8ff, 0.3);
rim.position.set(0, 5.5, -6);
scene.add(rim);

// Backdrop that catches the mask's real shadow as it spins (kept at
// -2.35: the strap loop swings back to -1.66, and past -2.1 at a full
// side spin — the VIP card's closer plane would slice through it)
const shadowMat = new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.11 });
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), shadowMat);
backdrop.position.z = -2.35;
backdrop.receiveShadow = true;
scene.add(backdrop);

/* ================= Mask body =================
   Silhouette traced from the approved render. The body is a real solid:
   an extrusion with a fat rounded bevel, bent so it wraps like a worn
   mask (center forward, edges sweeping back), smooth-shaded so it
   reads plush. Front and back are separate skinned faces over it. */

const RAW_PTS = /*__MASK_PTS__*/[[0.0, -0.51241], [0.15537, -0.55241], [0.27515, -0.63073], [0.39307, -0.70935], [0.51376, -0.78638], [0.64074, -0.85341], [0.77008, -0.91523], [0.90765, -0.95485], [1.05042, -0.96156], [1.19318, -0.9541], [1.33204, -0.91755], [1.46184, -0.86002], [1.58006, -0.77935], [1.68458, -0.6809], [1.76524, -0.56337], [1.80846, -0.42875], [1.82424, -0.28603], [1.83084, -0.1426], [1.82875, 0.00083], [1.81915, 0.14403], [1.8028, 0.28668], [1.74184, 0.41355], [1.6539, 0.52658], [1.55078, 0.62651], [1.43938, 0.71593], [1.31569, 0.78852], [1.18315, 0.8428], [1.04698, 0.88837], [0.90572, 0.91318], [0.76357, 0.93243], [0.62021, 0.94049], [0.47684, 0.94854], [0.33348, 0.95659], [0.19012, 0.96465], [0.0, 0.9727], [-0.19012, 0.96465], [-0.33348, 0.95659], [-0.47684, 0.94854], [-0.62021, 0.94049], [-0.76357, 0.93243], [-0.90572, 0.91318], [-1.04698, 0.88837], [-1.18315, 0.8428], [-1.31569, 0.78852], [-1.43938, 0.71593], [-1.55078, 0.62651], [-1.6539, 0.52658], [-1.74184, 0.41355], [-1.8028, 0.28668], [-1.81915, 0.14403], [-1.82875, 0.00083], [-1.83084, -0.1426], [-1.82424, -0.28603], [-1.80846, -0.42875], [-1.76524, -0.56337], [-1.68458, -0.6809], [-1.58006, -0.77935], [-1.46184, -0.86002], [-1.33204, -0.91755], [-1.19318, -0.9541], [-1.05042, -0.96156], [-0.90765, -0.95485], [-0.77008, -0.91523], [-0.64074, -0.85341], [-0.51376, -0.78638], [-0.39307, -0.70935], [-0.27515, -0.63073], [-0.15537, -0.55241]];
const spline = new THREE.SplineCurve(RAW_PTS.map(p => new THREE.Vector2(p[0], p[1])));
const smoothPts = spline.getPoints(300);
const shape = new THREE.Shape();
shape.moveTo(smoothPts[0].x, smoothPts[0].y);
for (let i = 1; i < smoothPts.length; i++) shape.lineTo(smoothPts[i].x, smoothPts[i].y);
shape.closePath();

// Face-wrap bend: pure z displacement, applied identically to every part
function bendZ(x, y) {
  const nx = x / 1.8, ny = y / 0.97;
  return -0.34 * nx * nx - 0.13 * ny * ny;
}
function applyBend(geo) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, pos.getZ(i) + bendZ(pos.getX(i), pos.getY(i)));
  }
  pos.needsUpdate = true;
}
// Analytic normals for the bent skins — the flat earcut triangulation would
// otherwise shade with hard diagonal creases across the face.
// bendZ derivatives: fx = -0.20988x, fy = -0.27633y
// Subdivide a skin so its surface actually follows the bend instead of
// spanning it with a few huge flat triangles (positions re-projected onto
// the analytic bent surface, so subdivision is exact).
function subdivideSkin(geo, rounds, zBase) {
  let pos = geo.attributes.position.array;
  let uv = geo.attributes.uv.array;
  let idx = geo.getIndex().array;
  for (let r = 0; r < rounds; r++) {
    const midCache = new Map();
    const newPos = Array.from(pos);
    const newUv = Array.from(uv);
    const mid = (a, b) => {
      const k = a < b ? a + '_' + b : b + '_' + a;
      if (midCache.has(k)) return midCache.get(k);
      const i3 = a * 3, j3 = b * 3, i2 = a * 2, j2 = b * 2;
      const mx = (pos[i3] + pos[j3]) / 2, my = (pos[i3 + 1] + pos[j3 + 1]) / 2;
      newPos.push(mx, my, zBase + bendZ(mx, my));
      newUv.push((uv[i2] + uv[j2]) / 2, (uv[i2 + 1] + uv[j2 + 1]) / 2);
      const id = newPos.length / 3 - 1;
      midCache.set(k, id);
      return id;
    };
    const out = [];
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    pos = new Float32Array(newPos);
    uv = new Float32Array(newUv);
    idx = new (pos.length / 3 > 65535 ? Uint32Array : Uint16Array)(out);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
}
function setBendNormals(geo, back) {
  const pos = geo.attributes.position;
  const n = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    if (back) v.set(-0.20988 * x, -0.27633 * y, -1);
    else v.set(0.20988 * x, 0.27633 * y, 1);
    v.normalize();
    n[i * 3] = v.x; n[i * 3 + 1] = v.y; n[i * 3 + 2] = v.z;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(n, 3));
}

const DEPTH = 0.18, BEVEL_T = 0.08;
const FRONT_Z = DEPTH / 2 + BEVEL_T; // 0.17

const group = new THREE.Group();

// Body shell (edges + structure). Only the extruded walls + bevel are
// kept: the flat caps are giant fan triangles whose bent chords bulge
// straight past the face skins (the back "cap" reached z -0.47 at the
// center and hid the back skin entirely). The skins are the real faces —
// same construction as the VIP card's rim + face planes.
let bodyGeo = new THREE.ExtrudeGeometry(shape, {
  depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL_T, bevelSize: 0.06,
  bevelSegments: 8, steps: 1
});
bodyGeo.translate(0, 0, -DEPTH / 2);
{
  const sideGroup = (bodyGeo.groups || []).find(g => g.materialIndex === 1);
  if (sideGroup) {
    const rp = bodyGeo.attributes.position, rn = bodyGeo.attributes.normal, ru = bodyGeo.attributes.uv;
    const s = sideGroup.start, c = sideGroup.count;
    const shell = new THREE.BufferGeometry();
    shell.setAttribute('position', new THREE.BufferAttribute(rp.array.slice(s * 3, (s + c) * 3), 3));
    shell.setAttribute('normal', new THREE.BufferAttribute(rn.array.slice(s * 3, (s + c) * 3), 3));
    if (ru) shell.setAttribute('uv', new THREE.BufferAttribute(ru.array.slice(s * 2, (s + c) * 2), 2));
    bodyGeo = shell;
  }
}
// The shell is finished further down, once the face photos are loaded:
// it is split into front/back shells wrapped in the photos themselves,
// so the edge is the fabric continuing around — not a separate rim.
const shellGeo = bodyGeo;

/* ---- Face textures: the real mask photos, mapped in shape coords
   x[-1.85,1.85] y[-1.0,1.0]. The front is the approved grey render itself;
   the back is the real back panel with its strap band rebuilt as fabric
   (the 3D strap covers that zone). Bump maps are the photos' own
   luminance, so the embroidery and silk wrinkles carry real relief. ---- */
const TEXW = 3.7, TEXH = 2.0;
const texLoader = new THREE.TextureLoader();
function photoTex(path, srgb) {
  const t = texLoader.load(path);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.repeat.set(1 / TEXW, 1 / TEXH);
  t.offset.set(0.5, 0.5);
  return t;
}
const frontTex = photoTex('img/mask-3d-front.jpg', true);
const frontBump = photoTex('img/mask-3d-front-bump.jpg', false);
const backTex = photoTex('img/mask-3d-back.jpg', true);
const backBump = photoTex('img/mask-3d-back-bump.jpg', false);
const strapTex = texLoader.load('img/mask-3d-strap.jpg');
strapTex.wrapS = strapTex.wrapT = THREE.MirroredRepeatWrapping;
strapTex.colorSpace = THREE.SRGBColorSpace;
strapTex.anisotropy = 4;

const faceMatBase = {
  roughness: 0.62, metalness: 0.0,
  sheen: 0.75, sheenRoughness: 0.5, sheenColor: 0xe6edf5,
  clearcoat: 0.05, clearcoatRoughness: 0.6, envMapIntensity: 0.4
};

/* ---- Edge shells: the face photos wrap around the sides, so the whole
   mask is one continuous fabric — no rim band, no second material. Each
   shell vertex samples the photo at the outline point it wraps from
   (pulled back in by the bevel's expansion, so the equator samples the
   silhouette edge itself), which is exactly where the face skins sample
   it: the fabric flows over the edge without a seam. Front and back
   shells are clipped at a clean plane just behind the equator. ---- */
function finishShell(geo) {
  geo = mergeVertices(geo, 1e-4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const th = Math.atan2(y, x);
    const n = Math.sin(th * 7 + 1.3) * 0.4 + Math.sin(th * 13 + 4.1) * 0.35 + Math.sin(th * 23 + 2.0) * 0.25;
    const l = Math.hypot(x, y) || 1;
    const d = n * 0.008;
    pos.setX(i, x + (x / l) * d);
    pos.setY(i, y + (y / l) * d);
  }
  applyBend(geo);
  geo.computeVertexNormals();
  return geo;
}
{
  const sp = shellGeo.attributes.position, sn = shellGeo.attributes.normal;
  const ZC = -0.04; // front shell wraps to just behind the equator
  const vOf = i => ({ x: sp.getX(i), y: sp.getY(i), z: sp.getZ(i), nx: sn.getX(i), ny: sn.getY(i), nz: sn.getZ(i) });
  const clip = (keepFront) => {
    const inside = z => keepFront ? z >= ZC : z < ZC;
    const out = [];
    for (let i = 0; i < sp.count; i += 3) {
      const poly = [vOf(i), vOf(i + 1), vOf(i + 2)];
      const res = [];
      for (let k = 0; k < 3; k++) {
        const a = poly[k], b = poly[(k + 1) % 3];
        const ain = inside(a.z), bin = inside(b.z);
        if (ain) res.push(a);
        if (ain !== bin) {
          const t = (ZC - a.z) / (b.z - a.z);
          res.push({
            x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: ZC,
            nx: a.nx + (b.nx - a.nx) * t, ny: a.ny + (b.ny - a.ny) * t, nz: a.nz + (b.nz - a.nz) * t
          });
        }
      }
      for (let k = 1; k + 1 < res.length; k++) out.push(res[0], res[k], res[k + 1]);
    }
    return out;
  };
  // The face skins sit a hair inside the outline, which leaves a
  // see-through slit along the seam line where the stitching should be.
  // Each shell grows a flat flange inward under its skin, just below the
  // skin's surface, so the slit is backed by fabric all the way around.
  const flangeSoup = (sign) => {
    const seen = new Map();
    for (let i = 0; i < sp.count; i++) {
      if (Math.abs(sp.getZ(i) - sign * FRONT_Z) > 1e-4) continue;
      const x = sp.getX(i), y = sp.getY(i);
      const k = x.toFixed(4) + '|' + y.toFixed(4);
      if (!seen.has(k)) seen.set(k, { x, y });
    }
    const ring = [...seen.values()].sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
    const z = sign * (FRONT_Z - 0.004);
    const inner = ring.map(p => {
      const l = Math.hypot(p.x, p.y) || 1;
      return { x: p.x - (p.x / l) * 0.035, y: p.y - (p.y / l) * 0.035 };
    });
    const V = (p) => ({ x: p.x, y: p.y, z, nx: 0, ny: 0, nz: sign });
    const out = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      const ia = inner[i], ib = inner[(i + 1) % ring.length];
      if (sign > 0) out.push(V(a), V(b), V(ib), V(a), V(ib), V(ia));
      else out.push(V(a), V(ib), V(b), V(a), V(ia), V(ib));
    }
    return out;
  };
  const buildPart = (soup, map, bump) => {
    const p = [], n = [], u = [];
    for (const v of soup) {
      p.push(v.x, v.y, v.z);
      n.push(v.nx, v.ny, v.nz);
      const l = Math.hypot(v.x, v.y) || 1;
      // At the caps the sample sits on the outline (matching the skins);
      // toward the roll's crest it reaches 0.10 deeper, past the photo's
      // bright edge highlight, into the normal silk — otherwise the
      // highlight concentrates into a pale cord around the whole roll.
      const pull = 0.10 * Math.cos(Math.min(1, Math.abs(v.z) / FRONT_Z) * Math.PI / 2);
      u.push(v.x - (v.x / l) * pull, v.y - (v.y / l) * pull);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    const mat = new THREE.MeshPhysicalMaterial({
      ...faceMatBase, map, bumpMap: bump, bumpScale: 0.1,
      // The turned roll catches the room's bright reflections where the
      // flat faces don't — tone the shells down so the edge stays the
      // same dark fabric instead of reading as a pale trim piece.
      color: 0xdedede, envMapIntensity: 0.35, sheen: 0.5,
      side: THREE.DoubleSide // safety net: no line of sight into the hollow body
    });
    const m = new THREE.Mesh(finishShell(g), mat);
    m.castShadow = true;
    m.receiveShadow = false; // self-shadow landed here as a hard patch (v3 lesson)
    group.add(m);
  };
  buildPart(clip(true).concat(flangeSoup(1)), frontTex, frontBump);
  buildPart(clip(false).concat(flangeSoup(-1)), backTex, backBump);
}

// Front skin (scaled a hair inside the bevelled cap outline)
{
  const geo = new THREE.ShapeGeometry(shape, 4);
  geo.scale(0.995, 0.993, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, FRONT_Z + 0.002 + bendZ(pos.getX(i), pos.getY(i)));
  }
  subdivideSkin(geo, 3, FRONT_Z + 0.002);
  setBendNormals(geo, false);
  const mat = new THREE.MeshPhysicalMaterial({
    ...faceMatBase, map: frontTex, bumpMap: frontBump, bumpScale: 1.1,
    polygonOffset: true, polygonOffsetFactor: -2
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  group.add(m);
}

// Back skin: same skin flipped — vertices pushed to the back surface,
// winding reversed so it faces outward from behind
{
  const geo = new THREE.ShapeGeometry(shape, 4);
  geo.scale(0.995, 0.993, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, -FRONT_Z - 0.002 + bendZ(pos.getX(i), pos.getY(i)));
  }
  const idx = geo.getIndex().array;
  for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  geo.getIndex().needsUpdate = true;
  subdivideSkin(geo, 3, -FRONT_Z - 0.002);
  setBendNormals(geo, true);
  const mat = new THREE.MeshPhysicalMaterial({
    ...faceMatBase, map: backTex, bumpMap: backBump, bumpScale: 0.5,
    polygonOffset: true, polygonOffsetFactor: -2
  });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  group.add(m);
}

/* ---- Strap: a solid band with real thickness, looped behind the mask.
   Skinned with a patch of the real strap fabric from the photo. ---- */
{
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.55, -0.02, -0.36),
    new THREE.Vector3(-2.10, -0.02, -0.60),
    new THREE.Vector3(-2.06, -0.02, -1.05),
    new THREE.Vector3(-1.50, -0.02, -1.50),
    new THREE.Vector3( 0.00, -0.02, -1.66),
    new THREE.Vector3( 1.50, -0.02, -1.50),
    new THREE.Vector3( 2.06, -0.02, -1.05),
    new THREE.Vector3( 2.10, -0.02, -0.60),
    new THREE.Vector3( 1.55, -0.02, -0.36)
  ]);
  const N = 140, HW = 0.32, HT = 0.018; // half width 0.32 (0.64 band), half thickness
  const stations = [];
  let totalLen = 0;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const p = path.getPoint(u);
    const tan = path.getTangent(u);
    const side = new THREE.Vector3(0, 1, 0); // path is planar (y const) so width stays vertical
    const bin = new THREE.Vector3().crossVectors(tan, side).normalize();
    if (i > 0) totalLen += p.distanceTo(stations[i - 1].p);
    stations.push({ p, side, bin, len: totalLen });
  }
  // corners per station: 0:+S+B 1:+S-B 2:-S-B 3:-S+B
  // The band tapers toward both roots so it tucks into the mask's side
  // seam — at full width its corners poked out of the rim (the body's
  // edge chord is shorter than the band is wide near the silhouette).
  const hwAt = (len) => {
    const d = Math.min(len, totalLen - len) / (totalLen * 0.16);
    const t = Math.max(0, Math.min(1, d));
    return HW * (0.66 + 0.34 * (t * t * (3 - 2 * t)));
  };
  const verts = [], uvs = [], indices = [];
  for (let i = 0; i <= N; i++) {
    const s = stations[i];
    const hw = hwAt(s.len);
    const corners = [
      s.p.clone().addScaledVector(s.side, hw).addScaledVector(s.bin, HT),
      s.p.clone().addScaledVector(s.side, hw).addScaledVector(s.bin, -HT),
      s.p.clone().addScaledVector(s.side, -hw).addScaledVector(s.bin, -HT),
      s.p.clone().addScaledVector(s.side, -hw).addScaledVector(s.bin, HT)
    ];
    for (const c of corners) verts.push(c.x, c.y, c.z);
    const u = s.len * 0.8;
    uvs.push(u, 1, u, 1, u, 0, u, 0);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 4, b = (i + 1) * 4;
    for (let f = 0; f < 4; f++) {
      const f2 = (f + 1) % 4;
      indices.push(a + f, b + f, a + f2, b + f, b + f2, a + f2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({
    map: strapTex, bumpMap: strapTex, bumpScale: 0.15,
    roughness: 0.58, metalness: 0.0,
    sheen: 0.6, sheenRoughness: 0.45, sheenColor: 0xdde5ee,
    envMapIntensity: 0.45
  });
  const strap = new THREE.Mesh(geo, mat);
  strap.castShadow = true;
  strap.receiveShadow = true;
  group.add(strap);
}

scene.add(group);

/* ---- Interaction: drag with inertia + spring settle (same feel as the VIP card) ---- */
const REST_X = 0;
let rotX = parseFloat(params.get('rx') ?? REST_X);
let rotY = parseFloat(params.get('ry') ?? 0);
// Rendered rotation: follows the drag target with a heavy, damped ease
// (exponential follow — it can lag a touch but never springs, overshoots
// or jellies; the mask moves like a soft object, one rigid piece).
let visX = rotX, visY = rotY;
let velX = 0, velY = 0;
let dragging = false, lastX = 0, lastY = 0, lastT = 0;
let lastInteract = performance.now();
const el = renderer.domElement;

el.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
  velX = 0; velY = 0;
  el.setPointerCapture(e.pointerId);
  hint.classList.add('gone');
  lastInteract = performance.now();
});
el.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const now = performance.now();
  const dt = Math.max(1, now - lastT);
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  rotY += dx * 0.0085;
  rotX += dy * 0.006;
  rotX = Math.max(-1.15, Math.min(1.15, rotX));
  velY = (dx * 0.0085) / dt * 16.7;
  velX = (dy * 0.006) / dt * 16.7;
  lastX = e.clientX; lastY = e.clientY; lastT = now;
  lastInteract = now;
});
function endDrag() {
  if (!dragging) return;
  dragging = false;
  lastInteract = performance.now();
}
el.addEventListener('pointerup', endDrag);
el.addEventListener('pointercancel', endDrag);

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  if (!dragging && !STILL) {
    rotY += velY;
    velY *= 0.955;
    const acc = (REST_X - rotX) * 0.045;
    velX = (velX + acc) * 0.90;
    rotX += velX;
    // No idle spin: at rest the mask sits parallel — front-on and
    // level, right side mirroring the left — until it is dragged.
  }
  if (STILL) { visX = rotX; visY = rotY; }
  else {
    visX += (rotX - visX) * 0.35;
    visY += (rotY - visY) * 0.35;
  }
  group.rotation.set(visX, visY, 0);
  group.position.y = STILL ? 0 : Math.sin(t * 1.15) * 0.02;

  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  fitCamera();
});

/* ---- Light / dark toggle ---- */
const toggle = document.getElementById('modeToggle');
const label = document.getElementById('modeLabel');
toggle.addEventListener('click', () => {
  const light = document.body.classList.toggle('light');
  label.textContent = light ? 'Dark mode' : 'Light mode';
  key.intensity = light ? 1.1 : 0.9;
  renderer.toneMappingExposure = light ? 1.06 : 1.0;
  shadowMat.opacity = light ? 0.05 : 0.11;
});
