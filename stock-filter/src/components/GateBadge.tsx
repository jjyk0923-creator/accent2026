export function GateBadge({ label, pass }: { label: string; pass: boolean }) {
  return (
    <span className={`badge ${pass ? 'badge-pass' : 'badge-fail'}`}>
      {label} {pass ? '✓ 통과' : '✗ 탈락'}
    </span>
  );
}
