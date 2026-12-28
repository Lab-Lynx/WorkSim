import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { WORKFLOW } from '@/content/landing';
import { cn } from '@/lib/utils';
import SectionHeading from './SectionHeading';
import WorkflowPicture from './WorkflowPicture';

export default function WorkflowGrid() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="workflow-heading"
      className="scroll-mt-20 bg-muted px-6 py-24 dark:bg-transparent"
    >
      <SectionHeading
        id="workflow-heading"
        eyebrow={WORKFLOW.eyebrow}
        title={WORKFLOW.title}
        text={WORKFLOW.text}
      />
      <ol className="mx-auto mt-14 grid max-w-6xl gap-3 md:grid-cols-2">
        {WORKFLOW.steps.map(({ label, title, text, more, picture }, index) => {
          const isWide = index % 3 === 0;
          return (
            <li
              key={title}
              className={cn(
                'grid overflow-hidden rounded-xl border border-border/60 bg-card',
                isWide ? 'md:col-span-2 md:min-h-72 md:grid-cols-2' : 'grid-rows-[1fr_auto]'
              )}
            >
              <div className="p-7 sm:p-10">
                <p className="text-xs font-medium tracking-wide uppercase">
                  <span className="mr-2 text-brand-strong dark:text-brand">[ 0{index + 1} ]</span>
                  {label}
                </p>
                <h3 className="mt-3 text-2xl font-medium tracking-tight">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{text}</p>
                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">{more}</p>
              </div>
              <WorkflowPicture name={picture} wide={isWide} />
            </li>
          );
        })}
      </ol>
      <div className="mt-10 text-center">
        <Button size="lg" className="bg-brand-strong text-white hover:bg-brand-strong/90" asChild>
          <Link to={ROUTES.HOW_IT_WORKS}>
            Find out how it works
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
