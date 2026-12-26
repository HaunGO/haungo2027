import { FLOW, type EntranceState } from './entrance';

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
 */
const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D art;
uniform sampler2D flow;
uniform float pour;
uniform float glint;
uniform float glintStrength;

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

  gl_FragColor = vec4(min(color, vec3(metal.a)), metal.a * max(filled, spill));
}`;

export interface FlowRenderer {
  draw: (state: EntranceState) => void;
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

  return {
    draw(state) {
      gl.uniform1f(pour, state.pour);
      gl.uniform1f(glint, state.glint);
      gl.uniform1f(glintStrength, state.glintStrength);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
