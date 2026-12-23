import { Check, X } from 'lucide-react';
import { WHY } from '@/content/landing';
import SectionHeading from './SectionHeading';

export default function WhyChooseUs() {
  return (
    <section aria-labelledby="why-heading" className="mx-auto max-w-6xl px-6 pb-24">
      <SectionHeading
        id="why-heading"
        eyebrow={WHY.eyebrow}
        title={WHY.title}
        text={WHY.text}
        align="left"
      />
      <table className="mt-10 block w-full text-left text-sm md:table">
        <thead className="sr-only md:not-sr-only md:table-header-group">
          <tr className="border-b border-border align-middle">
            <th scope="col" className="w-1/4 py-5">
              <span className="sr-only">Topic</span>
            </th>
            <th scope="col" className="w-5/12 py-5">
              <img src="/logo.png" alt="WorkSim" className="h-10 w-auto -translate-x-2 dark:invert" />
            </th>
            <th scope="col" className="py-5 text-lg font-semibold text-muted-foreground">
              Tutorials and projects
            </th>
          </tr>
        </thead>
        <tbody className="block md:table-row-group">
          {WHY.rows.map(({ topic, us: [name, text], others }, index) => (
            <tr key={topic} className="block border-b border-border py-5 align-top md:table-row">
              <th scope="row" className="block pb-3 font-semibold md:table-cell md:py-6 md:pr-6">
                <span className="mr-3 font-normal text-muted-foreground" aria-hidden>
                  0{index + 1}
                </span>
                {topic}
              </th>
              <td className="block pb-3 md:table-cell md:py-6 md:pr-10">
                <span className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
                  <span className="leading-relaxed">
                    <strong className="font-semibold">{name}:</strong> {text}
                  </span>
                </span>
              </td>
              <td className="block text-muted-foreground md:table-cell md:py-6">
                <span className="flex gap-2.5">
                  <X className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span className="leading-relaxed">{others}</span>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
