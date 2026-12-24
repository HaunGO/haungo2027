import { useEffect, useRef } from 'react';
import type { ExperimentProps } from '../types';
import { mountSparkStage, type SparkStageControls } from './sparkStage';
import { isVideoFile } from './videoSource';
import styles from './spark.css?inline';

/**
 * 004 Spark — the home barrel-fire video plays clean, then its sparks fly free and
 * resolve one by one into the golden-orange ember Georgia HAUNGO.net lockup.
 */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<SparkStageControls | null>(null);
  const droppedUrl = useRef<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const controls = mountSparkStage(host, canvas, { reducedMotion });
    controlsRef.current = controls;
    if (droppedUrl.current) controls.setVideoUrl(droppedUrl.current);
    return () => {
      controls.destroy();
      controlsRef.current = null;
    };
  }, [reducedMotion]);

  // Invisible drag-and-drop: drop a video anywhere to use it as the light source.
  useEffect(() => {
    const onDragOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    };
    const onDrop = (event: DragEvent) => {
      const file = Array.from(event.dataTransfer?.files ?? []).find((f) => isVideoFile(f));
      if (!file) return;
      event.preventDefault();
      if (droppedUrl.current) URL.revokeObjectURL(droppedUrl.current);
      droppedUrl.current = URL.createObjectURL(file);
      controlsRef.current?.setVideoUrl(droppedUrl.current);
    };
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('drop', onDrop);
      if (droppedUrl.current) URL.revokeObjectURL(droppedUrl.current);
      droppedUrl.current = null;
    };
  }, []);

  return (
    <div
      ref={hostRef}
      className="spark-world"
      data-motion={reducedMotion ? 'reduce' : 'full'}
      onDoubleClick={() => controlsRef.current?.replay()}
    >
      <style>{styles}</style>
      <canvas ref={canvasRef} className="spark-canvas" aria-hidden="true" />
    </div>
  );
}
