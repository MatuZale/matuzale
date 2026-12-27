import * as T from './three.module.min.js';
import { pieces, payload } from './md-mesh.js';

// Evaluated Blender meshes. Each fastener keeps its own axis in millimetres.
const unit = 10;
const batches = [];
async function decode() {
  const blob = new Blob([Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))]);
  const stream = blob.stream().pipeThrough(new DecompressionStream('gzip'));
  const src = new DataView(await new Response(stream).arrayBuffer());
  let at = 0;
  for (const [section, finish, x, y, count, size] of pieces) {
    const pos = new Float32Array(count * 3);
    const normals = new Int8Array(count * 3);
    if (count > 65535) throw Error('Oversized MD batch');
    const indices = new Uint16Array(size);
    for (let i = 0; i < count * 3; i += 3) {
      pos[i] = (src.getInt16(at, true) / 800 - x) * unit;
      pos[i + 1] = (src.getInt16(at + 2, true) / 800 - y) * unit;
      pos[i + 2] = (src.getInt16(at + 4, true) / 800) * unit;
      for (let k = 0; k < 3; k++) normals[i + k] = src.getInt8(at + 6 + k);
      at += 9;
    }
    for (let i = 0; i < size; i++, at += 4) indices[i] = src.getUint32(at, true);
    const geo = new T.BufferGeometry();
    geo.setIndex(new T.BufferAttribute(indices, 1));
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.BufferAttribute(normals, 3, true));
    batches.push({ geo, section, finish, x: x * unit, y: y * unit, role: 'md' });
  }
  if (at !== src.byteLength) throw Error('Invalid MD mesh');
}
export const discReady = decode();

const vertexShader = `
uniform vec2 shift;
varying vec3 p, n, eye;
void main(){
  p=position*0.1;
  n=normalMatrix*normal;
  vec4 view=modelViewMatrix*vec4(position,1.);
  eye=-view.xyz;
  gl_Position=projectionMatrix*view;
  gl_Position.xy+=shift*gl_Position.w;
}`;

// Radial diffraction is tied to the light and viewing angle. The etched rings
// rotate with the platter, while the reflected softboxes stay in the studio.
const fragmentShader = `
uniform float bright, opening, spin;
uniform int finish;
uniform sampler2D printMap;
varying vec3 p, n, eye;
float noiseAt(vec2 st){
 vec3 h=fract(st.xyx*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z)-.5;
}
float band(float x, float centre, float width){
 float d=(x-centre)/width;
 return exp(-d*d);
}
void main(){
 vec3 N=normalize(n), V=normalize(eye);
 vec3 R=reflect(-V,N);
 float edge=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
 float key=band(R.x+.43*R.y,-.35,.24);
 float strip=band(R.x-.28*R.y,.67,.075);
 float sky=band(R.y,.55,.3);
 float grain=noiseAt(floor(p.xy*26.));
 float satin=noiseAt(vec2(floor(p.x*3.),floor(p.y*23.)));
 float l=.77+.23*dot(N,normalize(vec3(-.6,.6,1.)));
 float s=.21*key+.56*strip+.34*sky+.44*edge;
 float a=1.;
 vec3 c=vec3(.025,.027,.039);
 float rad=length(p.xy);
 if(finish==0){
   c=vec3(.89,.49,.09)*(l+.25*grain+.07*sin(p.x*1.6)+.13*R.x);
   c+=s*vec3(1.,.86,.57);
   c*=.77+.23*smoothstep(30.45,31.8,rad);
 }else if(finish==1){
   c=vec3(.026,.036,.065)*l+vec3(.42,.52,.7)*s*.52;
 }else if(finish==2){
   c=vec3(.86,.485,.09)*(.83*l+.16*grain+.08*satin+.24*key+.15*R.x);
   c+=vec3(1.,.84,.53)*(.58*s+.07*cos(.126*p.x+.17*p.y));
 }else if(finish==3){
   float brushed=sin(rad*65.)*.035+grain*.14;
   c=vec3(.74,.714,.79)*(.63*l+.41*key+.32*sky+.23*R.y+brushed);
   c+=vec3(.8,.86,1.)*(s+.18*band(R.x,-.8,.095));
 }else if(finish==5){
   c=vec3(.83,.88,1.);
   a=clamp(.015+.08*key+.18*strip+.6*edge+.09*opening,.01,.84);
 }else if(finish==6){
   float theta=atan(p.y,p.x)+spin+.68*R.x+.22*R.y;
   float t=abs(sin(theta))+.08*R.y*cos(theta)+.031*sin(rad*.18);
   vec3 tint=mix(vec3(.015,.009,.023),vec3(.73,.043,.15),smoothstep(.15,.43,t));
   tint=mix(tint,vec3(.24,.67,.67),smoothstep(.43,.64,t));
   tint=mix(tint,vec3(.95,.55,.64),smoothstep(.60,.82,t));
   tint=mix(tint,vec3(1.,.678,.25),smoothstep(.80,.99,t));
   vec3 violet=mix(vec3(.55,.21,.97),vec3(.99,.52,.76),smoothstep(.4,.8,t));
   tint=mix(tint,violet,band(t,.6,.27)*smoothstep(.05,.4,-sin(theta)));
   float groove=sin(rad*34.)*.027+sin(rad*15.)*.012+grain*.033;
   float ao=(1.-smoothstep(12.5,15.,rad))+smoothstep(28.,30.6,rad);
   vec2 q=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.xy;
   float shadow=(1.-smoothstep(-7.8,-5.7,q.x))*(1.-smoothstep(8.9,11.,abs(q.y)));
   c=tint*(1.+groove-.33*(ao+shadow)*(1.-opening))+.09*s+vec3(.023,.014,.038);
 }else if(finish==7)c=vec3(1.,.91,.73);
 else if(finish==8)c=texture2D(printMap,vec2(.5-p.x/53.,.5+(p.y-3.)/29.81)).rgb+.098*s;
 gl_FragColor=vec4(c*bright,a);
}`;

export function miniDisc(cover, invalidate) {
  const group = new T.Group();
  group.isDisc = true;
  group.shift = new T.Vector2();
  group.luminance = { value: 1 };
  const opening = { value: 0 },
    spin = { value: 0 };
  const image = new T.Texture(cover);
  let live = true;
  const refresh = () => {
    if (live) {
      image.needsUpdate = true;
      invalidate();
    }
  };
  if (cover.complete && cover.naturalWidth) refresh();
  else cover.addEventListener('load', refresh, { once: true });
  const materials = new Map();
  for (const entry of batches) {
    const { finish, section } = entry;
    if (!materials.has(finish)) {
      const clear = finish === 5;
      materials.set(
        finish,
        new T.ShaderMaterial({
          uniforms: {
            shift: { value: group.shift },
            bright: group.luminance,
            spin,
            opening,
            finish: { value: finish },
            printMap: { value: image },
          },
          vertexShader,
          fragmentShader,
          transparent: clear,
          depthWrite: !clear,
          side: T.DoubleSide,
          forceSinglePass: true,
        }),
      );
    }
    const mesh = new T.Mesh(entry.geo, materials.get(finish));
    mesh.name = 'MD' + section;
    mesh.userData = entry;
    group.add(mesh);
  }
  group.setWinding = ({ angleL = 0 }) => {
    spin.value = -angleL;
    for (const m of group.children) if ([3, 4].includes(m.userData.section)) m.rotation.z = spin.value;
  };
  group.assemble = (amount, focus = 0) => {
    opening.value = amount;
    const spread = T.MathUtils.smoothstep(amount, 0.12, 1);
    const release = T.MathUtils.smoothstep(amount, 0, 0.32);
    for (const m of group.children) {
      const { x, y, section: k } = m.userData;
      m.visible = !focus || focus === k;
      m.position.set(x, y, spread * [-755, -506, -260, 0, 254, 470, 703, 834][k - 1]);
      if (k === 7) m.position.x = -104 * release;
      if (k === 8) {
        m.rotation.z = release * 4 * Math.PI;
        m.position.z += 135 * release;
        if (focus === 8) m.position.set(Math.sign(x) * 27, Math.sign(y) * 27, 0);
      }
    }
  };
  group.release = () => {
    live = false;
    image.dispose();
    materials.forEach((m) => m.dispose());
  };
  group.assemble(0);
  return group;
}
