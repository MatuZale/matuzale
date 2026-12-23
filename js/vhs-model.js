// Loaded only from the separate VHS inspection dialog.
import * as T from './wideoteka/three.module.min.js';
import { tapeAudio } from './wideoteka/audio.js';
import { hardware } from './vhs-geometry.js';

const vertexShader = `
varying vec3 N,P,V;
varying vec2 vUv;
void main(){
  vec4 view=modelViewMatrix*vec4(position,1.);
  V=-view.xyz; P=position; N=normalMatrix*normal; vUv=uv;
  gl_Position=projectionMatrix*view;
}`;
const fragmentShader = `
uniform vec3 tint;
uniform float gloss,grain,alpha;
uniform sampler2D ink;
varying vec3 N,P,V;
varying vec2 vUv;
float rand(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float rect(float a,float b,float blur,float x){return smoothstep(a-blur,a+blur,x)*(1.-smoothstep(b-blur,b+blur,x));}
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.), v=normalize(V);
  vec2 st=P.xy+P.z*vec2(.781,.372);
  float tooth=rand(floor(st*14.))-.5;
  float fiber=rand(floor(st*vec2(4.,38.)))-.5;
  vec3 l=normalize(vec3(-.5,.87,.96));
  float diff=.54+.53*max(0.,dot(l,n))+.13*max(0.,n.y)+.08*n.z;
  vec3 R=reflect(-v,n);
  float f=pow(1.-abs(dot(n,v)),3.);
  float a=R.x+R.y*.39,b=R.y-R.x*.27;
  float soft=rect(-.74,-.24,.19,a)*rect(-.66,.85,.39,b);
  float strip=rect(.26,.41,.091,a)*rect(-.37,.76,.27,b);
  float bar=rect(.495,.531,.023,a)*rect(-.48,.78,.26,b);
  float top=rect(.33,.86,.12,b)*rect(-.70,.29,.26,a);
  vec3 light=vec3(.78,.89,1.)*(soft*.36+strip*.51+bar*.22+f*.42)+vec3(1.,.92,.8)*(top*.42+pow(max(0.,dot(l,R)),20.)*.54);
  vec3 body=tint;
  #ifdef PRINT
    body=texture2D(ink,vUv).rgb; diff=.38+.61*diff;
  #endif
  light+=vec3(.41,.44,.53)*smoothstep(.72,1.,abs(R.x))*.36;
  float g=grain*(tooth*.074+fiber*.019);
  vec3 color=body*diff+gloss*light*(1.+g*6.)+g;
  #ifdef GLASS
    float line=rect(-.465,-.435,.016,a)+.6*rect(-.423,-.419,.004,a);
    vec3 shine=vec3(.062,.084,.122)+light*.255+vec3(.28,.31,.34)*line;
    gl_FragColor=vec4(shine,alpha*(.8+1.25*f+line*.8));
  #else
    gl_FragColor=vec4(color,alpha);
  #endif
}`;

function texture(img) {
  const tx = new T.Texture(img);
  tx.anisotropy = 4;
  tx.needsUpdate = true;
  return tx;
}
function lettering(width, height, paint) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d');
  g.fillStyle = '#24252b';
  g.fillRect(0, 0, width, height);
  g.textBaseline = 'middle';
  g.fillStyle = '#92939a';
  paint(g);
  return texture(c);
}
function surface(name, hex, gloss, grain, tx = null, alpha = 1) {
  const mat = new T.ShaderMaterial({
    name,
    vertexShader,
    fragmentShader,
    defines: tx ? { PRINT: 1 } : alpha < 1 ? { GLASS: 1 } : {},
    side: alpha < 1 ? T.FrontSide : T.DoubleSide,
    transparent: alpha < 1,
    depthWrite: alpha === 1,
    forceSinglePass: true,
    uniforms: {
      tint: { value: new T.Color(hex).convertLinearToSRGB() },
      gloss: { value: gloss },
      grain: { value: grain },
      alpha: { value: alpha },
      ink: { value: tx },
    },
  });
  return mat;
}
function finish() {
  const m = {};
  const paint = (key, ...a) => (m[key] = surface(key, ...a));
  paint('abs', '#202027', 0.127, 0.59);
  paint('dark', '#101013', 0.078, 0.36);
  paint('ink', '#19181e', 0.08, 0.32);
  paint('black', '#060608', 0.047, 0.3);
  paint('edge', '#35363d', 0.189, 0.6);
  paint('white', '#faf6e9', 0.22, 0.13);
  paint('ivory', '#bdb8a8', 0.22, 0.19);
  paint('steel', '#505258', 0.27, 0.68);
  paint('chrome', '#99999d', 1.04, 0.46);
  paint('paper', '#a8977b', 0.09, 0.61);
  paint('interior', '#53443c', 0.06, 0.64);
  paint('oxide', '#572f26', 0.26, 0.36);
  paint('glass', '#344354', 1, 0, null, 0.19);
  paint('clear', '#76656c', 0.47, 0, null, 0.072);
  for (const key of ['title', 'spine', 'back', 'label', 'band'])
    paint(key, '#17171b', key === 'label' ? 0.085 : 0.178, 0.21, texture(null));
  paint(
    'logo',
    '#000000',
    0.24,
    0.88,
    lettering(552, 175, (g) => {
      g.strokeStyle = '#8c8d94';
      g.lineWidth = 7;
      g.strokeRect(12, 9, 528, 157);
      g.font = '900 158px Arial';
      g.translate(73, 98);
      g.scale(1.24, 1);
      g.fillText('VHS', 0, 0);
    }),
  );
  paint(
    'code',
    '#000000',
    0.18,
    0.74,
    lettering(750, 146, (g) => {
      g.font = 'italic 900 112px Arial';
      g.fillText('T-120', 6, 80);
      g.font = 'bold 54px Arial';
      g.fillText('HI-FI', 376, 49);
      g.fillText('STEREO', 376, 107);
    }),
  );
  paint(
    'warning',
    '#000000',
    0.17,
    0.73,
    lettering(950, 215, (g) => {
      g.textAlign = 'center';
      g.fillStyle = '#8d8c8b';
      g.font = 'bold 50px Arial';
      g.fillText('VIDEO CASSETTE', 475, 42);
      g.font = 'bold 31px Arial';
      g.fillText('DO NOT TOUCH THE TAPE INSIDE', 475, 110);
      g.fillText('INSERT THIS SIDE UP', 475, 159);
    }),
  );
  return m;
}

// Batch inside each removable part by finish so a set of
// grip ridges and all the individual reel rings do not cost a draw each.
function batch(root) {
  const batches = new Map();
  root.updateMatrixWorld(true);
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const g = obj.geometry;
    g.applyMatrix4(obj.matrix);
    if (!batches.has(obj.material)) batches.set(obj.material, []);
    batches.get(obj.material).push(g);
  });
  root.clear();
  for (const [mat, list] of batches) {
    const g = new T.BufferGeometry();
    for (const key of ['position', 'normal', 'uv']) {
      const n = list[0].attributes[key].itemSize;
      const out = new Float32Array(list.reduce((sum, o) => sum + o.attributes[key].array.length, 0));
      let i = 0;
      for (const o of list) {
        const a = o.attributes[key].array;
        out.set(a, i);
        i += a.length;
      }
      g.setAttribute(key, new T.BufferAttribute(out, n));
    }
    const indices = [];
    let base = 0;
    for (const o of list) {
      const size = o.getAttribute('position').count;
      if (o.index) for (const i of o.index.array) indices.push(i + base);
      else for (let j = 0; j < size; j++) indices.push(base + j);
      base += size;
      o.dispose();
    }
    g.setIndex(indices);
    const obj = new T.Mesh(g, mat);
    if (mat.name === 'glass') obj.renderOrder = 2;
    root.add(obj);
  }
}
function load(src) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

export function createVHS(stage) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!ctx) return null;
  const gl = new T.WebGLRenderer({ canvas, context: ctx, alpha: true, antialias: true });
  const m = finish();
  const { tape, sleeve } = hardware(m);
  const audio = tapeAudio();
  const layer = {
    screw: [1, -164],
    base: [2, -109],
    locks: [3, -81],
    supply: [4, -46],
    takeup: [4, -46],
    pack: [5, 0],
    ribbon: [5, 0],
    roller: [6, 0],
    flange: [7, 39],
    spring: [8, 61],
    lid: [9, 94],
    windows: [10, 139],
    sticker: [11, 167],
    guard: [12, 12],
  };
  for (const part of [...tape.children, ...sleeve.children]) batch(part);
  for (const part of tape.children) {
    const [section, travel] = layer[part.name];
    const bounds = new T.Box3();
    for (const obj of part.children) {
      obj.geometry.computeBoundingBox();
      bounds.union(obj.geometry.boundingBox);
      obj.userData.section = section;
    }
    part.userData = { section, travel, bounds, rest: part.position.clone(), spin: part.rotation.z };
  }
  const extent = new T.Box3(),
    box = new T.Box3(),
    center = new T.Vector3();
  const pointer = new T.Raycaster();
  let bottom = 0;
  function pick(x, y) {
    if (!ready || y > height - bottom) return 0;
    pointer.setFromCamera({ x: (x * 2) / width - 1, y: 1 - (y * 2) / (height - bottom) }, camera);
    const hit = pointer.intersectObjects(
      tape.children.filter((o) => o.visible),
      true,
    )[0];
    return hit?.object.userData.section || 0;
  }
  // A second finish for fading neighbouring parts on the way into a close-up.
  const fades = new Map();
  function fadeMaterial(original) {
    if (!fades.has(original)) {
      const ghost = original.clone();
      ghost.transparent = true;
      ghost.depthWrite = false;
      ghost.uniforms = { ...original.uniforms, alpha: { value: 0 } };
      fades.set(original, ghost);
    }
    return fades.get(original);
  }
  function separate(amount, detail, focus) {
    const ease = (a, b) => T.MathUtils.smoothstep(amount, a, b);
    const release = ease(0, 0.29),
      split = ease(0.15, 1);
    let screw = 0;
    for (const part of tape.children) {
      const { section, travel, rest, spin } = part.userData;
      const muted = detail && section !== detail;
      part.visible = !muted || focus < 1;
      for (const obj of part.children) {
        const original = (obj.userData.surface ||= obj.material);
        if (!muted || focus === 0 || !part.visible) obj.material = original;
        else {
          const fade = fadeMaterial(original);
          fade.uniforms.alpha.value =
            original.uniforms.alpha.value * (1 - T.MathUtils.smoothstep(focus, 0, 0.52));
          obj.material = fade;
        }
      }
      part.position.copy(rest);
      part.rotation.z = spin;
      part.position.z += travel * split;
      if (section === 1) {
        part.position.z -= release * 27;
        part.rotation.z -= release * 6 * Math.PI;
        if (detail === 1) {
          part.position.x = T.MathUtils.lerp(rest.x, (screw++ - 2) * 12, focus);
          part.position.y = rest.y * (1 - focus);
        }
      }
      if (section === 3) part.position.y -= 14 * split;
      if (section === 12) part.position.y += ease(0.14, 0.68) * 47;
      if (section === 11) part.position.y -= ease(0.18, 0.84) * 8;
      if (section === 8) part.position.y -= ease(0.15, 0.83) * 26;
    }
  }
  const scene = new T.Scene(),
    rig = new T.Group();
  scene.add(rig);
  rig.add(tape, sleeve);
  const camera = new T.PerspectiveCamera(26, 1, 80, 1500);
  camera.position.z = 570;
  let width = 0,
    height = 0,
    pose,
    revision = 0,
    ready = false,
    selected;
  const rad = Math.PI / 180;
  const corner = new T.Vector3();
  // Allow for perspective at the near corners, including narrow phones
  // rotating the sleeve onto its long edge. User zoom is applied afterwards.
  function fit(object, x, y, z) {
    object.updateWorldMatrix(true, false);
    let scale = Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? x : -x, i & 2 ? y : -y, i & 4 ? z : -z).applyMatrix4(object.matrixWorld);
      const reach = 0.478 * (1 - corner.z / camera.position.z);
      scale = Math.min(scale, (reach * width) / Math.abs(corner.x), (reach * height) / Math.abs(corner.y));
    }
    return scale;
  }
  function draw(state = pose) {
    pose = state;
    if (!ready || !pose || !stage.clientWidth || !stage.clientHeight) return;
    const { open, yaw, pitch, zoom = 1, split = 0, detail = 0, focus = 0, reserve = 0 } = pose;
    m.clear.uniforms.alpha.value = 0.072 + split * 0.23;
    m.glass.uniforms.alpha.value = 0.19 + split * 0.25;
    const spread = T.MathUtils.smoothstep(split, 0, 0.84);
    separate(split, detail, focus);
    const ramp = (a, b) => T.MathUtils.smoothstep(open, a, b);
    // It must slide completely clear of the cardboard before it rolls over.
    const slide = ramp(0.015, 0.515),
      leave = ramp(0.48, 0.93),
      turn = ramp(0.565, 1);
    const u = stage.clientWidth,
      v = stage.clientHeight;
    if (width !== u || height !== v) {
      width = u;
      height = v;
      gl.setPixelRatio(Math.min(Math.max(1.5, devicePixelRatio), 2.5, Math.sqrt(4e6 / (u * v))));
      gl.setSize(u, v, false);
    }
    rig.rotation.set(pitch * rad, yaw * rad, 0, 'YXZ');
    sleeve.visible = open < 0.93;
    sleeve.position.set(-54 * slide - 340 * leave, 0, -88 * leave);
    sleeve.rotation.y = 0.27 * leave;
    tape.position.set(0.66 + 56 * slide - 56.66 * leave, 0, 0);
    tape.rotation.z = ((1 - turn) * Math.PI) / 2 + 0.065 * turn;
    camera.position.set(0, 0, 570);
    bottom = Math.round(reserve);
    const room = Math.max(50, v - bottom);
    gl.setViewport(0, bottom, u, room);
    let scale = Math.min(
      u / (149 + 102 * slide + 10 * leave - 39 * turn),
      room / (218 + 17 * leave - 62 * turn),
    );
    scale = Math.min(scale, fit(tape, 94, 52, 12));
    if (open < 0.48) scale = Math.min(scale, fit(sleeve, 54.4, 96.2, 13.2));
    if (spread > 0) {
      tape.updateWorldMatrix(true, true);
      extent.makeEmpty();
      const bounds = new T.Box3();
      for (const part of tape.children) {
        box.copy(part.userData.bounds).applyMatrix4(part.matrixWorld);
        extent.union(box);
        if (detail && detail === part.userData.section) bounds.union(box);
      }
      if (detail) {
        extent.min.lerp(bounds.min, focus);
        extent.max.lerp(bounds.max, focus);
      }
      extent.getCenter(center);
      const d = 570 + spread * 1200;
      const factor = 0.91 * (1 - (extent.max.z - center.z) / d);
      const fitParts =
        factor *
        Math.min(
          u / Math.max(28, extent.max.x - extent.min.x),
          room / Math.max(25, extent.max.y - extent.min.y),
        );
      scale = T.MathUtils.lerp(scale, fitParts, spread);
      camera.position.copy(center).multiplyScalar(spread);
      camera.position.z += d;
    }
    camera.far = 2400;
    camera.fov = (Math.atan(room / (2 * (570 + spread * 1200) * scale * zoom)) * 360) / Math.PI;
    camera.aspect = u / room;
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
  }
  async function show(id, src) {
    const current = ++revision;
    if (id !== selected) {
      const [front, spine, back, printed] = await Promise.all(
        ['front', 'spine', 'back', 'tape'].map((side) => load(src(side))),
      );
      if (current !== revision) return false;
      const stamp = document.createElement('canvas');
      stamp.width = 219;
      stamp.height = 91;
      stamp.getContext('2d').drawImage(printed, 110, 282, 219, 91, 0, 0, 219, 91);
      const side = document.createElement('canvas');
      side.width = 1100;
      side.height = 124;
      const g = side.getContext('2d');
      g.fillStyle = '#f0e5c9';
      g.fillRect(0, 0, 1100, 124);
      g.drawImage(stamp, 0, 0, 219, 12, 0, 0, 1100, 14);
      g.drawImage(stamp, 0, 19, 219, 52, 10, 16, 430, 100);
      g.font = 'bold 34px monospace';
      g.fillStyle = '#202025';
      g.fillText('TM / VIDEO LIBRARY', 472, 83);
      g.font = 'bold 47px Arial';
      g.fillText('T-120', 910, 85);
      for (const [key, img] of Object.entries({ title: front, spine, back, label: stamp, band: side })) {
        const tx = m[key].uniforms.ink.value;
        tx.image = img;
        tx.needsUpdate = true;
      }
      selected = id;
    }
    ready = true;
    if (!canvas.parentElement) stage.append(canvas);
    draw();
    stage.classList.add('vhs-ready');
    return true;
  }
  function hide() {
    revision++;
    ready = false;
    stage.classList.remove('vhs-ready');
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stage.classList.remove('vhs-ready');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (ready) {
      draw();
      stage.classList.add('vhs-ready');
    }
  });
  return { show, hide, draw, pick, audio };
}
