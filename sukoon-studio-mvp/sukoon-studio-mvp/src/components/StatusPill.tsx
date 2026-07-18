type Props = { ok: boolean; label: string };
export function StatusPill({ ok, label }: Props) {
  return <span className={`status-pill ${ok ? 'ok' : 'warn'}`}><i />{label}</span>;
}
