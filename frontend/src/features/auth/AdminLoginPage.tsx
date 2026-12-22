import type { SignedIn } from './api';
import { AuthLayout } from './AuthLayout';
import { LoginForm } from './LoginForm';

interface AdminLoginPageProps {
  notice: string | null;
  onCancel: () => void;
  onSignedIn: (session: SignedIn) => void;
}

/** Staff only. There is no registration: an Administrator creates staff accounts. */
export function AdminLoginPage({ notice, onCancel, onSignedIn }: AdminLoginPageProps) {
  return (
    <AuthLayout
      area="Meridian Admin Panel"
      headline="Portfolio Stewardship, Field Collections, and Regulatory Auditability."
      points={[
        'Role-based access: staff see only the work of their own role and branch.',
        'Every sign-in and action is kept in a tamper-evident audit log.',
      ]}
      title="Admin Sign In"
      subtitle="For Meridian staff only. Ask your Administrator if you need an account."
      notice={notice}
      onCancel={onCancel}
    >
      <LoginForm accountType="staff" onSignedIn={onSignedIn} />
    </AuthLayout>
  );
}
