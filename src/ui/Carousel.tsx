import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronRight } from './icons';

/**
 * A swipe-through row of cards, like a service app's banners: swipe on a
 * phone, arrows on a computer, dots to show where you are. It moves on its
 * own every few seconds until the person touches it, and stays still for
 * people who ask for less motion. Every card is real content in the page,
 * so screen readers and search read them all.
 */
/** The slowest a carousel moves on by itself, so every card can be read. */
const MIN_AUTO_MS = 7000;

export function Carousel({
  children,
  label,
  auto = 5000,
  testId,
  className = '',
}: {
  children: ReactNode;
  label: string;
  auto?: number;
  testId?: string;
  className?: string;
}) {
  const slides = Children.toArray(children);
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const touched = useRef(0);
  const hovering = useRef(false);

  const step = () => {
    const el = track.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return 1;
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0;
    return first.offsetWidth + gap;
  };
  /** How many cards fit at once, so the last "page" is reachable but not overshot. */
  const perView = () => {
    const el = track.current;
    return el ? Math.max(1, Math.round(el.clientWidth / step())) : 1;
  };
  const last = () => Math.max(0, slides.length - perView());

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(i, last())) * step(), behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length]);

  useEffect(() => {
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still || !auto || slides.length < 2) return;
    const timer = window.setInterval(() => {
      const el = track.current;
      // After a touch, a tap or an arrow, it waits a good while before moving on by itself.
      if (!el || hovering.current || Date.now() - touched.current < 20000) return;
      // Only move while it is on screen.
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const now = Math.round(el.scrollLeft / step());
      go(now >= last() ? 0 : now + 1);
      // Never faster than one card in seven seconds: time to read it, at any age.
    }, Math.max(auto, MIN_AUTO_MS));
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, slides.length, go]);

  const onScroll = () => {
    const el = track.current;
    if (el) setAt(Math.round(el.scrollLeft / step()));
  };
  const hold = () => (touched.current = Date.now());
  const pages = Math.max(1, slides.length - (track.current ? perView() : 1) + 1);

  return (
    <div
      className={`carousel ${className}`}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      data-testid={testId}
      onMouseEnter={() => (hovering.current = true)}
      onMouseLeave={() => (hovering.current = false)}
      onFocusCapture={hold}
    >
      {/* Reachable with the keyboard too: Tab to it, then the arrow keys move along. */}
      <div className="carousel__track" ref={track} onScroll={onScroll} onPointerDown={hold} onWheel={hold} tabIndex={0} aria-label={label}>
        {slides.map((slide, i) => (
          <div key={i} className="carousel__slide" aria-roledescription="slide" aria-label={`${i + 1} / ${slides.length}`}>
            {slide}
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <div className="carousel__bar">
          <button type="button" className="carousel__arrow carousel__arrow--back" onClick={() => (hold(), go(at - 1))} disabled={at <= 0} aria-label="‹">
            <ChevronRight size={18} />
          </button>
          <div className="carousel__dots" aria-hidden="true">
            {Array.from({ length: pages }, (_, i) => (
              <span key={i} className={i === Math.min(at, pages - 1) ? 'on' : ''} onClick={() => (hold(), go(i))} />
            ))}
          </div>
          <button type="button" className="carousel__arrow" onClick={() => (hold(), go(at + 1))} disabled={at >= pages - 1} aria-label="›">
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}

/** A card with a photo on top, an optional step number and an icon: for the landing page's carousels. */
export function PhotoCard({ n, photo, icon, title, body, tone }: { n?: number; photo?: string; icon: ReactNode; title: string; body: string; tone?: string }) {
  return (
    <article className={`pcard${tone ? ` pcard--${tone}` : ''}`}>
      <div className="pcard__pic">
        {photo ? <img src={photo} alt="" loading="lazy" decoding="async" /> : <span className="pcard__blank" />}
        {n !== undefined && <span className="pcard__n">{n}</span>}
        <span className="pcard__icon">{icon}</span>
      </div>
      <div className="pcard__text">
        <strong>{title}</strong>
        <p>{body}</p>
      </div>
    </article>
  );
}
