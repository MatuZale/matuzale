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
varying vec3 p, n, eye, ux, uy;
void main(){
  p=position*0.1;
  n=normalMatrix*normal;
  ux=normalMatrix[0];
  uy=normalMatrix[1];
  vec4 view=modelViewMatrix*vec4(position,1.);
  eye=-view.xyz;
  gl_Position=projectionMatrix*view;
  gl_Position.xy+=shift*gl_Position.w;
}`;

// Diffraction follows the local disc coordinates. Only the shutter shadow
// uses the housing's frame. The studio highlights follow the view direction.
const fragmentShader = `
uniform float bright, opening, spin;
uniform int finish;
uniform vec2 lamp;
uniform sampler2D printMap;
varying vec3 p, n, eye, ux, uy;
float noiseAt(vec2 st){
 vec3 h=fract(st.xyx*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z)-.5;
}
float band(float x, float centre, float width){
 float d=(x-centre)/width;
 return exp(-d*d);
}
// Two finite strip lights in projected direction space. The projection of
// each diffraction order is displaced along the radial groove normal.
float stripLight(vec2 d) {
 vec2 v = d - lamp;
 vec2 a = vec2((v.x+.042)*2.65,(v.y-.361+.075*v.x)*25.);
 vec2 b = vec2((v.x-.09)*3.,(v.y+.351-.16*v.x)*25.);
 return exp(-dot(a,a))+.85*exp(-dot(b,b));
}
vec3 diffract(vec2 r,vec2 g) {
 // Spectral samples from 410 to 685 nm. The broad bands account for
 // extended emitters. Pitch and intensities are art-directed for this MD.
 vec3 energy=vec3(0.);
 for(int i=0;i<12;i++){
   float nm=410.+float(i)*25.;
   vec3 sensitivity=vec3(band(nm,612.,47.)+.14*band(nm,431.,23.),
                         .89*band(nm,542.,39.),1.24*band(nm,457.,39.));
   vec2 offset=(nm/1580.)*g;
   energy+=sensitivity*(stripLight(r+offset)+stripLight(r-offset));
 }
 return energy*vec3(.58,.51,.41);
}
vec3 edgeGlint(vec2 r) {
 float w=r.x+.48*r.y;
 return vec3(band(w,.108,.015),band(w,.103,.015),band(w,.098,.015))*
        band(r.y,.022,.24);
}
void main(){
 vec3 N=normalize(n), V=normalize(eye);
 vec3 R=reflect(-V,N);
 float edge=pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
 float key=band(R.x+.43*R.y-lamp.x,-.35,.24);
 float strip=band(R.x-.28*R.y-lamp.x,.67,.075);
 float sky=band(R.y-lamp.y,.55,.3);
 float grain=noiseAt(floor(p.xy*26.));
 float satin=noiseAt(vec2(floor(p.x*3.),floor(p.y*23.)));
 float l=.77+.23*dot(N,normalize(vec3(-.6,.6,1.)));
 float s=.21*key+.56*strip+.34*sky+.44*edge;
 float a=1.;
 vec3 c=vec3(.025,.027,.039);
 float rad=length(p.xy);
 if(finish==0){
   c=vec3(.89,.49,.09)*(.94*l+.185*grain+.017*sin(p.x*1.6)+.13*R.x-.17*R.y+.19*band(R.x-lamp.x,.082,.041));
   c+=(s+.29*band(R.x+.28*R.y-lamp.x,-.14,.026))*vec3(1.,.86,.57);
   c*=.77+.23*smoothstep(30.45,31.8,rad);
 }else if(finish==1){
   c=vec3(.026,.036,.065)*l+vec3(.42,.52,.7)*(s*.52+.096*band(R.x-lamp.x,-.075,.022));
 }else if(finish==2){
   c=vec3(.86,.485,.09)*(.78*l+.13*grain+.1*satin+.24*key+.15*R.x+.24*band(R.y+.31*R.x-lamp.y,.025,.077));
   c+=vec3(1.,.84,.53)*(.58*s+.07*cos(.126*p.x+.17*p.y));
 }else if(finish==3){
   float brushed=sin(rad*37.)*.045+grain*.165;
   float az=atan(p.y,p.x);
   brushed+=.29*pow(abs(cos(az+.54)),16.)+.095*sin(az)+.21*band(R.x-.29*R.y-lamp.x,.057,.024);
   brushed-=.54*band(rad,5.1,.24)*band(az,.48,.11);
   c=vec3(.74,.714,.79)*(.63*l+.41*key+.32*sky+.23*R.y+brushed);
   c+=vec3(.8,.86,1.)*(s+.18*band(R.x,-.8,.095));
 }else if(finish==5){
   c=vec3(.83,.88,1.);
   a=clamp(.015+.08*key+.18*strip+.6*edge+.09*opening
      +.105*band(R.x+.27*R.y-lamp.x,-.15,.036),.01,.84);
 }else if(finish==6){
   // The radial tangent rotates with the mesh, while the lamp stays in
   // view space. A minute rotating slope perturbs the reflected direction.
   vec2 local=p.xy/max(.01,rad);
   vec3 U=normalize(ux), W=normalize(uy);
   vec3 G=normalize(U*local.x+W*local.y);
   float phase=atan(local.y,local.x);
   float ripple=.0019*sin(rad*.85+phase*2.)+.0023*sin(4.*phase-rad*.32);
   vec3 M=normalize(N+.013*U-.008*W+G*ripple);
   vec2 r=reflect(-V,M).xy;
   vec2 g=G.xy;
   vec3 dif=diffract(r*.73,g);
   vec3 base=vec3(.019,.017,.041)+vec3(.034,.033,.061)*band(r.x-r.y,.063,.078);
   vec3 shine=edgeGlint(r-lamp)*vec3(.85,.89,.97);
   float soft=band(r.x-.39*r.y+lamp.y,-.122,.051);
   float traces=sin(rad*17.+.33*sin(phase))*.024+sin(rad*4.)*.012;
   float arc=band(rad,20.8,.056)*band(phase,1.36,.42)
       +band(rad,27.2,.047)*band(phase,-.56,.31);
   float dust=step(.497,noiseAt(floor(p.xy*6.)))*.14;
   float scatter=arc*.48+dust;
   float fog=.055*band(phase,1.35,.22)+.041*band(phase,-2.61,.14);
   vec2 q=mat2(cos(spin),sin(spin),-sin(spin),cos(spin))*p.xy;
   float shadow=(1.-smoothstep(-7.8,-5.7,q.x))*(1.-smoothstep(8.9,11.,abs(q.y)));
   float ao=1.-smoothstep(12.5,15.,rad)+smoothstep(28.,30.6,rad);
   vec3 light=dif+shine+.12*soft*vec3(1.,.75,.65)+vec3(fog);
   c=base+1.045*(1.-exp(-light*1.72));
   c=(c*(1.+traces+.055*grain)+scatter*(.25+.75*soft))*(1.-.39*(ao+shadow)*(1.-opening));
   // Fine timing marks etched around the inner rim, carried by the disc.
   float track=band(rad,13.61,.115);
   float notch=band(phase,.102,.105)+.84*band(phase,.395,.035);
   c+=vec3(.92,.83,.68)*(.09*track+1.22*notch*band(rad,13.7,.32));
 }else if(finish==7)c=vec3(1.,.91,.73);
 else if(finish==8)c=texture2D(printMap,vec2(.5-p.x/53.,.5+(p.y-3.)/29.81)).rgb+.098*s;
 gl_FragColor=vec4(c*bright,a);
}`;

export function miniDisc(cover, invalidate) {
  const group = new T.Group();
  group.isDisc = true;
  group.lamp = new T.Vector2();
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
            lamp: { value: group.lamp },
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
