import test from "node:test";
import assert from "node:assert/strict";
import {
  getNextHeroSlideIndex,
  getPreviousHeroSlideIndex,
  HERO_CAROUSEL_INTERVAL_MS,
  startHeroCarouselAutoplay,
} from "../src/components/Pages/heroCarousel.js";

function createScheduler() {
  const scheduled = [];
  const canceled = [];
  return {
    scheduled,
    canceled,
    schedule: (callback, interval) => {
      const timer = { callback, interval };
      scheduled.push(timer);
      return timer;
    },
    cancel: (timer) => canceled.push(timer),
  };
}

test("starts autoplay without interaction at 3.5 seconds", () => {
  const timers = createScheduler();
  let activeSlide = 0;
  const advance = () => {
    activeSlide = getNextHeroSlideIndex(activeSlide, 3);
  };

  startHeroCarouselAutoplay({
    slideCount: 3,
    isAutoPlaying: true,
    isHovered: false,
    prefersReducedMotion: false,
    onAdvance: advance,
    ...timers,
  });

  assert.equal(timers.scheduled.length, 1);
  assert.equal(timers.scheduled[0].interval, 3500);
  timers.scheduled[0].callback();
  assert.equal(activeSlide, 1);
});

test("autoplay advances through all 14 slides and wraps to the first", () => {
  const timers = createScheduler();
  let activeSlide = 0;

  startHeroCarouselAutoplay({
    slideCount: 14,
    isAutoPlaying: true,
    isHovered: false,
    onAdvance: () => {
      activeSlide = getNextHeroSlideIndex(activeSlide, 14);
    },
    ...timers,
  });

  for (let expectedSlide = 1; expectedSlide <= 14; expectedSlide += 1) {
    timers.scheduled[0].callback();
    assert.equal(activeSlide, expectedSlide % 14);
  }
});

test("manual navigation does not stop autoplay and next/previous wrap", () => {
  const timers = createScheduler();
  let activeSlide = 0;
  const advance = () => {
    activeSlide = getNextHeroSlideIndex(activeSlide, 3);
  };
  startHeroCarouselAutoplay({
    slideCount: 3,
    isAutoPlaying: true,
    isHovered: false,
    prefersReducedMotion: false,
    onAdvance: advance,
    ...timers,
  });

  activeSlide = getNextHeroSlideIndex(activeSlide, 3);
  assert.equal(activeSlide, 1);
  timers.scheduled[0].callback();
  assert.equal(activeSlide, 2);
  timers.scheduled[0].callback();
  assert.equal(activeSlide, 0);
  assert.equal(getPreviousHeroSlideIndex(0, 3), 2);
});

test("replaces the interval when slide count changes instead of retaining a stale closure", () => {
  const timers = createScheduler();
  let slideCount = 2;
  let activeSlide = 1;
  const createAdvance = (count) => () => {
    activeSlide = getNextHeroSlideIndex(activeSlide, count);
  };
  const firstCleanup = startHeroCarouselAutoplay({
    slideCount,
    isAutoPlaying: true,
    isHovered: false,
    prefersReducedMotion: false,
    onAdvance: createAdvance(slideCount),
    ...timers,
  });

  slideCount = 3;
  firstCleanup();
  startHeroCarouselAutoplay({
    slideCount,
    isAutoPlaying: true,
    isHovered: false,
    prefersReducedMotion: false,
    onAdvance: createAdvance(slideCount),
    ...timers,
  });

  assert.equal(timers.canceled.length, 1);
  timers.scheduled[1].callback();
  assert.equal(activeSlide, 2);
});

test("hover pauses autoplay and mouse leave starts a fresh interval", () => {
  const timers = createScheduler();
  const options = {
    slideCount: 2,
    isAutoPlaying: true,
    prefersReducedMotion: false,
    onAdvance: () => {},
    ...timers,
  };
  const pausedCleanup = startHeroCarouselAutoplay({ ...options, isHovered: true });
  assert.equal(timers.scheduled.length, 0);
  pausedCleanup();

  startHeroCarouselAutoplay({ ...options, isHovered: false });
  assert.equal(timers.scheduled.length, 1);
  assert.equal(timers.scheduled[0].interval, HERO_CAROUSEL_INTERVAL_MS);
});

test("reduced motion keeps autoplay while empty and single-slide carousels stay idle", () => {
  const timers = createScheduler();
  const options = {
    isAutoPlaying: true,
    isHovered: false,
    onAdvance: () => {},
    ...timers,
  };

  startHeroCarouselAutoplay({ ...options, slideCount: 2, prefersReducedMotion: true });
  assert.equal(timers.scheduled.length, 1);
  assert.equal(timers.scheduled[0].interval, HERO_CAROUSEL_INTERVAL_MS);

  startHeroCarouselAutoplay({ ...options, slideCount: 0 });
  startHeroCarouselAutoplay({ ...options, slideCount: 1 });
  assert.equal(timers.scheduled.length, 1);
  assert.equal(getNextHeroSlideIndex(0, 0), 0);
  assert.equal(getPreviousHeroSlideIndex(0, 0), 0);
});

test("cleans up an active interval", () => {
  const timers = createScheduler();
  const cleanup = startHeroCarouselAutoplay({
    slideCount: 2,
    isAutoPlaying: true,
    isHovered: false,
    prefersReducedMotion: false,
    onAdvance: () => {},
    ...timers,
  });
  cleanup();
  assert.equal(timers.canceled.length, 1);
  assert.equal(timers.canceled[0], timers.scheduled[0]);
});
