import * as T from './three.module.min.js';
import { winding } from './transport.js';
import { holes, reels, axis, screwPos, textureArt } from './print.js';
const TAU = Math.PI * 2;
// Coordinates are in 0.1 mm, with the origin of the print at the upper left.
// Each loft has hard edges between profiles and a continuous normal around each bend.
function buildGeometry() {
  const verts = [],
    normals = [],
    style = [],
    tex = [],
    indices = [];
  const coord = (pt, z) => [pt.x - 500, 315 - pt.y, z];
  let spindle = 0;
  function put(pt, z, n, k, gain, mix = spindle) {
    verts.push(...coord(pt, z));
    normals.push(...n);
    style.push(k, gain, mix);
    tex.push(pt.x / 1000, 1 - pt.y / 630);
  }
  const circle = (x, y, r, n = 96, a = 0) =>
    Array.from(
      { length: n },
      (_, i) => new T.Vector2(x + r * Math.cos((i * TAU) / n + a), y + r * Math.sin((i * TAU) / n + a)),
    );
  function round(x, y, w, h, r, n = 12) {
    let p = [];
    for (let i = 0; i < 4; i++)
      for (let j = 0; j <= n; j++) {
        let a = ((i + j / n) * TAU) / 4;
        p.push(
          new T.Vector2(
            (i == 0 || i == 3 ? x + w - r : x + r) + r * Math.cos(a),
            (i < 2 ? y + h - r : y + r) + r * Math.sin(a),
          ),
        );
      }
    return p;
  }
  const outer = (i) => round(i, i, 1000 - 2 * i, 630 - 2 * i, 27 - i);
  const guard = (i) =>
    [
      [191 + i, 629 - i],
      [189 + i, 625 - i],
      [219 + i, 506 + i],
      [223 + i, 501 + i],
      [230 + i, 499 + i],
      [770 - i, 499 + i],
      [777 - i, 501 + i],
      [781 - i, 506 + i],
      [811 - i, 625 - i],
      [809 - i, 629 - i],
    ].map(([x, y]) => new T.Vector2(x, y));
  const tapeHole = (x, y, r, sq, i) =>
    sq
      ? round(x - r - i, y - r - i, r * 2 + 2 * i, r * 2 + 2 * i, 4 + i * 0.5, 5)
      : circle(x, y, r + i, 44);
  function cap(poly, z, k, lum = 1, cut = []) {
    let f = T.ShapeUtils.triangulateShape(poly, cut),
      start = verts.length / 3;
    for (let p of [poly, ...cut]) for (let v of p) put(v, z, [0, 0, 1], k, lum);
    for (let [a, b, c] of f) indices.push(start + a, start + b, start + c);
  }
  function loft(profile, fn, k, sign = 1) {
    for (let j = 1; j < profile.length; j++) {
      const [r1, z1, g1 = 1] = profile[j - 1],
        [r2, z2, g2 = 1] = profile[j];
      let a = fn(r1),
        b = fn(r2),
        l = a.length,
        start = verts.length / 3;
      for (let i = 0; i < l; i++) {
        let first = a[(i + l - 1) % l],
          next = a[(i + 1) % l],
          p = a[i],
          q = b[i];
        let slope = new T.Vector3(next.x - first.x, first.y - next.y, 0).normalize();
        let across = new T.Vector3(q.x - p.x, p.y - q.y, z2 - z1).normalize();
        let normal = across.cross(slope).normalize().multiplyScalar(sign).toArray();
        put(p, z1, normal, k, g1);
        put(q, z2, normal, k, g2);
        let m = start + i * 2,
          n = start + ((i + 1) % l) * 2;
        indices.push(m, m + 1, n, n, m + 1, n + 1);
      }
    }
  }
  const ring = (x, y, profile, k, sign = 1, n = 88) => loft(profile, (r) => circle(x, y, r, n), k, sign);
  // 0 base texture, 1 polycarbonate, 2 steel, 3 graphite, 4 ivory POM, 5 anodized,
  // 6 tape, 7 clear optical lens, 8 label, 9 transparent body, 10 black.
  const ports = (i) => holes.map((h) => tapeHole(...h, i));
  const window = (i) => round(184 + i, 184 + i, 632 - i * 2, 208 - i * 2, 103.95 - i, 52);
  cap(outer(9), 50, 9, 1, [window(0), ...ports(0)]);
  loft(
    [
      [9, 0, 0.32],
      [4, 0.8, 0.44],
      [2, 2, 0.64],
      [1, 4, 1],
      [1, 6, 0.68],
      [1, 40, 0.75],
      [1.5, 43, 1.3],
      [2.5, 46, 0.86],
      [4, 48, 1.25],
      [6, 49.5, 1.54],
      [9, 50, 1.04],
    ],
    outer,
    1,
  );
  for (let z of [7, 15, 37])
    loft(
      [
        [1, z, 0.6],
        [0.6, z + 0.85, 1.45],
        [1, z + 1.6, 0.6],
      ],
      outer,
      1,
    );
  for (let x of [1, 999]) {
    for (let i = 0; i < 19; i++) {
      const y = 205 + 9 * i;
      loft(
        [
          [0, 6, 0.5],
          [1, 8, 1.2],
          [1, 39, 1.05],
          [0, 41, 0.65],
        ],
        (s) => round(x - 1 - s, y, 2 + s * 2, 4, 1.1, 1),
        1,
      );
    }
  }
  // Split along the two assembled halves. Texture visible through the clear rim.
  let plaque = (i) => round(43 + i, 40 + i, 914 - i * 2, 433 - i * 2, 25 - i, 22);
  loft(
    [
      [0, 50, 0.12],
      [0.5, 51, 0.34],
      [1.5, 52, 0.65],
      [4, 52.4, 1],
    ],
    plaque,
    3,
  );
  cap(plaque(4), 52.4, 8, 1, [window(-10)]);
  loft(
    [
      [-10, 52.4, 0.15],
      [-9, 53, 0.54],
      [-7, 55, 0.74],
      [-5, 55.6, 1.05],
      [-3, 55, 0.52],
      [0, 52, 0.4],
      [1, 48, 0.21],
    ],
    window,
    2,
  );
  // A recessed, coloured window with a deeper, separate pair of reel faces.
  cap(
    window(2),
    45,
    6,
    1,
    reels.map((x) => circle(x, axis, 79)),
  );
  loft(
    [
      [0, 52, 0.95],
      [1, 49, 0.7],
      [2, 45, 0.4],
    ],
    window,
    3,
  );
  for (let x of reels) {
    ring(
      x,
      axis,
      [
        [79, 45, 0.16],
        [78, 42, 0.35],
        [78, 32, 0.28],
        [78, 20, 0.14],
      ],
      3,
    );
    spindle = x === reels[0] ? 1 : 2;
    ring(
      x,
      axis,
      [
        [77.4, 22, 0.45],
        [77.4, 35, 0.64],
        [76, 38, 0.85],
        [75, 39, 1.1],
        [66, 39, 0.93],
        [65, 38, 0.63],
        [64, 37, 0.4],
      ],
      0,
    );
    ring(
      x,
      axis,
      [
        [65, 36, 0.4],
        [64, 38, 0.9],
        [62, 39.2, 1.2],
        [59, 39, 0.7],
        [56, 36, 0.35],
      ],
      2,
    );
    ring(
      x,
      axis,
      [
        [57, 15, 0.3],
        [57, 33, 0.88],
        [56, 35, 1.1],
        [54.5, 35.6, 1],
        [51, 35.6, 0.98],
        [49, 34, 0.88],
        [48, 32, 1.02],
        [48, 5, 0.67],
        [48, 0, 0.25],
      ],
      4,
    );
    // Six solid teeth on each hub. Light reaches the recessed edges from both sides.
    for (let i = 0; i < 6; i++) {
      let angle = (i * Math.PI) / 3 + (x < 500 ? 0.21 : -0.21),
        sn = Math.sin(angle),
        co = Math.cos(angle);
      const tooth = (o) =>
        [
          [28 + o, -7 + o * 0.5],
          [29 + o, -9 + o],
          [49, -10 + o],
          [49, 10 - o],
          [29 + o, 9 - o],
          [28 + o, 7 - o * 0.5],
        ].map(([u, v]) => new T.Vector2(x + u * co - v * sn, axis + u * sn + v * co));
      loft(
        [
          [0, 0, 0.74],
          [0, 19, 0.84],
          [0.7, 21, 0.94],
          [2, 22, 1.02],
        ],
        tooth,
        4,
      );
      cap(tooth(2), 22, 4);
    }
    spindle = 0;
    ring(
      x,
      axis,
      [
        [82, 45, 0.2],
        [81.3, 46, 0.4],
        [80.3, 46.6, 0.95],
        [79, 45, 0.65],
      ],
      2,
    );
  }
  let clearStart = indices.length;
  cap(
    window(1),
    51.5,
    7,
    1,
    reels.map((x) => circle(x, axis, 78)),
  );
  loft(
    [
      [1, 51.5, 1],
      [4, 52.4, 1],
      [9, 52.65, 1],
    ],
    window,
    7,
  );
  let clearEnd = indices.length;
  loft(
    [
      [0, 50, 0.25],
      [0, 59, 0.55],
      [1, 61, 0.88],
      [2, 62, 1.05],
      [4, 62.5, 1],
    ],
    guard,
    1,
  );
  cap(guard(4), 62.5, 0, 1, ports(3));
  for (let h of holes) {
    loft(
      [
        [3, 62.5, 0.57],
        [2, 63, 0.95],
        [0.6, 62, 0.36],
        [0, 60, 0.19],
        [0, 2, 0.48],
        [1, 0, 0.21],
      ],
      (r) => tapeHole(...h, r),
      1,
    );
    loft(
      [
        [1, 61, 0.48],
        [0.5, 60, 0.54],
        [0, 58, 0.21],
        [0, 23, 0.39],
        [0, 8, 0.13],
      ],
      (r) => tapeHole(...h, r),
      3,
    );
  }
  // Along the lower edge the head and pinch rollers meet the tape.
  // The three cut-outs and two outer guides share a short exposed run of oxide.
  function insetBox(x, y, z, w, h, depth, k, gain) {
    const poly = (i) => round(x - w / 2 + i, y - h / 2 + i, w - i * 2, h - i * 2, Math.min(w, h) * 0.07, 2);
    loft(
      [
        [0, z, gain],
        [0, z + depth, gain],
      ],
      poly,
      k,
    );
    cap(poly(0), z + depth, k, gain);
  }
  for (let [x, w] of [
    [288, 48],
    [377, 84],
    [500, 118],
    [623, 84],
    [712, 48],
  ]) {
    insetBox(x, 616, 0, w + 3, 4, 36, 3, 0.44);
    insetBox(x - w / 2, 623, 0, 4, 12, 34, 3, 0.6);
    insetBox(x + w / 2, 623, 0, 4, 12, 34, 3, 0.6);
    insetBox(x, 622, 0, w + 4, 2, 18.5, 11, 1);
    insetBox(x, 622, 18.5, w + 4, 2, 1.3, 2, 0.56);
    insetBox(x, 622, 31, w + 4, 10, 2, 3, 0.56);
    if (x === 500) insetBox(x, 619, 0, 58, 5, 21, 2, 0.74);
  }
  // Recessed Phillips screw heads, with individually oriented slots.
  for (let [x, y] of screwPos) {
    const z = x == 500 ? 62.5 : 50;
    ring(
      x,
      y,
      [
        [25, z, 0.17],
        [23, z + 1, 0.45],
        [21, z + 1, 0.14],
        [18, z + 0.5, 0.25],
      ],
      3,
      1,
      48,
    );
    ring(
      x,
      y,
      [
        [19, z + 0.1, 0.44],
        [19, z + 1, 0.78],
        [18.5, z + 2, 0.98],
        [17, z + 3, 1.1],
        [15.4, z + 3.45, 0.87],
      ],
      2,
      1,
      52,
    );
    let a = (x + y * 0.3) * 0.417,
      cp = Math.cos(a),
      sp = Math.sin(a);
    const slot = (e) =>
      [
        [-3, -11],
        [3, -11],
        [3, -4],
        [4, -3],
        [11, -3],
        [11, 3],
        [4, 3],
        [3, 4],
        [3, 11],
        [-3, 11],
        [-3, 4],
        [-4, 3],
        [-11, 3],
        [-11, -3],
        [-4, -3],
        [-3, -4],
      ].map(([u, v]) => new T.Vector2(x + e * (u * cp - v * sp), y + e * (v * cp + u * sp)));
    cap(circle(x, y, 15.4, 52), z + 3.45, 2, 0.88, [slot(1.05)]);
    loft(
      [
        [1.05, z + 3.45, 0.75],
        [0.85, z + 2, 0.28],
        [0.75, z + 0.35, 0.1],
      ],
      slot,
      2,
    );
    cap(slot(0.75), z + 0.35, 10);
  }
  const geo = new T.BufferGeometry();
  for (let [attr, arr, size] of [
    ['position', verts, 3],
    ['normal', normals, 3],
    ['style', style, 3],
    ['uv', tex, 2],
  ])
    geo.setAttribute(attr, new T.Float32BufferAttribute(arr, size));
  geo.setIndex(indices);
  geo.addGroup(0, clearStart, 0);
  geo.addGroup(clearEnd, indices.length - clearEnd, 0);
  geo.addGroup(clearStart, clearEnd - clearStart, 1);
  return geo;
}
const vertexShader = `
 attribute vec3 style; uniform vec2 shift; uniform vec4 spools;
 varying vec3 vS, vN, vP, vWorld; varying vec2 vUV;
 void main(){
  vec3 local=position,nn=normal;
  if(style.z>.5){
   float t=style.z<1.5?spools.z:spools.w;
   vec2 pivot=vec2(style.z<1.5?-212.:212.,27.);
   mat2 rotor=mat2(cos(t),sin(t),-sin(t),cos(t));
   local.xy=pivot+rotor*(position.xy-pivot);
   nn.xy=rotor*normal.xy;
  }
  vS=style;vN=normalMatrix*nn;vP=local;vUV=uv;
  vec4 mv=modelViewMatrix*vec4(local,1.);vWorld=mv.xyz;
  gl_Position=projectionMatrix*mv;gl_Position.xy+=shift*gl_Position.w;
 }`;
const fragmentShader = `
 varying vec3 vS,vN,vP,vWorld;varying vec2 vUV;
 uniform sampler2D printMap; uniform vec4 spools;
 uniform vec3 tint;uniform float bright,brushedMetal;
 float band(float a,float b,float blur,float x){return smoothstep(a-blur,a+blur,x)*(1.-smoothstep(b-blur,b+blur,x));}
 float rnd(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float grain(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y);}
 vec3 foil(float t){return .5+.5*cos(t+vec3(0.,2.0944,4.1888));}
 void main(){
  float k=floor(vS.x+.5),gain=vS.y;
  vec2 p=vec2(vP.x+500.,315.-vP.y);
  float ex=abs(p.x-500.);
  float ez=abs(vP.z);
  bool port=ex<59.||abs(ex-123.)<42.||abs(ex-212.)<24.;
  if(p.y>617.&&ez<32.&&port&&k==1.)discard;
  vec3 N=normalize(vN), V=normalize(-vWorld);
  float fleck=grain(p*1.52)-.5;
  float brush=grain(p*vec2(.024,1.9))-.5;
  float dust=grain(p*vec2(1.8,1.12))-.5;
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
   color=vec3(.118,.058,.044)*(.8+.41*sin(p.x*.028))+.012*brush;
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
   // The window glazing is stationary. Underneath, each changing tape
   // pack reveals the metal backing plate and carries its own glints.
   float side=step(500.+.5*(spools.x-spools.y),p.x);
   vec2 q=vec2(p.x-mix(288.,712.,side),p.y-288.);
   float radius=mix(spools.x,spools.y,side);
   float turn=mix(spools.z,spools.w,side);
   float dist=length(q);
   float sd=dist-radius;
   float aa=max(.85,fwidth(dist)*.64);
   float height=(p.y-288.)/102.;
   float angle=atan(q.y,q.x);
   float phase=angle+turn;
   vec3 backing=vec3(.49,.53,.535)+brush*.12+.03*cos(p.x*.081);
   backing*=.72+.24*(1.-abs(height))+.06*sin(p.x*.017);
   backing*=.55+.45*smoothstep(-3.,17.,sd);
   float groove=.5+.5*cos(dist*1.94+.23*sin(phase*3.));
   float spokes=pow(.5+.5*cos(phase*5.),7.);
   float silver=pow(.5+.5*cos(angle*4.+.55),6.);
   float wound=.028*groove+.028*grain(vec2(dist*.67,3.))+.065*spokes+.083*silver;
   vec3 oxide=vec3(.113,.066,.059)+wound*vec3(1.,.823,.653);
   oxide+=vec3(.28,.164,.062)*band(-6.,-3.,aa,sd);
   oxide*=.66+.34*smoothstep(87.,117.,dist);
   color=mix(oxide,backing,smoothstep(-aa,aa,sd));
   color+=vec3(.46,.395,.27)*band(.9,3.55,aa,sd);
   color+=vec3(.27,.29,.26)*band(7.,8.55,aa,sd);
   color+=vec3(.017,.029,.039)+.018*cos(.021*p.x+vec3(0.,2.,4.));
   color*=1.-.7*smoothstep(.57,1.04,abs(height));
   color=mix(color,texture2D(printMap,vUV).rgb,1.-smoothstep(94.,96.,dist));
   float tickHeight=abs(p.y-288.);
   float tickX=p.x-410.;
   float arc=band(407.,593.,1.2,p.x)*band(55.,57.,1.25,tickHeight);
   float tick=band(408.,592.,1.,p.x)*band(44.,56.,1.,tickHeight)*
     (1.-smoothstep(.7,1.83,abs(mod(tickX+22.5,45.)-22.5)));
   tick=max(tick,band(408.,592.,1.,p.x)*band(49.,56.,1.,tickHeight)*
     (1.-smoothstep(.5,1.65,abs(mod(tickX+4.5,9.)-4.5))));
   color=mix(color,vec3(.98,.955,.86),max(tick,arc));
   spec=.087*refl;rough*=.50;
  }else if(k==7.){
   vec3 rainbow=foil(a*6.2+b*4.8+.003*p.y);
   float sheen=pow(max(0.,cos(a*5.+b)),3.);
   float alphaL=strip*.16+line*.103+strip2*.125+sky*.19+sheen*.082;
   color=.59*rainbow+.416;spec=vec3(.02);
   alpha=.068+alphaL*1.14;
  }else if(k==10.){color=vec3(.013,.012,.014);spec=vec3(.0);rough=0.;}
  else {color*=light;spec=refl*.23;}
  vec3 c=(color+rough)*gain+spec*min(1.,gain*1.06);
  c+=vec3(.93,.975,1.)*flag*(k==7.?.44:k==1.?.22:k==9.?.13:k==8.?.034:.024);
  gl_FragColor=vec4(c*bright,alpha);
 }`;
let shared;
export function tape(d, index, logo, res) {
  if (!shared) shared = buildGeometry();
  const group = new T.Group();
  let materials = [],
    textures = [];
  const tint = new T.Color(d.shell).convertLinearToSRGB();
  const wind = [new T.Vector4(), new T.Vector4()];
  group.setWinding = ({ left, right, angleL, angleR }) => {
    wind[0].set(left, right, angleL, angleR);
    wind[1].set(right, left, -angleR, -angleL);
  };
  group.setWinding(winding());
  const brightness = { value: 1 },
    shift = { value: new T.Vector2() };
  function side(reverse) {
    const map = new T.CanvasTexture(
      textureArt(d, index, logo, reverse, reverse ? Math.min(res, 1750) : res),
    );
    map.anisotropy = 4;
    textures.push(map);
    const uniforms = {
      shift,
      spools: { value: wind[reverse ? 1 : 0] },
      tint: { value: tint },
      bright: brightness,
      printMap: { value: map },
      brushedMetal: { value: d.type === 'METAL' ? 1 : 0 },
    };
    const pair = [false, true].map(
      (glass) =>
        new T.ShaderMaterial({
          vertexShader,
          fragmentShader,
          uniforms,
          side: T.DoubleSide,
          transparent: glass,
          depthWrite: !glass,
          forceSinglePass: true,
        }),
    );
    materials.push(...pair);
    const mesh = new T.Mesh(shared, pair);
    if (reverse) mesh.rotation.y = Math.PI;
    group.add(mesh);
  }
  side(false);
  group.rear = () => {
    if (group.children.length === 1) side(true);
  };
  group.luminance = brightness;
  group.shift = shift.value;
  group.release = () => {
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => {
      t.dispose();
      t.image.width = 1;
    });
  };
  return group;
}
