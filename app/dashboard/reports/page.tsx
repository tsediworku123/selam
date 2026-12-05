import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import DashboardReportsClient from '@/components/support/reporting/DashboardReportsClient';

export default function DashboardReportsPage() {
  return (
    <RegisteredAuthGuard nextPath="/dashboard/reports">
      <DashboardReportsClient />
    </RegisteredAuthGuard>
  );
}
