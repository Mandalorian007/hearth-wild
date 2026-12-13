// WGSL of the Stage's materials (appended after the engine's material prelude).

/** `params.w` of an atlas sprite: what of the frame is drawn. */
export const SPRITE_PAINT = 0;
/** Only the frame's frost (a Hollow's lit ring and eyes), for the unlit layer. */
export const SPRITE_FROST = 1;
/** Only the inside edge of the frame's silhouette, in the tint colour. */
export const SPRITE_RIM = 2;

/**
 * Atlas sprite: page in params.x, flash in params.y, grey in params.z, mode in params.w.
 *
 * Mode 1 keeps only the texels painted frost (bright, green over red, not blue-led), so the same
 * frame drawn again over the light map is a Hollow's lit ring and eyes and nothing else. Mode 2
 * keeps a band just inside the silhouette (alpha here, none a few texels out) and paints it the
 * tint colour: an outline that can be drawn over whatever stands in front.
 */
export function spriteWgsl(pages: number): string {
  let decl = '';
  let pick = '';
  for (let i = 0; i < pages; i++) {
    decl += `@group(1) @binding(${2 + i}) var page${i}: texture_2d<f32>;\n`;
    pick += `  ${i ? 'else ' : ''}if (pg == ${i}) { c = textureSampleLevel(page${i}, pageSampler, uv, 0.0); px = vec2f(textureDimensions(page${i})); }\n`;
  }
  return /* wgsl */ `
@group(1) @binding(1) var pageSampler: sampler;
${decl}
struct Texel { c: vec4f, px: vec2f };
fn texel(pg: i32, uv: vec2f) -> Texel {
  var c = vec4f(0.0);
  var px = vec2f(1.0);
${pick}
  return Texel(c, px);
}
@fragment fn fs_main(in: VSOut) -> FragOut {
  let pg = i32(in.params.x + 0.5);
  let mode = i32(in.params.w + 0.5);
  let t = texel(pg, in.uv);
  let c = t.c;
  var o: FragOut;
  if (mode == ${SPRITE_FROST}) {
    let s = pow(c.rgb, vec3f(1.0 / 2.2));
    let key = smoothstep(0.015, 0.06, s.g - max(s.r, s.b * 0.9)) * smoothstep(0.25, 0.45, s.g);
    let col = vec4f(c.rgb * in.color.rgb, c.a * key * in.color.a);
    o.color = col;
    o.emissive = vec4f(col.rgb * in.emissive, col.a);
    return o;
  }
  if (mode == ${SPRITE_RIM}) {
    var far = 1.0;
    for (var i = 0; i < 8; i++) {
      let a = f32(i) * 0.7853982;
      let d = vec2f(cos(a), sin(a)) / t.px;
      far = min(far, texel(pg, in.uv + d * 1.5).c.a);
      far = min(far, texel(pg, in.uv + d * 3.0).c.a);
    }
    let col = vec4f(in.color.rgb, c.a * (1.0 - smoothstep(0.1, 0.6, far)) * in.color.a);
    o.color = col;
    o.emissive = vec4f(col.rgb * in.emissive, col.a);
    return o;
  }
  let l = dot(c.rgb, vec3f(0.3, 0.55, 0.15));
  var rgb = mix(c.rgb, vec3f(l), in.params.z);
  rgb = mix(rgb, vec3f(1.0, 0.94, 0.8), in.params.y);
  let col = vec4f(rgb * in.color.rgb, c.a * in.color.a);
  o.color = col;
  o.emissive = vec4f(col.rgb * in.emissive, col.a);
  return o;
}
`;
}

/**
 * Procedural ground marks. uv.x = kind, uv.y = arc fraction, params = per-kind:
 * 0 disc      params.x = softness (0 hard, 1 soft to the centre)
 * 1 ring      params = line width, dash, gap, dash offset (px); ink under-stroke
 * 2 circle    telegraph; params.z = progress
 * 3 cone      telegraph; params.x = half angle, params.y = direction, params.z = progress
 * 4 capsule   telegraph; params.z = progress
 * 5 vignette  params.x = inner radius, params.y = outer radius (px)
 * 6 rect      params.x = feather (px, inward), params.y = corner radius (px)
 */
export const DECAL_WGSL = /* wgsl */ `
const INK_C = vec3f(0.0232, 0.0152, 0.0296);
const TAU_C = 6.2831853;
fn tele(d: f32, inside_prog: f32) -> f32 {
  let aa = 1.5;
  let inside = 1.0 - smoothstep(-aa, aa, d);
  let edge = 1.0 - smoothstep(2.0, 4.0, abs(d + 3.0));
  return clamp(inside * (0.16 + 0.3 * inside_prog) + edge * 0.8, 0.0, 1.0);
}
@fragment fn fs_main(in: VSOut) -> FragOut {
  let kind = i32(in.uv.x + 0.5);
  let p = (in.local - vec2f(0.5)) * in.size;
  let half = in.size * 0.5;
  var rgb = in.color.rgb;
  var a = 0.0;
  if (kind == 0) {
    let q = length(p / half);
    let soft = clamp(in.params.x, 1.5 / max(min(half.x, half.y), 1.5), 1.0);
    a = 1.0 - smoothstep(1.0 - soft, 1.0, q);
  } else if (kind == 1) {
    let lw = in.params.x;
    let pad = lw * 0.5 + 5.0;
    let r = max(half - vec2f(pad), vec2f(1.0));
    let pn = p / r;
    let q = length(pn);
    let g = length(pn / r);
    let d = abs((q - 1.0) * q / max(g, 1e-5));
    var ang = atan2(pn.y, pn.x);
    if (ang < 0.0) { ang += TAU_C; }
    // Distance along the stroke to the nearest dash (0 inside one), so caps come out round.
    var along = 0.0;
    let period = in.params.y + in.params.z;
    if (in.params.y > 0.0 && period > 0.0) {
      // Arc length from angle 0 by midpoint steps: dashes keep their length round the ellipse.
      var s = 0.0;
      let dt = ang / 16.0;
      for (var i = 0; i < 16; i++) {
        let th = (f32(i) + 0.5) * dt;
        s += length(vec2f(r.x * sin(th), r.y * cos(th))) * dt;
      }
      s += in.params.w;
      let m = s - floor(s / period) * period;
      along = max(0.0, min(m - in.params.y, period - m));
    }
    let arc = fract((ang + TAU_C * 0.25) / TAU_C);
    let on = step(arc, in.uv.y);
    let dd = length(vec2f(d, along));
    let main = (1.0 - smoothstep(lw * 0.5 - 0.75, lw * 0.5 + 0.75, dd)) * on;
    let ink = (1.0 - smoothstep(lw * 0.5 + 3.1, lw * 0.5 + 4.6, dd)) * on * 0.6;
    rgb = mix(INK_C, in.color.rgb, main / max(max(main, ink), 1e-4));
    a = max(main, ink);
  } else if (kind == 2) {
    let pn = p / half;
    let q = length(pn);
    let d = (q - 1.0) * min(half.x, half.y);
    a = tele(d, step(q, in.params.z));
  } else if (kind == 3) {
    let pn = p / half;
    let q = length(pn);
    var da = atan2(pn.y, pn.x) - in.params.y;
    da = abs(da - TAU_C * floor(da / TAU_C + 0.5));
    let m = min(half.x, half.y);
    let d = max((q - 1.0) * m, (da - in.params.x) * q * m);
    a = tele(d, step(q, in.params.z));
  } else if (kind == 4) {
    let hx = max(half.x - half.y, 0.0);
    let dx = abs(p.x) - hx;
    let d = length(vec2f(max(dx, 0.0), p.y)) - half.y;
    a = tele(d, step(in.local.x, in.params.z));
  } else if (kind == 6) {
    let r = min(in.params.y, min(half.x, half.y));
    let q = abs(p) - (half - vec2f(r));
    let d = length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
    a = 1.0 - smoothstep(-max(in.params.x, 1.0), 0.0, d);
  } else {
    let r = length(p);
    a = clamp((r - in.params.x) / max(in.params.y - in.params.x, 1.0), 0.0, 1.0);
  }
  let col = vec4f(rgb, a * in.color.a);
  var o: FragOut;
  o.color = col;
  o.emissive = vec4f(col.rgb * in.emissive, col.a);
  return o;
}
`;

export const MAX_LIGHTS = 32;
/** Floats of the light-map uniform block: 3 ambients, view, then MAX_LIGHTS × (pos, colour). */
export const LIGHT_BLOCK_FLOATS = 16 + MAX_LIGHTS * 8;

/**
 * The light map, as one multiply quad over the view: a vertical ambient gradient plus additive
 * radial lights (the artifact's stops: 0 → a, .45 → .45a, 1 → 0), clamped like the 8-bit canvas
 * it was (then pulled toward the lights' own hue where they are strong), composited in sRGB space (multiplying by L in sRGB = by L^2.2 in linear). Round
 * lights also lift what they touch, standing in for the artifact's 'lighter' glow pass.
 */
export const LIGHTMAP_WGSL = /* wgsl */ `
struct StageLight { pos: vec4f, col: vec4f };
struct LightBlock {
  amb0: vec4f,
  amb1: vec4f,
  amb2: vec4f,
  view: vec4f,
  lights: array<StageLight, ${MAX_LIGHTS}>,
};
@group(1) @binding(0) var<uniform> lm: LightBlock;
fn stops(q: f32) -> f32 {
  if (q >= 1.0) { return 0.0; }
  if (q < 0.45) { return mix(1.0, 0.45, q / 0.45); }
  return mix(0.45, 0.0, (q - 0.45) / 0.55);
}
@fragment fn fs_main(in: VSOut) -> FragOut {
  let v = clamp((in.world.y - lm.view.x) / lm.view.y, 0.0, 1.0);
  var L = mix(lm.amb1.rgb, lm.amb2.rgb, clamp((v - 0.28) / 0.72, 0.0, 1.0));
  if (v < 0.28) { L = mix(lm.amb0.rgb, lm.amb1.rgb, v / 0.28); }
  var glow = vec3f(0.0);
  var sum = vec3f(0.0);
  let n = i32(lm.view.z + 0.5);
  for (var i = 0; i < n; i++) {
    let l = lm.lights[i];
    let d = (in.world - l.pos.xy) * vec2f(1.0, 1.0 / l.pos.w);
    let q = length(d) / l.pos.z;
    sum += l.col.rgb * (l.col.a * stops(q));
    if (l.pos.w > 0.999) {
      glow += l.col.rgb * (l.col.a * 0.3 * stops(q * 2.0));
    }
  }
  // How cold the ambient is here (blight, night): 0 under a warm or neutral sky.
  let chill = clamp((L.b - L.r) * 5.0, 0.0, 1.0);
  L = clamp(L + sum, vec3f(0.0), vec3f(1.0));
  // Where lights are strong, lean to their own hue: a warm light stays gold over a cold
  // ambient (and frost stays frost) instead of clipping to white as the 8-bit sum would.
  let peak = max(sum.r, max(sum.g, sum.b));
  if (peak > 0.001) {
    // Under a cold ambient the hue is deepened and leant to harder: on blue-grey blight
    // ground a lantern must read gold, not cream.
    let pure = pow(sum / peak, vec3f(1.0 + 1.6 * chill));
    let hue = pure * max(L.r, max(L.g, L.b));
    L = mix(L, hue, (0.6 + 0.35 * chill) * clamp(peak, 0.0, 1.0));
  }
  let m = pow(L, vec3f(2.2)) * (vec3f(1.0) + lm.view.w * glow);
  var o: FragOut;
  o.color = vec4f(m, 1.0);
  o.emissive = vec4f(1.0);
  return o;
}
`;

/** Additive radial glow with the light stops; tint rgb × alpha at the centre. */
export const GLOW_WGSL = /* wgsl */ `
@fragment fn fs_main(in: VSOut) -> FragOut {
  let q = length((in.local - vec2f(0.5)) * 2.0);
  var f = 0.0;
  if (q < 0.45) { f = mix(1.0, 0.45, q / 0.45); }
  else if (q < 1.0) { f = mix(0.45, 0.0, (q - 0.45) / 0.55); }
  var o: FragOut;
  o.color = vec4f(in.color.rgb, in.color.a * f);
  o.emissive = vec4f(in.color.rgb * in.emissive, in.color.a * f);
  return o;
}
`;

/** Paper grain as a multiply quad: params.x = strength. */
export const GRAIN_WGSL = /* wgsl */ `
@group(1) @binding(1) var grainSampler: sampler;
@group(1) @binding(2) var grainTex: texture_2d<f32>;
@fragment fn fs_main(in: VSOut) -> FragOut {
  let g = textureSampleLevel(grainTex, grainSampler, in.uv, 0.0).rgb;
  let m = pow(vec3f(1.0) + in.params.x * (2.0 * g - vec3f(1.0)), vec3f(2.2));
  var o: FragOut;
  o.color = vec4f(m, 1.0);
  o.emissive = vec4f(1.0);
  return o;
}
`;
