/** The parent gate's sum: two numbers from 2 to 9, asked in words ("seven plus five"). */
export interface GateSum {
  a: number;
  b: number;
}

export const HOLD_MS = 3000;

export function randomSum(random: () => number = Math.random): GateSum {
  const n = () => 2 + Math.floor(random() * 8);
  return { a: n(), b: n() };
}

export function isRightAnswer(sum: GateSum, answer: string): boolean {
  const n = Number.parseInt(answer.trim(), 10);
  return Number.isFinite(n) && n === sum.a + sum.b;
}
