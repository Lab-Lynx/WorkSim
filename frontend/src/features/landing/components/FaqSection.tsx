import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { FAQ, type FaqItem } from '@/content/faq';
import SectionHeading from './SectionHeading';

/** Dark questions and answers. `<details>` works with the keyboard and without JavaScript. */
export default function FaqSection({ items = FAQ }: { items?: FaqItem[] }) {
  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="dark scroll-mt-20 bg-[#0a0a0b] px-6 py-24 text-foreground"
    >
      <SectionHeading id="faq-heading" eyebrow="FAQ" title="Common questions" />
      <div className="mx-auto mt-12 max-w-3xl space-y-3">
        {items.map(({ question, answer, link }) => (
          <details key={question} className="group rounded-xl border border-border bg-card/70">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-6 py-5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
              {question}
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary">
                <Plus className="size-3.5 transition-transform group-open:rotate-45" aria-hidden />
              </span>
            </summary>
            <div className="px-6 pb-6 text-sm leading-relaxed text-muted-foreground">
              <p>{answer}</p>
              {link && (
                <Link to={link.to} className="mt-3 inline-block text-brand underline underline-offset-4">
                  {link.label}
                </Link>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
