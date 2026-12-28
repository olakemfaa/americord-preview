// The living cells. One cloud of beads, drawn by the graphics chip, that turns from one shape into the next.
const VS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D Pa,Ca,Qa,Pb,Cb,Qb,Lit; uniform float T,time,cold,px,dimple,litOn,pulse,year,push; uniform mat4 V,Pj; uniform mat3 Ra,Rb; uniform vec3 Oa,Ob,mouse; uniform vec2 Sc;
out vec3 col,nrm; out float vz,ao,seed,glow;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
void main(){
  ivec2 id=ivec2(gl_VertexID&255,gl_VertexID>>8); float s=h1(float(gl_VertexID)+1.),s2=h1(float(gl_VertexID)+71.),s3=h1(float(gl_VertexID)+313.); seed=s;
  vec4 pa=texelFetch(Pa,id,0),pb=texelFetch(Pb,id,0),ca=texelFetch(Ca,id,0),cb=texelFetch(Cb,id,0),qa=texelFetch(Qa,id,0),qb=texelFetch(Qb,id,0);
  float t=smoothstep(s*.38,s*.38+.62,T),warm=1.-cold;
  float br=sin(time*1.5)*.5+.5; vec3 A=pa.xyz+qa.xyz*br*.016*warm,B=pb.xyz+qb.xyz*br*.016*warm;
  A=Ra*A*Sc.x+Oa; B=Rb*B*Sc.y+Ob; vec3 na=Ra*qa.xyz,nb=Rb*qb.xyz;
  vec3 p=mix(A,B,t); float mid=sin(t*3.14159); float a=s2*6.283+time*.35+t*4.;
  p+=vec3(cos(a),sin(a*1.3+s*9.),sin(a))*mid*(.16+.5*s3*s3);
  p+=vec3(sin(time*.9+s*40.),cos(time*.8+s2*40.),sin(time*.7+s3*40.))*.0032*warm;
  vec3 d=p-mouse; float r=length(d.xy); float k=push*smoothstep(.62,0.,r); p+=normalize(vec3(d.xy,.35+.6*s3))*k*.34;
  float w=mix(qa.w,qb.w,step(.5,t)); vec3 c=mix(ca.rgb,cb.rgb,t); ao=mix(ca.a,cb.a,t); glow=0.;
  if(w<=1.&&pulse>0.){float f=fract(w-time*.32+s*.03);float b=smoothstep(.16,0.,f)+smoothstep(.93,1.,f); glow=b*pulse; }
  if(year>=0.&&w<=1.){float on=step(w,year+.002); c=mix(mix(c,vec3(.3,.42,.58),.72),mix(vec3(.96,.42,.32),vec3(1.,.82,.66),w),on); glow=max(glow,smoothstep(.02,0.,abs(w-year))*.8); }
  float big=1.; if(litOn>0.&&w>9.){float l=texelFetch(Lit,ivec2(int(w-9.5),0),0).r; c=mix(c,mix(vec3(.38,.5,.62),vec3(.97,.38,.28),l),litOn); big=mix(1.,mix(.62,1.2,l),litOn); glow=l*litOn*.12; }
  vec3 ice=mix(vec3(.62,.83,.92),vec3(.95,.99,1.),fract(s*7.)); float lum=dot(c,vec3(.4,.4,.2)); col=mix(c,mix(ice*(.55+lum*.6),c,.16),cold*.86);
  nrm=normalize(mix(na,nb,t)+1e-4); vec4 e=V*vec4(p,1.); vz=-e.z; gl_Position=Pj*e;
  float sz=mix(pa.w*Sc.x,pb.w*Sc.y,t)*(.86+.3*s3)*big*(1.+glow*.35)*(1.-mid*.12); gl_PointSize=clamp(2.*sz*px/vz,1.5,64.);
}`;
const FS = `#version 300 es
precision highp float; in vec3 col,nrm; in float vz,ao,seed,glow; uniform vec3 fog; uniform float cold,dimple,time,fade,near; out vec4 o;
void main(){ vec2 q=gl_PointCoord*2.-1.; q.y=-q.y; float r=dot(q,q); if(r>1.) discard; vec3 b=vec3(q,sqrt(1.-r));
  if(cold>.02){ float a=atan(b.y,b.x)+seed*6.28,f=floor(a/1.0472)*1.0472+.5236-seed*6.28; vec3 fc=normalize(vec3(cos(f)*.75,sin(f)*.75,.7)); b=normalize(mix(b,r<.16?vec3(0,0,1):fc,cold*.8)); }
  vec3 n=normalize(nrm*.95+b*.8); vec3 L=normalize(vec3(-.45,.75,.6)); float d=max(dot(n,L),0.),w=dot(n,L)*.5+.5; float sp=pow(max(dot(normalize(L+vec3(0,0,1)),normalize(nrm*.35+b)),0.),mix(26.,60.,cold));
  float li=clamp((.3+.4*w+.5*d)*mix(.4,1.,ao),0.,1.25); vec3 c=mix(pow(col,vec3(1.75))*.82,col*1.04,smoothstep(.1,1.,li))*(.62+.42*li)+col*pow(1.-max(n.z,0.),2.5)*.16; c+=sp*mix(.2,.75,cold)*vec3(1.,.98,.96); c=mix(c,vec3(1.,.93,.84),glow*.62);
  c*=mix(1.,.74,smoothstep(.55,1.,r)*(1.-cold*.5)); float tw=step(.985,fract(seed*91.+floor(time*2.+seed*9.)*.137))*cold; c+=tw*.5;
  float f=smoothstep(near-.4,near+3.4,vz); c=mix(c,fog,f*.62); o=vec4(c,1.)*fade; }`;
const FROST = `#version 300 es
precision highp float; uniform vec2 res; uniform float g,time; out vec4 o;
vec2 h2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i).x,h2(i+vec2(1,0)).x,f.x),mix(h2(i+vec2(0,1)).x,h2(i+vec2(1,1)).x,f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
// feathers of ice: each patch has a spine with barbs growing off it
float fern(vec2 p,out float e){ vec2 i=floor(p),f=fract(p); float best=9.;e=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 c=vec2(x,y),h=h2(i+c); vec2 d=c+h-f; float a=h.x*6.283; d=mat2(cos(a),-sin(a),sin(a),cos(a))*d; float l=length(d); if(l<best){ best=l; float bar=abs(fract((abs(d.x)*1.0+d.y)*7.)-.5)*2.; float spine=smoothstep(.035,0.,abs(d.x)); float fine=abs(fract((abs(d.x)-d.y*.6)*19.)-.5)*2.; e=max(spine,max(smoothstep(.62,1.,bar)*(1.-l*.7),smoothstep(.75,1.,fine)*.5)); } } return best; }
void main(){ vec2 u=gl_FragCoord.xy/res; float as=res.x/res.y; vec2 p=vec2(u.x*as,u.y); float ed=min(min(u.x,1.-u.x)*as,min(u.y,1.-u.y));
  float n=fbm(p*3.2)*.62+fbm(p*11.)*.2; float reach=g*.62; float a=reach-ed-n*.42*smoothstep(0.,.25,g)+.05*g; float body=smoothstep(0.,.2,a);
  float e1,e2; fern(p*4.2+fbm(p*3.)*.6,e1); fern(p*9.5+fbm(p*5.)*.5,e2); float ice=max(e1,e2*.75); float front=smoothstep(.0,.03,a)*smoothstep(.12,.03,a);
  float al=body*(.18+.62*ice)+front*(.25+.5*ice); al*=smoothstep(0.,.08,g); al=min(al,.93); vec3 c=mix(vec3(.72,.88,.95),vec3(1.),ice*.8+front*.3); o=vec4(c*al,al); }`;

const M3 = (x, y) => { const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y); return [c, b * d, -a * d, 0, a, b, d, -b * c, a * c]; }; // column order
export function createCells(canvas, frostCanvas, { mobile = false, still = false } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) return null;
  const N = mobile ? 17000 : 36000, H = Math.ceil(N / 256), sh = (g, t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(o)); return o; };
  const link = (g, v, f) => { const p = g.createProgram(); g.attachShader(p, sh(g, g.VERTEX_SHADER, v)); g.attachShader(p, sh(g, g.FRAGMENT_SHADER, f)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return [p, u]; };
  const [prog, U] = link(gl, VS, FS), vao = gl.createVertexArray();
  const tex = (d, w = 256, h = H, f = gl.RGBA32F, a = gl.RGBA, ty = gl.FLOAT) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, a, ty, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const pad = a => { const b = new Float32Array(256 * H * 4); b.set(a); return b; }, litTex = tex(new Uint8Array(80 * 4), 80, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
  // ---- shapes are worked out in the background and kept
  const shapes = {}, wait = {}, worker = new Worker(new URL('./shapes.js', import.meta.url)); let jobs = 0;
  worker.onmessage = ({ data: d }) => { const old = shapes[d.name]; shapes[d.name] = { P: tex(pad(d.P)), C: tex(pad(d.C)), Q: tex(pad(d.Q)), ms: d.ms }; if (old) { if (A.s === old) A.s = shapes[d.name]; if (B.s === old) B.s = shapes[d.name]; for (const k of 'PCQ') gl.deleteTexture(old[k]); } wait[d.name]?.forEach(f => f()); delete wait[d.name]; dirty = true; };
  const load = (name, arg) => new Promise(ok => { if (shapes[name] && !arg) return ok(); const asked = wait[name]; (wait[name] ||= []).push(ok); if (!asked || arg) worker.postMessage({ id: ++jobs, name, N, arg }); });
  // ---- where things stand now, and where they're heading
  const base = { shape: 'logo', x: 0, y: 0, s: 1, rx: 0, ry: 0, spin: 0, sway: .12, cold: 0, pulse: 0, dimple: 0, year: -1, lit: 0 };
  let A = { ...base }, B = { ...base }, T = 1, from = null, dirty = true, W = 1, Ht = 1, dpr = 1, time = 0, last = 0, on = true, mode = 'time', dur = 1.6, fog = [1, 1, 1], fade = 0, frostG = 0, frostTo = 0, cold = 0, coldTo = null; const m = { x: 9, y: 9, tx: 9, ty: 9, k: 0, tk: 0 }, drag = { y: 0, x: 0, vy: 0 }, live = {};
  const size = () => { dpr = Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75); W = innerWidth; Ht = mobile ? (visualViewport ? Math.max(innerHeight, Ht) : innerHeight) : innerHeight; canvas.width = W * dpr; canvas.height = Ht * dpr; dirty = true; }; size(); addEventListener('resize', size);
  const camZ = 6, fov = .62, vh = () => 2 * camZ * Math.tan(fov / 2), place = s => { const h = vh(), w = h * W / Ht; return [s.x * w / 2, s.y * h / 2, 0]; };
  // go to a scene over time, or blend two scenes by hand while scrolling
  const go = async (scene, seconds = 1.7) => { const n = { ...base, ...scene }; go.want = n; await load(n.shape); if (go.want !== n) return; n.s_ = shapes[n.shape]; if (mode === 'time' && T >= 1 && B.shape === n.shape) { from = { ...B }; B = { ...n, s: undefined, k: n.s }; B.s = shapes[n.shape]; B.scale = n.s; ease = 0; easing = from; return; } B0 = B.s; A = now(); B = wrap(n); if (!B0) A = B; T = still || !B0 ? 1 : 0; dur = seconds; mode = 'time'; easing = null; };
  let easing = null, ease = 1, B0; const wrap = n => ({ ...n, scale: n.s, s: shapes[n.shape] }); const now = () => T > .5 ? { ...B } : { ...A };
  const blend = (a, b, t) => { const okA = shapes[a.shape], okB = shapes[b.shape]; if (!okA) load(a.shape); if (!okB) load(b.shape); if (!okA && !okB) return; if (!okA) { a = b; } if (!okB) { b = a; } go.want = null; easing = null; mode = 'hand'; A = wrap({ ...base, ...a }); B = wrap({ ...base, ...b }); T = t; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const draw = ts => { requestAnimationFrame(draw); const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; if (!on || document.hidden || !B.s || !A.s) return; if (still && !dirty) return; dirty = false; if (!still) time += dt;
    if (mode === 'time' && T < 1) T = Math.min(1, T + dt / dur); fade = Math.min(1, fade + dt * 1.6 + (still ? 1 : 0)); if (easing) { ease = Math.min(1, ease + dt / .9 + (still ? 1 : 0)); if (ease >= 1) easing = null; }
    const e = mode === 'time' ? T * T * (3 - 2 * T) : T, q = easing ? 1 - Math.pow(1 - ease, 3) : 1, Bx = easing ? { ...B, x: lerp(easing.x, B.x, q), y: lerp(easing.y, B.y, q), scale: lerp(easing.scale, B.scale, q), rx: lerp(easing.rx, B.rx, q), ry: lerp(easing.ry, B.ry, q) } : B;
    m.x += (m.tx - m.x) * Math.min(1, dt * 9); m.y += (m.ty - m.y) * Math.min(1, dt * 9); m.k += (m.tk - m.k) * Math.min(1, dt * 5); if (!drag.on) { drag.vy *= Math.pow(.05, dt); drag.y += drag.vy * dt; drag.y *= Math.pow(.55, dt); drag.x *= Math.pow(.3, dt); }
    const want = live.cold ?? coldTo ?? lerp(A.cold, B.cold, e); cold += (want - cold) * Math.min(1, dt * 6 + (still ? 1 : 0)); const rot = s => M3(s.rx + drag.x, s.ry + drag.y + Math.sin(time * .35) * s.sway * (1 - cold * .8) + time * s.spin);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.enable(gl.DEPTH_TEST); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(prog); gl.bindVertexArray(vao);
    [[A.s.P, 'Pa'], [A.s.C, 'Ca'], [A.s.Q, 'Qa'], [B.s.P, 'Pb'], [B.s.C, 'Cb'], [B.s.Q, 'Qb'], [litTex, 'Lit']].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U[n], i); });
    const f = 1 / Math.tan(fov / 2), z0 = 1, z1 = 20, set = (n, ...v) => U[n] && gl['uniform' + v.length + 'f'](U[n], ...v); gl.uniformMatrix4fv(U.Pj, false, [f / (W / Ht), 0, 0, 0, 0, f, 0, 0, 0, 0, (z1 + z0) / (z0 - z1), -1, 0, 0, 2 * z1 * z0 / (z0 - z1), 0]); gl.uniformMatrix4fv(U.V, false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -camZ, 1]);
    gl.uniformMatrix3fv(U.Ra, false, rot(A)); gl.uniformMatrix3fv(U.Rb, false, rot(Bx)); set('Oa', ...place(A)); set('Ob', ...place(Bx)); set('Sc', A.scale, Bx.scale); set('T', e); set('time', time); set('cold', cold); set('px', f * canvas.height / 2); set('pulse', lerp(A.pulse, B.pulse, e)); set('litOn', live.lit ?? lerp(A.lit, B.lit, e)); set('year', (e > .5 ? B : A).year >= 0 ? (live.year ?? 0) : -1); set('push', still ? 0 : m.k * (1 - cold * .9)); set('fog', ...fog); set('fade', fade); set('near', camZ);
    const h = vh(); set('mouse', m.x * h * W / Ht / 2, m.y * h / 2, .4); gl.drawArrays(gl.POINTS, 0, N); frost(dt); };
  // ---- frost on the glass
  let fr = null; const frost = dt => { frostG += (frostTo - frostG) * Math.min(1, dt * (frostTo > frostG ? 7 : 2.2)); const show = frostG > .012; frostCanvas.style.display = show ? 'block' : 'none'; if (!show) return; if (!fr) { const g = frostCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!g) return; const [p, u] = link(g, `#version 300 es\nvoid main(){vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(v,0,1);}`, FROST); fr = { g, p, u }; } const { g, p, u } = fr, k = mobile ? 1 : .75, w = Math.round(W * k), hh = Math.round(innerHeight * k); if (frostCanvas.width !== w || frostCanvas.height !== hh) { frostCanvas.width = w; frostCanvas.height = hh; fr.v = -1; } if (Math.abs(frostG - fr.v) < .0015) return; fr.v = frostG; g.viewport(0, 0, w, hh); g.useProgram(p); g.uniform2f(u.res, w, hh); g.uniform1f(u.g, frostG); g.drawArrays(g.TRIANGLES, 0, 3); };
  // ---- touch and pointer
  if (!still) { addEventListener('pointermove', e => { if (drag.on) { const dx = e.clientX - drag.px; drag.y += dx * .008; drag.vy = dx * .3; drag.x = Math.max(-.6, Math.min(.6, drag.x + (e.clientY - drag.py) * .004)); drag.px = e.clientX; drag.py = e.clientY; } m.tx = e.clientX / W * 2 - 1; m.ty = 1 - e.clientY / Ht * 2; if (m.k < .02) { m.x = m.tx; m.y = m.ty; } m.tk = e.pointerType === 'touch' ? .7 : 1; clearTimeout(m.t); m.t = setTimeout(() => m.tk = 0, e.pointerType === 'touch' ? 500 : 1400); }, { passive: true }); addEventListener('pointerup', () => drag.on = false); addEventListener('pointercancel', () => { drag.on = false; m.tk = 0; }); }
  requestAnimationFrame(draw); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); on = false; document.body.classList.add('no3d'); });
  return { load, go, blend, live, grab: e => { if (still || e.pointerType === 'touch') return; drag.on = true; drag.px = e.clientX; drag.py = e.clientY; }, word: bits => load('word', bits), run: v => { on = v; dirty = true; }, fog: c => { fog = c; dirty = true; }, frost: v => frostTo = v, light: list => { const b = new Uint8Array(320); list.forEach(i => b[i * 4] = 255); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, litTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 80, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); dirty = true; }, get cold() { return cold; }, info: () => ({ N, W, Ht, T, mode, on, a: A.shape, b: B.shape, cold: +cold.toFixed(2), frost: +frostG.toFixed(2), time: +time.toFixed(1), ready: Object.keys(shapes), ms: Object.fromEntries(Object.entries(shapes).map(([k, v]) => [k, Math.round(v.ms)])) }) };
}
