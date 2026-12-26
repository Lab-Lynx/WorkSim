import { Link } from 'react-router-dom';
import { ArrowRight, CodeXml, GitPullRequest, Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { LEARN } from '@/content/landing';

const ICONS = { ticket: Tag, code: CodeXml, score: GitPullRequest };

function ExampleCard() {
  const { id, score, title, text } = LEARN.example;
  return (
    <figure className="mx-auto w-full max-w-md rounded-3xl bg-[#111] bg-[radial-gradient(120%_120%_at_0%_30%,#a3480f_0%,#6b2410_38%,#111_72%)] p-7 text-white shadow-2xl sm:p-9 lg:-rotate-6">
      <figcaption className="flex items-center gap-3 text-sm">
        <span className="flex size-9 items-center justify-center rounded-xl bg-white text-black">
          <Tag className="size-4" aria-hidden />
        </span>
        {id}
      </figcaption>
      <p className="mt-10 text-6xl font-light tracking-tight sm:text-7xl">{score}</p>
      <p className="mt-1 text-sm text-white/80">Example score</p>
      <p className="mt-10 text-lg">{title}</p>
      <p className="mt-1 text-sm text-white/75">{text}</p>
      <div className="mt-9 grid grid-cols-6 gap-2" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((step) => (
          <span key={step} className={`h-1 rounded-full ${step === 1 ? 'bg-white' : 'bg-white/20'}`} />
        ))}
      </div>
    </figure>
  );
}

export default function LearnByDoing() {
  return (
    <section aria-labelledby="learn-heading" className="overflow-hidden bg-card px-6 py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-2">
        <div>
          <p className="inline-block rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
            {LEARN.badge}
          </p>
          <h2 id="learn-heading" className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">
            Learn the work by doing <span className="text-muted-foreground/80">the work.</span>
          </h2>
          <p className="mt-4 text-muted-foreground">{LEARN.text}</p>
          <ol className="mt-8 space-y-6">
            {LEARN.steps.map(({ icon, title, text }) => {
              const Icon = ICONS[icon];
              return (
                <li key={title} className="flex gap-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span>
                    <span className="block font-medium">{title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{text}</span>
                  </span>
                </li>
              );
            })}
          </ol>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button asChild>
              <Link to={ROUTES.REGISTER}>
                Get started
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={ROUTES.PRICING}>View pricing</Link>
            </Button>
          </div>
        </div>
        <ExampleCard />
      </div>
    </section>
  );
}
