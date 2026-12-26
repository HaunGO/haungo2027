/**
 * Pluggable light source for Spark.
 * A real <video> (bundled in src/assets or dropped onto the page) feeds colour and brightness
 * into the sparks; with no video, a procedural warm home-video light-field stands in.
 */

export type SourceKind = 'video' | 'procedural';

export interface SourceSample {
  r: number;
  g: number;
  b: number;
  /** 0..1 perceived luminance. */
  lum: number;
  /** 0..1 frame-to-frame change at this spot. */
  motion: number;
}

export interface SparkSource {
  readonly kind: SourceKind;
  /** Low-resolution offscreen canvas holding the current source frame. */
  readonly canvas: HTMLCanvasElement;
  /** Advance the source to `time` seconds and refresh the sampled pixels. */
  update(time: number): void;
  /** Sample at normalized stage coordinates (0..1, 0..1). */
  sample(u: number, v: number): SourceSample;
  /** Draw the source as a subtle atmospheric backdrop. */
  drawBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number, alpha: number): void;
  destroy(): void;
  /** Current playback time in seconds, for video sources. */
  currentTime?(): number;
  /** Play from the start again, for video sources. */
  restart?(): void;
  /** Duration in seconds, for video sources. */
  duration?(): number;
}

export const SOURCE_WIDTH = 160;
export const SOURCE_HEIGHT = 90;

/**
 * Tuning for the bundled fire-pit clip. Times are seconds in the original 42 s source.
 * Playback starts at VIDEO_TRIM_START and stops (no loop) at VIDEO_TRIM_END, then fades to black.
 */
export const VIDEO_TRIM_START = 8;
export const VIDEO_TRIM_END = 35.5;
/** Seconds the video takes to fade out to black after VIDEO_TRIM_END. */
export const VIDEO_FADE_SECONDS = 1.8;
/**
 * Desktop (wide-screen) zoom/crop of the vertical clip. 1 = full frame height.
 * FOCUS_X / FOCUS_Y pick which point of the source (0..1) stays centred, so the
 * crop favours the fire pit and the spark geyser over empty sky.
 */
export const DESKTOP_VIDEO_ZOOM = 1.3;
export const DESKTOP_VIDEO_FOCUS_X = 0.52;
export const DESKTOP_VIDEO_FOCUS_Y = 0.52;

/** The part of the original 720x1280 frame a clip shows, and the original second it starts on. */
export interface Clip {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly start: number;
}
/** A whole video, such as one dropped onto the page. */
export const FULL_CLIP: Clip = { x: 0, y: 0, width: 720, height: 1280, start: 0 };
/** Desktop: the whole frame, compressed to SDR and trimmed to the played part. */
export const DESKTOP_CLIP: Clip = { ...FULL_CLIP, start: VIDEO_TRIM_START };
/** Phones: a small SDR clip, already trimmed to the played part and cropped to the barrel. */
export const PHONE_CLIP: Clip = { x: 230, y: 240, width: 432, height: 864, start: VIDEO_TRIM_START };
export const PHONE_CLIP_FILE = 'barrel-phone';

const VIDEO_EXTENSIONS = /\.(mp4|webm|mov|m4v)$/i;

/** Pick the bundled video URL, if one was placed in src/assets. */
export function pickBundledVideo(
  modules: Record<string, unknown>,
  preferred = 'spark-source',
): string | undefined {
  const entries = Object.entries(modules)
    .filter(([path, url]) => VIDEO_EXTENSIONS.test(path) && typeof url === 'string')
    .sort(([a], [b]) => {
      // Prefer the designated clip when several videos are present.
      const rank = (path: string) => (path.includes(preferred) ? 0 : 1);
      return rank(a) - rank(b) || a.localeCompare(b);
    });
  const first = entries[0]?.[1];
  return typeof first === 'string' ? first : undefined;
}

export function isVideoFile(file: { type?: string; name?: string }): boolean {
  if (file.type && file.type.startsWith('video/')) return true;
  return Boolean(file.name && VIDEO_EXTENSIONS.test(file.name));
}

export function luminance(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

interface PixelBuffer {
  data: Uint8ClampedArray | null;
  previous: Float32Array | null;
  motion: Float32Array | null;
}

function makeSampler(buffer: PixelBuffer) {
  return (u: number, v: number): SourceSample => {
    const data = buffer.data;
    if (!data) return { r: 233, g: 200, b: 150, lum: 0.5, motion: 0 };
    const x = Math.max(0, Math.min(SOURCE_WIDTH - 1, Math.floor(u * SOURCE_WIDTH)));
    const y = Math.max(0, Math.min(SOURCE_HEIGHT - 1, Math.floor(v * SOURCE_HEIGHT)));
    const i = (y * SOURCE_WIDTH + x) * 4;
    const r = data[i] ?? 0;
    const g = data[i + 1] ?? 0;
    const b = data[i + 2] ?? 0;
    const motion = buffer.motion?.[y * SOURCE_WIDTH + x] ?? 0;
    return { r, g, b, lum: luminance(r, g, b), motion };
  };
}

function refreshPixels(
  ctx: CanvasRenderingContext2D,
  buffer: PixelBuffer,
): void {
  try {
    const image = ctx.getImageData(0, 0, SOURCE_WIDTH, SOURCE_HEIGHT);
    buffer.data = image.data;
  } catch {
    buffer.data = null;
    return;
  }
  const count = SOURCE_WIDTH * SOURCE_HEIGHT;
  if (!buffer.previous) buffer.previous = new Float32Array(count);
  if (!buffer.motion) buffer.motion = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const lum = luminance(
      buffer.data[i * 4] ?? 0,
      buffer.data[i * 4 + 1] ?? 0,
      buffer.data[i * 4 + 2] ?? 0,
    );
    const prev = buffer.previous[i] ?? lum;
    const diff = Math.min(1, Math.abs(lum - prev) * 4);
    buffer.motion[i] = (buffer.motion[i] ?? 0) * 0.8 + diff * 0.2;
    buffer.previous[i] = lum;
  }
}

function makeSourceCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = SOURCE_WIDTH;
  canvas.height = SOURCE_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return { canvas, ctx };
}

interface Bokeh {
  x: number;
  y: number;
  radius: number;
  color: [number, number, number];
  speed: number;
  phase: number;
  drift: number;
}

const BOKEH_COLORS: readonly [number, number, number][] = [
  [255, 184, 92], // golden amber
  [255, 138, 76], // warm orange
  [255, 214, 140], // candlelight
  [176, 122, 214], // soft violet
  [96, 196, 214], // faded cyan
  [232, 96, 110], // nostalgic rose
  [255, 236, 190], // warm white
];

/** Procedural, out-of-focus warm home-video light-field. */
export function createProceduralSource(): SparkSource {
  const { canvas, ctx } = makeSourceCanvas();
  const buffer: PixelBuffer = { data: null, previous: null, motion: null };
  const lights: Bokeh[] = Array.from({ length: 14 }, (_, i) => {
    const h = (n: number) => {
      const s = Math.sin(i * 91.7 + n * 47.3) * 24634.63;
      return s - Math.floor(s);
    };
    return {
      x: h(1),
      y: h(2),
      radius: 0.12 + h(3) * 0.26,
      color: BOKEH_COLORS[i % BOKEH_COLORS.length]!,
      speed: 0.05 + h(4) * 0.08,
      phase: h(5) * Math.PI * 2,
      drift: 0.08 + h(6) * 0.18,
    };
  });

  // Pre-baked grain tile.
  const grain = document.createElement('canvas');
  grain.width = SOURCE_WIDTH;
  grain.height = SOURCE_HEIGHT;
  const grainCtx = grain.getContext('2d');
  if (grainCtx) {
    const image = grainCtx.createImageData(SOURCE_WIDTH, SOURCE_HEIGHT);
    for (let i = 0; i < SOURCE_WIDTH * SOURCE_HEIGHT; i++) {
      const v = Math.floor(Math.random() * 255);
      image.data[i * 4] = v;
      image.data[i * 4 + 1] = v;
      image.data[i * 4 + 2] = v;
      image.data[i * 4 + 3] = 255;
    }
    grainCtx.putImageData(image, 0, 0);
  }

  const render = (time: number) => {
    if (!ctx) return;
    const w = SOURCE_WIDTH;
    const h = SOURCE_HEIGHT;
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#1a1210');
    base.addColorStop(0.5, '#120f14');
    base.addColorStop(1, '#0c0d12');
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'lighter';
    for (const light of lights) {
      const x = (light.x + Math.sin(time * light.speed * 2 + light.phase) * light.drift) * w;
      const y =
        (light.y + Math.cos(time * light.speed * 1.6 + light.phase * 1.7) * light.drift * 0.7) * h -
        ((time * light.speed * 6) % (h * 0.3));
      const yy = ((y % (h * 1.4)) + h * 1.4) % (h * 1.4) - h * 0.2;
      const pulse = 0.75 + 0.25 * Math.sin(time * (0.6 + light.speed * 4) + light.phase);
      const radius = light.radius * w * pulse;
      const [r, g, b] = light.color;
      const gradient = ctx.createRadialGradient(x, yy, 0, x, yy, radius);
      gradient.addColorStop(0, `rgba(${r},${g},${b},${0.55 * pulse})`);
      gradient.addColorStop(0.55, `rgba(${r},${g},${b},${0.22 * pulse})`);
      gradient.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, yy, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Film-grain shimmer.
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = 0.12;
    const ox = Math.floor(Math.random() * 8);
    const oy = Math.floor(Math.random() * 8);
    ctx.drawImage(grain, -ox, -oy);
    ctx.drawImage(grain, w - ox - 4, h - oy - 4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  return {
    kind: 'procedural',
    canvas,
    update(time) {
      render(time);
      if (ctx) refreshPixels(ctx, buffer);
    },
    sample: makeSampler(buffer),
    drawBackdrop(target, width, height, alpha) {
      target.save();
      target.globalAlpha = alpha;
      target.imageSmoothingEnabled = true;
      // Cover-fit the source.
      const scale = Math.max(width / SOURCE_WIDTH, height / SOURCE_HEIGHT);
      const dw = SOURCE_WIDTH * scale;
      const dh = SOURCE_HEIGHT * scale;
      target.drawImage(canvas, (width - dw) / 2, (height - dh) / 2, dw, dh);
      target.restore();
    },
    destroy() {
      buffer.data = null;
    },
  };
}

export interface VideoSourceOptions {
  onError?: () => void;
  clip?: Clip;
  /** False skips reading pixels back from every frame, which is slow on phones. */
  sampled?: boolean;
}

/** A muted, inline video used as the light source and backdrop. Plays once, never loops. */
export function createVideoSource(url: string, options: VideoSourceOptions = {}): SparkSource & {
  readonly video: HTMLVideoElement;
} {
  const { clip = FULL_CLIP, sampled = true } = options;
  const { canvas, ctx } = makeSourceCanvas();
  const buffer: PixelBuffer = { data: null, previous: null, motion: null };
  const video = document.createElement('video');
  video.muted = true;
  video.defaultMuted = true;
  video.loop = false;
  const seekToStart = () => {
    try {
      video.currentTime = VIDEO_TRIM_START - clip.start;
    } catch {
      // Ignore if not seekable yet.
    }
  };
  video.addEventListener('loadedmetadata', seekToStart, { once: true });
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'auto';
  video.crossOrigin = 'anonymous';
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.src = url;
  video.addEventListener('error', () => options.onError?.());
  const play = () => {
    const promise = video.play();
    if (promise && typeof promise.catch === 'function') promise.catch(() => undefined);
  };
  play();

  let lastDrawn = -1;
  // Loop seam: remember when the clip wraps back to the start.
  video.addEventListener('seeked', () => {
    lastDrawn = -1;
  });
  return {
    kind: 'video',
    canvas,
    video,
    currentTime: () => video.currentTime + clip.start,
    restart() {
      seekToStart();
      play();
    },
    duration: () => (Number.isFinite(video.duration) ? video.duration : 0),
    update() {
      if (!ctx) return;
      // Never restart once the trimmed clip has reached its end; it fades to black instead.
      const finished = video.ended || video.currentTime + clip.start >= VIDEO_TRIM_END - 0.02;
      if (finished) {
        if (!video.paused) video.pause();
      } else if (video.paused && video.readyState >= 2) play();
      if (!sampled || video.readyState < 2 || video.videoWidth === 0) return;
      if (video.currentTime === lastDrawn) return;
      lastDrawn = video.currentTime;
      // Cover-fit into the small source canvas.
      const scale = Math.max(SOURCE_WIDTH / video.videoWidth, SOURCE_HEIGHT / video.videoHeight);
      const dw = video.videoWidth * scale;
      const dh = video.videoHeight * scale;
      try {
        ctx.drawImage(video, (SOURCE_WIDTH - dw) / 2, (SOURCE_HEIGHT - dh) / 2, dw, dh);
      } catch {
        return;
      }
      refreshPixels(ctx, buffer);
    },
    sample: makeSampler(buffer),
    drawBackdrop(target, width, height, alpha) {
      if (video.readyState < 2 || video.videoWidth === 0) return;
      target.save();
      target.globalAlpha = alpha;
      const videoAspect = video.videoWidth / video.videoHeight;
      const stageAspect = width / height;
      try {
        if (stageAspect > videoAspect * 1.15) {
          // Wide screens: a soft, blurred cover of the footage fills the sides,
          // with the full vertical frame shown crisply in the centre so nothing is cropped.
          target.save();
          target.filter = 'blur(28px) brightness(0.55)';
          const cover = Math.max(width / video.videoWidth, height / video.videoHeight) * 1.1;
          const cw = video.videoWidth * cover;
          const ch = video.videoHeight * cover;
          target.drawImage(video, (width - cw) / 2, (height - ch) / 2, cw, ch);
          target.restore();
          target.save();
          target.globalAlpha = alpha;
          // Zoom in past full height and crop, centred on the fire pit / geyser.
          const fit = (height / video.videoHeight) * DESKTOP_VIDEO_ZOOM;
          const fw = video.videoWidth * fit;
          const fh = video.videoHeight * fit;
          const fx = width / 2 - DESKTOP_VIDEO_FOCUS_X * fw;
          const fy = height / 2 - DESKTOP_VIDEO_FOCUS_Y * fh;
          target.save();
          target.beginPath();
          target.rect(0, 0, width, height);
          target.clip();
          target.drawImage(video, fx, fy, fw, fh);
          target.restore();
          // Feather the vertical edges into the blurred sides.
          const feather = Math.min(fw * 0.18, 120);
          target.globalCompositeOperation = 'destination-out';
          const left = target.createLinearGradient(fx, 0, fx + feather, 0);
          left.addColorStop(0, 'rgba(0,0,0,1)');
          left.addColorStop(1, 'rgba(0,0,0,0)');
          target.fillStyle = left;
          target.fillRect(fx - 1, 0, feather + 1, height);
          const right = target.createLinearGradient(fx + fw, 0, fx + fw - feather, 0);
          right.addColorStop(0, 'rgba(0,0,0,1)');
          right.addColorStop(1, 'rgba(0,0,0,0)');
          target.fillStyle = right;
          target.fillRect(fx + fw - feather, 0, feather + 1, height);
          target.restore();
        } else {
          const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
          const dw = video.videoWidth * scale;
          const dh = video.videoHeight * scale;
          target.drawImage(video, (width - dw) / 2, (height - dh) / 2, dw, dh);
        }
      } catch {
        // Ignore transient decode errors.
      }
      target.restore();
    },
    destroy() {
      video.pause();
      video.removeAttribute('src');
      video.load();
      buffer.data = null;
    },
  };
}
