/** Depth parallax for the single looping valley video. The video itself is only read. */

const VERTEX = `
attribute vec2 corner;
varying vec2 vUv;
void main() {
  vUv = corner * 0.5 + 0.5;
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D video;
uniform sampler2D depth;
uniform vec2 pointer;
uniform vec2 resolution;
uniform vec2 cover;
void main() {
  vec2 uv = (vUv - 0.5) * cover + 0.5;
  float near = texture2D(depth, uv).r;
  float px = mix(8.0, 46.0, near);
  uv += vec2(-pointer.x * 2.0 * px, -pointer.y * px) / resolution;
  uv = clamp(uv, 0.001, 0.999);
  gl_FragColor = texture2D(video, uv);
}
`;

export interface MoodParallax {
  draw: (pointerX: number, pointerY: number) => void;
  destroy: () => void;
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  return null;
}

function texture(gl: WebGLRenderingContext): WebGLTexture {
  const created = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, created);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return created;
}

/** Returns null when WebGL cannot draw, so the plain video stays visible. */
export function createMoodParallax(
  canvas: HTMLCanvasElement,
  video: HTMLVideoElement,
  depth: HTMLImageElement,
): MoodParallax | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, alpha: false });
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

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const videoTex = texture(gl);
  const depthTex = texture(gl);

  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, depthTex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, depth);
  gl.uniform1i(gl.getUniformLocation(program, 'video'), 0);
  gl.uniform1i(gl.getUniformLocation(program, 'depth'), 1);

  const pointerLoc = gl.getUniformLocation(program, 'pointer');
  const resolutionLoc = gl.getUniformLocation(program, 'resolution');
  const coverLoc = gl.getUniformLocation(program, 'cover');
  let textureReady = false;
  let frameRequest = 0;

  const upload = () => {
    if (video.readyState < 2 || video.videoWidth === 0) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, videoTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
    if (textureReady) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, video);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
      textureReady = true;
    }
  };

  const pump = () => {
    upload();
    frameRequest = video.requestVideoFrameCallback(pump);
  };
  if (typeof video.requestVideoFrameCallback === 'function') {
    frameRequest = video.requestVideoFrameCallback(pump);
  }

  return {
    draw(pointerX, pointerY) {
      if (!textureReady) upload();
      if (!textureReady) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.clientWidth < 2 || canvas.clientHeight < 2) return;
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);

      const canvasAspect = width / height;
      const videoAspect = video.videoWidth / video.videoHeight;
      const coverX = canvasAspect < videoAspect ? canvasAspect / videoAspect : 1;
      const coverY = canvasAspect > videoAspect ? videoAspect / canvasAspect : 1;

      if (typeof video.requestVideoFrameCallback !== 'function') upload();
      gl.uniform2f(pointerLoc, pointerX, pointerY);
      gl.uniform2f(resolutionLoc, width, height);
      gl.uniform2f(coverLoc, coverX, coverY);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    destroy() {
      if (frameRequest) video.cancelVideoFrameCallback(frameRequest);
      gl.deleteTexture(videoTex);
      gl.deleteTexture(depthTex);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    },
  };
}
