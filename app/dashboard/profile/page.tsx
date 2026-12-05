import RegisteredAuthGuard from '@/components/support/reporting/RegisteredAuthGuard';
import ProfileSettingsClient from '@/components/support/reporting/ProfileSettingsClient';

export default function DashboardProfilePage() {
  return (
    <RegisteredAuthGuard nextPath="/dashboard/profile">
      <ProfileSettingsClient />
    </RegisteredAuthGuard>
  );
}
