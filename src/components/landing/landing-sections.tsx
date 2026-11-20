import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

function SectionHeading({
  id,
  eyebrow,
  title,
  description,
}: {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-semibold tracking-[0.14em] text-brand-indigo uppercase">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mt-3 text-3xl font-semibold tracking-tight text-brand-navy sm:text-4xl"
      >
        {title}
      </h2>
      <p className="mt-4 text-base leading-7 text-muted">{description}</p>
    </div>
  );
}

export function HeroSection() {
  return (
    <section
      id="top"
      aria-labelledby="hero-title"
      className="overflow-hidden border-b border-border bg-background"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16 lg:px-10 lg:py-24">
        <div>
          <Badge variant="info">Academic Intelligence Platform</Badge>
          <p className="mt-6 text-sm font-semibold tracking-[0.14em] text-brand-indigo uppercase">
            Beyond the Classroom.
          </p>
          <h1
            id="hero-title"
            className="mt-4 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-brand-navy sm:text-5xl lg:text-6xl"
          >
            A clearer view of your academic progress.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
            ACADYRA is an independent product being designed for KTU students,
            starting with a more understandable way to organize and make sense
            of attendance.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#attendance"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] border border-transparent bg-brand-navy px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-brand-indigo focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
            >
              Explore attendance
            </a>
            <a
              href="#how-it-works"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] border border-border bg-surface px-5 py-3 text-sm font-medium text-brand-navy transition-colors hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
            >
              How it works
            </a>
          </div>
          <p className="mt-5 text-sm text-muted">
            Independent of official KTU and university systems.
          </p>
        </div>

        <div
          role="group"
          aria-label="Illustrative concept preview of planned attendance features"
          className="relative mx-auto w-full max-w-xl"
        >
          <div
            aria-hidden="true"
            className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-brand-indigo/10 blur-2xl"
          />
          <div className="relative rounded-[calc(var(--radius-card)*2)] bg-brand-navy p-6 text-white shadow-xl sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-semibold tracking-[0.14em] text-white/70 uppercase">
                Product direction
              </p>
              <span className="rounded-full border border-white/20 px-3 py-1 text-xs font-medium text-white/90">
                Concept preview
              </span>
            </div>
            <h2 className="mt-8 text-2xl font-semibold tracking-tight sm:text-3xl">
              Attendance, organized around you.
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/75">
              An illustration of the kind of clarity ACADYRA aims to provide.
              This is not a live dashboard or connected university data.
            </p>
            <div className="mt-8 space-y-3">
              {[
                {
                  index: "01",
                  title: "Subject-wise records",
                  detail: "Keep attendance information organized",
                },
                {
                  index: "02",
                  title: "Progress at a glance",
                  detail: "Understand recorded attendance more easily",
                },
                {
                  index: "03",
                  title: "Useful awareness",
                  detail: "Make room for more informed planning",
                },
              ].map(({ index, title, detail }) => (
                <div
                  key={index}
                  className="flex items-start gap-4 rounded-xl border border-white/15 bg-white/5 p-4"
                >
                  <span
                    aria-hidden="true"
                    className="pt-0.5 font-mono text-xs text-white/55"
                  >
                    {index}
                  </span>
                  <div>
                    <p className="font-medium">{title}</p>
                    <p className="mt-1 text-sm leading-5 text-white/65">
                      {detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-5 text-xs leading-5 text-white/55">
              Illustrative only. No official integration is represented.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

const productReasons = [
  {
    number: "01",
    title: "See the bigger picture",
    description:
      "Keep academic information easier to understand, rather than scattered across separate notes and reminders.",
  },
  {
    number: "02",
    title: "Make attendance clearer",
    description:
      "Bring attendance records into an organized view that can help students understand their progress.",
  },
  {
    number: "03",
    title: "Build toward better management",
    description:
      "Start with attendance, with a longer-term direction toward making academic information easier to manage.",
  },
];

export function ProductIntroductionSection() {
  return (
    <section
      id="why-acadyra"
      aria-labelledby="why-acadyra-title"
      className="bg-surface"
    >
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <SectionHeading
          id="why-acadyra-title"
          eyebrow="WHY ACADYRA"
          title="Academic information should feel easier to navigate."
          description="Students need a clearer understanding of their progress. ACADYRA is being shaped to bring useful academic information together, beginning with attendance."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {productReasons.map(({ number, title, description }) => (
            <Card key={number} className="h-full">
              <CardContent className="flex h-full flex-col">
                <span className="font-mono text-sm text-brand-indigo">
                  {number}
                </span>
                <h3 className="mt-5 text-lg font-semibold text-brand-navy">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted">
                  {description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

const attendanceCapabilities = [
  {
    title: "Attendance tracking",
    description:
      "Maintain an understandable record of attendance as part of a student's academic information.",
  },
  {
    title: "Subject-wise records",
    description:
      "See attendance information organized by subject, rather than as one hard-to-read total.",
  },
  {
    title: "Percentage calculation",
    description:
      "Turn maintained records into an attendance percentage view, without assuming any official threshold.",
  },
  {
    title: "Shortage awareness",
    description:
      "Notice attendance patterns that may need attention, with the underlying record kept in view.",
  },
  {
    title: "Required-class awareness",
    description:
      "Support planning around class requirements, without presenting a made-up regulation or guarantee.",
  },
];

export function AttendanceSection() {
  return (
    <section
      id="attendance"
      aria-labelledby="attendance-title"
      className="border-y border-border bg-background"
    >
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <Badge variant="neutral">Attendance-first direction</Badge>
        <div className="mt-5">
          <SectionHeading
            id="attendance-title"
            eyebrow="THE FIRST CAPABILITY"
            title="Start with attendance. Make the information clearer."
            description="These are intended product capabilities, not claims of a live service or official university integration."
          />
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {attendanceCapabilities.map(({ title, description }, index) => (
            <Card key={title} className="h-full">
              <CardContent className="h-full">
                <p className="font-mono text-sm text-brand-indigo">
                  {String(index + 1).padStart(2, "0")}
                </p>
                <h3 className="mt-5 text-lg font-semibold text-brand-navy">
                  {title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted">
                  {description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

const workflowSteps = [
  {
    title: "Organize academic information",
    description: "Bring relevant details into a clearer structure.",
  },
  {
    title: "Maintain attendance records",
    description: "Keep subject-wise attendance information understandable.",
  },
  {
    title: "Understand attendance progress",
    description: "Review records and see what they may indicate.",
  },
  {
    title: "Make informed decisions",
    description: "Use a clearer picture to support your own academic planning.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="bg-surface"
    >
      <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
        <SectionHeading
          id="how-it-works-title"
          eyebrow="A SIMPLE INTENDED FLOW"
          title="From scattered details to a clearer next step."
          description="The planned experience is straightforward: organize the information, understand what it shows, and use that context to plan."
        />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {workflowSteps.map(({ title, description }, index) => (
            <li key={title}>
              <Card className="h-full">
                <CardContent className="h-full">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface-muted font-mono text-sm font-semibold text-brand-navy">
                    {index + 1}
                  </span>
                  <h3 className="mt-5 text-base font-semibold leading-6 text-brand-navy">
                    {title}
                  </h3>
                  <p className="mt-3 text-sm leading-6 text-muted">
                    {description}
                  </p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function KtuFocusSection() {
  return (
    <section
      id="for-ktu"
      aria-labelledby="for-ktu-title"
      className="bg-brand-navy text-white"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:gap-16 lg:px-10">
        <div>
          <p className="text-sm font-semibold tracking-[0.14em] text-white/70 uppercase">
            DESIGNED WITH KTU STUDENTS IN MIND
          </p>
          <h2
            id="for-ktu-title"
            className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl"
          >
            Academic context matters.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-white/75">
            ACADYRA is being designed around KTU academic structures and
            student needs, with attendance clarity as an initial focus. It is
            an independent BitGL product—not a university service, endorsement,
            or connection to official systems.
          </p>
          <a
            href="#attendance"
            className="mt-7 inline-flex min-h-11 items-center justify-center rounded-[var(--radius-button)] border border-white/30 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)] motion-reduce:transition-none"
          >
            See the attendance direction
          </a>
        </div>
        <Card className="text-foreground">
          <CardContent>
            <p className="text-sm font-semibold tracking-[0.12em] text-brand-indigo uppercase">
              A focused starting point
            </p>
            <h3 className="mt-4 text-xl font-semibold text-brand-navy">
              Built around student understanding.
            </h3>
            <ul className="mt-6 space-y-4 text-sm leading-6 text-muted">
              <li className="border-t border-border pt-4">
                KTU-aware academic organization
              </li>
              <li className="border-t border-border pt-4">
                Attendance information designed to be easier to interpret
              </li>
              <li className="border-t border-border pt-4">
                No claims of official affiliation or connected university data
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
