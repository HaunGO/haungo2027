import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';

let registered = false;

/** Registers Origin's GSAP plugins once per bundle load. */
export function registerOriginGsap(): void {
  if (registered) return;
  gsap.registerPlugin(Draggable);
  registered = true;
}
