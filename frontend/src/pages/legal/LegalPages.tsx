import { Link } from 'react-router-dom';
import PageHeading from '@/components/common/PageHeading';
import PublicPage from '@/components/layout/PublicPage';
import { ROUTES } from '@/constants';
import { LEGAL_REVIEW, PRIVACY, REFUNDS, TERMS, type LegalDocument } from '@/content/legal';
import { useSeo } from '@/hooks/useSeo';
import { formatDate } from '@/lib/format';

const links = [
  { to: ROUTES.TERMS, label: 'Terms' },
  { to: ROUTES.PRIVACY, label: 'Privacy' },
  { to: ROUTES.REFUNDS, label: 'Refunds' },
];

function LegalPage({ document }: { document: LegalDocument }): React.JSX.Element {
  useSeo({ title: document.title, description: document.intro });

  return (
    <PublicPage>
      <article className="mx-auto flex max-w-3xl flex-col gap-10">
        <PageHeading description={`Version of ${formatDate(document.version)}`}>
          {document.title}
        </PageHeading>
        {!LEGAL_REVIEW && (
          <p role="note" className="rounded-xl bg-brand-soft p-4 text-sm">
            We wrote this in plain English. A lawyer has not checked it yet.
          </p>
        )}
        <p className="leading-relaxed">{document.intro}</p>
        {document.sections.map(({ title, content }, index) => (
          <section key={title} className="flex flex-col gap-3">
            <h2 className="font-heading text-2xl tracking-tight">
              {index + 1}. {title}
            </h2>
            {content.map((block) =>
              typeof block === 'string' ? (
                <p key={block} className="leading-relaxed break-words text-muted-foreground">
                  {block}
                </p>
              ) : (
                <ul
                  key={block[0]}
                  className="list-disc space-y-2 pl-5 leading-relaxed break-words text-muted-foreground"
                >
                  {block.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )
            )}
          </section>
        ))}
        <nav
          aria-label="Legal pages"
          className="flex flex-wrap gap-5 border-t border-border pt-6 text-sm"
        >
          {links.map(({ to, label }) => (
            <Link key={to} to={to} className="underline underline-offset-4">
              {label}
            </Link>
          ))}
        </nav>
      </article>
    </PublicPage>
  );
}

/** PG-25 */
export const TermsPage = (): React.JSX.Element => <LegalPage document={TERMS} />;
export const PrivacyPage = (): React.JSX.Element => <LegalPage document={PRIVACY} />;
export const RefundsPage = (): React.JSX.Element => <LegalPage document={REFUNDS} />;
