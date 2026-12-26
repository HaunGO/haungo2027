import { ARTWORK, FLOW, type EntranceState } from './entrance';
import type { LightState } from './light';
import { SPARKLE } from './sparkles';

const VERTEX = `
attribute vec2 corner;
varying vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const glsl = (value: number) => value.toFixed(4);

/**
 * `flow` red is when the pour reaches a point, travelling through the metal; green is how far
 * that point sits from its stroke's centreline. Together they make a front that runs down the
 * middle of each stroke and swells out to its edges. Every added light decays to zero, so the
 * last frame is the untouched artwork.
 *
 * The pointer's light needs a surface to land on. Strokes are treated as rounded, falling away
 * from their centreline, and the artwork's own brightness stands in for the depth of the carving.
 */
const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D art;
uniform sampler2D flow;
uniform float pour;
uniform float glint;
uniform float glintStrength;
uniform vec2 light;
uniform float lightStrength;
uniform vec4 sparkles[${String(SPARKLE.slots)}];

const vec2 PIXEL = vec2(1.0 / ${glsl(ARTWORK.width)}, 1.0 / ${glsl(ARTWORK.height)});

float carving(vec2 at) {
  return dot(texture2D(art, at).rgb, vec3(0.2126, 0.7152, 0.0722));
}

vec3 surface() {
  vec2 x = vec2(PIXEL.x, 0.0);
  vec2 y = vec2(0.0, PIXEL.y);
  vec2 roundness = vec2(
    texture2D(flow, uv + x * 6.0).g - texture2D(flow, uv - x * 6.0).g,
    texture2D(flow, uv + y * 6.0).g - texture2D(flow, uv - y * 6.0).g
  );
  vec2 relief = vec2(
    carving(uv + x * 2.0) - carving(uv - x * 2.0),
    carving(uv + y * 2.0) - carving(uv - y * 2.0)
  );
  return normalize(vec3(roundness * 1.6 - relief * 1.5, 1.0));
}

// Grains of the metal each tilt their own way, so they wink on and off as the light travels.
float glitter(vec3 halfway) {
  vec2 grain = floor(uv / PIXEL / 3.0);
  vec3 seed = fract(sin(vec3(
    dot(grain, vec2(127.1, 311.7)),
    dot(grain, vec2(269.5, 183.3)),
    dot(grain, vec2(419.2, 371.9))
  )) * 43758.5453);
  vec3 tilt = normalize(vec3((seed.xy - 0.5) * 1.5, 1.0));
  return pow(max(dot(tilt, halfway), 0.0), 420.0) * step(0.5, seed.z);
}

float star(vec2 p) {
  vec2 a = abs(p);
  vec2 d = abs(vec2(p.x + p.y, p.x - p.y)) * 0.7071;
  float rays = exp(-a.y * 38.0 - a.x * 3.6) + exp(-a.x * 38.0 - a.y * 3.6);
  float diagonals = exp(-d.y * 60.0 - d.x * 11.0) + exp(-d.x * 60.0 - d.y * 11.0);
  return rays + diagonals * 0.45 + exp(-dot(p, p) * 110.0) * 2.0 + exp(-dot(p, p) * 9.0) * 0.16;
}

// Each color bends a little differently, so the rays split toward red and blue at their tips.
vec3 refraction() {
  vec3 total = vec3(0.0);
  for (int i = 0; i < ${String(SPARKLE.slots)}; i++) {
    vec4 s = sparkles[i];
    if (s.w <= 0.0) continue;
    vec2 p = (uv - s.xy) * vec2(1.0, ${glsl(ARTWORK.height / ARTWORK.width)}) / s.z;
    if (dot(p, p) > 2.0) continue;
    float turn = 0.2 - 0.3 * s.w;
    p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p / (0.45 + 0.55 * s.w);
    vec3 split = vec3(star(p * 0.82), star(p), star(p * 1.08 - vec2(0.03, 0.0)));
    total += split * vec3(1.0, 0.96, 0.92) * s.w * (1.0 - smoothstep(0.8, 1.4, length(p)));
  }
  vec2 margin = smoothstep(vec2(0.0), vec2(0.02, 0.04), min(uv, 1.0 - uv));
  return total * margin.x * margin.y;
}

vec3 illuminate(vec3 color, float luma) {
  vec3 ray = vec3((light - uv) * vec2(1.0, ${glsl(ARTWORK.height / ARTWORK.width)}), 0.13);
  float reach = exp(-dot(ray.xy, ray.xy) / 0.035);
  vec3 normal = surface();
  vec3 toLight = normalize(ray);
  float facing = max(dot(normal, toLight), 0.0);
  vec3 halfway = normalize(toLight + vec3(0.0, 0.0, 1.0));
  float shine = pow(max(dot(normal, halfway), 0.0), 28.0);
  vec3 lit = color * (0.5 + 1.15 * reach * facing);
  lit += vec3(1.0, 0.95, 0.84) * glitter(halfway) * reach * smoothstep(0.1, 0.4, luma) * 1.5;
  return lit + vec3(1.0, 0.84, 0.52) * shine * reach * smoothstep(0.04, 0.55, luma) * 0.6;
}

void main() {
  vec4 metal = texture2D(art, uv);
  vec2 path = texture2D(flow, uv).rg;
  float luma = dot(metal.rgb, vec3(0.2126, 0.7152, 0.0722));
  float raised = smoothstep(0.03, 0.4, luma);

  float swell = path.g * path.g * (3.0 - 2.0 * path.g);
  float arrival = path.r * (1.0 - ${glsl(FLOW.lead)})
    + swell * ${glsl(FLOW.lead)}
    + (1.0 - raised) * ${glsl(FLOW.relief)};
  float age = pour - arrival;

  float filled = smoothstep(-${glsl(FLOW.feather)}, ${glsl(FLOW.feather)}, age);
  float started = smoothstep(-${glsl(FLOW.feather)}, 0.04, pour);
  float spill = exp(min(age, 0.0) / ${glsl(FLOW.spill)}) * 0.3 * started;
  float heat = exp(-max(age, 0.0) / ${glsl(FLOW.cooling)}) * filled;

  vec3 color = metal.rgb * mix(spill, 1.0, filled);
  vec3 molten = vec3(1.0, 0.66, 0.26) * (0.22 + 1.1 * luma) + vec3(0.5, 0.42, 0.28) * heat * heat;
  color = mix(color, molten * metal.a, heat * 0.85);

  float band = (path.r - glint) / 0.07;
  color += vec3(1.0, 0.86, 0.58) * exp(-band * band) * luma * glintStrength * 0.75;

  if (lightStrength > 0.0) color = mix(color, illuminate(color, luma), lightStrength);

  vec3 flash = refraction();
  float alpha = metal.a * max(filled, spill);
  // Flares spill past the metal, so they bring their own coverage.
  alpha = max(alpha, min(max(flash.r, max(flash.g, flash.b)), 1.0));
  gl_FragColor = vec4(min(min(color, vec3(metal.a)) + flash, vec3(1.0)), alpha);
}`;

export interface FlowRenderer {
  draw: (state: EntranceState & LightState, sparkles: Float32Array) => void;
  destroy: () => void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.error('006 shader:', gl.getShaderInfoLog(shader));
  return null;
}

function upload(gl: WebGLRenderingContext, unit: number, image: HTMLImageElement, art: boolean) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, art);
  // The flow map is data, so the browser must not color-manage it.
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, art ? gl.BROWSER_DEFAULT_WEBGL : gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/** Returns null when WebGL is unavailable, so the stage can show the finished still instead. */
export function createFlowRenderer(
  canvas: HTMLCanvasElement,
  art: HTMLImageElement,
  flow: HTMLImageElement,
): FlowRenderer | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false });
  if (!gl) return null;
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  if (!vertex || !fragment) return null;

  const program = gl.createProgram();
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  upload(gl, 0, art, true);
  upload(gl, 1, flow, false);
  gl.uniform1i(gl.getUniformLocation(program, 'art'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'flow'), 1);
  const pour = gl.getUniformLocation(program, 'pour');
  const glint = gl.getUniformLocation(program, 'glint');
  const glintStrength = gl.getUniformLocation(program, 'glintStrength');
  const light = gl.getUniformLocation(program, 'light');
  const lightStrength = gl.getUniformLocation(program, 'lightStrength');
  const sparkleSlots = gl.getUniformLocation(program, 'sparkles');

  return {
    draw(state, sparkles) {
      gl.uniform4fv(sparkleSlots, sparkles);
      gl.uniform1f(pour, state.pour);
      gl.uniform1f(glint, state.glint);
      gl.uniform1f(glintStrength, state.glintStrength);
      gl.uniform2f(light, state.lightX, state.lightY);
      gl.uniform1f(lightStrength, state.lightStrength);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
