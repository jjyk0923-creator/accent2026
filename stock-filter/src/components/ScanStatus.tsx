export function ScanStatus({ status, errorCount, note }: { status: string; errorCount: number; note?: string }) {
  if (status === 'ok') return null;
  const text =
    status === 'failed'
      ? `스캔 실패 (조회 실패 ${errorCount}건). 아래 목록은 신뢰할 수 없습니다.`
      : `일부 종목 조회 실패 ${errorCount}건. 아래 목록에서 빠진 종목이 있을 수 있습니다.`;
  return (
    <div className="status-warn" role="alert">
      {text}
      {note && <div className="muted">{note}</div>}
    </div>
  );
}
