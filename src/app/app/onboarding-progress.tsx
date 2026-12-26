export function OnboardingProgress({ stage }: { stage: "profile" | "academic" }) {
  return <ol className="onboarding-progress" aria-label="Student setup progress">
    <li data-step-state={stage === "profile" ? "current" : "saved"} aria-current={stage === "profile" ? "step" : undefined}>1. Profile{stage === "academic" && <span> — saved</span>}</li>
    <li data-step-state={stage === "academic" ? "current" : "upcoming"} aria-current={stage === "academic" ? "step" : undefined}>2. Academic setup</li>
  </ol>;
}
