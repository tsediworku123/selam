import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { hasSupportAccess } from '@/lib/support/access';

async function AuthGateInner({
  nextPath,
  children,
}: {
  nextPath: string;
  children: React.ReactNode;
}) {
  await connection();
  const [supportUnlocked, supabase] = await Promise.all([
    hasSupportAccess(),
    createClient(),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!supportUnlocked || !user) {
    redirect(`/support/auth?next=${encodeURIComponent(nextPath)}`);
  }

  return <>{children}</>;
}

export default function RegisteredAuthGuard({
  nextPath,
  children,
}: {
  nextPath: string;
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f6f4fc] text-sm text-[#5d5375]">
          Verifying PIN session...
        </div>
      }
    >
      <AuthGateInner nextPath={nextPath}>{children}</AuthGateInner>
    </Suspense>
  );
}
