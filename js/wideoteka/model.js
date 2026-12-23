import * as T from './three.module.min.js';
import { winding } from './transport.js';
import { textureArt } from './print.js';
import { parts, payload } from './parts.js';

// Meshes share vertex buffers across all seven labels. Object origins are the
// physical pivots in Blender, including the individual axes of the five screws.
const shared = [];
async function decode() {
  const raw = Uint8Array.from(atob(payload), (c) => c.charCodeAt(0));
  const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes = new DataView(await new Response(reader).arrayBuffer());
  let p = 0;
  function int() {
    const v = bytes.getInt16(p, true);
    p += 2;
    return v;
  }
  for (const [name, section, travel, x, y, z, role, side, n, count] of parts) {
    const geometry = new T.BufferGeometry();
    const verts = [],
      normals = [],
      uv = [],
      style = [];
    for (let i = 0; i < n; i++) {
      const u = int() / 50,
        v = int() / 50,
        w = int() / 50;
      verts.push(u - x, v - y, w - z);
      normals.push(bytes.getInt8(p++) / 127, bytes.getInt8(p++) / 127, bytes.getInt8(p++) / 127);
      const k = bytes.getUint8(p++),
        index = bytes.getUint8(p++);
      style.push(
        k,
        k === 1 && Math.abs(w) < 36 ? 0.78 : 1,
        role === 'ribbon' ? index : role === 'packL' ? -1 : role === 'packP' ? 1 : 0,
      );
      uv.push(0.5 + (side * u) / 1000, 0.5 + v / 630);
    }
    for (const [key, arr, len] of [
      ['position', verts, 3],
      ['normal', normals, 3],
      ['style', style, 3],
      ['uv', uv, 2],
    ])
      geometry.setAttribute(key, new T.Float32BufferAttribute(arr, len));
    const indices = new Uint16Array(count);
    for (let j = 0; j < count; j++) indices[j] = int();
    geometry.setIndex(new T.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();
    // A pack can grow from the half-full design radius to 25 mm.
    if (role.startsWith('pack')) geometry.boundingSphere.radius = 252;
    shared.push({
      name,
      geometry,
      section,
      travel,
      x,
      y,
      z,
      side,
      role,
      clear: style[0] === 7 || style[0] === 12,
    });
  }
  if (p !== bytes.byteLength) throw new Error('Niekompletny model kasety');
}
export const partsReady = decode();

const vertexShader = `
 attribute vec3 style;
 uniform vec2 shift;
 uniform vec4 spools;
 varying vec3 vS,vN,vP,vWorld;varying vec2 vUV;
 void main(){
  vec3 local=position,nn=normal;
  if(style.x==6.){
    float radius=style.z<0.?spools.x:spools.y;
    float r=length(local.xy);
    if(r>110.) local.xy*=max(98.05,r+radius-189.87364)/r;
  }else if(style.x==11.){
    // Outer tangent of two circles followed by the arc on the roller.
    float n=floor(style.z*.5);
    bool left=n<24.;
    float i=left?n:47.-n;
    float r=left?spools.x:spools.y;
    vec2 d=vec2(-154.,275.);
    float a=atan(d.y,d.x)+acos((r-41.)/length(d));
    if(i>0.)a=mix(a,1.570796327,(i-1.)/22.);
    vec2 normal=vec2(cos(a),-sin(a));
    local.xy=(i==0.?vec2(-212.,27.):vec2(-366.,-248.))+normal*(i==0.?r:41.);
    if(!left){local.x=-local.x;normal.x=-normal.x;}
    nn=vec3(normal,0.);
  }
  vS=style;vN=normalMatrix*nn;vP=local;vUV=uv;
  vec4 mv=modelViewMatrix*vec4(local,1.);vWorld=mv.xyz;
  gl_Position=projectionMatrix*mv;gl_Position.xy+=shift*gl_Position.w;
 }`;
const fragmentShader = `
 varying vec3 vS,vN,vP,vWorld;varying vec2 vUV;
 uniform sampler2D printMap; uniform vec4 spools;
 uniform vec3 tint;uniform float bright,brushedMetal,opening;
 float band(float a,float b,float blur,float x){return smoothstep(a-blur,a+blur,x)*(1.-smoothstep(b-blur,b+blur,x));}
 float rnd(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float grain(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y);}
 vec3 foil(float t){return .5+.5*cos(t+vec3(0.,2.0944,4.1888));}
 void main(){
  float k=floor(vS.x+.5),gain=vS.y;
  vec2 p=vec2(vUV.x*1000.,(1.-vUV.y)*630.);
  float ex=abs(p.x-500.);
  float ez=abs(vP.z);
  vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.), V=normalize(-vWorld);
  vec2 surface=p+vP.z*vec2(.73,.41);
  float fleck=grain(surface*1.52)-.5;
  float brush=grain(p*vec2(.024,1.9))-.5;
  float dust=grain(surface*vec2(1.8,1.12))-.5;
  vec3 L=normalize(vec3(-.44,.63,.88));
  vec3 R=reflect(-V,N);
  float lambert=max(0.,dot(N,L));
  float fres=pow(1.-abs(dot(N,V)),3.);
  vec3 color=texture2D(printMap,vUV).rgb;
  float a=R.x+.42*R.y, b=R.y-.18*R.x;
  float flag=band(.031,.123,.066,a+.17*b)*band(-.46,.75,.22,b);
  float strip=band(-.43,-.30,.039,a)*band(-.34,.74,.12,b);
  float strip2=band(.32,.54,.105,a)*band(-.78,.59,.22,b);
  float sky=smoothstep(.03,.78,R.y)*.52+band(.38,.62,.18,b)*.24;
  float line=band(-.203,-.184,.009,a)+band(.50,.55,.036,b)+band(-.47,-.39,.025,b)*.61;
  float sparkle=pow(max(0.,dot(R,L)),26.);
  float soft=pow(max(0.,dot(R,normalize(vec3(.24,.54,1.)))),12.);
  vec3 refl=vec3(.91,.97,1.)*(strip*.63+sky*.63+sparkle*.4+soft*.17+line*.33)+vec3(1.,.945,.84)*strip2*.4;
  float light=.67+.36*lambert+.11*N.z;
  float rough=fleck*.038+brush*.014;
  vec3 spec=refl;
  float alpha=1.;
  if(k==11.){
   color=vec3(.27,.115,.065)*(.91+.24*sin(p.x*.028))+.012*brush;
   spec=.22*refl+pow(abs(sin(p.x*.013+R.y)),13.)*.131;
  }else if(k==8.){
   // Diffuse print and angle-dependent thin-film lines.
   float sat=max(color.r,max(color.g,color.b))-min(color.b,min(color.r,color.g));
   float film=smoothstep(.14,.46,sat)*smoothstep(.19,.62,max(color.g,color.b));
   vec3 rainbow=foil(6.*a+9.*b+p.x*.013-p.y*.01);
   float printed=band(465.,792.,36.,p.x)*band(46.,417.,6.,p.y);
   color+=film*(.24*rainbow-.071)*printed;
   if(brushedMetal>0.5){color+=.09*rainbow+.065*brush;rough+=brush*.097;}
   color*=.91+.12*lambert;
   spec=vec3(.068*soft+.036*strip+.085*sky+.11*sparkle+.046*strip2+fres*.21);
   spec+=vec3(.067,.074,.079)*exp(-9.*pow(abs(a+.26),2.))*(.5+b)*.7;
  }else if(k==9. || k==1.){
   // Tinted resin, a second internal reflection, edge caustics and parting seams.
   float edge=min(min(p.x,1000.-p.x),min(p.y,630.-p.y));
   float caustic=.45+.45*sin(a*8.+p.x*.016+p.y*.021);
   float marble=grain(p*vec2(.032,.026));
   float tube=sin(edge*1.04+a*3.)*.5+.5;
   if(k==1.){
    float z=abs(vP.z);
    color=tint*(.27+.33*marble+.24*tube+.22*caustic);
    color*=.75+.28*sin(z*.49+.45)+.11*sin(z*1.37);
    color+=tint*band(34.,38.,2.,z)*.45;
   }else{
    color=mix(color,texture2D(printMap,vUV+vec2(R.x*.007,R.y*.011)).rgb,.22);
    color=color*.86+tint*(.03+.14*marble+caustic*.087);
    color+=tint*(.2+.22*tube)*(1.-smoothstep(8.,32.,edge));
   }
   if(k==1.&&p.y<3.6&&abs(ex-397.)<37.&&ez<29.){
     float v=max(abs(ex-397.)/37.,ez/29.);
     color*=v>.92?.11:.61; color+=.08*smoothstep(.88,.9,v);
   }
   color*=light;
   spec=refl*(k==1.?.84:.19)+.15*fres+.12*strip*vec3(.8,.93,1.)+.18*line*caustic;
   if(k==1.)spec+=vec3(.32*pow(max(0.,dot(R,normalize(vec3(-.7,.1,-.44)))),8.));
   if(ez>36.&&ez<42.&&ex<475.&&p.y>24.&&p.y<605.){
    color=mix(color,tint*(.27+.34*marble+.16*caustic),.76);
    spec*=.72;
   }
   rough+=brush*.027;
  }else if(k==2.){
   float tool=sin(length(mod(p,vec2(928.,558.))-36.)*6.)*.05;
   float hot=.5+.5*sin(a*7.+b*5.+length(p)*.021);
   color=vec3(.53,.554,.58)*(.35+lambert*.45+hot*.36+tool);
   spec=.71*refl+fres*.18+pow(max(0.,dot(R,normalize(vec3(.2,-.67,.66)))),22.)*.61;
   rough+=dust*.12;
  }else if(k==3.){
   color=vec3(.054,.055,.062)*light;spec=refl*.35;rough*=.65;
  }else if(k==4.){
   color=vec3(.97,.959,.879)*(.45+.5*lambert+N.z*.17);
   color*=.74+.26*smoothstep(0.,35.,ez);
   spec=.22*refl+.085*soft;
  }else if(k==6.){
   vec2 q=vP.xy;
   float dist=length(q);
   float phase=atan(q.y,q.x);
   float turn=vS.z<0.?spools.z:spools.w;
   float radius=vS.z<0.?spools.x:spools.y;
   float groove=.5+.5*cos(dist*2.7+.17*sin(phase*3.));
   float spokes=pow(.5+.5*cos(phase*5.),7.);
   float silver=pow(.5+.5*cos((phase+turn)*4.+.55),6.);
   float wound=.045*groove+.038*grain(vec2(dist*.67,3.))+.082*spokes+.15*silver;
   color=vec3(.141,.092,.085)+wound*vec3(1.,.823,.653);
   color+=vec3(.35,.225,.083)*band(-6.,-3.,1.,dist-radius);
   color*=.57+.43*light;
   if(ez<18.5){
      color=vec3(.23,.115,.073)+.024*brush;
      spec=.56*refl+fres*.1;
   }else spec=.075*refl;
   rough*=.46;
  }else if(k==5.){
   color=vec3(.76,.44,.17)*light;spec=refl*vec3(1.,.78,.52);
  }else if(k==12.){
   float stripe=.58+.42*cos(.02*p.x+.021*p.y);
   color=vec3(.53,.57,.6)+stripe*.16+.12*brush;
   spec=.22*refl;alpha=mix(.12,.29,opening)+.07*sky;
  }else if(k==13.){
   float nap=grain(surface*3.7);
   color=vec3(.87,.75,.56)*light+.25*fleck+.22*(nap-.5);spec=vec3(0.);
  }else if(k==14.){
   color=vec3(1.,.952,.835);spec=.05*refl;
  }else if(k==15.){
   color=vec3(.45,.48,.54)*light+brush*.11;spec=.42*refl;
  }else if(k==7.){
   vec3 rainbow=foil(a*6.2+b*4.8+.003*p.y);
   float sheen=pow(max(0.,cos(a*5.+b)),3.);
   float alphaL=strip*.16+line*.103+strip2*.125+sky*.19+sheen*.082;
   color=.47*rainbow+.38;spec=vec3(.02);
   alpha=.064+alphaL*1.08+opening*.10;
  }else if(k==10.){color=vec3(.013,.012,.014);spec=vec3(.0);rough=0.;}
  else {color*=light;spec=refl*.23;}
  if(k==4.&&ez>18.&&ez<19.1)color*=vec3(.24,.24,.25);
  vec3 c=(color+rough)*gain+spec*min(1.,gain*1.06);
  c+=vec3(.93,.975,1.)*flag*(k==7.?.44:k==1.?.22:k==9.?.13:k==8.?.034:.024);
  gl_FragColor=vec4(c*bright,alpha);
 }`;
export function tape(d, index, logo, res) {
  const group = new T.Group();
  const brightness = { value: 1 },
    shift = { value: new T.Vector2() },
    spools = { value: new T.Vector4() },
    opening = { value: 0 };
  const tint = { value: new T.Color(d.shell).convertLinearToSRGB() };
  const textures = [false, true].map((reverse) => {
    const tex = new T.CanvasTexture(
      textureArt(d, index, logo, reverse, reverse ? Math.min(res, 1750) : res),
    );
    tex.anisotropy = 4;
    return tex;
  });
  const mats = new Map();
  function material(side, clear) {
    const id = side * (clear ? 2 : 1);
    if (!mats.has(id)) {
      const uniforms = {
        shift,
        spools,
        opening,
        tint,
        bright: brightness,
        printMap: { value: textures[side === 1 ? 0 : 1] },
        brushedMetal: { value: d.type === 'METAL' ? 1 : 0 },
      };
      mats.set(
        id,
        new T.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms,
          side: T.DoubleSide,
          transparent: clear,
          depthWrite: !clear,
          forceSinglePass: true,
        }),
      );
    }
    return mats.get(id);
  }
  const components = shared.map((spec) => {
    const mesh = new T.Mesh(spec.geometry, material(spec.side, spec.clear));
    mesh.name = spec.name;
    mesh.position.set(spec.x, spec.y, spec.z);
    mesh.userData = spec;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });
  group.setWinding = ({ left, right, angleL, angleR, guideAngle = 0 }) => {
    spools.value.set(left, right, angleL, angleR);
    for (const m of components) {
      switch (m.userData.role) {
        case 'hubL':
        case 'packL':
          m.rotation.z = angleL;
          break;
        case 'hubP':
        case 'packP':
          m.rotation.z = angleR;
          break;
        case 'rollerL':
        case 'rollerP':
          m.rotation.z = guideAngle;
          break;
      }
    }
  };
  let lastOpen = -1,
    lastSection = -1;
  group.assemble = (amount, section = 0) => {
    if (lastOpen === amount && lastSection === section) return;
    lastOpen = amount;
    lastSection = section;
    opening.value = amount;
    // A screw clears the post before the two shells part. A slider can
    // reverse this motion at any point without accumulating transforms.
    const ramp = (a, b) => {
      const t = T.MathUtils.clamp((amount - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const split = ramp(0.15, 1),
      release = ramp(0, 0.29),
      peel = ramp(0.12, 0.7);
    let screw = 0;
    for (const m of components) {
      const o = m.userData;
      m.position.set(o.x, o.y, o.z);
      m.visible =
        !section || o.section === section || (section === 3 && (o.section === 4 || o.section === 5));
      if (section === 3) continue;
      if (section === 4) m.position.x *= 0.32;
      if (section === 8 && o.role === 'screw') {
        m.position.x = (screw - 2) * 74;
        m.position.y = 0;
        m.rotation.z = screw++ * 0.55;
        continue;
      }
      let travel = o.travel * split;
      if (o.section === 7) travel += o.side * 116 * (peel - split);
      if (o.role === 'screw') {
        m.rotation.z = release * 6 * Math.PI;
        travel = 785 * split + 375 * release;
      }
      m.position.z = o.z + travel;
    }
  };
  group.assemble(0);
  group.setWinding(winding());
  group.radii = spools.value;
  group.luminance = brightness;
  group.shift = shift.value;
  group.release = () => {
    mats.forEach((m) => m.dispose());
    textures.forEach((t) => {
      t.dispose();
      t.image.width = 1;
    });
  };
  return group;
}
