'use client';

import Link from 'next/link';

const STEPS = [
  { num: 1, label: 'Incident Category', href: '/support/report/category' },
  { num: 2, label: 'Incident Details', href: '/support/report/details' },
  { num: 3, label: 'Evidence (Optional)', href: '/support/report/evidence' },
  { num: 4, label: 'Review & Consent', href: '/support/report/review' },
];

export default function ReportStepper({
  activeStep,
  children,
}: {
  activeStep: 1 | 2 | 3 | 4;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      {/* Left Vertical Stepper matching reference design */}
      <aside className="rounded-3xl border border-[#e3daf6] bg-white p-5 shadow-sm lg:self-start">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#74698c]">
          Report Steps
        </p>
        <ol className="mt-4 space-y-3">
          {STEPS.map((step) => {
            const isCurrent = step.num === activeStep;
            const isDone = step.num < activeStep;
            return (
              <li key={step.num}>
                <Link
                  href={step.href}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition ${
                    isCurrent
                      ? 'bg-[#f3efff] font-semibold text-[#4c2889]'
                      : isDone
                        ? 'text-[#0f766e] hover:bg-[#eaf8f6]'
                        : 'text-[#695f80] hover:bg-[#f8f6fc]'
                  }`}
                >
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      isCurrent
                        ? 'bg-[#4c2889] text-white'
                        : isDone
                          ? 'bg-[#0f766e] text-white'
                          : 'bg-[#efeafd] text-[#4c2889]'
                    }`}
                  >
                    {isDone ? '✓' : step.num}
                  </span>
                  <span>{step.label}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </aside>

      <div className="rounded-3xl border border-[#e3daf6] bg-white p-6 shadow-sm sm:p-8">
        {children}
      </div>
    </div>
  );
}
