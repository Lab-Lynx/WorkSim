import { PublicFooter } from '@/components/layout/PublicFooter';
import { PublicHeader } from '@/components/layout/PublicHeader';
import { SUPPORT_EMAIL } from '@/config/app.config';
import ContactForm from '@/features/contact/components/ContactForm';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export default function ContactPage() {
  useDocumentTitle('Contact us');

  return (
    <div className="flex min-h-svh flex-col bg-background text-foreground">
      <PublicHeader />
      <main id="top" className="mx-auto w-full max-w-6xl flex-1 px-6 pt-16 pb-24 lg:pt-20 lg:pb-32">
        <div className="text-center">
          <h1 className="text-4xl font-bold tracking-tighter sm:text-6xl">
            Let’s talk about{' '}
            <span className="block text-muted-foreground/80">your practice.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-muted-foreground sm:text-lg">
            Questions about WorkSim, our plans, or bringing your school or learning group on board?
            Send us a message.
          </p>
        </div>

        <div className="mt-14 grid items-start gap-12 md:grid-cols-[1fr_1.45fr] lg:gap-16">
          <section aria-labelledby="touch-heading">
            <h2 id="touch-heading" className="text-4xl font-bold tracking-tighter lg:text-6xl">
              Get in <span aria-hidden>—</span>
              <br />
              touch with us
            </h2>
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-muted-foreground">
              We are here to help. Ask about our service, get help with your account, or tell us
              what we can do better.
            </p>
            <dl className="mt-8 space-y-6 text-sm">
              <div>
                <dt className="text-muted-foreground">Email:</dt>
                <dd className="mt-1 font-semibold break-all">
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:underline">
                    {SUPPORT_EMAIL}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Hours:</dt>
                <dd className="mt-1 font-semibold">Mon–Fri, 9:00–17:00 EAT</dd>
                <dd className="mt-1 text-xs text-muted-foreground">
                  Usual answer time: within 1–2 business days
                </dd>
              </div>
            </dl>
          </section>

          <div className="rounded-4xl border border-border/60 bg-card p-6 shadow-[0_8px_40px_rgb(0,0,0,0.05)] sm:p-10">
            <ContactForm />
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
