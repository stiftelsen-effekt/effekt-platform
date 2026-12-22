import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Moves a row of n cards in a scroll-snap viewport, round and round for ever.
 *
 * With more than one card, the caller lays the cards out three times over. It starts on the first
 * card of the middle copy, so there is a card on either side from the start. Once a scroll settles
 * in the first or last copy, it jumps without animation to the same card in the middle copy. When
 * every copy of the active card looks active, the jump can't be seen.
 */
export const useLoopingCarousel = (n: number) => {
  const many = n > 1;
  const start = many ? n : 0;

  const viewportRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  // Position among the slides of the card in the centre
  const [active, setActive] = useState(start);
  // The same index, for the scroll and resize handlers
  const activeRef = useRef(start);
  const select = useCallback((i: number) => {
    activeRef.current = i;
    setActive(i);
  }, []);

  // While an arrow, dot or click slides to a card, that card stays active until the slide ends.
  // Without this the card being left took back the active look halfway, which made it blink.
  const target = useRef<number | null>(null);
  const targetLeft = useRef(0);

  /** Centres slide i in the viewport */
  const goTo = useCallback(
    (i: number, instant = false) => {
      const viewport = viewportRef.current;
      const index = Math.max(0, Math.min(cardRefs.current.length - 1, i));
      const card = cardRefs.current[index];
      if (!viewport || !card) return;
      const smooth = !instant && !prefersReducedMotion();
      const left = card.offsetLeft - (viewport.clientWidth - card.clientWidth) / 2;
      target.current = smooth ? index : null;
      targetLeft.current = left;
      viewport.scrollTo({ left, behavior: smooth ? "smooth" : "auto" });
      select(index);
    },
    [select],
  );

  /** The slide whose centre is closest to the viewport's */
  const closestSlide = () => {
    const viewport = viewportRef.current;
    if (!viewport) return activeRef.current;
    const centre = viewport.scrollLeft + viewport.clientWidth / 2;
    let closest = activeRef.current;
    let distance = Infinity;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const d = Math.abs(card.offsetLeft + card.clientWidth / 2 - centre);
      if (d < distance) {
        distance = d;
        closest = i;
      }
    });
    return closest;
  };

  /** Moves from a copy at either end back to the same card in the middle copy */
  const recentre = () => {
    const p = activeRef.current;
    if (many && (p < n || p >= 2 * n)) goTo((p % n) + n, true);
  };

  // The active card is the one closest to the centre, whatever moved it (swipe, trackpad, buttons)
  const frame = useRef<number | null>(null);
  const settle = useRef<number | null>(null);
  /** When scrolling stops: let go of the target, then move back to the middle copy if needed */
  const onSettle = () => {
    const viewport = viewportRef.current;
    // A slide to a card can pause on the way; wait until it gets there
    if (target.current !== null && viewport) {
      if (Math.abs(viewport.scrollLeft - targetLeft.current) > 2) return;
    }
    target.current = null;
    const closest = closestSlide();
    if (closest !== activeRef.current) select(closest);
    recentre();
  };

  /** The reader takes over (swipe, trackpad, mouse): follow them instead of the target */
  const release = () => {
    target.current = null;
  };

  const onScroll = () => {
    if (settle.current !== null) window.clearTimeout(settle.current);
    settle.current = window.setTimeout(onSettle, 150);
    if (frame.current !== null || target.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      if (target.current !== null) return;
      const closest = closestSlide();
      if (closest !== activeRef.current) select(closest);
    });
  };

  // Start centred on the middle copy before the first paint
  useLayoutEffect(() => {
    goTo(activeRef.current, true);
  }, [goTo]);

  // Keep the active card centred when the layout changes size (e.g. rotating a phone)
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => goTo(activeRef.current, true));
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [goTo]);

  useEffect(
    () => () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      if (settle.current !== null) window.clearTimeout(settle.current);
    },
    [],
  );

  // Focus follows the active card, so it is never left on a link in a card that is now hidden
  // from screen readers. A card without a link hands it to the viewport.
  useEffect(() => {
    const viewport = viewportRef.current;
    const card = cardRefs.current[active];
    const focused = document.activeElement;
    if (!viewport || !card || !focused || focused === viewport) return;
    if (!viewport.contains(focused) || card.contains(focused)) return;
    const link = Array.from(card.querySelectorAll("a")).find((a) => a.offsetParent !== null);
    (link ?? viewport).focus({ preventScroll: true });
  }, [active]);

  const setCard = (i: number, el: HTMLElement | null) => {
    cardRefs.current[i] = el;
  };

  return { active, goTo, viewportRef, setCard, onScroll, release };
};
