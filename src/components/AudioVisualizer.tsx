import { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  isActive: boolean;
  level: number;
}

const BAR_COUNT = 28;

export function AudioVisualizer({ isActive, level }: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const historyRef = useRef<number[]>(new Array(BAR_COUNT).fill(0.06));
  const levelRef = useRef(level);
  levelRef.current = level;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const bars = historyRef.current;
      bars.shift();
      const target = isActive ? Math.max(0.08, Math.min(1, levelRef.current)) : 0.05;
      bars.push(target);

      const gap = 3;
      const barWidth = Math.max(2, (rect.width - gap * (BAR_COUNT - 1)) / BAR_COUNT);
      const midY = rect.height / 2;

      for (let i = 0; i < BAR_COUNT; i++) {
        const amp = bars[i];
        const barH = Math.max(3, amp * (rect.height - 6));
        const x = i * (barWidth + gap);
        const y = midY - barH / 2;

        ctx.fillStyle = isActive
          ? i === BAR_COUNT - 1
            ? '#34D399'
            : 'rgba(16, 185, 129, 0.68)'
          : 'rgba(148, 163, 184, 0.2)';

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 2);
        ctx.fill();
      }
    };

    draw();
    if (!isActive) return;

    const id = window.setInterval(draw, 65);
    return () => window.clearInterval(id);
  }, [isActive]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={isActive ? 'Live audio waveform active' : 'Audio waveform idle'}
      className="h-10 w-full rounded-lg bg-[#080C13] px-2 py-1 border border-slate-800/80"
    />
  );
}
