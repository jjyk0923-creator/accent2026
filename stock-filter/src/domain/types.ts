export type { Criteria } from './criteria';

export type Candle = {
  date: string; // YYYYMMDD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
};

export type NewsItem = { date: string; title: string };

/** 순매수 수량 */
export type FlowDay = { date: string; individual: number; institution: number; foreign: number };

export type GateResult = {
  pass: boolean;
  reason: string;
  metrics: Record<string, number | string>;
};
