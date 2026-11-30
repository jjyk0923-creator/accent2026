import Link from 'next/link';
import { getDb } from '@/lib/getDb';
import { GateBadge } from '@/components/GateBadge';
import { ScanStatus } from '@/components/ScanStatus';

export const dynamic = 'force-dynamic';

const fmt = (d: string) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;

export default async function Home({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const db = getDb();
  const dates = db.listDates();
  if (dates.length === 0) {
    return (
      <>
        <h1>종목필터</h1>
        <p>아직 스캔 기록이 없습니다. 터미널에서 <code>npm run scan</code>을 실행하세요.</p>
      </>
    );
  }
  const { date: requested } = await searchParams;
  const current = dates.find((d) => d.date === requested) ?? dates[0];
  const results = db.listResults(current.date);
  const passed = results.filter((r) => r.passed);
  const rejected = results.filter((r) => !r.passed);

  return (
    <>
      <h1>종목필터</h1>
      <p className="muted">{fmt(current.date)} 스캔 · 후보 {results.length}개 중 통과 {passed.length}개</p>
      <div className="dates">
        {dates.map((d) => (
          <Link key={d.date} href={`/?date=${d.date}`} aria-current={d.date === current.date}>
            {fmt(d.date)} ({d.passedCount})
          </Link>
        ))}
      </div>
      <ScanStatus status={current.status} errorCount={current.errorCount} note={current.note} />
      <h2>세 관문 통과</h2>
      {passed.length === 0 && <p className="muted">통과한 종목이 없습니다.</p>}
      {passed.map((r) => (
        <Link key={r.code} className="card" href={`/stock/${current.date}/${r.code}`}>
          <strong>{r.name}</strong> <span className="muted">{r.code}</span>
          <div className="badges">
            <GateBadge label="기사" pass={r.passNews} />
            <GateBadge label="차트" pass={r.passChart} />
            <GateBadge label="수급" pass={r.passFlow} />
          </div>
        </Link>
      ))}
      <details>
        <summary>탈락 종목 {rejected.length}개</summary>
        {rejected.map((r) => (
          <Link key={r.code} className="card" href={`/stock/${current.date}/${r.code}`}>
            <strong>{r.name}</strong> <span className="muted">{r.code}</span>
            {r.error && <span className="muted"> · 조회 실패</span>}
            <div className="badges">
              <GateBadge label="기사" pass={r.passNews} />
              <GateBadge label="차트" pass={r.passChart} />
              <GateBadge label="수급" pass={r.passFlow} />
            </div>
          </Link>
        ))}
      </details>
    </>
  );
}
