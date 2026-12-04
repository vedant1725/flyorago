import { useEffect, useState, RefObject } from 'react';

/**
 * Returns normalized scroll progress [0..1] as an element travels through the viewport:
 * - 0.0: element top enters bottom of viewport
 * - 0.5: element center aligns with viewport center
 * - 1.0: element bottom exits top of viewport
 */
export function useElementScrollProgress(ref: RefObject<HTMLElement>): number {
  const [progress, setProgress] = useState(0.5);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const total = vh + rect.height;
      if (total <= 0) return;
      const raw = (vh - rect.top) / total;
      const clamped = Math.max(0, Math.min(1, raw));
      setProgress(clamped);
    };

    const onScroll = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ref]);

  return progress;
}

/**
 * Shared scroll-into-view hook for smooth MNC staggered reveals.
 */
export function useInViewReveal(
  ref: RefObject<HTMLElement>,
  threshold = 0.12
): boolean {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return visible;
}
