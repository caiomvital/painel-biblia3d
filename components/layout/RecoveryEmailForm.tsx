'use client';
import { useEffect, useState } from 'react';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { panelApi, panelButton, panelField } from './panel-ui';

/** Só aparece para a equipe (a API não devolve o campo para aluno). */
export function RecoveryEmailForm() {
  const [email, setEmail] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    panelApi<{ recoveryEmail?: string }>('/api/account').then((d) => setEmail(d.recoveryEmail ?? null)).catch(() => {});
  }, []);
  if (email === null) return null;
  async function save(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const data = await panelApi<{ message: string }>('/api/account', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'RECOVERY_EMAIL', recoveryEmail: email, currentPassword }) });
      setCurrentPassword(''); setMessage(data.message);
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <form onSubmit={save} className="space-y-3 border-t border-slate-800 pt-4" data-testid="recovery-email-form">
    <h3 className="font-semibold">E-mail de recuperação</h3>
    <p className="text-sm text-slate-400">Para onde vai o link se você esquecer a senha. O login não muda.</p>
    <label className="block text-sm">E-mail<input type="email" className={panelField} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" data-testid="recovery-email-input" /></label>
    <label className="block text-sm">Sua senha atual<PasswordInput className={panelField} autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} data-testid="recovery-email-password" /></label>
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {message && <p role="status" className="text-emerald-300">{message}</p>}
    <button className={panelButton} disabled={busy} data-testid="recovery-email-save">{busy ? 'Salvando…' : 'Salvar e-mail'}</button>
  </form>;
}
