import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import { ReviewStepView } from '@/components/support/reporting/ReportWizardViews';

export default function RegisteredReviewPage() {
  return (
    <RegisteredAuthGuard nextPath="/support/report/registered/review">
      <ReviewStepView mode="registered" />
    </RegisteredAuthGuard>
  );
}
