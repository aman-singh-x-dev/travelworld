import { useEffect, useRef, useState } from 'react';

export function useRevealOnScroll() {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(() => {
    if (typeof window === 'undefined') return true;
    return (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    );
  });

  useEffect(() => {
    if (isVisible) return undefined;
    const node = ref.current;
    if (!node) return undefined;

    let observer = null;
    let fallbackTimer = null;

    const markVisible = () => {
      setIsVisible(true);
      observer?.disconnect();
      window.removeEventListener('scroll', revealIfPastOrInView);
      window.removeEventListener('resize', revealIfPastOrInView);
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const revealIfPastOrInView = () => {
      if (node.getBoundingClientRect().top <= window.innerHeight + 120) {
        markVisible();
        return true;
      }
      return false;
    };

    if (revealIfPastOrInView()) return undefined;

    observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting ||
          entry.boundingClientRect.top <= window.innerHeight + 120
        ) {
          markVisible();
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px 80px 0px' }
    );

    observer.observe(node);
    window.addEventListener('scroll', revealIfPastOrInView, { passive: true });
    window.addEventListener('resize', revealIfPastOrInView, { passive: true });
    // Safety fallback so toggling filters or fast jumps never leaves cards invisible.
    fallbackTimer = setTimeout(markVisible, 350);

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', revealIfPastOrInView);
      window.removeEventListener('resize', revealIfPastOrInView);
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, [isVisible]);

  return [ref, isVisible];
}
