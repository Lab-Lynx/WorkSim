import type { ReactNode } from 'react';
import { Eyebrow } from './SectionHeading';

/** The top of a public page: a big headline with a grey second line. */
export default function PageHero({
  eyebrow,
  title,
  titleEnd,
  text,
}: {
  eyebrow: string;
  title: ReactNode;
  titleEnd: string;
  text: string;
}) {
  return (
    <div className="px-6 pt-14 text-center sm:pt-16">
      <Eyebrow className="rounded bg-muted px-3 py-1">{eyebrow}</Eyebrow>
      <h1 className="mx-auto mt-6 max-w-4xl text-4xl font-bold tracking-tighter text-balance sm:text-6xl">
        {title}{' '}
        <span className="text-muted-foreground/80 sm:block">{titleEnd}</span>
      </h1>
      <p className="mx-auto mt-5 max-w-xl text-pretty text-muted-foreground sm:text-lg">{text}</p>
    </div>
  );
}
