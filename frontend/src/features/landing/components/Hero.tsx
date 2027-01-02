import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  CircleCheck,
  FolderGit2,
  GitBranch,
  GitPullRequest,
  Play,
  Tag,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants';
import { HERO } from '@/content/landing';
import PageHero from './PageHero';
import { BrandMark } from '@/components/common/BrandLogo';

const ORBIT = [Tag, GitBranch, Bot, GitPullRequest, Zap, FolderGit2];

/** Decoration. The icons turn slowly, and stand still for people who prefer less motion. */
function Orbit() {
  return (
    <div aria-hidden className="relative mx-auto mt-10 size-72 sm:size-96">
      {['inset-4', 'inset-14 sm:inset-16', 'inset-26 sm:inset-32'].map((inset) => (
        <span
          key={inset}
          className={`absolute ${inset} rounded-full border border-dashed border-foreground/10`}
        />
      ))}
      <div className="absolute inset-4 animate-[spin_90s_linear_infinite]">
        {ORBIT.map((Icon, index) => (
          <span
            key={index}
            className="absolute inset-0"
            style={{ transform: `rotate(${index * 60}deg)` }}
          >
            <span className="absolute -top-5 left-1/2 -ml-5 size-10 sm:-top-6 sm:-ml-6 sm:size-12">
              <span className="block size-full" style={{ transform: `rotate(-${index * 60}deg)` }}>
                <span className="flex size-full animate-[spin_90s_linear_infinite_reverse] items-center justify-center rounded-2xl border border-border/60 bg-card shadow-sm">
                  <Icon className="size-4 sm:size-5" />
                </span>
              </span>
            </span>
          </span>
        ))}
      </div>
      <span className="absolute inset-0 m-auto flex size-20 items-center justify-center rounded-3xl bg-[#0a0a0a] shadow-xl">
        <BrandMark tone="dark" className="h-10" />
      </span>
    </div>
  );
}

export default function Hero() {
  return (
    <section className="hero-enter overflow-x-clip pb-20 lg:pb-28">
      <PageHero
        eyebrow={HERO.eyebrow}
        title={
          <>
            Your first <span className="text-muted-foreground/80">job</span>, before you get
          </>
        }
        titleEnd="your first job."
        text={HERO.text}
      />
      <Orbit />
      <div className="mt-10 flex flex-wrap justify-center gap-3 px-6">
        <Button size="lg" asChild>
          <Link to={ROUTES.REGISTER}>
            Get started
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
        <Button size="lg" variant="outline" asChild>
          <a href="#how-it-works">
            <Play data-icon="inline-start" className="fill-current" />
            See how it works
          </a>
        </Button>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 px-6 text-center text-xs text-muted-foreground">
        <CircleCheck className="size-3.5 shrink-0" aria-hidden />
        {HERO.note}
      </p>
    </section>
  );
}
