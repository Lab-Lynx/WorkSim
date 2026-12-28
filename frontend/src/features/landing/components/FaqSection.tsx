import { type MouseEvent, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { FAQ, type FaqItem } from '@/content/faq';
import SectionHeading from './SectionHeading';

function FaqAccordionItem({ question, answer, link }: FaqItem) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const animRef = useRef<Animation | null>(null);

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const handleSummaryClick = (e: MouseEvent<HTMLElement>) => {
    const details = detailsRef.current;
    const content = contentRef.current;
    if (!details || !content || !details.open) return;

    // Intercept closing so the height can animate down before [open] is removed.
    e.preventDefault();
    animRef.current?.cancel();

    if (prefersReducedMotion() || typeof content.animate !== 'function') {
      details.open = false;
      return;
    }

    const anim = content.animate(
      [
        { height: `${content.scrollHeight}px`, opacity: 1 },
        { height: '0px', opacity: 0 },
      ],
      { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    animRef.current = anim;
    anim.onfinish = () => {
      details.open = false;
      animRef.current = null;
    };
    anim.oncancel = () => {
      animRef.current = null;
    };
  };

  const handleToggle = () => {
    const details = detailsRef.current;
    const content = contentRef.current;
    if (!details || !content || !details.open) return;

    animRef.current?.cancel();
    if (prefersReducedMotion() || typeof content.animate !== 'function') return;

    const anim = content.animate(
      [
        { height: '0px', opacity: 0 },
        { height: `${content.scrollHeight}px`, opacity: 1 },
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    animRef.current = anim;
    anim.onfinish = () => {
      animRef.current = null;
    };
  };

  return (
    <details
      ref={detailsRef}
      onToggle={handleToggle}
      className="group overflow-hidden rounded-xl border border-border bg-card/70"
    >
      <summary
        onClick={handleSummaryClick}
        className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-6 py-5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden"
      >
        {question}
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary">
          <Plus className="size-3.5 transition-transform duration-300 group-open:rotate-45" aria-hidden />
        </span>
      </summary>
      <div ref={contentRef} className="overflow-hidden">
        <div className="px-6 pb-6 text-sm leading-relaxed text-muted-foreground">
          <p>{answer}</p>
          {link && (
            <Link to={link.to} className="mt-3 inline-block text-brand underline underline-offset-4">
              {link.label}
            </Link>
          )}
        </div>
      </div>
    </details>
  );
}

/** Dark questions and answers. `<details>` works with the keyboard and without JavaScript. */
export default function FaqSection({ items = FAQ }: { items?: FaqItem[] }) {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="dark scroll-mt-20 bg-[#09090B] px-6 py-24 text-foreground"
    >
      <SectionHeading id="faq-heading" eyebrow="FAQ" title="Common questions" />
      <div className="mx-auto mt-12 max-w-3xl space-y-3">
        {items.map((item) => (
          <FaqAccordionItem key={item.question} {...item} />
        ))}
      </div>
    </section>
  );
}
