import { LandingHeader } from "@/components/landing/landing-header";
import {
  AttendanceSection,
  HeroSection,
  HowItWorksSection,
  KtuFocusSection,
  ProductIntroductionSection,
} from "@/components/landing/landing-sections";
import { AcadyraLogo } from "@/components/brand/acadyra-logo";

export default function Home() {
  return (
    <>
      <LandingHeader />
      <main id="main-content" tabIndex={-1}>
        <HeroSection />
        <ProductIntroductionSection />
        <AttendanceSection />
        <HowItWorksSection />
        <KtuFocusSection />
        <section
          id="final-cta"
          aria-labelledby="final-cta-title"
          className="border-t border-border bg-surface-muted"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-16 sm:px-8 sm:py-20 lg:flex-row lg:items-center lg:justify-between lg:px-10">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold tracking-[0.14em] text-brand-indigo uppercase">
                Beyond the Classroom.
              </p>
              <h2
                id="final-cta-title"
                className="mt-3 text-3xl font-semibold tracking-tight text-brand-navy sm:text-4xl"
              >
                Start with a clearer picture.
              </h2>
              <p className="mt-4 text-base leading-7 text-muted">
                Explore the attendance-first direction ACADYRA is being built
                around. No sign-up or university connection is implied.
              </p>
            </div>
            <a
              href="#attendance"
              className="inline-flex min-h-11 items-center justify-center self-start rounded-[var(--radius-button)] border border-transparent bg-brand-navy px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none lg:self-center"
            >
              Explore attendance direction
            </a>
          </div>
        </section>
      </main>
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <a
            href="#top"
            aria-label="ACADYRA home"
            className="w-fit rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--focus-ring)]"
          >
            <AcadyraLogo variant="compact" />
          </a>
          <p className="max-w-2xl text-sm leading-6 text-muted">
            ACADYRA is an independent BitGL product and is not affiliated with
            or endorsed by KTU or any university.
          </p>
        </div>
      </footer>
    </>
  );
}
