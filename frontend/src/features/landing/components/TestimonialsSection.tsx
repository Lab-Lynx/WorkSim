import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Quote } from 'lucide-react';
import { TESTIMONIALS, TESTIMONIALS_ARE_EXAMPLES } from '@/content/testimonials';
import { cn } from '@/lib/utils';

export default function TestimonialsSection() {
  const list = useRef<HTMLUListElement>(null);
  const targetIndexRef = useRef<number | null>(null);
  const scrollTimerRef = useRef<number | undefined>(undefined);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => () => window.clearTimeout(scrollTimerRef.current), []);

  const getStepWidth = () => {
    const el = list.current;
    const first = el?.firstElementChild;
    if (!el || !first) return 0;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    return first.clientWidth + gap;
  };

  const lockScrollSync = (nextIndex: number) => {
    targetIndexRef.current = nextIndex;
    window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      targetIndexRef.current = null;
    }, 600);
  };

  const move = (direction: 1 | -1) => {
    const width = getStepWidth();
    const nextIndex = Math.max(0, Math.min(TESTIMONIALS.length - 1, activeIndex + direction));
    lockScrollSync(nextIndex);
    list.current?.scrollBy?.({ left: direction * width });
    setActiveIndex(nextIndex);
  };

  const goTo = (index: number) => {
    const width = getStepWidth();
    lockScrollSync(index);
    list.current?.scrollTo?.({ left: index * width, behavior: 'smooth' });
    setActiveIndex(index);
  };

  const handleScroll = () => {
    const el = list.current;
    const width = getStepWidth();
    if (!el || width <= 0) return;
    const nextIndex = Math.max(
      0,
      Math.min(TESTIMONIALS.length - 1, Math.round(el.scrollLeft / width))
    );
    if (targetIndexRef.current !== null) {
      if (nextIndex === targetIndexRef.current) {
        targetIndexRef.current = null;
        window.clearTimeout(scrollTimerRef.current);
      }
      return;
    }
    setActiveIndex(nextIndex);
  };

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="dark relative overflow-x-clip bg-[#09090B] py-24 text-foreground"
    >
      <img
        src="/effect2.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute top-0 left-0 h-full w-full object-cover object-left-top select-none [mask-image:linear-gradient(to_bottom,black_40%,transparent_100%)]"
      />
      <div className="relative z-10">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex items-end justify-between gap-6">
            <div>
              <h2
                id="testimonials-heading"
                className="text-3xl font-bold tracking-tight text-white sm:text-4xl"
              >
                What learners say
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/60">
                {TESTIMONIALS_ARE_EXAMPLES
                  ? 'Example quotes. Words from real learners will come here.'
                  : 'Words from people who practice with WorkSim.'}
              </p>
            </div>
            <div className="flex shrink-0 gap-2.5">
              <button
                type="button"
                aria-label="Previous quote"
                onClick={() => move(-1)}
                className="flex size-10 items-center justify-center rounded-full bg-[#2a2725] text-white/80 transition-colors hover:bg-[#383431] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <ChevronLeft className="size-4.5" aria-hidden />
              </button>
              <button
                type="button"
                aria-label="Next quote"
                onClick={() => move(1)}
                className="flex size-10 items-center justify-center rounded-full bg-white text-[#0a0a0a] transition-colors hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              >
                <ChevronRight className="size-4.5" aria-hidden />
              </button>
            </div>
          </div>
        </div>

        {/* tabIndex: the keyboard can scroll the list too. */}
        <ul
          ref={list}
          tabIndex={0}
          onScroll={handleScroll}
          aria-labelledby="testimonials-heading"
          className="scrollbar-transparent mt-10 flex h-[310px] snap-x snap-mandatory items-end gap-5 overflow-x-auto scroll-smooth pr-[max(1.5rem,calc(14vw-1.5rem))] pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] scroll-pl-[max(1.5rem,calc((100vw-72rem)/2+1.5rem))] sm:h-[330px] sm:pr-[max(3rem,calc(100vw-1.5rem-520px))] lg:pr-[max(3rem,calc(min(100vw-1.5rem,50vw+36rem-1.5rem)-640px))]"
        >
          {TESTIMONIALS.map(({ quote, name, role }, index) => {
            const isActive = index === activeIndex;
            return (
              <li
                key={name}
                className="flex w-[86vw] shrink-0 snap-start items-end sm:w-[520px] lg:w-[640px]"
              >
                <figure
                  className={cn(
                    'flex w-full flex-col rounded-[8px] border transition-[height,border-color,background-color,opacity] duration-300',
                    isActive
                      ? 'h-[310px] border-white/18 bg-[#0b0b0c]/75 p-7 sm:h-[330px] sm:p-10'
                      : 'h-[260px] border-white/10 bg-[#0b0b0c]/60 p-6 opacity-80 sm:h-[275px] sm:p-8'
                  )}
                >
                  <Quote
                    className="size-5 rotate-180 fill-white/80 text-white/80"
                    aria-hidden
                  />
                  <blockquote
                    className={cn(
                      'mt-5 leading-[1.45] font-medium text-pretty italic',
                      isActive
                        ? 'text-lg text-white sm:text-[1.375rem]'
                        : 'text-base text-white/90 sm:text-[1.1875rem]'
                    )}
                  >
                    “{quote}”
                  </blockquote>
                  <figcaption className="mt-auto flex items-center gap-3.5 border-t border-dashed border-white/15 pt-6 text-sm">
                    <span
                      aria-hidden
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold',
                        isActive
                          ? 'bg-brand-strong text-white'
                          : 'border border-white/15 bg-white/[0.04] text-white/75'
                      )}
                    >
                      {name[0]}
                    </span>
                    <span>
                      <span className="block font-semibold text-white">{name}</span>
                      <span className="block text-xs text-white/55">{role}</span>
                    </span>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>

        <div className="mx-auto mt-8 max-w-6xl px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {TESTIMONIALS.map(({ name }, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-label={`Go to quote ${index + 1}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => goTo(index)}
                    className={cn(
                      'h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
                      isActive ? 'w-6 bg-white' : 'w-1.5 bg-white/25 hover:bg-white/40'
                    )}
                  />
                );
              })}
            </div>
            <span className="font-mono text-xs text-white/55 tabular-nums">
              {activeIndex + 1} / {TESTIMONIALS.length}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
