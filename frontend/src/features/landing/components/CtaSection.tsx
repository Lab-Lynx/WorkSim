import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { CTA } from '@/content/landing';

export default function CtaSection() {
  return (
    <section
      aria-labelledby="cta-heading"
      className="dark relative overflow-hidden bg-[#09090B] px-6 py-28 text-center text-foreground"
    >
      <img
        src="/effect3.png"
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 size-full object-fill [mask-image:linear-gradient(to_bottom,transparent_0%,black_28%,black_85%,transparent_100%)] select-none"
      />
      <div className="relative z-10">
        <h2 id="cta-heading" className="text-3xl font-bold tracking-tight sm:text-5xl">
          {CTA.title}
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-pretty text-muted-foreground">{CTA.text}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" asChild>
            <Link to={ROUTES.REGISTER}>
              Get started free
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link to={ROUTES.HOW_IT_WORKS}>Explore how it works</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
