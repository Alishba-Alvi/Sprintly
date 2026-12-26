import { useEffect, useState } from 'react';

export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const from = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0;
    const tick = (now: number) => {
      const t = Math.max(from, Math.min((now - start) / 600, 1));
      setShown(Math.round(value * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{shown}</>;
}
