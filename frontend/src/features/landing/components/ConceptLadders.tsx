import { CONCEPT_LADDERS } from '@/content/landing';
import SectionHeading from './SectionHeading';

export default function ConceptLadders() {
  return (
    <section aria-labelledby="concepts-heading" className="px-6 py-24">
      <SectionHeading
        id="concepts-heading"
        eyebrow="Concepts"
        title="What you practice"
        text="Each track has three levels. You start at the first one and move up when you finish tickets."
      />
      <div className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-3">
        {CONCEPT_LADDERS.map(({ track, levels }) => (
          <div key={track} className="rounded-xl border border-border/60 bg-card p-7">
            <h3 className="text-lg font-semibold">{track}</h3>
            <ol className="mt-5 space-y-5 text-sm">
              {levels.map((concepts, index) => (
                <li key={concepts} className="border-l-2 border-brand/60 pl-4">
                  <span className="block text-xs text-muted-foreground">Level {index + 1}</span>
                  <span className="mt-1 block">{concepts}</span>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </section>
  );
}
