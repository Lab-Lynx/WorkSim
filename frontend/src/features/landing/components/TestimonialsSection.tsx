import { useRef } from 'react';
import { ArrowLeft, ArrowRight, Quote } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TESTIMONIALS, TESTIMONIALS_ARE_EXAMPLES } from '@/content/testimonials';

export default function TestimonialsSection() {
  const list = useRef<HTMLUListElement>(null);
  const move = (direction: 1 | -1) => {
    const width = list.current?.firstElementChild?.clientWidth ?? 0;
    list.current?.scrollBy?.({ left: direction * width });
  };

  return (
    <section
      id="testimonials"
      aria-labelledby="testimonials-heading"
      className="dark bg-[#0a0a0b] bg-[radial-gradient(50%_70%_at_20%_0%,#4a2a19_0%,transparent_100%)] py-24 text-foreground"
    >
      <div className="mx-auto max-w-6xl px-6">
        <div className="flex items-end justify-between gap-6">
          <div>
            <h2 id="testimonials-heading" className="text-3xl font-bold tracking-tight">
              What learners say
            </h2>
            <p className="mt-2 max-w-lg text-sm text-muted-foreground">
              {TESTIMONIALS_ARE_EXAMPLES
                ? 'Example quotes. Words from real learners will come here.'
                : 'Words from people who practice with WorkSim.'}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="icon-lg" aria-label="Previous quote" onClick={() => move(-1)}>
              <ArrowLeft />
            </Button>
            <Button size="icon-lg" aria-label="Next quote" onClick={() => move(1)}>
              <ArrowRight />
            </Button>
          </div>
        </div>
        {/* tabIndex: the keyboard can scroll the list too. */}
        <ul
          ref={list}
          tabIndex={0}
          aria-labelledby="testimonials-heading"
          className="scrollbar-transparent mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth"
        >
          {TESTIMONIALS.map(({ quote, name, role }) => (
            <li key={name} className="w-[85%] shrink-0 snap-start sm:w-[60%]">
              <figure className="flex h-full flex-col rounded-lg border border-border bg-card/70 p-8">
                <Quote className="size-6 text-muted-foreground" aria-hidden />
                <blockquote className="mt-4 text-lg text-pretty italic sm:text-xl">“{quote}”</blockquote>
                <figcaption className="mt-auto flex items-center gap-3 pt-8 text-sm">
                  <span
                    aria-hidden
                    className="flex size-10 items-center justify-center rounded-full bg-brand-strong font-semibold text-white"
                  >
                    {name[0]}
                  </span>
                  <span>
                    <span className="block font-semibold">{name}</span>
                    <span className="text-muted-foreground">{role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
