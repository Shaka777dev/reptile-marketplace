/**
 * The living sea behind the Islands scene: a photo of the Andaman, a real wave simulation that the
 * pointer, the boat and arriving guests disturb, and a boat that floats on top of it.
 * The caustic light pattern is adapted from Paper Shaders "Water" (github.com/paper-design/shaders,
 * also on 21st.dev), Apache License 2.0. Changed: drives light and refraction by water depth, in pixels.
 */
export type SeaHandle = { ripple(x: number, y: number, r: number, power: number): void; dip(power: number): void; setFull(full: boolean): void; stop(): void };
type Opts = { canvas: HTMLCanvasElement; hero: HTMLElement; spot: HTMLElement; seats: HTMLElement; sea: string; boat: string; still: boolean; onReady(): void };

/** The boat cut-out's box within the 3:2 photo, and its middle. */
const BOX = [0.175, 0.61458, 0.75, 0.79444] as const;
const MID = [0.47, 0.709] as const;

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const SIM = `#version 300 es
precision highp float;
uniform sampler2D u_prev; uniform vec2 u_size, u_cell; uniform vec4 u_drop[12]; uniform float u_foam[12]; uniform int u_n;
out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy), m = ivec2(u_size) - 1;
  vec4 s = texelFetch(u_prev, c, 0);
  float sum = texelFetch(u_prev, clamp(c+ivec2(1,0),ivec2(0),m),0).r + texelFetch(u_prev, clamp(c-ivec2(1,0),ivec2(0),m),0).r
            + texelFetch(u_prev, clamp(c+ivec2(0,1),ivec2(0),m),0).r + texelFetch(u_prev, clamp(c-ivec2(0,1),ivec2(0),m),0).r;
  float h = (s.r + (s.r - s.g) * .992 + .22 * (sum - 4. * s.r)) * .9972;
  float foam = s.b * .988;
  vec2 p = gl_FragCoord.xy * u_cell;
  for (int i = 0; i < u_n; i++) {
    vec2 d = p - u_drop[i].xy; float g = exp(-dot(d, d) / (u_drop[i].z * u_drop[i].z));
    h += g * u_drop[i].w; foam = min(1.4, foam + g * u_foam[i]);
  }
  o = vec4(clamp(h, -2., 2.), s.r, foam, 1.);
}`;

const DRAW = `#version 300 es
precision highp float;
uniform sampler2D u_sea, u_boat, u_wave;
uniform vec2 u_view, u_plate, u_waveSize; uniform vec4 u_place; // plate left, top ; boat dx, dy
uniform float u_dpr, u_t, u_rot, u_in, u_zoom, u_lift, u_textEnd;
out vec4 o;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return v; }
// Paper Shaders caustic
float caustic(vec2 uv, float t, float scale){
  vec2 n = vec2(.1), N = vec2(.1); mat2 m = mat2(cos(.5), sin(.5), -sin(.5), cos(.5));
  for (int j = 0; j < 6; j++) { uv *= m; n *= m; float f = float(j);
    vec2 q = uv * scale + f + n + (.5 + .5 * f) * (mod(f, 2.) - 1.) * t; n += sin(q); N += cos(q) / scale; scale *= 1.1; }
  return N.x + N.y + 1.;
}
vec2 seaUV(vec2 p){ vec2 u = (p - u_place.xy) / u_plate; if (u.y < 0.) { float k = mod(-u.y, .56); u.y = k < .28 ? k : .56 - k; } u.y = min(u.y, .995); return u; }
vec2 boatUV(vec2 p){ // undo the boat's drift, roll and lift, then map into the cut-out
  vec2 c = u_place.xy + vec2(${MID[0]}, ${MID[1]}) * u_plate; vec2 d = p - c - u_place.zw; float s = sin(-u_rot), k = cos(u_rot);
  d = mat2(k, s, -s, k) * d / u_lift; vec2 u = (d + c - u_place.xy) / u_plate;
  return (u - vec2(${BOX[0]}, ${BOX[1]})) / vec2(${(BOX[2] - BOX[0]).toFixed(5)}, ${(BOX[3] - BOX[1]).toFixed(5)}); }
float inside(vec2 u){ vec2 e = step(vec2(0.), u) * step(u, vec2(1.)); return e.x * e.y; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, u_view.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 pz = (p - u_view * vec2(.45, .7)) / u_zoom + u_view * vec2(.45, .7);
  vec2 wuv = vec2(pz.x / u_view.x, 1. - pz.y / u_view.y), e = 1. / u_waveSize;
  vec4 w = texture(u_wave, wuv);
  vec2 g = vec2(texture(u_wave, wuv + vec2(e.x, 0.)).r - texture(u_wave, wuv - vec2(e.x, 0.)).r, texture(u_wave, wuv - vec2(0., e.y)).r - texture(u_wave, wuv + vec2(0., e.y)).r);
  float rawY = (pz.y - u_place.y) / u_plate.y;
  float shallow = smoothstep(.42, .72, rawY), shore = smoothstep(1.12, .86, rawY);
  // swell bends the view, caustics bend and light the seabed
  vec2 q = pz / clamp(u_plate.x / 62., 15., 28.); float t = u_t;
  float sw = noise(pz / vec2(210., 64.) + vec2(t * .12, t * .34)) - .5, sw2 = noise(pz / vec2(58., 24.) - vec2(t * .2, t * .6)) - .5;
  float c1 = caustic(q + sw * .8, t * .62, 1.5); c1 = c1 * c1;
  float c2 = caustic(q * .62 + 7. - sw, t * .45, 1.7); c2 = c2 * c2;
  float web = min(pow(c1, 1.15) * .8 + .5 * c2, 6.);
  vec2 bend = g * 46. + vec2(sw, sw2) * mix(13., 5., shallow) + vec2(1., -1.) * web * .5 * shallow;
  bend *= .35 + .65 * shore;
  vec3 col = texture(u_sea, seaUV(pz + bend)).rgb;
  // boat shadow on the sand, refracted by the same water
  vec2 sh = boatUV(pz + bend * 1.3 - vec2(.016, .093) * u_plate.x * .72);
  float s = textureLod(u_boat, clamp(sh, 0., 1.), 3.2).a * inside(sh);
  col = mix(col, col * vec3(.16, .60, .64), s * .80);
  col += vec3(1., .98, .86) * web * .021 * (.55 + .9 * noise(pz / 170. + t * .05)) * shallow * shore * (1. - s * .85);
  // light on the surface
  float slope = g.x * .55 + g.y * .85; col += vec3(.80, .97, 1.) * clamp(slope * 1.5, -.16, .42) * (.5 + .5 * shore);
  float gl = noise(pz / vec2(13., 3.6) + vec2(t * .5, -t * 1.1)) * noise(pz / vec2(27., 8.) - vec2(t * .35, t * .7)) * (.72 + .5 * noise(pz / vec2(260., 120.) + t * .1));
  col += vec3(.75, .95, 1.) * smoothstep(.46, .82, gl) * .34 * (1. - shallow) * (.35 + .65 * smoothstep(.1, .9, p.x / u_view.x));
  // slow cloud shadows
  float cloud = smoothstep(.42, .70, fbm(pz / 620. + vec2(-t * .022, t * .009))); col *= 1. - .17 * cloud;
  // foam left by the engine
  float lace = fbm(pz / 13. + g * 5. + vec2(0., t * .25)); col = mix(col, vec3(.96, 1., 1.), smoothstep(.36, .74, w.b * (.42 + lace)) * .88);
  // calm, deeper water behind the words
  col *= mix(1., .80, (1. - smoothstep(u_textEnd - 190., u_textEnd + 40., p.y)) * (1. - smoothstep(.35, .85, p.x / u_view.x)));
  // the boat
  vec2 bu = boatUV(pz); vec4 b = texture(u_boat, clamp(bu, 0., 1.), -1.) * inside(bu);
  vec3 bc = b.rgb * (1. - .10 * cloud) * (1.02 + .06 * sin(t * .9)); bc += vec3(.55, .95, 1.) * web * .010 * smoothstep(.72, 1., bu.y);
  col = mix(col, bc, b.a);
  // small waves washing up the white beach
  float lap = u_view.y - 44. + 15. * sin(t * .55) + 7. * sin(t * .83 + 1.) + (noise(vec2(p.x / 130., t * .16)) - .5) * 40. + (noise(vec2(p.x / 31., t * .3 + 9.)) - .5) * 11.;
  float d = p.y - lap, froth = fbm(vec2(p.x, d) / vec2(17., 10.) + vec2(t * .10, 0.));
  float band = smoothstep(-74., -4., d) * (1. - step(0., d)); col = mix(col, vec3(1.), smoothstep(.60 - .36 * band, .78 - .22 * band, froth * (.45 + .75 * band)) * band);
  float d2 = d + 62. + 16. * sin(t * .55 - 1.1) + (noise(vec2(p.x / 90., 4. + t * .2)) - .5) * 30.; col = mix(col, vec3(1.), smoothstep(9., 0., abs(d2)) * smoothstep(.36, .62, froth) * .75);
  col = mix(col, vec3(1.), smoothstep(-3., 1.5, d));
  col *= mix(.35, 1., u_in);
  o = vec4(col + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

const ease = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function startSea({ canvas, hero, spot, seats, sea, boat, still, onReady }: Opts): Promise<SeaHandle | null> {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const [seaImg, boatImg] = await Promise.all([picture(sea), picture(boat)]);
  const canWave = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));

  const program = (frag: string) => {
    const p = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    const at = new Map<string, WebGLUniformLocation | null>();
    return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)!; } };
  };
  const draw = program(DRAW), sim = program(SIM);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const texture = (img: HTMLImageElement, wrap: number) => {
    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  };
  const seaTex = texture(seaImg, gl.MIRRORED_REPEAT), boatTex = texture(boatImg, gl.CLAMP_TO_EDGE);

  let W = 0, H = 0, dpr = 1, quality = 1, nx = 2, ny = 2, flip = 0, plateW = 0, plateH = 0, left = 0, top = 0, midX = 0, midY = 0, textEnd = 0;
  let waves: { t: WebGLTexture; f: WebGLFramebuffer }[] = [];
  const makeWaves = () => {
    waves.forEach((w) => { gl.deleteTexture(w.t); gl.deleteFramebuffer(w.f); });
    waves = [0, 1].map(() => {
      const t = gl.createTexture()!, f = gl.createFramebuffer()!; gl.bindTexture(gl.TEXTURE_2D, t);
      if (canWave) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, nx, ny, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, nx, ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f };
    });
  };
  const measure = () => {
    const h = hero.getBoundingClientRect(), s = spot.getBoundingClientRect();
    const w2 = Math.round(h.width), h2 = Math.round(h.height), fresh = w2 !== W || Math.abs(h2 - H) > 2; W = w2; H = h2;
    const want = Math.min(window.devicePixelRatio || 1, 2), most = Math.sqrt(1.9e6 / (W * H)); dpr = Math.max(0.5, Math.min(want, most) * quality);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    plateW = (W < 861 ? W * 0.93 : Math.min(W * 0.66, 1080)) / 0.575; plateH = plateW / 1.5;
    midX = s.left - h.left + s.width * (W < 861 ? 0.5 : 0.46); midY = s.top - h.top + s.height * 0.5;
    left = midX - MID[0] * plateW; top = midY - MID[1] * plateH; textEnd = s.top - h.top;
    seats.style.width = `${plateW}px`; seats.style.height = `${plateH}px`;
    if (fresh) { nx = Math.max(64, Math.min(340, Math.round(W / 4))); ny = Math.round((nx * H) / W); makeWaves(); }
  };
  measure();

  type Drop = [number, number, number, number, number];
  const drops: Drop[] = [];
  const ripple = (x: number, y: number, r: number, power: number, foam = 0) => { if (drops.length < 60) drops.push([x, y, r, power, foam]); };

  // Where the boat is: 0 at rest, -1 off to the left, 1 off to the right
  let t = still ? 14 : 0, shift = still ? 0 : -1, full = false, phase: "arrive" | "rest" | "leave" | "away" = still ? "rest" : "arrive", since = 0, dipY = 0, dipV = 0, roll = 0, rollV = 0, boatX = 0, boatY = 0, lastX = 0;
  const go = (p: typeof phase) => { phase = p; since = 0; };

  const step = () => { // 60 a second, whatever the screen does
    t += 1 / 60; since += 1 / 60;
    const far = (W + plateW * 0.5) / 1;
    if (phase === "arrive") { shift = -(1 - ease(since / 3.6)); if (since > 3.6) go("rest"); }
    else if (phase === "rest") { shift = 0; if (full && since > 1.5) go("leave"); }
    else if (phase === "leave") { shift = Math.pow(Math.min(1, since / 3.8), 2.6); if (since > 3.8) go("away"); }
    else { shift = 1; if (since > (full ? 2.4 : 0.1)) { shift = -1; go("arrive"); } }
    dipV += (-dipY * 60 - dipV * 5) / 60; dipY += dipV / 60; rollV += (-roll * 40 - rollV * 3.4) / 60; roll += rollV / 60;
    boatX = shift * far + Math.sin(t * 0.43) * 5; boatY = Math.sin(t * 0.9) * 2.4 + Math.sin(t * 0.37) * 3 + dipY;
    const speed = boatX - lastX; lastX = boatX; const bx = midX + boatX, by = midY + boatY, k = plateW;
    if (Math.abs(speed) > 0.6) { // bow wave, hull and engine
      const v = Math.min(1, Math.abs(speed) / 9), j = () => Math.random() - 0.5;
      ripple(bx + k * 0.20, by - k * 0.012, k * 0.012, 0.16 * v); ripple(bx - k * 0.02, by + k * 0.05, k * 0.014, 0.07 * v); ripple(bx - k * 0.02, by - k * 0.05, k * 0.014, 0.07 * v);
      ripple(bx - k * 0.28 + j() * 8, by + k * 0.013 + j() * k * 0.02, k * 0.013, j() * 0.5 * v, 0.34 * v);
      if (speed > 0 && phase !== "arrive") ripple(bx - k * 0.29 + j() * 14, by + k * 0.013 + j() * k * 0.035, k * 0.016, 0, 0.26 * v);
    } else if (Math.random() < 0.05) { const a = Math.random() * 6.28; ripple(bx + Math.cos(a) * k * 0.15, by + Math.sin(a) * k * 0.052, k * 0.012, 0.05); }
    if (Math.random() < 0.02) ripple(Math.random() * W, Math.random() * H * 0.8, 12, 0.05);
    if (!canWave) { drops.length = 0; return; }
    const d = drops.splice(0, 12), a = new Float32Array(48), f = new Float32Array(12); d.forEach((x, i) => { a.set([x[0], H - x[1], x[2], x[3]], i * 4); f[i] = x[4]; });
    gl.useProgram(sim.p); gl.bindFramebuffer(gl.FRAMEBUFFER, waves[1 - flip].f); gl.viewport(0, 0, nx, ny); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, waves[flip].t);
    gl.uniform1i(sim.u("u_prev"), 0); gl.uniform2f(sim.u("u_size"), nx, ny); gl.uniform2f(sim.u("u_cell"), W / nx, H / ny); gl.uniform4fv(sim.u("u_drop"), a); gl.uniform1fv(sim.u("u_foam"), f); gl.uniform1i(sim.u("u_n"), d.length);
    gl.drawArrays(gl.TRIANGLES, 0, 3); flip = 1 - flip;
  };

  const paint = () => {
    const intro = still ? 1 : ease(t / 2.6), zoom = 1 + 0.16 * (1 - intro), rot = still ? 0 : (Math.sin(t * 0.61) * 0.55 + roll + (phase === "leave" ? Math.min(1, since) * -0.8 : 0)) * 0.01745, lift = 1 + Math.sin(t * 0.9 + 1) * 0.004;
    gl.useProgram(draw.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    [seaTex, boatTex, waves[flip].t].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(draw.u(["u_sea", "u_boat", "u_wave"][i]), i); });
    gl.uniform2f(draw.u("u_view"), W, H); gl.uniform2f(draw.u("u_plate"), plateW, plateH); gl.uniform2f(draw.u("u_waveSize"), nx, ny); gl.uniform4f(draw.u("u_place"), left, top, boatX, boatY);
    for (const [n, v] of [["u_dpr", canvas.width / W], ["u_t", t], ["u_rot", rot], ["u_in", intro], ["u_zoom", zoom], ["u_lift", lift], ["u_textEnd", textEnd]] as const) gl.uniform1f(draw.u(n), v);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const cx = W * 0.45, cy = H * 0.7; // the seats ride on the boat
    seats.style.transformOrigin = `${MID[0] * 100}% ${MID[1] * 100}%`;
    seats.style.transform = `translate(${(midX + boatX - cx) * zoom + cx - MID[0] * plateW}px, ${(midY + boatY - cy) * zoom + cy - MID[1] * plateH}px) rotate(${rot}rad) scale(${zoom * lift})`;
  };

  let raf = 0, last = 0, owed = 0, slow = 0, seen = true, dead = false;
  const frame = (now: number) => {
    raf = 0; if (dead || !seen || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; owed += dt;
    slow = slow * 0.96 + (dt > 0.026 ? 1 : 0) * 0.04; if (slow > 0.6 && quality > 0.65) { quality *= 0.85; slow = 0; measure(); } // ease off on slower phones
    while (owed >= 1 / 60) { step(); owed -= 1 / 60; }
    paint(); raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && !still && !dead) raf = requestAnimationFrame(frame); };
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); eye.observe(hero);
  const size = new ResizeObserver(() => { measure(); if (still) paint(); }); size.observe(hero); size.observe(spot);
  let px = 0, py = 0;
  const move = (e: PointerEvent) => { const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, v = Math.hypot(x - px, y - py); px = x; py = y; if (v > 2 && v < 300) ripple(x, y, 13, Math.min(0.2, v * 0.007)); };
  const tap = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); ripple(e.clientX - r.left, e.clientY - r.top, 20, 0.75); };
  const lost = (e: Event) => { e.preventDefault(); dead = true; canvas.style.display = "none"; hero.classList.remove("sea-on"); };
  if (!still) { hero.addEventListener("pointermove", move, { passive: true }); hero.addEventListener("pointerdown", tap, { passive: true }); }
  document.addEventListener("visibilitychange", wake); canvas.addEventListener("webglcontextlost", lost);
  paint(); onReady(); wake();

  return {
    ripple: (x, y, r, power) => ripple(left + boatX + x * plateW, top + boatY + y * plateH, r * plateW, power),
    dip: (power) => { dipV += 26 * power; rollV += 13 * power * (Math.random() - 0.5); },
    setFull: (f) => { if (f === full) return; full = f; since = phase === "rest" ? 0 : since; if (!f && phase === "away") go("away"); },
    stop: () => { dead = true; cancelAnimationFrame(raf); eye.disconnect(); size.disconnect(); hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerdown", tap); document.removeEventListener("visibilitychange", wake); canvas.removeEventListener("webglcontextlost", lost); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
