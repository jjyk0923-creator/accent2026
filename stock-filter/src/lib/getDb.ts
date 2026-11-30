import { resolve } from 'node:path';
import { openDb } from '../db/db';

export function getDb() {
  return openDb(process.env.STOCK_DB_PATH ?? resolve(process.cwd(), 'data/stock-filter.db'));
}
