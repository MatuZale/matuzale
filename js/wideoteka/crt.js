// The poster and the playback texture share the same CRT.
const vertex = `#version 300 es
out vec2 uv;
void main(){
 vec2 p=vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
 uv=p;
 gl_Position=vec4(p*2.-1.,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D tape;
uniform vec2 size;
uniform float time;
in vec2 uv;
out vec4 outColor;
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
vec3 read(vec2 p){return texture(tape,clamp(p,vec2(.0001),vec2(.9999))).rgb;}
void main(){
 vec2 p=uv*2.-1.;
 // Curved screen, small over-scan and a rounded edge to the tube.
 vec2 q=p*(1.+p.yx*p.yx*vec2(.046,.060))*1.012;
 vec2 v=q*.5+.5;
 vec2 edge=abs(q)-vec2(.908,.854);
 float d=length(max(edge,0.)*vec2(1.65,1.))-.146;
 float glass=1.-smoothstep(-.004,.003,d);
 vec2 texel=1./size;
 float field=floor(time*30.);
 float line=floor(v.y*400.);
 float grain=hash(gl_FragCoord.xy+field*13.7)-.5;
 float flutter=hash(vec2(line,field));
 float track=1.-smoothstep(0.,.019,abs(v.y-fract(time*.069+.15)));
 v.x+=(.22*(flutter-.5)+track*.62*(flutter-.3))*texel.x;
 // A softer analogue colour signal lags behind the luminance.
 vec2 sx=vec2(max(.00059,texel.x*.74),0.);
 vec2 sy=vec2(0.,max(.0009,texel.y));
 vec2 offset=sx*(.58+1.3*q.x*q.x);
 vec3 image=read(v);
 vec3 split=vec3(read(v-offset).r,image.g,read(v+offset).b);
 vec3 nearGlow=(read(v+sx*2.)+read(v-sx*2.)+read(v+sy)+read(v-sy))*.25;
 vec3 farGlow=(read(v+sx*6.)+read(v-sx*6.)+read(v+sy*3.)+read(v-sy*3.))*.25;
 vec3 c=mix(split,nearGlow,.14);
 vec3 bleed=read(v-3.8*sx);
 c+=.105*((bleed-c)-vec3(dot(bleed-c,vec3(.299,.587,.114))));
 float light=dot(c,vec3(.25,.65,.1));
 c+=.15*nearGlow*nearGlow+.105*farGlow*farGlow;
 // A dim phosphor line sits between every pair of bright scanlines.
 float lines=clamp(floor(size.y/3.03),82.,362.);
 float beam=.5+.5*cos(6.283185*(v.y*lines+.05));
 c*=1.078-(.34-.18*light)*beam;
 // Shadow mask in physical pixels. Alternate the slot offset on successive rows.
 float slot=mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y/3.),3.);
 vec3 mask=vec3(slot<1.?1.:0.,slot==1.?1.:0.,slot>1.?1.:0.);
 c*=vec3(.936)+mask*.177;
 c*=1.-.18*dot(p,p)*.5;
 c+=vec3(.011,.022,.026)+grain*(.034+.026*track)+.008*(flutter-.5);
 c+=.026*exp(-140.*pow(abs(p.y-.77-.17*p.x),2.))*(.5-.5*p.x);
 c+=.029*smoothstep(-.052,-.026,d);
 c*=1.-.66*smoothstep(-.037,.001,d);
 vec3 rim=vec3(.023,.026,.031)+.073*vec3(.85,.89,1.)*exp(-abs(d-.009)*128.)*(.55-.35*p.y);
 outColor=vec4(mix(rim,c,glass),1.);
}`;

function build(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
  for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
    gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
  const size = gl.getUniformLocation(program, 'size'),
    time = gl.getUniformLocation(program, 'time');
  return (film, clock) => {
    const w = Math.min(1920, Math.round(film.clientWidth * Math.min(devicePixelRatio, 2)));
    const h = Math.round((w * 9) / 16);
    if (!(h > 0 && w > 0) || gl.isContextLost()) return false;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(size, w, h);
    }
    gl.uniform1f(time, clock);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  };
}
export function createCRT(film, frame, canvas, reduced) {
  let connected = false,
    render,
    ticket,
    failed = false;
  const panel = film.parentElement;
  function stop() {
    if (ticket !== undefined) {
      if (film.cancelVideoFrameCallback) film.cancelVideoFrameCallback(ticket);
      else cancelAnimationFrame(ticket);
      ticket = undefined;
    }
  }
  function fallback() {
    stop();
    canvas.hidden = true;
    panel.classList.remove('analogue');
    panel.classList.toggle('scan-only', connected);
  }
  function draw() {
    stop();
    if (!connected || document.hidden) return;
    const live = film.hasAttribute('src') && film.readyState >= 2 && !film.error;
    const texture = live ? film : frame;
    if (!live && (!frame.complete || !frame.naturalWidth)) return;
    if (!texture.clientWidth || failed) return;
    try {
      if (!render) render = build(canvas);
      if (!render || !render(texture, live && !reduced.matches ? film.currentTime : 0)) {
        fallback();
        return;
      }
      canvas.hidden = false;
      panel.classList.remove('scan-only');
      panel.classList.add('analogue');
      if (live && !film.paused && !film.ended) {
        ticket = film.requestVideoFrameCallback
          ? film.requestVideoFrameCallback(draw)
          : requestAnimationFrame(draw);
      }
    } catch {
      failed = true;
      fallback();
    }
  }
  for (const event of ['loadeddata', 'canplay', 'playing', 'pause', 'seeked', 'ended', 'resize'])
    film.addEventListener(event, draw);
  frame.addEventListener('load', draw);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    render = null;
    fallback();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    failed = false;
    draw();
  });
  new ResizeObserver(draw).observe(panel);
  document.addEventListener('visibilitychange', draw);
  return {
    connect() {
      connected = true;
      fallback();
      draw();
    },
    disconnect() {
      connected = false;
      fallback();
    },
  };
}
