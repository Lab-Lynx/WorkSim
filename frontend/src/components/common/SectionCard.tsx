import * as React from 'react';

/** One rounded card of a page, with its title. */
export default function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 md:p-7"
    >
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}
