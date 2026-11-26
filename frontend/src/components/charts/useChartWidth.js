import { useEffect, useState } from 'react';

// The width of the chart's box in pixels. The charts draw at this size instead of being scaled
// down, so the text stays readable on a phone. jsdom has no ResizeObserver, so in the tests the
// width just stays at the fallback.
export default function useChartWidth(ref, fallback = 640) {
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}
