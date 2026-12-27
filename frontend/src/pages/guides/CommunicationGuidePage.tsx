import { Check, X, type LucideIcon } from 'lucide-react';
import InlineCode from '@/components/common/InlineCode';
import PageHeading from '@/components/common/PageHeading';
import PublicPage from '@/components/layout/PublicPage';
import { COMMUNICATION_GUIDE } from '@/content/communication-guide';
import { useSeo } from '@/hooks/useSeo';
import { PAGE_SEO } from '@/config/seo';

function Points({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: LucideIcon;
  items: string[];
}): React.JSX.Element {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col gap-1.5 text-sm text-muted-foreground">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <Icon className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Example({ label, text }: { label: string; text: string }): React.JSX.Element {
  return (
    <figure className="rounded-xl border border-border bg-background p-4">
      <figcaption className="mb-1.5 text-xs font-semibold">{label}</figcaption>
      <blockquote className="text-sm leading-relaxed break-words text-muted-foreground">
        <InlineCode text={text} />
      </blockquote>
    </figure>
  );
}

/** PG-16 */
export default function CommunicationGuidePage(): React.JSX.Element {
  useSeo(PAGE_SEO.communicationGuide);

  return (
    <PublicPage>
      <div className="mx-auto flex max-w-3xl flex-col gap-10">
        <PageHeading description="Good developers write good code and clear messages. On WorkSim, communication is a part of your score, and at work it is a part of every day.">
          Communication guide
        </PageHeading>
        <nav aria-label="On this page">
          <ul className="flex flex-wrap gap-2 text-sm">
            {COMMUNICATION_GUIDE.map(({ id, title }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className="inline-block rounded-full border border-border px-3.5 py-1.5 hover:bg-secondary"
                >
                  {title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {COMMUNICATION_GUIDE.map((section) => (
          <section
            key={section.id}
            id={section.id}
            aria-labelledby={`${section.id}-title`}
            className="flex scroll-mt-24 flex-col gap-5 rounded-2xl border border-border bg-card p-6 sm:p-8"
          >
            <div>
              <h2 id={`${section.id}-title`} className="font-heading text-2xl tracking-tight">
                {section.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{section.intro}</p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Points title="Do" icon={Check} items={section.do} />
              <Points title="Avoid" icon={X} items={section.avoid} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Example label="Weak" text={section.weak} />
              <Example label="Good" text={section.good} />
            </div>
          </section>
        ))}
      </div>
    </PublicPage>
  );
}
