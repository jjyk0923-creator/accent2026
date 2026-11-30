import { Fragment } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getDb } from '@/lib/getDb';
import { GateBadge } from '@/components/GateBadge';
import type { GateResult } from '@/domain/types';

export const dynamic = 'force-dynamic';

function Gate({ label, gate, pass }: { label: string; gate: GateResult; pass: boolean }) {
  return (
    <section className="gate">
      <GateBadge label={label} pass={pass} />
      <p>{gate.reason}</p>
      {Object.keys(gate.metrics).length > 0 && (
        <dl>
          {Object.entries(gate.metrics).map(([k, v]) => (
            <Fragment key={k}><dt>{k}</dt><dd>{String(v)}</dd></Fragment>
          ))}
        </dl>
      )}
    </section>
  );
}

export default async function StockPage({ params }: { params: Promise<{ date: string; code: string }> }) {
  const { date, code } = await params;
  const r = getDb().getResult(date, code);
  if (!r) notFound();
  return (
    <>
      <p><Link href={`/?date=${date}`}>← 목록</Link></p>
      <h1>{r.name} <span className="muted">{r.code}</span></h1>
      <p className="muted">{date.slice(0, 4)}-{date.slice(4, 6)}-{date.slice(6, 8)} 스캔 결과</p>
      {r.error && <div className="status-warn" role="alert">조회 실패: {r.error}</div>}
      {r.scenario && <h2>시나리오 요약</h2>}
      {r.scenario && <p className="scenario">{r.scenario}</p>}
      <h2>관문별 근거</h2>
      <Gate label="기사" gate={r.news} pass={r.passNews} />
      <Gate label="차트" gate={r.chart} pass={r.passChart} />
      <Gate label="수급" gate={r.flow} pass={r.passFlow} />
    </>
  );
}
