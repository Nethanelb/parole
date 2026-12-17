/** The parents' saved reports (S19c), kept on the phone until they are sent and removed. */
import { getDb, type ParoleDb, type ReportRow } from './db';

export function createReportsRepo(source: () => ParoleDb) {
  return {
    async add(row: Omit<ReportRow, 'id'>): Promise<number> {
      return (await source().reports.add(row)) as number;
    },
    /** Newest first. */
    async all(): Promise<ReportRow[]> {
      return await source().reports.orderBy('ts').reverse().toArray();
    },
    async markSent(id: number, ts = Date.now()): Promise<void> {
      await source().reports.update(id, { sentTs: ts });
    },
    async remove(id: number): Promise<void> {
      await source().reports.delete(id);
    },
  };
}

export type ReportsRepo = ReturnType<typeof createReportsRepo>;

export const reportsRepo: ReportsRepo = createReportsRepo(getDb);
