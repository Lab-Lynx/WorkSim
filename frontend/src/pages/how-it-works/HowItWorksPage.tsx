import { Link } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import PublicPage from '@/components/layout/PublicPage';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { EXPLAINER_TOPICS, EXPLAINERS } from '@/content/explainers';
import { HOW_IT_WORKS_STEPS, REVIEW_NOTE } from '@/content/how-it-works';
import ExplainerLines from '@/features/explainers/components/ExplainerLines';
import StepCard from '@/features/how-it-works/components/StepCard';
import WorkFlow from '@/features/how-it-works/components/WorkFlow';
import { useSeo } from '@/hooks/useSeo';
import { PAGE_SEO } from '@/config/seo';

const sectionTitle = 'text-3xl font-medium tracking-tight text-balance';

/** PG-15 */
export default function HowItWorksPage(): React.JSX.Element {
  useSeo(PAGE_SEO.howItWorks);

  return (
    <PublicPage>
      <div className="mx-auto flex max-w-6xl flex-col gap-20">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-8 text-center">
          <PageHeading
            className="font-sans text-4xl font-medium sm:text-6xl md:text-6xl"
            description="WorkSim takes you through a real software task: from the ticket to the pull request, the review, and a better second version."
          >
            Learn the workflow <span className="text-muted-foreground">behind the code.</span>
          </PageHeading>
          <WorkFlow />
        </div>

        <section aria-labelledby="steps-title" className="flex flex-col gap-6">
          <h2 id="steps-title" className={sectionTitle}>
            Step by step
          </h2>
          <ol className="flex flex-col gap-6">
            {HOW_IT_WORKS_STEPS.map((step, index) => (
              <StepCard key={step.title} step={step} number={index + 1} />
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">{REVIEW_NOTE}</p>
        </section>

        <section aria-labelledby="words-title" className="flex flex-col gap-6">
          <div>
            <h2 id="words-title" className={sectionTitle}>
              The words, in plain English
            </h2>
            <p className="mt-2 text-muted-foreground">
              You see these words in every team. Here is what they mean.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EXPLAINER_TOPICS.map((topic) => (
              <section
                key={topic}
                id={topic}
                aria-labelledby={`${topic}-title`}
                className="flex scroll-mt-24 flex-col gap-3 rounded-2xl border border-border bg-card p-5 target:border-brand"
              >
                <h3 id={`${topic}-title`} className="font-semibold">
                  {EXPLAINERS[topic].term}
                </h3>
                <ExplainerLines explainer={EXPLAINERS[topic]} />
              </section>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="start-title"
          className="flex flex-col items-center gap-5 rounded-2xl bg-neutral-950 px-6 py-16 text-center text-white"
        >
          <h2 id="start-title" className={sectionTitle}>
            Try it with a free ticket
          </h2>
          <p className="max-w-lg text-neutral-300">
            Your first tickets are free. You need no payment and no work experience.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button asChild className="bg-white text-neutral-950 hover:bg-neutral-200">
              <Link to={ROUTES.REGISTER}>Get started</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white dark:border-white/30 dark:bg-transparent dark:hover:bg-white/10"
            >
              <Link to={ROUTES.COMMUNICATION_GUIDE}>Read the communication guide</Link>
            </Button>
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
