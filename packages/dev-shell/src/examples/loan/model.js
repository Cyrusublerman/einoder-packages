/** Loan — repayment maths for the example tool. No DOM. */
export const FREQUENCIES = Object.freeze({ monthly: 12, fortnightly: 26, weekly: 52 });

export class Loan {
  constructor({ principal, ratePct, years, frequency = 'monthly' }) {
    this.principal = principal;
    this.ratePct = ratePct;
    this.years = years;
    this.perYear = FREQUENCIES[frequency] ?? 12;
  }

  get periods() { return Math.round(this.years * this.perYear); }
  get periodRate() { return this.ratePct / 100 / this.perYear; }

  /** Fixed repayment per period (standard amortisation formula). */
  payment() {
    const r = this.periodRate;
    const n = this.periods;
    if (n <= 0) return 0;
    if (r === 0) return this.principal / n;
    return (this.principal * r) / (1 - (1 + r) ** -n);
  }

  /** One row per year: paid, interest and closing balance. */
  schedule() {
    const pay = this.payment();
    const rows = [];
    let balance = this.principal;
    for (let year = 1; year <= Math.ceil(this.years); year++) {
      let paid = 0;
      let interest = 0;
      for (let p = 0; p < this.perYear && balance > 1e-9; p++) {
        const i = balance * this.periodRate;
        const step = Math.min(pay, balance + i);
        interest += i;
        paid += step;
        balance = balance + i - step;
      }
      rows.push({ year, paid, interest, balance: Math.max(0, balance) });
    }
    return rows;
  }

  totalInterest() {
    return this.payment() * this.periods - this.principal;
  }
}
