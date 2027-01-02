import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { Button } from '@/components/ui/button';
import { PAGE_SEO } from '@/config/seo';
import { ROUTES } from '@/constants';
import { HOW_IT_WORKS_HERO, HOW_IT_WORKS_STEPS } from '@/content/how-it-works';
import ExplainerGlossary from '@/features/how-it-works/components/ExplainerGlossary';
import PracticeIntentSection from '@/features/how-it-works/components/PracticeIntentSection';
import StepCard from '@/features/how-it-works/components/StepCard';
import CtaSection from '@/features/landing/components/CtaSection';
import FaqSection from '@/features/landing/components/FaqSection';
import PageHero from '@/features/landing/components/PageHero';
import { useSeo } from '@/hooks/useSeo';

/** PG-15 */
export default function HowItWorksPage(): React.JSX.Element {
  useSeo(PAGE_SEO.howItWorks);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <PublicHeader />
      <main id="top">
        <section className="pb-20 text-center sm:pb-28">
          <PageHero
            eyebrow={HOW_IT_WORKS_HERO.eyebrow}
            title={HOW_IT_WORKS_HERO.title}
            titleEnd={HOW_IT_WORKS_HERO.titleEnd}
            text={HOW_IT_WORKS_HERO.description}
          />
          <div className="mt-8 px-6">
            <Button size="lg" variant="brand" className="px-7" asChild>
              <Link to={ROUTES.REGISTER}>
                {HOW_IT_WORKS_HERO.ctaLabel}
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
        </section>

        <section aria-label="Workflow steps" className="mx-auto max-w-5xl px-6 pb-24 sm:pb-32">
          <ol className="flex flex-col">
            {HOW_IT_WORKS_STEPS.map((step, index) => (
              <StepCard
                key={step.title}
                step={step}
                number={index + 1}
                hasConnector={index < HOW_IT_WORKS_STEPS.length - 1}
              />
            ))}
          </ol>
        </section>

        <ExplainerGlossary />
        <PracticeIntentSection />
        <FaqSection />
        <CtaSection />
      </main>
      <PublicFooter />
    </div>
  );
}
