// Datos de la app. Cada registro lleva "u" (última modificación) y al borrarse
// queda marcado con "d"; así dos dispositivos se pueden unir sin pisarse.
import { DEFAULT_CATEGORIES, INCOME } from './categories.js';
import { norm } from './parser.js';

const KEY = 'mis-gastos:v1';
const TABLES = ['tx', 'cats', 'budgets', 'learned'];

export function emptyData() {
  const data = { version: 1, tx: {}, cats: {}, budgets: {}, learned: {} };
  DEFAULT_CATEGORIES.forEach((c, i) => { data.cats[c.id] = { ...c, order: i, u: 0 }; });
  return data;
}

export function merge(a, b) {
  const out = { version: 1 };
  for (const t of TABLES) {
    out[t] = { ...a[t] };
    for (const [id, rec] of Object.entries(b[t] || {})) {
      const mine = out[t][id];
      if (!mine || (rec.u || 0) > (mine.u || 0)) out[t][id] = rec;
    }
  }
  return out;
}

/** Los ingresos importados antes de existir "Salario" pasan a esa categoría. */
function upgrade(data) {
  for (const t of Object.values(data.tx)) {
    if (t.u === 1 && t.cat === INCOME && norm(t.desc).includes('nomina')) Object.assign(t, { cat: 'salario', u: 2 });
  }
  return data;
}

export function validate(x) {
  if (!x || typeof x !== 'object' || x.version !== 1 || TABLES.some((t) => typeof x[t] !== 'object' || !x[t])) {
    throw new Error('El archivo no es un respaldo de esta app.');
  }
  for (const r of Object.values(x.tx)) {
    if (!r.d && !(Number.isFinite(r.amount) && /^\d{4}-\d\d-\d\d$/.test(r.date) && typeof r.desc === 'string')) {
      throw new Error('El respaldo tiene movimientos dañados.');
    }
  }
  return x;
}

export class Store {
  constructor({ storage = null, data = null } = {}) {
    this.storage = storage;
    this.listeners = new Set();
    let saved = null;
    try { saved = JSON.parse(storage?.getItem(KEY) || 'null'); } catch { /* datos ilegibles: se empieza de cero */ }
    this.data = upgrade(merge(emptyData(), data || saved || emptyData()));
  }

  commit() {
    this.storage?.setItem(KEY, JSON.stringify(this.data));
    this.listeners.forEach((f) => f());
  }

  put(table, id, rec) {
    const u = Math.max(Date.now(), (this.data[table][id]?.u || 0) + 1);
    this.data[table][id] = { ...rec, u };
    this.commit();
  }

  putMany(table, entries) {
    const now = Date.now();
    for (const [id, rec] of entries) this.data[table][id] = { ...rec, u: Math.max(now, (this.data[table][id]?.u || 0) + 1) };
    this.commit();
  }

  remove(table, id) {
    const income = table === 'cats' && this.data.cats[id]?.income;
    this.put(table, id, { d: 1, ...(income && { income }) });
  }

  /** Une datos que llegan de un respaldo o de otro dispositivo. */
  absorb(other) {
    const next = upgrade(merge(this.data, validate(other)));
    if (JSON.stringify(next) === JSON.stringify(this.data)) return false;
    this.data = next;
    this.commit();
    return true;
  }

  saveTx(tx) {
    const id = tx.id || crypto.randomUUID();
    this.put('tx', id, { date: tx.date, amount: tx.amount, desc: tx.desc, cat: tx.cat, ...(tx.card && { card: tx.card }) });
    return id;
  }

  get categories() {
    return Object.values(this.data.cats).filter((c) => !c.d).sort((a, b) => a.order - b.order);
  }

  category(id) {
    const c = this.data.cats[id];
    return c && !c.d ? c : this.data.cats[c?.income ? INCOME : 'otros'];
  }

  isIncome(tx) { return !!this.category(tx.cat).income; }

  get learned() {
    return Object.fromEntries(Object.entries(this.data.learned).filter(([, r]) => !r.d).map(([k, r]) => [k, r.cat]));
  }

  /** prefix: '2026' o '2026-12' */
  list(prefix = '') {
    return Object.entries(this.data.tx)
      .filter(([, t]) => !t.d && t.date.startsWith(prefix))
      .map(([id, t]) => ({ id, ...t }))
      .sort((a, b) => b.date.localeCompare(a.date) || b.u - a.u);
  }

  /** Compras con tarjeta de crédito. state: 'due' (por pagar) o 'paid' (pagada). */
  cardList(state) { return this.list().filter((t) => t.card === state && !this.isIncome(t)); }

  setCard(ids, state) {
    this.putMany('tx', ids.map((id) => [id, { ...this.data.tx[id], card: state }]));
  }

  totals(prefix) {
    const r = { income: 0, expense: 0, byCat: {}, incomeByCat: {} };
    for (const t of this.list(prefix)) {
      const { id, income } = this.category(t.cat);
      const map = income ? r.incomeByCat : r.byCat;
      r[income ? 'income' : 'expense'] += t.amount;
      map[id] = (map[id] || 0) + t.amount;
    }
    r.balance = r.income - r.expense;
    return r;
  }

  years() {
    const ys = new Set(this.list().map((t) => t.date.slice(0, 4)));
    ys.add(String(new Date().getFullYear()));
    return [...ys].sort().reverse();
  }

  /** El presupuesto de un mes sigue vigente hasta que se cambie en uno posterior. */
  budget(month) {
    const latest = {};
    for (const [key, r] of Object.entries(this.data.budgets)) {
      const [m, cat] = key.split('|');
      if (r.d || m > month || this.data.cats[cat]?.income || this.data.cats[cat]?.d) continue;
      if (!latest[cat] || m > latest[cat].m) latest[cat] = { m, v: r.v };
    }
    return Object.fromEntries(Object.entries(latest).filter(([, x]) => x.v > 0).map(([c, x]) => [c, x.v]));
  }

  setBudget(month, cat, v) { this.put('budgets', `${month}|${cat}`, { v }); }
}
