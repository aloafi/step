/** The opening scene: a winding stair in the night sky and a small fire that climbs it. Drawn directly on the graphics chip (WebGL 2), no library.
 *  The page tells it what happens (a field is done, a key was pressed, the account is open); everything that moves is worked out here. */
type V3 = [number, number, number];
export type Climb = {
  /** hop to a stair */ go(step: number): void;
  /** how big the fire burns, 0..1 */ fire(size: number): void;
  /** which view, and where the free part of the screen is (-1..1 from its centre) */ view(name: keyof typeof VIEWS, x: number, y: number): void;
  /** a key was pressed */ poke(): void; /** something was wrong */ shake(): void; /** waiting for the answer */ hold(on: boolean): void;
  /** runs to the top, day breaks, the flag opens with this text */ summit(text: string): Promise<void>;
  /** climbs a share of the stair (0..1); the higher, the brighter the day */ reach(share: number, seconds?: number): Promise<void>;
  /** a second, blue fire beside the first */ race(): void; /** one question of a race: whoever was right goes up two stairs */ round(mine: boolean, theirs: boolean): Promise<void>;
  /** only drawn while it can be seen */ sleep(on: boolean): void;
  look(x: number, y: number): void; tick(ms: number): void; stop(): void;
};

const STEPS = 25, TURN = 0.31, R = 4.3, RISE = 0.47, TAU = Math.PI * 2;
const VIEWS = { home: { a: -0.12, d: 9.2, up: 1.0, look: 2.5 }, form: { a: 0.2, d: 6.1, up: 1.35, look: 0.95 }, run: { a: 0.62, d: 8.4, up: 2.5, look: 0.6 }, top: { a: 0.1, d: 8.2, up: 1.0, look: 2.0 }, wide: { a: 0.34, d: 6.6, up: 1.25, look: 0.75 }, race: { a: 0.5, d: 7.8, up: 1.9, look: 0.7 } };
const COLORS: V3[] = [[0.345, 0.8, 0.01], [0.11, 0.69, 0.965], [1, 0.588, 0], [0.714, 0.569, 1], [1, 0.36, 0.4]];

const HEAD = `#version 300 es
precision highp float;`;
const SKY_V = `${HEAD}
out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,.9999,1.); }`;
const TONES = `
vec3 skyHi(float d){ return mix(vec3(.025,.03,.105),vec3(.11,.52,.93),d); }
vec3 skyMid(float d){ return mix(vec3(.085,.075,.27),vec3(.55,.80,.98),d); }
vec3 skyLow(float d){ return mix(vec3(.27,.17,.52),vec3(1.,.80,.55),d); }`;
const SKY_F = `${HEAD}
in vec2 uv; out vec4 o; uniform float t,dawn,aspect,yaw,lift; ${TONES}
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return n2(p)*.55+n2(p*2.1+7.)*.3+n2(p*4.3+3.)*.15; }
void main(){
  float y=uv.y+lift; vec2 p=vec2((uv.x-.5)*aspect,y); float turn=yaw*1.35;
  vec3 c=mix(skyLow(dawn),skyMid(dawn),smoothstep(.10,.52,y)); c=mix(c,skyHi(dawn),smoothstep(.42,1.12,y));
  // sun, coming up from the clouds
  vec2 s=p-vec2(.04*sin(turn),mix(-.12,.33,dawn)); float r=length(s); c+=vec3(1.,.62,.25)*exp(-r*mix(9.,3.4,dawn))*(.18+dawn*.36); c=mix(c,vec3(1.,.95,.74),smoothstep(.115,.107,r)*smoothstep(.15,.5,dawn));
  float night=1.-smoothstep(.1,.75,dawn);
  if(night>.01){
    // stars, two depths, turning with the camera
    for(int k=0;k<2;k++){ float z=k==0?26.:15.; vec2 q=vec2(p.x+turn*(k==0?.35:.5),p.y)*z, i=floor(q), f=fract(q)-.5; float a=h2(i+float(k)*9.); vec2 off=(vec2(h2(i+3.),h2(i+5.))-.5)*.7; float tw=.55+.45*sin(t*(1.+a*3.)+a*40.); c+=vec3(.85,.9,1.)*smoothstep(k==0?.07:.05,.0,length(f-off))*step(.72,a)*tw*night*smoothstep(.2,.5,y); }
    // northern lights in the site's green
    float w=y-.66-.07*sin(p.x*2.3+t*.22+turn)-.03*sin(p.x*6.1-t*.31), band=exp(-w*w*(w>0.?26.:240.)), ray=.55+.45*sin(p.x*26.+4.*sin(p.x*3.+t*.4)+turn*6.);
    c+=(mix(vec3(.16,.85,.35),vec3(.35,.30,.95),smoothstep(.0,.3,w)))*band*ray*.34*night;
  }
  // a sea of clouds below
  for(int k=0;k<3;k++){ float z=float(k), top=.20-.085*z+.05*sin(p.x*1.7+z*2.+turn), n=fbm(vec2(p.x*(2.2+z*.7)+turn*(.8+z*.5)+t*.012*(1.+z),z*7.+t*.02)); float e=smoothstep(top+.02+n*.17,top-.10+n*.17,y); vec3 cl=mix(mix(vec3(.20,.15,.42),vec3(.10,.08,.26),z*.45),mix(vec3(1.,.90,.80),vec3(.98,.76,.62),z*.4),dawn); c=mix(c,cl+(.10+.10*dawn)*smoothstep(top-.08+n*.17,top+.03+n*.17,y),e*(.62+.12*z)); }
  c+=(h2(gl_FragCoord.xy+fract(t)*61.)-.5)/160.; o=vec4(c,1.);
}`;
const SLAB_V = `${HEAD}
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec3 col;
uniform mat4 vp; out vec3 vP,vN,vC; out float vH,vT;
void main(){
  float s=b.z*b.x, taper=mix(.66,1.,smoothstep(-.5,.32,p.y)); vec3 q=p*vec3(1.95*taper,.62,1.24*taper)*s, m=normalize(n*vec3(1.,1.2,1.));
  float c=cos(a.x),z=sin(a.x); mat3 r=mat3(c,0.,z, 0.,1.,0., -z,0.,c);
  float tilt=b.w; q.y+=q.x*tilt*.10; vec3 w=r*q+vec3(c*a.w,a.y-.31*s,z*a.w); vP=w; vN=r*m; vC=col; vH=b.y; vT=p.y+.5; gl_Position=vp*vec4(w,1.);
}`;
const SLAB_F = `${HEAD}
in vec3 vP,vN,vC; in float vH,vT; out vec4 o; uniform vec3 eye,sun,fl; uniform float dawn,fire; ${TONES}
void main(){
  vec3 N=normalize(vN),V=normalize(eye-vP); float up=N.y*.5+.5, face=smoothstep(.45,.9,N.y);
  vec3 cool=mix(vec3(.17,.16,.40),vec3(.93,.95,1.),dawn), base=mix(mix(cool,vC,.16+.22*dawn),vC,vH);
  vec3 amb=mix(mix(vec3(.16,.12,.36),vec3(.52,.44,.52),dawn),mix(vec3(.42,.44,.86),vec3(.66,.74,.80),dawn),up);
  vec3 l=fl-vP; float r2=dot(l,l), f=fire*3.4/(1.+r2*.85)*(dot(N,l/sqrt(r2))*.55+.45);
  vec3 c=base*(amb+max(dot(N,sun),0.)*mix(vec3(.30,.32,.62),vec3(1.,.82,.55)*.46,dawn)+vec3(1.,.50,.15)*f);
  c+=vC*vH*(.30*face+.10)*(1.-dawn*.75); c*=.62+.38*smoothstep(-.05,.75,vT);
  c+=pow(1.-max(dot(N,V),0.),3.)*mix(vec3(.30,.26,.80),vec3(1.,.86,.62),dawn)*.38;
  float d=length(eye-vP), fog=1.-exp(-max(d-7.,0.)*mix(.085,.055,dawn)); c=mix(c,mix(skyLow(dawn),skyMid(dawn),.55),clamp(fog,0.,.86)); o=vec4(c,1.);
}`;
const FIRE_V = `${HEAD}
layout(location=0) in vec2 g; uniform mat4 vp; uniform vec3 at,sq,lean; uniform float t; out vec3 vP,vN; out float vV;
vec3 f(vec2 g){ float u=g.x*6.28318,v=g.y, r=.50*pow(max(sin(3.14159*pow(v,.56)),0.),.92)*(1.-.22*v), l=smoothstep(.12,.8,v);
  r*=1.+l*(.17*sin(3.*u+t*4.2-v*7.)+.11*sin(2.*u-t*5.6+v*9.)); vec3 p=vec3(cos(u)*r,v*1.34,sin(u)*r);
  p.x+=v*v*(.17*sin(t*5.1+v*2.6)+.07*sin(t*8.7+v*5.)); p.z+=v*v*.12*cos(t*4.3+v*2.2); p+=lean*(v*v*.9+.1*v); return p*sq; }
void main(){ vec3 p=f(g), du=f(g+vec2(.012,0.))-p, dv=f(vec2(g.x,min(g.y+.02,.999)))-p; if(g.y>.97) dv=p-f(vec2(g.x,g.y-.02)); vN=normalize(cross(dv,du)+vec3(0.,g.y<.02?-.01:0.,0.)); vec3 w=p+at; vP=w; vV=g.y; gl_Position=vp*vec4(w,1.); }`;
const FIRE_F = `${HEAD}
in vec3 vP,vN; in float vV; out vec4 o; uniform vec3 eye; uniform float blue;
void main(){ float k=abs(dot(normalize(vN),normalize(eye-vP))), w=fwidth(k)*1.2+.012; vec3 c=vec3(.86,.35,.0);
  c=mix(c,vec3(1.,.57,.02),smoothstep(.30-w,.30+w,k)); float y=k*1.05-vV*.95; c=mix(c,vec3(1.,.84,.28),smoothstep(.42-w,.42+w,y)); float z=k-vV*1.55; c=mix(c,vec3(1.,.97,.83),smoothstep(.60-w,.60+w,z)); vec3 b=vec3(.04,.36,.72); b=mix(b,vec3(.11,.69,.97),smoothstep(.30-w,.30+w,k)); b=mix(b,vec3(.60,.90,1.),smoothstep(.42-w,.42+w,y)); b=mix(b,vec3(.95,1.,1.),smoothstep(.60-w,.60+w,z)); o=vec4(mix(c,b,blue)+.05,1.); }`;
const DOT_V = `${HEAD}
layout(location=0) in vec4 s; uniform mat4 vp; uniform vec3 at; uniform float t,burst,fire,px,dust; out vec4 vC;
void main(){
  vec3 p; float a,z;
  if(dust>.5){ p=vec3((s.x-.5)*17.,fract(s.y+t*.012*(.5+s.w))*16.-5.+at.y,(s.z-.5)*17.); a=.30*(.5+.5*sin(t*(1.+s.w*2.)+s.x*30.)); z=.055; vC=vec4(.8,.85,1.,a); }
  else if(s.w<.5){ float k=fract(t*(.45+s.x*.5)+s.y), u=s.z*6.283; p=at+vec3(cos(u+k*2.)*(.18+.30*k),.35+k*(1.5+s.x),sin(u+k*2.)*(.18+.30*k))*(.6+.6*fire); a=(1.-k)*smoothstep(0.,.1,k); z=.085*(1.-k*.6); vC=vec4(1.,.62+.3*(1.-k),.18,a); }
  else { float k=clamp((t-burst)/(.55+.35*s.x),0.,1.), u=s.y*6.283, e=1.-(1.-k)*(1.-k); p=at+vec3(cos(u)*(.4+1.1*s.z)*e,.12+(.4+1.3*s.x)*e-1.5*k*k,sin(u)*(.4+1.1*s.z)*e); a=(1.-k)*step(.001,k)*step(k,.999); z=.10*(1.-k*.5); vC=vec4(1.,.75,.25,a); }
  gl_Position=vp*vec4(p,1.); gl_PointSize=max(1.5,z*px/gl_Position.w);
}`;
const DOT_F = `${HEAD}
in vec4 vC; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.25,d)*vC.a; o=vec4(vC.rgb*a,0.); }`;
const GLOW_V = `${HEAD}
uniform mat4 vp; uniform vec3 at,rt,up; uniform float size; out vec2 q; void main(){ q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.; gl_Position=vp*vec4(at+(rt*q.x+up*q.y)*size,1.); }`;
const GLOW_F = `${HEAD}
in vec2 q; out vec4 o; uniform vec4 tint; void main(){ float d=length(q), a=pow(max(1.-d,0.),2.4); o=vec4(tint.rgb*a*tint.a,0.); }`;
const FLAG_V = `${HEAD}
layout(location=0) in vec2 g; uniform mat4 vp; uniform vec3 at,rt,fw; uniform float t,open,pole; out vec2 vU; out float vL,vK;
void main(){ vec3 p; vK=pole; vU=vec2(1.-g.x,g.y);
  if(pole>.5){ float u=g.x*6.28318; p=at+rt*cos(u)*.045+fw*sin(u)*.045+vec3(0.,g.y*3.35*min(open*1.6,1.),0.); vL=.75+.25*cos(u+.7); }
  else { float x=g.x*open, w=sin(x*6.2-t*5.4)*.13*smoothstep(0.,.35,x)+sin(x*11.-t*8.)*.03*x; p=at-rt*(x*2.56)+fw*w+vec3(0.,2.02+g.y*1.28-x*.07+.03*sin(x*5.-t*5.)*x,0.); vL=.88+.30*cos(x*6.2-t*5.4)*smoothstep(0.,.3,x); }
  gl_Position=vp*vec4(p,1.); }`;
const FLAG_F = `${HEAD}
in vec2 vU; in float vL,vK; out vec4 o; uniform sampler2D tex; void main(){ vec3 c=vK>.5?vec3(.97,.95,.92):texture(tex,vec2(vU.x,1.-vU.y)).rgb; o=vec4(c*vL,1.); }`;

const mul = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const norm = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** a box with soft edges: a grid on every face, pulled onto small spheres at the corners */
function softBox() {
  const P: number[] = [], N: number[] = [], I: number[] = [], at = [-0.5, -0.44, -0.36, 0, 0.36, 0.44, 0.5], n = at.length, e = 0.13;
  for (let ax = 0; ax < 3; ax++) for (const s of [-0.5, 0.5]) {
    const from = P.length / 3;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const p = [0, 0, 0]; p[ax] = s; p[(ax + 1) % 3] = at[i]; p[(ax + 2) % 3] = at[j];
      const c = p.map((v) => Math.max(-0.5 + e, Math.min(0.5 - e, v))), d = norm([p[0] - c[0], p[1] - c[1], p[2] - c[2]]); P.push(c[0] + d[0] * e, c[1] + d[1] * e, c[2] + d[2] * e); N.push(...d);
      if (i < n - 1 && j < n - 1) { const a = from + i * n + j, q = [a, a + n, a + 1, a + 1, a + n, a + n + 1]; if (s < 0) q.reverse(); I.push(...q); }
    }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), I: new Uint16Array(I) };
}
function sheet(w: number, h: number) {
  const P: number[] = [], I: number[] = [];
  for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { P.push(i / w, j / h); if (i < w && j < h) { const a = j * (w + 1) + i; I.push(a, a + 1, a + w + 1, a + 1, a + w + 2, a + w + 1); } }
  return { P: new Float32Array(P), I: new Uint16Array(I) };
}
/** the cloth of the flag; the browser's own text drawing joins Arabic letters properly */
function cloth(text: string) {
  const c = document.createElement("canvas"); c.width = 768; c.height = 384; const g = c.getContext("2d")!;
  g.fillStyle = "#58cc02"; g.fillRect(0, 0, 768, 384); g.fillStyle = "#46a302"; g.fillRect(0, 336, 768, 48);
  const font = getComputedStyle(document.body).getPropertyValue("--display") || "sans-serif"; let px = 190; do { px -= 6; g.font = `800 ${px}px ${font}`; } while (px > 44 && g.measureText(text).width > 660);
  g.textAlign = "center"; g.textBaseline = "middle"; g.direction = /[\u0600-\u06ff]/.test(text) ? "rtl" : "ltr"; g.fillStyle = "#2f7a00"; g.fillText(text, 384, 186); g.fillStyle = "#fff"; g.fillText(text, 384, 178); return c;
}

export function climb(canvas: HTMLCanvasElement, opt: { still?: boolean; manual?: boolean; onStep?: (n: number) => void; /** still pictures only: here the page draws its own fire, at this spot (0..1) and height (pixels) */ onSpot?: (x: number, y: number, tall: number, who: number) => void; /** where the two fires of a race are, every frame */ onTips?: (spots: { x: number; y: number }[]) => void } = {}): Climb | null {
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) return null;
  const build = (v: string, f: string) => {
    const p = gl.createProgram()!; for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(k)!; gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`scene: ${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p)?.map((h) => gl.getShaderInfoLog(h)).join(" ")}`);
    const at = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)!; } };
  };
  let P: Record<"sky" | "slab" | "fire" | "dot" | "glow" | "flag", ReturnType<typeof build>>;
  try { P = { sky: build(SKY_V, SKY_F), slab: build(SLAB_V, SLAB_F), fire: build(FIRE_V, FIRE_F), dot: build(DOT_V, DOT_F), glow: build(GLOW_V, GLOW_F), flag: build(FLAG_V, FLAG_F) }; } catch (e) { console.error(e); return null; }

  const buf = (data: BufferSource | number, kind: number = gl.ARRAY_BUFFER, use: number = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); if (typeof data === "number") gl.bufferData(kind, data, use); else gl.bufferData(kind, data, use); return b; };
  const attr = (i: number, n: number, stride = 0, off = 0, per = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); if (per) gl.vertexAttribDivisor(i, per); };
  const mesh = (make: () => void, idx?: Uint16Array) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); make(); if (idx) buf(idx as BufferSource, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return v; };
  const none = gl.createVertexArray(), box = softBox(), COUNT = STEPS + 9, live = new Float32Array(COUNT * 11); let liveBuf: WebGLBuffer | null = null;
  const slabs = mesh(() => { buf(box.P); attr(0, 3); buf(box.N); attr(1, 3); liveBuf = buf(live.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW); attr(2, 4, 44, 0, 1); attr(3, 4, 44, 16, 1); attr(4, 3, 44, 32, 1); }, box.I);
  const body = sheet(30, 22), fire = mesh(() => { buf(body.P); attr(0, 2); }, body.I), wave = sheet(30, 12), flag = mesh(() => { buf(wave.P); attr(0, 2); }, wave.I);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, DOTS = 90, dots = mesh(() => { buf(new Float32Array(Array.from({ length: DOTS * 4 }, rnd))); attr(0, 4); });
  let tex: WebGLTexture | null = null;

  // ---- what is where
  const angle = (i: number) => i * TURN, wide = (i: number) => (i >= STEPS - 1 ? 1.75 : 1), kick = new Float32Array(COUNT), kickV = new Float32Array(COUNT), heat = new Float32Array(COUNT), warm = new Float32Array(COUNT);
  let T = 0, dawn = 0, dawnTo = 0, size = 0.55, sizeTo = 0.55, sizeV = 0, squash = 1, squashV = 0, burst = -9, held = false, jolt = 0, unfurl = 0, unfurlTo = 0, born = 0;
  const hop = { from: 0, to: 0, k: 1, long: 0.42, last: 0 }, queue: { to: number; long: number }[] = []; let arrived: (() => void) | null = null;
  const foe = { on: false, lane: 0, from: 0, to: 0, k: 1, long: 0.5, squash: 1, v: 0 };
  let view = { ...VIEWS.home }, want = { ...VIEWS.home }, orbit = angle(0) + 1.25, height = 0, sx = 0, sy = 0, sxTo = 0, syTo = 0, lookX = 0, lookY = 0, lx = 0, ly = 0;
  const top = (i: number) => i * RISE + Math.sin(T * 0.9 + i * 1.7) * 0.035 + kick[i], risen = (i: number) => { const k = Math.max(0, (T - 0.25 - i * 0.055) / 0.7); return k >= 1 ? 1 : k <= 0 ? 0.0001 : 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2; };
  const land = (i: number) => { warm[i] = 1; kickV[i] -= 2.1; squashV -= 7.5; burst = T; opt.onStep?.(i); };

  // a device that cannot keep up gets one picture for every moment instead of a film
  let calm = !!opt.still, redraw = 0;
  let scale = Math.min(devicePixelRatio || 1, 1.75), slow = 0, w = 0, h = 0;
  const fit = () => { const W = Math.max(2, Math.round(canvas.clientWidth * scale)), H = Math.max(2, Math.round(canvas.clientHeight * scale)); if (W !== w || H !== h) { w = canvas.width = W; h = canvas.height = H; } };

  function move(dt: number) {
    T += dt; const soft = (a: number, b: number, s: number) => mix(a, b, 1 - Math.exp(-dt * s));
    if (hop.k < 1) { hop.k = Math.min(1, hop.k + dt / hop.long); if (hop.k === 1) { hop.last = hop.to; land(hop.to); if (!queue.length && arrived) { const f = arrived; arrived = null; f(); } } }
    if (hop.k === 1 && queue.length) { const n = queue.shift()!; hop.from = hop.last; hop.to = n.to; hop.long = n.long; hop.k = 0; squashV += 5; for (let i = Math.min(hop.from, hop.to) + 1; i < Math.max(hop.from, hop.to); i++) warm[i] = 1; }
    dawn = soft(dawn, dawnTo, dawnTo > 0.6 ? 1.5 : 1.2); sizeV += ((sizeTo * (held ? 1.12 : 1) - size) * 90 - sizeV * 13) * dt; size += sizeV * dt; squashV += ((1 - squash) * 260 - squashV * 15) * dt; squash += squashV * dt; jolt = Math.max(0, jolt - dt * 2.2); unfurl = soft(unfurl, unfurlTo, 3.2);
    if (foe.on) { foe.lane = soft(foe.lane, 0.46, 4); foe.v += ((1 - foe.squash) * 260 - foe.v * 15) * dt; foe.squash += foe.v * dt; if (foe.k < 1) { foe.k = Math.min(1, foe.k + dt / foe.long); if (foe.k === 1) { warm[foe.to] = 1; kickV[foe.to] -= 1.6; foe.v -= 7; } } }
    for (let i = 0; i < COUNT; i++) { kickV[i] += (-kick[i] * 170 - kickV[i] * 11) * dt; kick[i] += kickV[i] * dt; heat[i] = soft(heat[i], warm[i], 7); }
    born = ease((T - 0.15) / 0.8);
    for (const k of ["a", "d", "up", "look"] as const) view[k] = soft(view[k], want[k], 2.6);
    sx = soft(sx, sxTo, 3.4); sy = soft(sy, syTo, 3.4); lx = soft(lx, lookX, 3); ly = soft(ly, lookY, 3);
  }
  const fireAt = (): { p: V3; s: number } => {
    const k = hop.k, e = k < 1 ? k : 1, i = mix(hop.from, hop.to, e), a = angle(i), long = Math.abs(hop.to - hop.from) || 1, y = k < 1 ? mix(top(hop.from), top(hop.to), e) + Math.sin(Math.PI * e) * (0.55 + 0.16 * long) : top(hop.to), tremble = held ? Math.sin(T * 62) * 0.02 : 0, off = Math.sin(jolt * 34) * jolt * 0.22;
    const r = R - foe.lane; return { p: [Math.cos(a) * r + tremble - Math.sin(a) * off, y + 0.02, Math.sin(a) * r + Math.cos(a) * off], s: i };
  };
  const foeAt = (): { p: V3; s: number } => { const e = foe.k, i = mix(foe.from, foe.to, e), a = angle(i), long = Math.abs(foe.to - foe.from) || 1, y = e < 1 ? mix(top(foe.from), top(foe.to), e) + Math.sin(Math.PI * e) * (0.5 + 0.16 * long) : top(foe.to), r = R + foe.lane; return { p: [Math.cos(a) * r, y + 0.02, Math.sin(a) * r], s: i }; };

  function draw(snap = false) {
    fit(); const f = fireAt(), g = foe.on ? foeAt() : null, a = angle(g ? (f.s + g.s) / 2 : f.s), mid = g ? (f.p[1] + g.p[1]) / 2 : f.p[1];
    orbit = snap ? a + view.a : mix(orbit, a + view.a + lx * 0.16, hop.k < 1 || queue.length ? 0.075 : 0.05); height = snap ? mid : mix(height, mid, 0.085);
    const tall = h / w, far = (view.d + (g ? Math.abs(f.s - g.s) * 0.42 : 0)) * (tall > 1.2 ? 1.08 : tall < 0.75 ? 0.92 : 1), D = R + far, pull = 0.62;
    const eye: V3 = [Math.cos(orbit) * D, height + view.up + ly * 0.5, Math.sin(orbit) * D], to: V3 = [Math.cos(a) * R * pull, height + view.look, Math.sin(a) * R * pull];
    const fw = norm([to[0] - eye[0], to[1] - eye[1], to[2] - eye[2]]), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw), F = 1 / Math.tan((tall > 1.2 ? 25 : 21) * (Math.PI / 180)), n = 0.1, z = 80;
    const V = new Float32Array([rt[0], up[0], -fw[0], 0, rt[1], up[1], -fw[1], 0, rt[2], up[2], -fw[2], 0, -(rt[0] * eye[0] + rt[1] * eye[1] + rt[2] * eye[2]), -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]), fw[0] * eye[0] + fw[1] * eye[1] + fw[2] * eye[2], 1]);
    const vp = mul(new Float32Array([F * tall, 0, 0, 0, 0, F, 0, 0, -sx, -sy, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0]), V);
    const sunDir = norm([-Math.cos(orbit) * 0.5 - rt[0] * 0.5, 0.75, -Math.sin(orbit) * 0.5 - rt[2] * 0.5]), big = Math.max(0.02, size) * 1.18 * born, st0 = Math.max(0.55, Math.min(1.5, squash));
    gl!.viewport(0, 0, w, h); gl!.disable(gl!.BLEND); gl!.disable(gl!.DEPTH_TEST);
    gl!.useProgram(P.sky.p); gl!.bindVertexArray(none); gl!.uniform1f(P.sky.u("t"), T); gl!.uniform1f(P.sky.u("dawn"), dawn); gl!.uniform1f(P.sky.u("aspect"), w / h); gl!.uniform1f(P.sky.u("yaw"), orbit); gl!.uniform1f(P.sky.u("lift"), fw[1] * 0.75 - 0.02 - sy * 0.18); gl!.drawArrays(gl!.TRIANGLES, 0, 3);

    gl!.clear(gl!.DEPTH_BUFFER_BIT); gl!.enable(gl!.DEPTH_TEST); gl!.enable(gl!.CULL_FACE);
    for (let i = 0; i < COUNT; i++) {
      const o = i * 11, extra = i - STEPS;
      // a few loose stones around the stair give the air some depth
      if (extra >= 0) { const q = extra * 2.39 + 0.8; live.set([q, extra * 1.55 - 1 + Math.sin(T * 0.5 + q * 3) * 0.16, 0, R + 3.4 + (extra % 3) * 0.7, 0.0001 + (g ? 0 : ease((T - 0.6 - extra * 0.05) / 0.8)), 0.16, 0.24 + (extra % 4) * 0.07, Math.sin(T * 0.4 + q)], o); live.set(COLORS[extra % 5], o + 8); }
      else { live.set([angle(i), top(i), 0, R, Math.max(0.0001, risen(i)), heat[i], wide(i), 0], o); live.set(i === STEPS - 1 ? COLORS[0] : COLORS[i % 5], o + 8); }
    }
    gl!.useProgram(P.slab.p); gl!.bindVertexArray(slabs); gl!.bindBuffer(gl!.ARRAY_BUFFER, liveBuf); gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, live); gl!.uniformMatrix4fv(P.slab.u("vp"), false, vp); gl!.uniform3fv(P.slab.u("eye"), eye); gl!.uniform3fv(P.slab.u("sun"), sunDir);
    gl!.uniform3f(P.slab.u("fl"), f.p[0], f.p[1] + 0.55 * big, f.p[2]); gl!.uniform1f(P.slab.u("dawn"), dawn); gl!.uniform1f(P.slab.u("fire"), big * (0.92 + 0.08 * Math.sin(T * 11) + 0.05 * Math.sin(T * 17.3)) * (1 - dawn * 0.82)); gl!.drawElementsInstanced(gl!.TRIANGLES, box.I.length, gl!.UNSIGNED_SHORT, 0, COUNT);

    gl!.disable(gl!.CULL_FACE);
    if (unfurl > 0.01 && tex) {
      const i = STEPS - 1, c = angle(i), at: V3 = [Math.cos(c) * (R - 0.75) + rt[0] * 1.02, top(i), Math.sin(c) * (R - 0.75) + rt[2] * 1.02], flat = norm([fw[0], 0, fw[2]]); gl!.useProgram(P.flag.p); gl!.bindVertexArray(flag); gl!.uniformMatrix4fv(P.flag.u("vp"), false, vp); gl!.uniform3fv(P.flag.u("at"), at); gl!.uniform3fv(P.flag.u("rt"), rt); gl!.uniform3fv(P.flag.u("fw"), flat); gl!.uniform1f(P.flag.u("t"), T); gl!.uniform1f(P.flag.u("open"), unfurl); gl!.bindTexture(gl!.TEXTURE_2D, tex);
      for (const pole of [1, 0]) { gl!.uniform1f(P.flag.u("pole"), pole); gl!.drawElements(gl!.TRIANGLES, wave.I.length, gl!.UNSIGNED_SHORT, 0); }
    }
    // light around the fire, then the fire, then its sparks
    gl!.enable(gl!.BLEND); gl!.blendFunc(gl!.ONE, gl!.ONE); gl!.depthMask(false);
    const glow = (at: V3, s: number, c: V3, k: number) => { gl!.useProgram(P.glow.p); gl!.bindVertexArray(none); gl!.uniformMatrix4fv(P.glow.u("vp"), false, vp); gl!.uniform3fv(P.glow.u("at"), at); gl!.uniform3fv(P.glow.u("rt"), rt); gl!.uniform3fv(P.glow.u("up"), up); gl!.uniform1f(P.glow.u("size"), s); gl!.uniform4f(P.glow.u("tint"), c[0], c[1], c[2], k); gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4); };
    glow([f.p[0] - fw[0] * 0.2, f.p[1] + 0.55 * big, f.p[2] - fw[2] * 0.2], 3.1 * big * (1 + 0.03 * Math.sin(T * 9)), [1, 0.46, 0.12], 0.62 * (1 - dawn * 0.6));
    if (g) glow([g.p[0] - fw[0] * 0.2, g.p[1] + 0.55 * big, g.p[2] - fw[2] * 0.2], 2.7 * big, [0.12, 0.5, 1], 0.55 * (1 - dawn * 0.6));
    const summitA = angle(STEPS - 1); glow([Math.cos(summitA) * R, (STEPS - 1) * RISE + 0.8, Math.sin(summitA) * R], 3.4, [0.35, 0.9, 0.3], 0.5 * (1 - dawn) * ease((T - 1.4) / 1) * (0.85 + 0.15 * Math.sin(T * 1.6)));
    gl!.depthMask(true); gl!.disable(gl!.BLEND);
    if (g && opt.onTips) opt.onTips([f, g].map(({ p }) => { const y = p[1] + 1.55 * big, v = [0, 1, 3].map((r) => vp[r] * p[0] + vp[4 + r] * y + vp[8 + r] * p[2] + vp[12 + r]); return { x: v[0] / v[2] / 2 + 0.5, y: 0.5 - v[1] / v[2] / 2 }; }));
    if (calm) {
      const at = (y: number) => { const p = [f.p[0], y, f.p[2], 1], q = [0, 1, 3].map((r) => vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r]); return [q[0] / q[2] / 2 + 0.5, 0.5 - q[1] / q[2] / 2]; }, low = at(f.p[1]), high = at(f.p[1] + 1.4 * big);
      opt.onSpot?.(low[0], low[1], (low[1] - high[1]) * canvas.clientHeight, 0);
      if (g) { const q = (y: number) => { const v = [0, 1, 3].map((r) => vp[r] * g.p[0] + vp[4 + r] * y + vp[8 + r] * g.p[2] + vp[12 + r]); return [v[0] / v[2] / 2 + 0.5, 0.5 - v[1] / v[2] / 2]; }, lo = q(g.p[1]), hi = q(g.p[1] + 1.4 * big); opt.onSpot?.(lo[0], lo[1], (lo[1] - hi[1]) * canvas.clientHeight, 1); }
      return;
    }
    gl!.useProgram(P.fire.p); gl!.bindVertexArray(fire); gl!.uniformMatrix4fv(P.fire.u("vp"), false, vp); gl!.uniform3fv(P.fire.u("eye"), eye);
    // two side tongues behind, the body in front
    for (const who of g ? [g, f] : [f]) for (const [side, k, tallK, back] of [[-1, 0.62, 0.74, 0.16], [1, 0.56, 0.6, 0.2], [0, 1, 1, 0]]) {
      const at = who.p, blue = who === g ? 1 : 0, st = blue ? Math.max(0.55, Math.min(1.5, foe.squash)) : st0, wideS = big / Math.sqrt(st); gl!.uniform1f(P.fire.u("blue"), blue);
      gl!.uniform3f(P.fire.u("at"), at[0] + (rt[0] * side * 0.27 + fw[0] * back) * wideS, at[1] + (side ? 0.1 * big : 0), at[2] + (rt[2] * side * 0.27 + fw[2] * back) * wideS); gl!.uniform3f(P.fire.u("lean"), rt[0] * side * 0.34, 0, rt[2] * side * 0.34);
      gl!.uniform3f(P.fire.u("sq"), wideS * k, big * st * tallK, wideS * k); gl!.uniform1f(P.fire.u("t"), T * (held ? 1.7 : 1) + side * 1.9 + blue * 3.3); gl!.drawElements(gl!.TRIANGLES, body.I.length, gl!.UNSIGNED_SHORT, 0);
    }
    gl!.enable(gl!.BLEND); gl!.depthMask(false); gl!.useProgram(P.dot.p); gl!.bindVertexArray(dots); gl!.uniformMatrix4fv(P.dot.u("vp"), false, vp); gl!.uniform3fv(P.dot.u("at"), f.p); gl!.uniform1f(P.dot.u("t"), T); gl!.uniform1f(P.dot.u("burst"), burst); gl!.uniform1f(P.dot.u("fire"), big); gl!.uniform1f(P.dot.u("px"), h * F * 0.5);
    for (const dust of [1, 0]) { gl!.uniform1f(P.dot.u("dust"), dust); gl!.drawArrays(gl!.POINTS, 0, DOTS); } gl!.depthMask(true); gl!.disable(gl!.BLEND);
  }

  // ---- running: full speed while seen, asleep in a hidden tab; a slow phone gets a smaller picture instead of a slower one
  let id = 0, was = 0, off = false, crawl = 0, asleep = false;
  const loop = (now: number) => {
    if (off) return; id = requestAnimationFrame(loop); const gone = was ? Math.max(1, now - was) : 16; was = now;
    slow = slow * 0.92 + Math.min(gone, 200) * 0.08; if (T > 0.8 && slow > 24 && scale > 0.4) { scale = Math.max(0.4, scale * (slow > 60 ? 0.6 : 0.8)); slow = 16; } else if (slow > 110 && scale <= 0.4 && ++crawl > 8) { calm = true; cancelAnimationFrame(id); scale = Math.min(devicePixelRatio || 1, 1); settle(); if (arrived) { const f = arrived; arrived = null; f(); sx = sxTo; sy = syTo; } still(); return; }
    let left = Math.min(0.1, gone / 1000); while (left > 0) { const s = Math.min(left, 1 / 90); move(s); left -= s; } draw();
  };
  const still = () => { T = Math.max(T, 3); for (let i = 0; i < 160; i++) move(1 / 40); hop.k = 1; draw(true); };
  const settle = () => { const n = queue.length ? queue[queue.length - 1].to : hop.to; queue.length = 0; hop.from = hop.to = hop.last = n; hop.k = 1; for (let i = 0; i <= n; i++) warm[i] = 1; };
  const again = () => { clearTimeout(redraw); redraw = window.setTimeout(() => { if (!off) still(); }, 40); };
  warm[0] = 1; fit();
  if (calm) still(); else if (!opt.manual) id = requestAnimationFrame(loop);
  const seen = () => { cancelAnimationFrame(id); was = 0; if (!document.hidden && !asleep && !off && !calm && !opt.manual) id = requestAnimationFrame(loop); }; document.addEventListener("visibilitychange", seen);
  const size1 = () => { if (calm) again(); }; addEventListener("resize", size1);
  const lost = (e: Event) => { e.preventDefault(); off = true; cancelAnimationFrame(id); }; canvas.addEventListener("webglcontextlost", lost);

  return {
    go(n) { n = Math.max(0, Math.min(STEPS - 1, n)); if (calm) { for (let i = n + 1; i < STEPS; i++) warm[i] = 0; queue.length = 0; hop.to = n; settle(); dawnTo = n * 0.05; opt.onStep?.(n); again(); return; } const now = queue.length ? queue[queue.length - 1].to : hop.to; if (n === now) return; const by = n > now ? 1 : -1; for (let i = now + by; by > 0 ? i <= n : i >= n; i += by) queue.push({ to: i, long: Math.abs(n - now) > 1 ? 0.24 : 0.46 }); dawnTo = n * 0.05; for (let i = n + 1; i < STEPS; i++) warm[i] = 0; },
    fire(s) { sizeTo = mix(0.55, 1.15, Math.max(0, Math.min(1, s))); if (calm) again(); },
    view(name, x, y) { want = { ...VIEWS[name] }; sxTo = x; syTo = y; if (calm) { sx = x; sy = y; again(); } },
    poke() { squashV += 3.2; burst = T; }, shake() { jolt = 1; sizeTo = Math.max(0.42, sizeTo * 0.8); }, hold(on) { held = on; },
    look(x, y) { lookX = x; lookY = y; },
    sleep(on) { if (on !== asleep) { asleep = on; seen(); } },
    race() { foe.on = true; if (calm) { foe.lane = 0.46; again(); } },
    round(mine, theirs) {
      if (mine) { const n = Math.min(STEPS - 1, hop.to + 2); if (calm) { hop.to = n; settle(); } else { hop.from = hop.last; hop.to = n; hop.long = 0.46; hop.k = 0; squashV += 5; warm[n - 1] = 1; } } else jolt = 0.6;
      if (theirs) { foe.from = foe.to; foe.to = Math.min(STEPS - 1, foe.to + 2); warm[foe.to - 1] = 1; if (calm) { foe.k = 1; warm[foe.to] = 1; } else { foe.long = 0.5; foe.k = 0; foe.v += 5; } }
      dawnTo = Math.max(hop.to, foe.to) / 34; if (calm) again(); return new Promise((ok) => setTimeout(ok, calm ? 420 : 640));
    },
    reach(share, seconds = 2.2) {
      const n = Math.round(Math.max(0, Math.min(1, share)) * (STEPS - 1)), from = hop.to, by = n - from; dawnTo = Math.max(0, share * 1.15 - 0.15); sizeTo = mix(0.6, 1.0, share);
      if (calm) { hop.to = n; settle(); dawn = dawnTo; still(); return Promise.resolve(); } if (by <= 0) return Promise.resolve();
      const each = seconds / (by + 2.2); for (let i = from + 1; i <= n; i++) { const k = (i - from) / by; queue.push({ to: i, long: each * (1 + 1.5 * Math.max(0, 1 - k * 6) + 1.5 * Math.max(0, k * 6 - 5)) }); }
      return new Promise((ok) => { arrived = ok; });
    },
    summit(text) {
      tex ??= gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cloth(text)); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      held = false; dawnTo = 1; sizeTo = 1.05;
      if (calm) { dawn = 1; unfurl = unfurlTo = 1; queue.length = 0; hop.to = STEPS - 1; settle(); want = { ...VIEWS.top }; sx = sxTo = 0; sy = syTo = 0.13; still(); return Promise.resolve(); }
      const start = queue.length ? queue[queue.length - 1].to : hop.to, n = STEPS - 1 - start; if (!n) { want = { ...VIEWS.top }; syTo = 0.13; unfurlTo = 1; return Promise.resolve(); } for (let i = start + 1; i < STEPS; i++) { const k = (i - start) / n; queue.push({ to: i, long: 0.078 + 0.16 * Math.max(0, 1 - k * 5) + (i === STEPS - 1 ? 0.34 : 0.10 * Math.max(0, k * 5 - 4)) }); }
      want = { ...VIEWS.run }; sxTo = 0; syTo = 0.12;
      return new Promise((ok) => { arrived = () => { want = { ...VIEWS.top }; syTo = 0.13; unfurlTo = 1; ok(); }; });
    },
    tick(ms) { let left = ms / 1000; while (left > 0) { const s = Math.min(left, 1 / 60); move(s); left -= s; if (left > 0) { const f = fireAt(), g = foe.on ? foeAt() : null, a = angle(g ? (f.s + g.s) / 2 : f.s); orbit = mix(orbit, a + view.a + lx * 0.16, hop.k < 1 || queue.length ? 0.075 : 0.05); height = mix(height, g ? (f.p[1] + g.p[1]) / 2 : f.p[1], 0.085); } } draw(); },
    stop() { off = true; clearTimeout(redraw); cancelAnimationFrame(id); document.removeEventListener("visibilitychange", seen); removeEventListener("resize", size1); canvas.removeEventListener("webglcontextlost", lost); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
