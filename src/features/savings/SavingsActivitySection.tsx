import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Pencil, X } from 'lucide-react';
import type { Account, SavingsContribution, SavingsPot, SavingsWithdrawal } from '../../types/finance';
import { formatINR, parseAmount } from '../../shared/utils/currency';
import { Modal } from '../../shared/components/ui/Modal';
import { Button } from '../../shared/components/ui/Button';

type Activity =
  | { kind: 'contribution'; record: SavingsContribution }
  | { kind: 'withdrawal'; record: SavingsWithdrawal };

interface Props {
  pots: SavingsPot[];
  accounts: Account[];
  contributions: SavingsContribution[];
  withdrawals: SavingsWithdrawal[];
  onUpdateContribution: (id: string, updates: Partial<Pick<SavingsContribution, 'sourceAccountId' | 'amount' | 'date' | 'note'>>) => Promise<unknown>;
  onUpdateWithdrawal: (id: string, updates: Partial<Pick<SavingsWithdrawal, 'destinationAccountId' | 'amount' | 'date' | 'note'>>) => Promise<unknown>;
}

export const SavingsActivitySection: React.FC<Props> = ({
  pots, accounts, contributions, withdrawals, onUpdateContribution, onUpdateWithdrawal,
}) => {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const activity = useMemo<Activity[]>(() => [
    ...contributions.map((record) => ({ kind: 'contribution' as const, record })),
    ...withdrawals.map((record) => ({ kind: 'withdrawal' as const, record })),
  ].sort((a, b) => b.record.date.localeCompare(a.record.date) || b.record.createdAt.localeCompare(a.record.createdAt)), [contributions, withdrawals]);

  const openEditor = (item: Activity) => {
    setEditing(item);
    setAmount(String(item.record.amount));
    setDate(item.record.date);
    setAccountId(item.kind === 'contribution' ? item.record.sourceAccountId : item.record.destinationAccountId);
    setNote(item.record.note || '');
    setError('');
  };

  const closeEditor = () => {
    if (saving) return;
    setEditing(null);
    setError('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editing) return;
    const parsed = parseAmount(amount);
    if (!parsed || !date || !accountId) {
      setError('Enter a valid amount, date and wallet.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing.kind === 'contribution') {
        await onUpdateContribution(editing.record.id, { amount: parsed, date, sourceAccountId: accountId, note: note.trim() || undefined });
      } else {
        await onUpdateWithdrawal(editing.record.id, { amount: parsed, date, destinationAccountId: accountId, note: note.trim() || undefined });
      }
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update this savings record.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">Savings activity</h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">Review and edit money added to or withdrawn from your goals</p>
        </div>
        <span className="text-[10px] sm:text-xs font-bold text-[var(--text-disabled)] whitespace-nowrap">{activity.length} records</span>
      </div>

      {activity.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-secondary)]">
          Your contributions and withdrawals will appear here.
        </div>
      ) : (
        <div className="space-y-2">
          {activity.map((item) => {
            const contribution = item.kind === 'contribution';
            const pot = pots.find((entry) => entry.id === item.record.potId);
            const walletId = contribution ? item.record.sourceAccountId : item.record.destinationAccountId;
            const wallet = accounts.find((entry) => entry.id === walletId);
            return (
              <div key={item.record.id} className="flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 sm:p-4 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${contribution ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'}`}>
                  {contribution ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-bold text-[var(--text-primary)] truncate">{pot?.name || 'Savings goal'}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-disabled)]">{contribution ? 'Added' : 'Withdrawn'}</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] truncate">{item.record.date} · {wallet?.name || 'Wallet'}{item.record.note ? ` · ${item.record.note}` : ''}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className={`text-sm font-extrabold tabular-nums ${contribution ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {contribution ? '+' : '−'}{formatINR(item.record.amount)}
                  </div>
                  <button type="button" onClick={() => openEditor(item)} className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-[var(--text-secondary)] hover:text-[#F05010] px-2 py-1 rounded-lg hover:bg-[var(--bg-hover)]" aria-label={`Edit ${contribution ? 'contribution' : 'withdrawal'}`}>
                    <Pencil className="w-3 h-3" /> Edit
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={Boolean(editing)} onClose={closeEditor} title={editing?.kind === 'contribution' ? 'Edit contribution' : 'Edit withdrawal'} subtitle="The related wallet, savings balance and ledger entry will be adjusted together.">
        {editing && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <div className="rounded-xl bg-red-500/10 text-red-500 text-xs font-semibold p-3">{error}</div>}
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1.5">Wallet</label>
              <select value={accountId} onChange={(event) => setAccountId(event.target.value)} className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-3 text-sm text-[var(--text-primary)]">
                {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1.5">Amount (₹)</label>
              <input type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-3 text-base font-bold text-[var(--text-primary)]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1.5">Date</label>
              <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-3 text-sm text-[var(--text-primary)]" />
            </div>
            <div>
              <label className="block text-xs font-bold text-[var(--text-secondary)] mb-1.5">Note (optional)</label>
              <input type="text" value={note} onChange={(event) => setNote(event.target.value)} className="w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-3 text-sm text-[var(--text-primary)]" />
            </div>
            <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <Button type="button" variant="outline" onClick={closeEditor}><X className="w-4 h-4" /> Cancel</Button>
              <Button type="submit" variant="primary" isLoading={saving}>Save changes</Button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
};
