// KIS 엔드포인트별 경로/TR ID/필드명은 모두 이 파일에 모은다. 대부분 미검증이다 (docs/kis-api-notes.md).
import type { KisClient } from './client';
import type { Candle, FlowDay, NewsItem } from '../domain/types';

type Row = Record<string, string>;
type ListResponse = { output?: Row[]; output2?: Row[] };

const BASE = '/uapi/domestic-stock/v1';
const PATHS = {
  volumeRank: { path: `${BASE}/quotations/volume-rank`, tr: 'FHPST01710000' },
  fluctuationRank: { path: `${BASE}/ranking/fluctuation`, tr: 'FHPST01700000' },
  news: { path: `${BASE}/quotations/news-title`, tr: 'FHKST01011800' },
  candles: { path: `${BASE}/quotations/inquire-daily-itemchartprice`, tr: 'FHKST03010100' },
  investor: { path: `${BASE}/quotations/inquire-investor`, tr: 'FHKST01010900' },
} as const;

const num = (s: string | undefined): number => {
  const t = (s ?? '').replace(/,/g, '').trim();
  return t === '' ? Number.NaN : Number(t);
};

function kstToday(): string {
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  return kst.toISOString().slice(0, 10).replace(/-/g, '');
}

function daysBefore(yyyymmdd: string, days: number): string {
  const d = new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8)));
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

export async function fetchPoolCandidates(
  client: KisClient,
  top: { volume: number; fluctuation: number },
): Promise<{ code: string; name: string }[]> {
  const common = {
    FID_COND_MRKT_DIV_CODE: 'J', FID_COND_SCR_DIV_CODE: '20171', FID_INPUT_ISCD: '0000',
    FID_DIV_CLS_CODE: '0', FID_BLNG_CLS_CODE: '0', FID_TRGT_CLS_CODE: '111111111',
    FID_TRGT_EXLS_CLS_CODE: '0000000000', FID_INPUT_PRICE_1: '', FID_INPUT_PRICE_2: '', FID_VOL_CNT: '',
  };
  const vol = await client.get<ListResponse>(PATHS.volumeRank.path, PATHS.volumeRank.tr, common);
  const fluc = await client.get<ListResponse>(PATHS.fluctuationRank.path, PATHS.fluctuationRank.tr, {
    ...common, fid_rank_sort_cls_code: '0', fid_rsfl_rate1: '', fid_rsfl_rate2: '',
  });
  const byCode = new Map<string, string>();
  for (const r of (vol.output ?? []).slice(0, top.volume)) byCode.set(r.mksc_shrn_iscd, r.hts_kor_isnm);
  for (const r of (fluc.output ?? []).slice(0, top.fluctuation)) byCode.set(r.stck_shrn_iscd, r.hts_kor_isnm);
  return [...byCode.entries()]
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
}

export async function fetchNews(client: KisClient, code: string): Promise<NewsItem[]> {
  const res = await client.get<ListResponse>(PATHS.news.path, PATHS.news.tr, {
    FID_NEWS_OFER_ENTP_CODE: '', FID_COND_MRKT_CLS_CODE: '', FID_INPUT_ISCD: code,
    FID_TITL_CNTT: '', FID_INPUT_DATE_1: '', FID_INPUT_HOUR_1: '', FID_RANK_SORT_CLS_CODE: '',
    FID_INPUT_SRNO: '',
  });
  return (res.output ?? []).map((r) => ({ date: r.data_dt, title: r.hts_pbnt_titl_cntt }));
}

export async function fetchCandles(
  client: KisClient,
  code: string,
  count: number,
  opts: { today?: string } = {},
): Promise<Candle[]> {
  const today = opts.today ?? kstToday();
  const res = await client.get<ListResponse>(PATHS.candles.path, PATHS.candles.tr, {
    FID_COND_MRKT_DIV_CODE: 'J', FID_INPUT_ISCD: code,
    FID_INPUT_DATE_1: daysBefore(today, Math.ceil(count * 1.6) + 10), FID_INPUT_DATE_2: today,
    FID_PERIOD_DIV_CODE: 'D', FID_ORG_ADJ_PRC: '0',
  });
  return (res.output2 ?? [])
    .map((r) => ({
      date: r.stck_bsop_date, open: num(r.stck_oprc), high: num(r.stck_hgpr),
      low: num(r.stck_lwpr), close: num(r.stck_clpr), volume: num(r.acml_vol),
    }))
    .filter((c) => c.date && [c.open, c.high, c.low, c.close, c.volume].every(Number.isFinite))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export async function fetchFlow(client: KisClient, code: string, days: number): Promise<FlowDay[]> {
  const res = await client.get<ListResponse>(PATHS.investor.path, PATHS.investor.tr, {
    FID_COND_MRKT_DIV_CODE: 'J', FID_INPUT_ISCD: code,
  });
  return (res.output ?? [])
    .map((r) => ({
      date: r.stck_bsop_date, individual: num(r.prsn_ntby_qty),
      institution: num(r.orgn_ntby_qty), foreign: num(r.frgn_ntby_qty),
    }))
    .filter((f) => f.date && [f.individual, f.institution, f.foreign].every(Number.isFinite))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
    .slice(-days);
}
