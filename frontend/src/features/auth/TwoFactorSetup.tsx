import { useState, type FormEvent } from 'react';
import { Check, KeyRound } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Field, TextInput } from '@/components/form';
import { Notice } from '@/components/Notice';
import { errorMessage } from '@/lib/apiClient';
import { authApi } from './api';

type Step =
  | { name: 'password' }
  | { name: 'scan'; secret: string; uri: string }
  | { name: 'codes'; codes: string[] };

/** Password -> scan QR code -> save recovery codes. `onComplete` runs after the codes are acknowledged. */
export function TwoFactorSetup({ onComplete }: { onComplete: () => void }) {
  const [step, setStep] = useState<Step>({ name: 'password' });
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const advance = (load: () => Promise<Step>) => async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setStep(await load());
      setPassword('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const begin = advance(async () => {
    const setup = await authApi.beginTwoFactor(password);
    return { name: 'scan', secret: setup.secret, uri: setup.otpauth_uri };
  });
  const confirm = advance(async () => {
    const { backup_codes } = await authApi.confirmTwoFactor(code.replace(/\s/g, ''));
    return { name: 'codes', codes: backup_codes };
  });

  return (
    <div className="space-y-4">
      {error && <Notice type="err">{error}</Notice>}

      {step.name === 'password' && (
        <form onSubmit={begin} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[200px]">
            <Field label="1. Confirm your password">
              <TextInput
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" disabled={busy}>
            <KeyRound className="h-3.5 w-3.5" />
            Continue
          </Button>
        </form>
      )}

      {step.name === 'scan' && (
        <>
          <div className="flex flex-wrap gap-5 items-center">
            <div className="bg-white p-3 rounded-lg border border-slate-200">
              <QRCodeSVG value={step.uri} size={150} title="Two-factor setup QR code" />
            </div>
            <div className="flex-1 min-w-[200px] space-y-2 text-xs">
              <p className="font-medium text-slate-900 dark:text-slate-100">
                2. Scan this with your authenticator app, or type in the key:
              </p>
              <div className="font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 px-3 py-2 rounded select-all break-all">
                {step.secret}
              </div>
            </div>
          </div>
          <form onSubmit={confirm} className="flex flex-wrap items-end gap-3">
            <div className="flex-1 min-w-[180px]">
              <Field label="3. Enter the 6-digit code it shows">
                <TextInput
                  required
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="000000"
                  className="font-mono"
                />
              </Field>
            </div>
            <Button type="submit" disabled={busy}>
              <Check className="h-3.5 w-3.5" />
              Activate
            </Button>
          </form>
        </>
      )}

      {step.name === 'codes' && (
        <>
          <Notice type="warn">
            Save these recovery codes somewhere safe. Each works once if you lose your phone, and they are not shown again.
          </Notice>
          <div className="grid grid-cols-2 gap-2 font-mono text-xs">
            {step.codes.map((item) => (
              <span
                key={item}
                className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2 py-1.5 rounded text-center select-all"
              >
                {item}
              </span>
            ))}
          </div>
          <Button onClick={onComplete}>I have saved my codes</Button>
        </>
      )}
    </div>
  );
}
