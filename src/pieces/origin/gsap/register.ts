import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

let registered = false;

/** Registers GSAP plugins for the parked draggable wordmark. The live mark does not drag. */
export function registerOriginGsap(): void {
  if (registered) return;
  gsap.registerPlugin(Draggable);
  registered = true;
}
