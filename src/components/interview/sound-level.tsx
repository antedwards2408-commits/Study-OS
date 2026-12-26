"use client";

import { useEffect, useRef } from "react";

/** Speech is quiet as a number: this much already fills the ring. */
const LOUD = 0.12;
const MAX_SCALE = 1.45;

/** A ring behind the microphone button that grows with the voice, so people see that it hears them. */
export function SoundLevel({ stream }: { stream: MediaStream }) {
  const ring = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let context: AudioContext;
    let frame = 0;
    try {
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      void context.resume().catch(() => undefined);
      const samples = new Uint8Array(analyser.fftSize);
      let shown = 0;
      const draw = () => {
        analyser.getByteTimeDomainData(samples);
        const power = samples.reduce((sum, s) => sum + ((s - 128) / 128) ** 2, 0) / samples.length;
        const level = Math.min(1, Math.sqrt(power) / LOUD);
        // Up at once, down slowly.
        shown = Math.max(level, shown * 0.9);
        if (ring.current) ring.current.style.transform = `scale(${1 + (MAX_SCALE - 1) * shown})`;
        frame = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      // Only decoration: recording works without it.
      return;
    }
    return () => {
      cancelAnimationFrame(frame);
      void context.close().catch(() => undefined);
    };
  }, [stream]);
  return <span ref={ring} aria-hidden data-sound-level className="absolute inset-0 rounded-full bg-danger-soft" />;
}
