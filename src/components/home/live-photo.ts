/**
 * Living photos for every activity except Islands (live-sea.ts). One picture plus a map of what may move:
 * water, falling water and fire, lights, leaves, animals and boats, near ground, and open air.
 */
import { KINDS, type Kind } from "@/config/scenes";

export type PhotoHandle = { pulse(guests: number): void; setFull(full: boolean): void; stop(): void };
/** Where the story sits in each picture: the height shown at the top of the stage. */
export const FOCUS: Record<Kind, number> = { temple: 0.27, elephants: 0.27, market: 0.40, trek: 0.27, show: 0.36, cooking: 0.10, raft: 0.42, zip: 0.16, atv: 0.36, dive: 0.20 };

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = (kind: Kind) => `#version 300 es
precision highp float;
#define S ${KINDS.indexOf(kind)}
uniform sampler2D u_img, u_map; uniform vec2 u_view, u_size, u_at, u_cam; uniform float u_dpr, u_t, u_in, u_text, u_full, u_pulse, u_ride; uniform vec3 u_tint; uniform vec4 u_rip[6];
out vec4 o;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return v; }
vec3 map(vec2 u, float row){ vec2 c = clamp(u, vec2(.004), vec2(.996)); float in_ = step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); return texture(u_map, vec2(c.x, (c.y + row) / 3.)).rgb * in_; }
// soft dots drifting on a grid, in screen pixels
float motes(vec2 p, float cell, vec2 vel, float r, float amount, float seed){
  vec2 q = p / cell - vel * u_t; vec2 id = floor(q), f = fract(q) - .5; float h = hash(id + seed), k = hash(id * 1.7 + seed + 3.);
  if (h > amount) return 0.; vec2 off = (vec2(k, hash(id + seed + 9.)) - .5) * .55 + .12 * vec2(sin(u_t * (1. + k) + h * 40.), cos(u_t * .8 + k * 30.));
  return smoothstep(r * (.5 + k * .8), 0., length(f - off) * cell) * (.45 + .55 * sin(u_t * (1.5 + k * 3.) + k * 50.) * .5 + .28); }
float rays(vec2 p, vec2 from, float wide, float speed){ vec2 d = p - from; float a = atan(d.x, d.y); return smoothstep(.40, .85, noise(vec2(a * wide, u_t * speed)) * .65 + noise(vec2(a * wide * 2.3 + 8., -u_t * speed * 1.4)) * .45); }
vec3 photo(vec2 u){ return texture(u_img, u, -.6).rgb; }
// outside the frame the picture carries on, softly out of focus
vec3 wide(vec2 u, float far){ float l = 4.2 + min(far * 5., 1.8); vec2 e = vec2(.060, .044) * (1. + far * 2.2); vec3 c = vec3(0.); for (int i = 0; i < 14; i++) { float a = float(i) * 2.4; c += textureLod(u_img, u + vec2(cos(a), sin(a)) * e * sqrt((float(i) + .5) / 14.) * 1.25, l).rgb; } return c / 14.; }
void main(){
  float t = u_t; vec2 p = vec2(gl_FragCoord.x, u_view.y * u_dpr - gl_FragCoord.y) / u_dpr;
  vec2 u = (p - u_at) / u_size, asp = vec2(1., u_size.y / u_size.x);
  vec3 b0 = map(u, 1.); u += u_cam * (b0.b - .45) * .020; // near things drift more than far ones
  // touch: rings that bend the picture
  vec2 push = vec2(0.); float ring = 0.; for (int i = 0; i < 6; i++) { vec4 r = u_rip[i]; if (r.w <= 0.) continue; vec2 d = p - r.xy; float l = length(d) + .01, w = l - r.z * 230.; float g = exp(-w * w / 420.) * sin(w * .17) * r.w * exp(-r.z * 1.7); push += d / l * g; ring += g; }
  vec3 A = map(u, 0.), B = map(u, 1.), C = map(u, 2.); vec2 px = 1. / u_size;
  float wet = clamp(A.r + A.g, 0., 1.);
  vec2 bend = push * px * mix(5., 26., wet);
  // leaves in the wind
  float gust = .6 + .8 * noise(vec2(t * .25, u.x * 1.5)); bend += B.r * gust * vec2(sin(t * 1.5 + u.x * 26. + u.y * 17.) + .6 * sin(t * 2.7 + u.y * 44.), .5 * cos(t * 1.8 + u.x * 33.)) * .0032;
  // open water
  vec2 q = u * asp; float n1 = noise(q * vec2(16., 52.) + vec2(t * .5, t * 1.1)) - .5, n2 = noise(q * vec2(34., 100.) - vec2(t * .7, t * 1.5)) - .5;
  bend += A.r * vec2(n1 * .020 + n2 * .010, n1 * .007);
  // animals and boats
#if S == 1
  bend += B.g * vec2(sin(t * .8 + u.x * 3.) * .0035, sin(t * 1.1 + u.x * 5.) * .0028) ; bend.x += B.g * smoothstep(.5, .68, u.y) * sin(t * 1.4 + u.x * 9.) * .004;
#elif S == 2
  bend += B.g * vec2(sin(t * .6) * .003, sin(t * .9 + u.x * 2.5) * .0055 + u_pulse * .006 * sin(t * 9.));
#elif S == 3
  bend += B.g * vec2(0., sin(t * 1.1 + u.x * 4.) * .0036 * sin(clamp(u.x, 0., 1.) * 3.14) * (1. + 3. * u_pulse));
#elif S == 5
  bend += B.g * vec2(sin(t * 2.1 + u.y * 30.), cos(t * 2.6 + u.x * 24.)) * .0011 * (1. + 4. * u_pulse); bend += C.r * (1. - A.b) * vec2(noise(q * 22. - vec2(0., t * 3.2)) - .5, 0.) * .007;
#elif S == 6
  { float one = step(u.x * .25 + .47, u.y); bend += B.g * (vec2(sin(t * 1.5 + one * 2.) * .0055, sin(t * 2.1 + one * 3. + u.x * 7.) * .0085) * (1. + u_pulse + u_full)); }
#elif S == 7
  bend += B.g * vec2(sin(t * .7) * .0012, 0.) * (1. - u.y);
#elif S == 8
  bend += B.g * vec2(0., sin(t * 34.) * .0007 * (1. + 2. * u_pulse + 2. * u_full));
#elif S == 9
  bend += B.g * vec2(.008 * sin(t * .5), sin(u.x * 5.5 + t * 1.5) * .011 * (1.15 - u.x) + sin(t * .6) * .006); bend.y += B.g * smoothstep(.46, .64, u.y) * sin(t * 1.1) * .014;
#endif
  vec2 v = u + bend;
  vec3 col = photo(v);
  // falling water, rapids and flames run along their own direction: two copies, cross-faded
#if S == 3 || S == 6 || S == 1 || S == 5
#if S == 3
  vec2 dir = vec2(-.10 * (u.y - .3), 1.) * .085; float sp = .85;
#elif S == 6
  vec2 dir = vec2(-.24, .5) * .12; float sp = .75;
#elif S == 1
  vec2 dir = vec2((u.x - .5) * .8, -.35 + (u.y - .45) * 2.) * .05; float sp = .9;
#else
  vec2 dir = vec2(.12 * sin(u.y * 20. + t * 4.), -1.) * .075; float sp = 1.5;
#endif
  float f1 = fract(t * sp), f2 = fract(t * sp + .5), m = abs(f1 * 2. - 1.); vec2 wob = (vec2(noise(q * 30. + vec2(0., t * 2.)), noise(q * 30. + 9. - vec2(t, 0.))) - .5) * .018;
  vec3 c1 = photo(v + wob - dir * (f1 - .5) ), c2 = photo(v + wob - dir * (f2 - .5)); vec3 fl = mix(c1, c2, m);
  col = mix(col, fl, A.g * .92);
#if S == 3
  float st = noise(vec2(q.x * 60. + wob.x * 60., q.y * 9. - t * 4.2)); col += vec3(.75, .92, 1.) * A.g * smoothstep(.55, .95, st) * .34;
#elif S == 6
  float fo = fbm(q * vec2(11., 15.) + vec2(t * .45, -t * 1.5)); col += vec3(.9, .97, 1.) * A.g * smoothstep(.50, .78, fo) * .42;
#endif
#endif
  // sparkle and rings on water
  float lum = dot(col, vec3(.3, .6, .1));
  col += A.r * vec3(1., .95, .85) * smoothstep(.62, .95, noise(q * vec2(40., 150.) + vec2(t * .9, -t * 2.2)) * (.6 + .6 * noise(q * 7. + t * .3))) * (.18 + .75 * lum);
  col += ring * (.05 + .16 * wet) * vec3(.9, 1., 1.);

  float alive = u_pulse * .9 + u_full * 1.2;
  // ---- each world's own weather ----
#if S == 0
  float fk = .72 + .28 * noise(vec2(t * 5., 2.) + u * 6.) + .12 * sin(t * 1.3 + u.x * 8.); col += vec3(1., .55, .15) * C.g * ((fk - .55) * .30 + alive * .22) * (1. - .75 * lum); col *= 1. + A.b * ((fk - .85) * .35 + alive * .12);
  col += vec3(1., .72, .25) * B.g * smoothstep(.05, 0., abs(fract(t * .11) * 2.2 - .5 - u.x - u.y * .35)) * .30 * smoothstep(.3, .6, lum) * smoothstep(.95, .6, lum); // gleam across the gold
  for (int i = 0; i < 9; i++) { float fi = float(i), h = hash(vec2(fi, 4.)); if (fi > 3. + 6. * clamp(alive, 0., 1.)) break; float life = fract(t * (.022 + .016 * h) + h * 3.); vec2 at = vec2(.08 + .88 * hash(vec2(fi, 1.)) + .03 * sin(t * .4 + fi), .52 - life * .75); float sz = (.012 + .012 * h); vec2 d = (u - at) * asp / sz; float body = smoothstep(1.05, .80, pow(pow(abs(d.x) * (1. + .20 * d.y), 3.) + pow(abs(d.y) * .76, 3.), .333)); float vis = smoothstep(0., .12, life) * C.r; col = mix(col, mix(vec3(1., .45, .10), vec3(1., .88, .5), smoothstep(-1., 1., d.y)) * (1. + .15 * sin(t * 7. + fi)), body * vis); col += vec3(1., .5, .15) * exp(-dot(d, d) * .16) * .30 * vis; }
  col += vec3(1., .6, .2) * motes(p, 74., vec2(.04, -.22), 2.2, .30, 2.) * .7;
#elif S == 1
  { float dr = motes(p, 34., vec2(.25, -1.7 + u.y), 2.6, .22 + .5 * clamp(alive, 0., 1.), 1.) + motes(p, 21., vec2(-.35, -2.2 + u.y), 1.7, .18 + .5 * clamp(alive, 0., 1.), 6.); float zone = smoothstep(.36, .05, length((u - vec2(.5, .60)) * vec2(1., 1.15))) + alive * .5 * smoothstep(.2, .55, u.y) * smoothstep(.82, .7, u.y); col += vec3(.95, 1., 1.) * dr * zone; }
  col += vec3(1., .95, .65) * rays(u, vec2(.1, -.3), 9., .12) * .20 * C.r; col += vec3(1., .95, .6) * motes(p, 60., vec2(.08, .05), 2., .25, 5.) * C.r * .7;
#elif S == 2
  { float fk = .75 + .25 * noise(vec2(t * 3., floor(u.x * 12.))); col += vec3(1., .66, .25) * C.g * (fk * .34 + alive * .4); float pt = motes(p, 70., vec2(.16, .34), 5.5, .10 + .45 * clamp(alive, 0., 1.), 3.); vec3 pc = mix(vec3(1., .35, .72), vec3(1., .8, .2), step(.5, hash(floor(p / 70. - vec2(.16, .34) * t)))); col = mix(col, pc, pt * .9); }
#elif S == 3
  col += vec3(1., .97, .78) * rays(u, vec2(.82, -.15), 11., .10) * (.30 + .5 * alive) * smoothstep(.75, .1, u.y) * step(0., u.x) ; { float mi = fbm(q * vec2(3.2, 5.) + vec2(t * .10, -t * .05)); col = mix(col, vec3(.86, .95, .97), smoothstep(.40, .85, mi) * .55 * smoothstep(.30, 0., abs(u.y - .57)) * smoothstep(.46, .1, abs(u.x - .56))); } col += vec3(.95, 1., .6) * motes(p, 56., vec2(.07, -.05), 2.2, .30, 5.) * .8;
#elif S == 4
  { vec2 L[4]; L[0] = vec2(.13, .17); L[1] = vec2(.335, .19); L[2] = vec2(.70, .19); L[3] = vec2(.91, .17); float haze = .55 + .7 * fbm(q * 4. + vec2(t * .12, -t * .06)); for (int i = 0; i < 4; i++) { float fi = float(i); vec2 d = (u - L[i]) * asp; float ang = atan(d.x, max(d.y, .001)), aim = ((.5 - L[i].x) * .9) + sin(t * (.55 + .9 * u_full) + fi * 1.9) * (.30 + .18 * u_full); float cone = smoothstep(.15, 0., abs(ang - aim)) * step(0., d.y); vec3 lc = mix(vec3(.72, .84, 1.), i < 2 ? vec3(1., .25, .22) : vec3(.30, .45, 1.), .55 * clamp(alive, 0., 1.)); col += lc * cone * haze * .42 * exp(-length(d) * 1.1) * (1. + alive); col += lc * exp(-dot(d, d) * 900.) * 1.1; vec2 hit = vec2(L[i].x + tan(aim) * .38 / asp.x, .575); vec2 e = (u - hit) * vec2(1., 5.); col += lc * exp(-dot(e, e) * 34.) * .30 * step(.42, u.y); } { vec2 fc = floor(p / 26.); float fh = hash(fc + floor(t * 7.)); vec2 fd = fract(p / 26.) - .5 - (vec2(hash(fc + 3.), hash(fc + 8.)) - .5) * .5; col += vec3(1.) * step(.965, fh) * (exp(-dot(fd, fd) * 420.) * 1.4 + exp(-dot(fd, fd) * 40.) * .28) * u_full * .9 * step(.60, u.y) * step(u.y, .9); } col += vec3(.8, .9, 1.) * motes(p, 40., vec2(.05, .04), 1.6, .35, 5.) * .35 * C.r; }
#elif S == 5
  { float fl0 = .8 + .4 * noise(vec2(t * 7., 1.)); col += vec3(1., .42, .08) * C.g * (.22 * fl0 + .55 * alive); vec2 fp = vec2(q.x * 5., q.y * 4. + t * 2.6); float tongue = fbm(fp + vec2(fbm(fp * .8), 0.)); float zone = smoothstep(.34, .05, abs(u.x - .6)) * smoothstep(.30, .16, u.y); float f = smoothstep(.50 - .16 * alive, .86, tongue + (u.y - .05) * .9 * zone) * zone; col += (vec3(1., .33, .04) * f + vec3(1., .75, .3) * f * f * f) * (.55 + alive); float sm = fbm(vec2(q.x * 4. + sin(t * .4 + u.y * 5.) * .3, q.y * 4. + t * .75)); col = mix(col, vec3(.92, .88, .84), smoothstep(.44, .88, sm) * .50 * smoothstep(.46, .30, u.y) * smoothstep(.36, .05, abs(u.x - .42))); float em = motes(p, 44., vec2(.1 * sin(t * .4), -1.25), 2.2, .26 + .5 * clamp(alive, 0., 1.), 3.); col += vec3(1., .58, .14) * em * 1.5 * smoothstep(.75, .1, u.y); }
#elif S == 6
  { float dr = motes(p, 30., vec2(-.5, -1.5 + u.y * 1.3), 2.4, .20 + .5 * clamp(alive, 0., 1.), 1.) + motes(p, 20., vec2(-.7, -2. + u.y * 1.5), 1.6, .18 + .4 * clamp(alive, 0., 1.), 6.); col += vec3(.95, 1., 1.) * dr * (A.g * .9 + alive * .6 * B.g) * step(.40, u.y); float mi = fbm(q * vec2(3., 6.) + vec2(t * .3, 0.)); col = mix(col, vec3(.93, .97, 1.), smoothstep(.48, .9, mi) * .5 * smoothstep(.12, 0., abs(u.y - .44)) * step(.4, u.x)); }
#elif S == 7
  { float mi = fbm(q * vec2(2.2, 3.6) + vec2(t * .085, -t * .035) + .5 * fbm(q * 4. - t * .05)); col = mix(col, vec3(.93, .95, .95), smoothstep(.36, .80, mi) * .78 * C.r * smoothstep(.02, .25, u.y)); col += vec3(1., .95, .8) * rays(u, vec2(1.02, -.05), 8., .08) * .30 * C.r;
    if (u_ride > 0. && u_ride < 1.) { vec2 a0 = vec2(.425, .270), b1 = vec2(.775, .362); float r = u_ride, far = mix(1., .52, r); vec2 w0 = mix(a0, b1, r) + vec2(0., .010 * sin(r * 3.14)); vec2 d = (u - w0) * asp / (.030 * far); float sw = sin(t * 5.) * .10; d.x += d.y * sw; float rope = smoothstep(.10, .03, abs(d.x)) * step(0., d.y) * step(d.y, 1.1); float head = smoothstep(.36, .28, length(d - vec2(0., 1.35))), tor = smoothstep(.36, .26, length((d - vec2(.05, 2.15)) * vec2(1., .55))), leg = smoothstep(.26, .16, length((d - vec2(.75, 2.75)) * vec2(.42, 1.))); col = mix(col, vec3(.08), rope); col = mix(col, vec3(.08, .12, .2), leg); col = mix(col, vec3(1., .42, .12), tor); col = mix(col, vec3(1., .85, .2), head); } }
#elif S == 8
  { float du = fbm(q * vec2(3., 4.6) + vec2(-t * .22, -t * .06)); float zone = smoothstep(.40, .64, u.y) * smoothstep(1.05, .8, u.y); col = mix(col, vec3(.86, .55, .36), smoothstep(.44 - .14 * clamp(alive, 0., 1.), .90, du) * zone * (.52 + .4 * alive)); vec2 H[6]; H[0] = vec2(.215, .57); H[1] = vec2(.345, .555); H[2] = vec2(.485, .53); H[3] = vec2(.60, .52); H[4] = vec2(.70, .508); H[5] = vec2(.775, .50); for (int i = 0; i < 6; i++) { vec2 d = (u - H[i]) * asp; float l = dot(d, d); col += vec3(1., .94, .72) * (exp(-l * 5200.) * 1.2 + exp(-l * 420.) * .42 + exp(-abs(d.y) * 260. - abs(d.x) * 16.) * .5) * (.35 + .25 * sin(t * 26. + float(i)) * .2 + alive); } col += vec3(1., .93, .65) * rays(u, vec2(.45, -.2), 9., .07) * .16 * step(u.y, .6); col += vec3(1., .75, .5) * motes(p, 46., vec2(-.3, -.1), 2., .35, 5.) * .6; }
#elif S == 9
  col += vec3(.45, .85, 1.) * rays(u, vec2(.62, -.35), 12., .16) * (.34 + .25 * alive) * smoothstep(.95, .05, u.y); { float ca = 1. - abs(noise(q * 13. + vec2(t * .5, t * .3)) + noise(q * 13. - vec2(t * .4, -t * .2) + 5.) - 1.); col += vec3(.55, .95, 1.) * pow(clamp(ca, 0., 1.), 14.) * B.g * .34 * smoothstep(.52, .28, u.y); float k = clamp(alive, 0., 1.); float bu = motes(p, 58., vec2(.05 * sin(t * .3), -.62), 4.2, .16 + .5 * k, 1.) + motes(p, 30., vec2(0., -.95), 2.3, .18 + .5 * k, 7.); col += vec3(.7, .95, 1.) * bu * .85; col += vec3(.6, .9, 1.) * motes(p, 36., vec2(.06, .03), 1.3, .4, 4.) * .35; }
#endif
  // melt into the soft surround
  float side = max(max(-u.x, u.x - 1.), 0.), edge = smoothstep(0., .16, u.x) * smoothstep(1., .84, u.x), up = max(-u.y, 0.);
  if (u_size.x > u_view.x * .97) { edge = 1.; side = 0.; }
  edge *= smoothstep(-.0, .07, u.y) * smoothstep(1., .93, u.y);
  if (edge < 1.) { vec3 ww = wide(vec2(u.x, clamp(u.y, -.6, 1.)), side + up); col = mix(ww * mix(.92, .55, clamp(side * 1.4, 0., 1.)), col, edge); }
  // the words need calm behind them
  float words = 1. - smoothstep(u_text - 40., u_text + 100., p.y), lum2 = dot(col, vec3(.3, .6, .1));
  col = mix(col, mix(vec3(lum2), col, .72) * mix(u_tint * 1.5, vec3(1.), .18) * .62 + u_tint * .10, words * .86);
  float floor_ = smoothstep(u_view.y, u_view.y - 130., p.y); col = mix(u_tint, col, mix(.35, 1., floor_));
  col = mix(u_tint * .25, col, u_in); col += (hash(gl_FragCoord.xy + fract(t) * 61.) - .5) * .030;
  o = vec4(col, 1.);
}`;

const picture = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function startPhoto({ canvas, hero, spot, kind, image, map, tint, bare, still, onReady }: { canvas: HTMLCanvasElement; hero: HTMLElement; spot: HTMLElement; kind: Kind; image: string; map: string; tint: [number, number, number]; bare: boolean; still: boolean; onReady(): void }): Promise<PhotoHandle | null> {
  const [img, mask] = await Promise.all([picture(image), picture(map)]);
  if (!canvas.isConnected) return null;
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" }); if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG(kind)]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(kind + " " + gl.getShaderInfoLog(s)); gl.attachShader(prog, s); }
  gl.bindAttribLocation(prog, 0, "a"); gl.linkProgram(prog); gl.useProgram(prog);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const L = { view: u("u_view"), size: u("u_size"), at: u("u_at"), cam: u("u_cam"), dpr: u("u_dpr"), t: u("u_t"), in: u("u_in"), text: u("u_text"), full: u("u_full"), pulse: u("u_pulse"), ride: u("u_ride"), rip: u("u_rip") };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  [img, mask].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, x); if (!i) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, i ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); const w = i ? gl.CLAMP_TO_EDGE : gl.MIRRORED_REPEAT; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); });
  gl.uniform1i(u("u_img"), 0); gl.uniform1i(u("u_map"), 1); gl.uniform3f(u("u_tint"), ...tint);

  let W = 1, H = 1, quality = 1, pw = 1, ph = 1, left = 0, top = 0, text = 0;
  const measure = () => {
    const h = hero.getBoundingClientRect(), s = spot.getBoundingClientRect(); W = h.width; H = h.height;
    const dpr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1.7e6 / (W * H))) * quality), cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const ratio = img.height / img.width;
    if (bare) { pw = Math.max(W, H / ratio); ph = pw * ratio; left = (W - pw) / 2; top = Math.min(0, (H - ph) * 0.35); text = 60; return; }
    const small = W < 861; pw = small ? W * 1.05 : Math.min(W * 0.72, 1060); ph = pw * ratio; left = small ? -W * 0.025 : W * 0.40 - pw / 2; top = s.top - h.top - FOCUS[kind] * ph + (small ? 8 : 24); text = s.top - h.top + (small ? 0 : 20);
  };
  measure();

  let t = still ? 6 : Math.random() * 20, age = still ? 9 : 0, full = false, fullAt = 0, glow = 0, pulse = 0, ride = 0, cx = 0, cy = 0, tx = 0, ty = 0, px = 0, py = 0, lastRing = 0;
  const rings: [number, number, number, number][] = []; const ringData = new Float32Array(24);
  const ring = (x: number, y: number, power: number) => { rings.unshift([x, y, 0, power]); rings.length = Math.min(6, rings.length); };
  const paint = () => {
    const k = Math.min(1, age / 1.8), ease = 1 - Math.pow(1 - k, 3), zoom = 1 + 0.10 * (1 - ease), w = pw * zoom, h = ph * zoom;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(L.view, W, H); gl.uniform2f(L.size, w, h); gl.uniform2f(L.at, left - (w - pw) / 2, top - (h - ph) * (FOCUS[kind] + 0.2)); gl.uniform2f(L.cam, cx + Math.sin(t * 0.23) * 0.6, cy + Math.sin(t * 0.17) * 0.35);
    gl.uniform1f(L.dpr, canvas.width / W); gl.uniform1f(L.t, t); gl.uniform1f(L.in, ease); gl.uniform1f(L.text, text); gl.uniform1f(L.full, glow); gl.uniform1f(L.pulse, pulse); gl.uniform1f(L.ride, ride);
    ringData.fill(0); rings.forEach((r, i) => ringData.set(r, i * 4)); gl.uniform4fv(L.rip, ringData); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  let raf = 0, last = 0, slow = 0, seen = true, dead = false;
  const frame = (now: number) => {
    raf = 0; if (dead || !seen || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60; last = now; t += dt; age += dt;
    slow = slow * 0.96 + (dt > 0.026 ? 0.04 : 0); if (slow > 0.6 && quality > 0.6) { quality *= 0.85; slow = 0; measure(); }
    pulse *= Math.exp(-dt * 1.5); const want = full ? 0.45 + 0.55 * Math.max(0, 1 - (t - fullAt) / 5) : 0; glow += (want - glow) * Math.min(1, dt * 2.2);
    if (ride > 0) { ride += dt / 3.4; if (ride >= 1) ride = full ? 0.001 : 0; }
    cx += (tx - cx) * dt * 2; cy += (ty - cy) * dt * 2; for (const r of rings) r[2] += dt; while (rings.length && rings[rings.length - 1][2] > 2.4) rings.pop();
    paint(); raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && !still && !dead) raf = requestAnimationFrame(frame); };
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }); eye.observe(hero);
  const size = new ResizeObserver(() => { measure(); if (still) paint(); }); size.observe(hero); size.observe(spot);
  const move = (e: PointerEvent) => { const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; tx = -(x / W - 0.5) * 1.8; ty = -(y / H - 0.5) * 1.2; if (Math.hypot(x - px, y - py) > 46 && t - lastRing > 0.12) { ring(x, y, 0.45); px = x; py = y; lastRing = t; } };
  const tap = (e: PointerEvent) => { const r = hero.getBoundingClientRect(); ring(e.clientX - r.left, e.clientY - r.top, 1.1); };
  const lost = (e: Event) => { e.preventDefault(); dead = true; canvas.style.display = "none"; hero.classList.remove("photo-on"); };
  if (!still) { hero.addEventListener("pointermove", move, { passive: true }); hero.addEventListener("pointerdown", tap, { passive: true }); }
  document.addEventListener("visibilitychange", wake); canvas.addEventListener("webglcontextlost", lost);
  paint(); onReady(); wake();
  return {
    pulse: (n) => { pulse = Math.min(1.3, pulse + 0.55 + n * 0.08); if (!ride) ride = 0.001; ring(left + pw * 0.5, text + (H - text) * 0.35, 0.9); },
    setFull: (f) => { if (f && !full) { fullAt = t; if (!ride) ride = 0.001; } full = f; },
    stop: () => { dead = true; cancelAnimationFrame(raf); eye.disconnect(); size.disconnect(); hero.removeEventListener("pointermove", move); hero.removeEventListener("pointerdown", tap); document.removeEventListener("visibilitychange", wake); canvas.removeEventListener("webglcontextlost", lost); gl.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
