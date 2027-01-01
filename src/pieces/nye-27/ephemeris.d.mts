export interface SkyBody {
  lon: number;
  lat: number;
  distance: number | null;
  phase?: number;
  illuminated?: number;
}

export type Star = readonly [name: string, raHours: number, decDeg: number];

export declare const DAY: number;
export declare const RAD: number;
export declare const TAU: number;
export declare const AU_KM: number;
export declare const stars: readonly Star[];

export declare function wrap(a: number, n?: number): number;
export declare function signed(a: number): number;
export declare function sin(a: number): number;
export declare function cos(a: number): number;
export declare function atan(y: number, x: number): number;
export declare function clamp(v: number, a: number, b: number): number;
export declare function ephemeris(ms: number): Record<string, SkyBody> & {
  Sun: SkyBody;
  Moon: SkyBody & { phase: number; illuminated: number };
};
export declare function angleAt(ms: number, object: string): number;
export declare function solveAngle(
  ms: number,
  object: string,
  target: number,
  guess?: number,
): number;
export declare function starPosition(star: Star, ms: number): SkyBody;
