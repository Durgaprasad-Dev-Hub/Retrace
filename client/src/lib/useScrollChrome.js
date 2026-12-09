import { useEffect } from 'react';

/** Keep document measurements and scroll-only visual updates out of React rendering. */
export function useScrollChrome(headerRef, progressRef, topButtonRef) {
  useEffect(() => {
    const root = document.scrollingElement || document.documentElement;
    const header = headerRef.current;
    const bar = progressRef.current;
    const button = topButtonRef.current;
    let frame = 0;
    let measure = true;
    let range = 0;
    let previousProgress;
    let previousScrolled;
    let previousCanGoTop;

    function update() {
      frame = 0;
      if (measure) {
        range = Math.max(0, root.scrollHeight - root.clientHeight);
        measure = false;
      }
      const offset = Math.min(range, Math.max(0, root.scrollTop));
      const progress = range ? offset / range : 0;
      const scrolled = offset > 16;
      const canGoTop = offset > 600;

      if (progress !== previousProgress) {
        bar.style.transform = `scaleX(${progress})`;
        previousProgress = progress;
      }
      if (scrolled !== previousScrolled) {
        header.toggleAttribute('data-scrolled', scrolled);
        previousScrolled = scrolled;
      }
      if (canGoTop !== previousCanGoTop) {
        button.toggleAttribute('data-visible', canGoTop);
        button.toggleAttribute('inert', !canGoTop);
        previousCanGoTop = canGoTop;
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function invalidateRange() {
      measure = true;
      schedule();
    }

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', invalidateRange, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(invalidateRange);
    observer?.observe(document.body);

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', invalidateRange);
      observer?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [headerRef, progressRef, topButtonRef]);
}
