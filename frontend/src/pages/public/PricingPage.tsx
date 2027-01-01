import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import CtaSection from '@/features/landing/components/CtaSection';
import FaqSection from '@/features/landing/components/FaqSection';
import PageHero from '@/features/landing/components/PageHero';
import PlanCards from '@/features/landing/components/PlanCards';
import PlanComparison from '@/features/landing/components/PlanComparison';
import { useSeo } from '@/hooks/useSeo';
import { PAGE_SEO } from '@/config/seo';

export default function PricingPage() {
  useSeo(PAGE_SEO.pricing);

  return (
    <div className="min-h-svh bg-background text-foreground">
      <PublicHeader />
      <main id="top">
        <PageHero
          eyebrow="Pricing"
          title="Explore plans for"
          titleEnd="your practice."
          text="Start free. Get a pass when you want to practice every day."
        />
        <div className="mt-14">
          <PlanCards />
        </div>
        <PlanComparison />
        <FaqSection />
        <CtaSection />
      </main>
      <PublicFooter />
    </div>
  );
}
