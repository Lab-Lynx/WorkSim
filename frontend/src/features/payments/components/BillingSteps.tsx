import { Stepper } from '@/components/ui/stepper';
import { BILLING_STEPS } from '@/content/billing';

export type BillingStepId = (typeof BILLING_STEPS)[number]['id'];

export default function BillingSteps({ current }: { current: BillingStepId }): React.JSX.Element {
  return (
    <Stepper
      label="How to pay"
      steps={BILLING_STEPS}
      current={BILLING_STEPS.findIndex((step) => step.id === current)}
    />
  );
}
