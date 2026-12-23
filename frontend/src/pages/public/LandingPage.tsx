import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import ConceptLadders from '@/features/landing/components/ConceptLadders';
import CtaSection from '@/features/landing/components/CtaSection';
import FaqSection from '@/features/landing/components/FaqSection';
import FeatureRows from '@/features/landing/components/FeatureRows';
import Hero from '@/features/landing/components/Hero';
import LearnByDoing from '@/features/landing/components/LearnByDoing';
import PlanCards from '@/features/landing/components/PlanCards';
import SectionHeading from '@/features/landing/components/SectionHeading';
import TestimonialsSection from '@/features/landing/components/TestimonialsSection';
import WhyChooseUs from '@/features/landing/components/WhyChooseUs';
import WorkflowGrid from '@/features/landing/components/WorkflowGrid';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function LandingPage() {
  useDocumentTitle('Your first job, before your first job');

  return (
    <div className="min-h-svh bg-background text-foreground">
      <PublicHeader />
      <main id="top">
        <Hero />
        <WhyChooseUs />
        <LearnByDoing />
        <WorkflowGrid />
        <FeatureRows />
        <ConceptLadders />
        <section id="pricing" aria-labelledby="pricing-heading" className="scroll-mt-20 pb-24">
          <div className="mb-12 px-6">
            <SectionHeading
              id="pricing-heading"
              eyebrow="Pricing"
              title="Plans for your practice"
              text="Start free. Get a pass when you want to practice every day."
            />
          </div>
          <PlanCards />
        </section>
        <TestimonialsSection />
        <FaqSection />
        <CtaSection />
      </main>
      <PublicFooter />
    </div>
  );
}
