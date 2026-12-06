export const HERO_CAROUSEL_INTERVAL_MS = 3500;

export const getNextHeroSlideIndex = (currentIndex, slideCount) =>
  slideCount > 0 ? (currentIndex + 1) % slideCount : 0;

export const getPreviousHeroSlideIndex = (currentIndex, slideCount) =>
  slideCount > 0 ? (currentIndex - 1 + slideCount) % slideCount : 0;

export function startHeroCarouselAutoplay({
  slideCount,
  isAutoPlaying,
  isHovered,
  prefersReducedMotion,
  onAdvance,
  schedule = globalThis.setInterval,
  cancel = globalThis.clearInterval,
}) {
  if (
    !isAutoPlaying ||
    isHovered ||
    prefersReducedMotion ||
    slideCount <= 1 ||
    typeof onAdvance !== "function"
  ) {
    return () => {};
  }

  const timer = schedule(onAdvance, HERO_CAROUSEL_INTERVAL_MS);
  return () => cancel(timer);
}
