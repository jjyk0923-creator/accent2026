import { getDb } from '@/lib/getDb';

export const dynamic = 'force-dynamic';

const MIN_SAMPLE = 10;

export default function History() {
  const returns = getDb().listReturns();
  if (returns.length === 0) {
    return (
      <>
        <h1>이력</h1>
        <p>아직 수익률 기록이 없습니다. 선별 후 며칠이 지나면 <code>npm run backfill</code>로 채웁니다.</p>
      </>
    );
  }
  const horizons = [...new Set(returns.map((r) => r.horizonDays))].sort((a, b) => a - b);
  const stats = horizons.map((h) => {
    const xs = returns.filter((r) => r.horizonDays === h).map((r) => r.returnPct);
    return { h, n: xs.length, avg: xs.reduce((a, b) => a + b, 0) / xs.length };
  });
  const small = stats.some((s) => s.n < MIN_SAMPLE);
  return (
    <>
      <h1>이력</h1>
      {small && <p className="muted">표본이 {MIN_SAMPLE}건 미만인 기간이 있어 참고용입니다.</p>}
      <h2>기간별 평균 수익률</h2>
      <table>
        <thead><tr><th>선별 후</th><th>표본</th><th>평균</th></tr></thead>
        <tbody>{stats.map((s) => <tr key={s.h}><td>{s.h}영업일</td><td>{s.n}건</td><td>{s.avg.toFixed(2)}%</td></tr>)}</tbody>
      </table>
      <h2>종목별</h2>
      <table>
        <thead><tr><th>선별일</th><th>종목</th><th>기간</th><th>수익률</th></tr></thead>
        <tbody>
          {returns.map((r) => (
            <tr key={`${r.date}-${r.code}-${r.horizonDays}`}>
              <td>{r.date}</td><td>{r.name}</td><td>{r.horizonDays}일</td><td>{r.returnPct}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
