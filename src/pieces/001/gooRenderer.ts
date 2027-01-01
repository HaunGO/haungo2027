import { CELL, COLUMNS, WORDMARK, MARGIN, ROWS, VERTEX_SIZE, type Goo } from './goo';
import { POINT_SIZE, type Splat } from './splat';

/** Where the wordmark sits on the canvas, in device pixels. */
export interface Placement {
  readonly width: number;
  readonly height: number;
  readonly left: number;
  readonly top: number;
  /** Device pixels per wordmark unit. */
  readonly scale: number;
}

export interface GooRenderer {
  readonly resize: (placement: Placement) => void;
  readonly draw: (goo: Goo, splat: Splat) => void;
  readonly destroy: () => void;
}

/** Texels per wordmark unit in the blurred layers. Their cost stays flat on any screen. */
const SOFT_DETAIL = 0.8;
/** Blur radii in wordmark units: the first rounds corners, the second fuses neighbors. */
const ROUND = 1.7;
const FUSE = 4.6;
/** The second blur while a splat is at its runniest, which makes its outline big and round. */
const FUSE_RUNNY = 12;
/** Width of one of the splat's dots, in wordmark units. */
const DROP_SIZE = 21;

/** Draws the wordmark's ink on the moving grid. Red is thickness, green is softness. */
const INK_VERTEX = `#version 300 es
layout(location = 0) in vec2 inkUv;
layout(location = 1) in vec4 wax;
uniform vec4 view;
out vec2 uv;
out vec2 state;
void main() {
  uv = inkUv;
  state = wax.zw;
  gl_Position = vec4(wax.xy * view.xy + view.zw, 0.0, 1.0);
}`;

const INK_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
in vec2 state;
uniform sampler2D ink;
uniform float settled;
out vec4 color;
void main() {
  color = vec4(texture(ink, uv).r * state.x * settled, state.y, 0.0, 1.0);
}`;

/** Draws the splat's particles as soft dots that add up to one body of goo. */
const DROP_VERTEX = `#version 300 es
layout(location = 0) in vec3 drop;
uniform vec4 view;
uniform float dotSize;
uniform float unsettled;
out float weight;
void main() {
  weight = drop.z * unsettled;
  gl_PointSize = dotSize;
  gl_Position = vec4(drop.xy * view.xy + view.zw, 0.0, 1.0);
}`;

const DROP_FRAGMENT = `#version 300 es
precision highp float;
in float weight;
out vec4 color;
void main() {
  vec2 away = gl_PointCoord * 2.0 - 1.0;
  color = vec4(weight * 0.6 * exp(-4.5 * dot(away, away)), 0.0, 0.0, 0.0);
}`;

const SCREEN_VERTEX = `#version 300 es
layout(location = 0) in vec2 corner;
out vec2 uv;
void main() {
  uv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}`;

const BLUR_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D source;
uniform vec2 direction;
uniform float sigma;
out vec4 color;
void main() {
  vec4 sum = texture(source, uv);
  float total = 1.0;
  for (float i = 1.0; i <= 5.0; i++) {
    float reach = i * sigma * 0.54;
    float weight = exp(-0.5 * reach * reach / (sigma * sigma));
    sum += weight * (texture(source, uv + direction * reach) + texture(source, uv - direction * reach));
    total += 2.0 * weight;
  }
  color = sum / total;
}`;

/**
 * Cold ink is the sharp drawing itself. As it softens, the outline moves to the rounded layer and
 * then to the fused one, and picks up the light of a wet surface.
 */
const SURFACE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D sharp;
uniform sampler2D rounded;
uniform sampler2D fused;
uniform vec2 texel;
uniform float runny;
uniform float relief;
out vec4 color;

const vec3 CREAM = vec3(0.914, 0.898, 0.867);
const vec3 SHADE = vec3(0.835, 0.812, 0.772);

float height(vec2 at, float edge) {
  return smoothstep(edge - 0.1, edge + 0.25, texture(fused, at).r);
}

void main() {
  float cold = texture(sharp, uv).r;
  vec2 far = texture(fused, uv).rg;
  vec2 near = texture(rounded, uv).rg;
  float soft = max(clamp(far.g, 0.0, 1.0), min(1.0, runny * 2.0));

  float field = mix(mix(cold, near.r, min(1.0, soft * 4.0)), far.r, smoothstep(0.25, 1.0, soft));
  // Runny goo swells, so thin strokes stay joined up while the gaps between them open.
  float edge = mix(mix(0.5, 0.4, soft), 0.17, smoothstep(0.0, 0.45, runny));
  float ramp = max(length(vec2(dFdx(field), dFdy(field))), 0.004);
  float cover = clamp((field - edge) / ramp + 0.5, 0.0, 1.0);
  cover = mix(cold, cover, smoothstep(0.0, 0.12, soft));
  if (cover <= 0.0) {
    color = vec4(0.0);
    return;
  }

  // Flat on top and rounded only at the rim, which keeps the shadow and the glint thin and crisp.
  vec2 apart = texel * 2.0;
  float x0 = height(uv - vec2(apart.x, 0.0), edge);
  float x1 = height(uv + vec2(apart.x, 0.0), edge);
  float y0 = height(uv - vec2(0.0, apart.y), edge);
  float y1 = height(uv + vec2(0.0, apart.y), edge);
  vec3 normal = normalize(vec3(vec2(x0 - x1, y0 - y1) * relief, 1.0));
  float light = dot(normal, normalize(vec3(-0.35, 0.75, 0.8)));
  float shadow = 1.0 - smoothstep(0.28, 0.42, light);
  float glint = smoothstep(0.985, 0.995, light);
  vec3 wet = mix(CREAM, SHADE, shadow) + glint * 0.05;
  color = vec4(mix(CREAM, min(wet, vec3(1.0)), soft), 1.0) * cover;
}`;

/** The box around the wax and the splat, with room for the splat's blur. */
function around(wax: Float32Array, splat: Float32Array): Float32Array {
  const room = 18;
  return wax.map((edge, i) =>
    i < 2 ? Math.min(edge, (splat[i] ?? 0) - room) : Math.max(edge, (splat[i] ?? 0) + room),
  );
}

interface Target {
  readonly texture: WebGLTexture;
  readonly buffer: WebGLFramebuffer;
}

function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  if (!gl.isContextLost()) console.error('001 shader:', gl.getProgramInfoLog(program));
  return null;
}

/** Returns null when WebGL 2 is unavailable, so the stage can keep the drawn mark instead. */
export function createGooRenderer(
  canvas: HTMLCanvasElement,
  letters: readonly Path2D[],
  pointCount: number,
): GooRenderer | null {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return null;
  const inkProgram = createProgram(gl, INK_VERTEX, INK_FRAGMENT);
  const dropProgram = createProgram(gl, DROP_VERTEX, DROP_FRAGMENT);
  const blurProgram = createProgram(gl, SCREEN_VERTEX, BLUR_FRAGMENT);
  const surfaceProgram = createProgram(gl, SCREEN_VERTEX, SURFACE_FRAGMENT);
  // Opaque black, so the red channel holds the letters' antialiased coverage.
  const maskContext = document.createElement('canvas').getContext('2d', { alpha: false });
  if (!inkProgram || !dropProgram || !blurProgram || !surfaceProgram || !maskContext) return null;

  const viewUniform = gl.getUniformLocation(inkProgram, 'view');
  const inkSettled = gl.getUniformLocation(inkProgram, 'settled');
  const dropView = gl.getUniformLocation(dropProgram, 'view');
  const dropSize = gl.getUniformLocation(dropProgram, 'dotSize');
  const dropUnsettled = gl.getUniformLocation(dropProgram, 'unsettled');
  const directionUniform = gl.getUniformLocation(blurProgram, 'direction');
  const sigmaUniform = gl.getUniformLocation(blurProgram, 'sigma');
  const texelUniform = gl.getUniformLocation(surfaceProgram, 'texel');
  const surfaceRunny = gl.getUniformLocation(surfaceProgram, 'runny');
  const surfaceRelief = gl.getUniformLocation(surfaceProgram, 'relief');
  gl.useProgram(surfaceProgram);
  gl.uniform1i(gl.getUniformLocation(surfaceProgram, 'sharp'), 0);
  gl.uniform1i(gl.getUniformLocation(surfaceProgram, 'rounded'), 1);
  gl.uniform1i(gl.getUniformLocation(surfaceProgram, 'fused'), 2);

  const inkUv = gl.createBuffer();
  const wax = gl.createBuffer();
  const mesh = gl.createVertexArray();
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ARRAY_BUFFER, inkUv);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, wax);
  gl.bufferData(gl.ARRAY_BUFFER, COLUMNS * ROWS * VERTEX_SIZE * 4, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, VERTEX_SIZE, gl.FLOAT, false, 0, 0);
  const triangles: number[] = [];
  for (let row = 0; row < ROWS - 1; row++) {
    for (let column = 0; column < COLUMNS - 1; column++) {
      const i = row * COLUMNS + column;
      triangles.push(i, i + 1, i + COLUMNS, i + 1, i + COLUMNS + 1, i + COLUMNS);
    }
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);

  const drops = gl.createBuffer();
  const dropArray = gl.createVertexArray();
  gl.bindVertexArray(dropArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, drops);
  gl.bufferData(gl.ARRAY_BUFFER, pointCount * POINT_SIZE * 4, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, POINT_SIZE, gl.FLOAT, false, 0, 0);

  const screen = gl.createVertexArray();
  gl.bindVertexArray(screen);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const createTexture = (minify: number) => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minify);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  const createTarget = (): Target => {
    const target = { texture: createTexture(gl.LINEAR), buffer: gl.createFramebuffer() };
    gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0);
    return target;
  };
  const ink = createTexture(gl.LINEAR_MIPMAP_LINEAR);
  const sharp = createTarget();
  const scratch = createTarget();
  const rounded = createTarget();
  const fused = createTarget();

  let placement: Placement = { width: 1, height: 1, left: 0, top: 0, scale: 1 };
  let softWidth = 1;
  let softHeight = 1;

  /** Redraw the letters so that, at rest, one texel lands on exactly one device pixel. */
  const drawInk = () => {
    const { left, top, scale } = placement;
    const x = Math.floor(left - MARGIN * scale);
    const y = Math.floor(top - MARGIN * scale);
    const mask = maskContext.canvas;
    mask.width = Math.ceil((WORDMARK.width + MARGIN * 2) * scale) + 2;
    mask.height = Math.ceil((WORDMARK.height + MARGIN * 2) * scale) + 2;
    maskContext.fillStyle = '#fff';
    maskContext.setTransform(scale, 0, 0, scale, left - x, top - y);
    for (const letter of letters) maskContext.fill(letter);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, ink);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mask);
    gl.generateMipmap(gl.TEXTURE_2D);

    const uvs = new Float32Array(COLUMNS * ROWS * 2);
    for (let i = 0; i < COLUMNS * ROWS; i++) {
      const homeX = (i % COLUMNS) * CELL - MARGIN;
      const homeY = Math.floor(i / COLUMNS) * CELL - MARGIN;
      uvs[i * 2] = (left + homeX * scale - x) / mask.width;
      uvs[i * 2 + 1] = (top + homeY * scale - y) / mask.height;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, inkUv);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
  };

  /** Aim at a target and limit the work to the pixels the wax can reach. */
  const aim = (target: Target | null, width: number, height: number, bounds: Float32Array) => {
    const [minX = 0, minY = 0, maxX = 0, maxY = 0] = bounds;
    const perPixel = width / placement.width;
    const { left, top, scale } = placement;
    const x = Math.floor((left + minX * scale) * perPixel) - 2;
    const right = Math.ceil((left + maxX * scale) * perPixel) + 2;
    const y = Math.floor((top + minY * scale) * perPixel) - 2;
    const bottom = Math.ceil((top + maxY * scale) * perPixel) + 2;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target?.buffer ?? null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x, height - bottom, right - x, bottom - y);
  };

  const drawMesh = (
    target: Target,
    width: number,
    height: number,
    bounds: Float32Array,
    visible: boolean,
  ) => {
    aim(target, width, height, bounds);
    if (visible) gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
  };

  const blur = (
    from: Target,
    to: Target,
    x: number,
    y: number,
    sigma: number,
    bounds: Float32Array,
  ) => {
    aim(to, softWidth, softHeight, bounds);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform2f(directionUniform, x / softWidth, y / softHeight);
    gl.uniform1f(sigmaUniform, sigma * SOFT_DETAIL);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  return {
    resize(next) {
      if (
        next.width === placement.width &&
        next.height === placement.height &&
        next.left === placement.left &&
        next.top === placement.top &&
        next.scale === placement.scale
      ) {
        return;
      }
      placement = next;
      canvas.width = next.width;
      canvas.height = next.height;
      softWidth = Math.max(1, Math.round((next.width / next.scale) * SOFT_DETAIL));
      softHeight = Math.max(1, Math.round((next.height / next.scale) * SOFT_DETAIL));
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sharp.texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        next.width,
        next.height,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      for (const target of [scratch, rounded, fused]) {
        gl.bindTexture(gl.TEXTURE_2D, target.texture);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA16F,
          softWidth,
          softHeight,
          0,
          gl.RGBA,
          gl.HALF_FLOAT,
          null,
        );
      }
      drawInk();
    },
    draw(goo, splat) {
      if (gl.isContextLost()) return;
      const { width, height, left, top, scale } = placement;
      const settled = splat.settled();
      const runny = splat.runny();
      const fuse = FUSE + (FUSE_RUNNY - FUSE) * runny;
      const bounds = settled === 1 ? goo.bounds : around(goo.bounds, splat.bounds);
      const view = [
        (2 * scale) / width,
        (-2 * scale) / height,
        (2 * left) / width - 1,
        1 - (2 * top) / height,
      ] as const;
      gl.activeTexture(gl.TEXTURE0);

      gl.useProgram(inkProgram);
      gl.bindVertexArray(mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, wax);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, goo.vertices);
      gl.bindTexture(gl.TEXTURE_2D, ink);
      gl.uniform1f(inkSettled, settled);
      gl.uniform4f(viewUniform, ...view);
      // Folded wax piles up, so the front of a push grows a fat lip.
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      // Until the wax starts to take over, its layers only need clearing.
      drawMesh(sharp, width, height, bounds, settled > 0);
      drawMesh(rounded, softWidth, softHeight, bounds, settled > 0);
      if (settled < 1) {
        gl.useProgram(dropProgram);
        gl.bindVertexArray(dropArray);
        gl.bindBuffer(gl.ARRAY_BUFFER, drops);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, splat.points);
        gl.uniform4f(dropView, ...view);
        gl.uniform1f(dropSize, DROP_SIZE * SOFT_DETAIL);
        gl.uniform1f(dropUnsettled, 1 - settled);
        gl.drawArrays(gl.POINTS, 0, pointCount);
      }
      gl.disable(gl.BLEND);

      gl.useProgram(blurProgram);
      gl.bindVertexArray(screen);
      blur(rounded, scratch, 1, 0, ROUND, bounds);
      blur(scratch, rounded, 0, 1, ROUND, bounds);
      blur(rounded, scratch, 1, 0, fuse, bounds);
      blur(scratch, fused, 0, 1, fuse, bounds);

      gl.useProgram(surfaceProgram);
      aim(null, width, height, bounds);
      gl.bindTexture(gl.TEXTURE_2D, sharp.texture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, rounded.texture);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, fused.texture);
      gl.uniform2f(texelUniform, 1 / softWidth, 1 / softHeight);
      gl.uniform1f(surfaceRunny, runny);
      gl.uniform1f(surfaceRelief, (2 * fuse) / FUSE);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
