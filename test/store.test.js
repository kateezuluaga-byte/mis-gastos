import test from 'node:test';
import assert from 'node:assert/strict';
import { Store, merge } from '../js/store.js';

test('totales por mes y año', () => {
  const s = new Store();
  s.saveTx({ date: '2026-12-01', amount: 100, desc: 'a', cat: 'salidas' });
  s.saveTx({ date: '2026-11-01', amount: 50, desc: 'b', cat: 'salidas' });
  s.saveTx({ date: '2026-12-02', amount: 500, desc: 'c', cat: 'ingreso' });
  assert.deepEqual(s.totals('2026-12'), { income: 500, expense: 100, byCat: { salidas: 100 }, incomeByCat: { ingreso: 500 }, balance: 400 });
  assert.equal(s.totals('2026').expense, 150);
});

test('el presupuesto se hereda hacia adelante, no hacia atrás', () => {
  const s = new Store();
  s.setBudget('2026-03', 'salidas', 300);
  s.setBudget('2026-06', 'salidas', 400);
  assert.deepEqual(s.budget('2026-02'), {});
  assert.deepEqual(s.budget('2026-05'), { salidas: 300 });
  assert.deepEqual(s.budget('2027-01'), { salidas: 400 });
  s.setBudget('2026-08', 'salidas', 0);
  assert.deepEqual(s.budget('2026-09'), {});
});

test('unir dos dispositivos conserva todo y gana lo más reciente', () => {
  const a = new Store();
  const id = a.saveTx({ date: '2026-12-01', amount: 100, desc: 'a', cat: 'salidas' });
  const b = new Store({ data: structuredClone(a.data) });
  a.saveTx({ date: '2026-12-02', amount: 1, desc: 'solo en a', cat: 'salidas' });
  b.remove('tx', id);
  assert.deepEqual(merge(a.data, b.data).tx, merge(b.data, a.data).tx);
  a.absorb(b.data);
  assert.deepEqual(a.list().map((t) => t.desc), ['solo en a']);
  assert.equal(a.absorb(b.data), false);
});

test('nóminas importadas pasan a Salario; borrar un tipo de ingreso no lo vuelve gasto', () => {
  const base = new Store().data;
  base.tx.a = { date: '2026-01-01', amount: 9, desc: 'Nómina y bono', cat: 'ingreso', u: 1 };
  const s = new Store({ data: base });
  assert.equal(s.data.tx.a.cat, 'salario');
  s.remove('cats', 'salario');
  assert.deepEqual(s.totals('2026').incomeByCat, { ingreso: 9 });
});

test('compras con tarjeta: por pagar y pagadas, sin cambiar el gasto', () => {
  const s = new Store();
  const id = s.saveTx({ date: '2026-12-01', amount: 100, desc: 'a', cat: 'ropa', card: 'due' });
  s.saveTx({ date: '2026-12-01', amount: 30, desc: 'b', cat: 'ropa' });
  assert.deepEqual(s.cardList('due').map((t) => t.id), [id]);
  s.setCard([id], 'paid');
  assert.equal(s.cardList('due').length, 0);
  assert.equal(s.cardList('paid')[0].amount, 100);
  assert.equal(s.totals('2026-12').expense, 130);
});

test('rechaza respaldos ajenos', () => {
  assert.throws(() => new Store().absorb({ hola: 1 }));
  assert.throws(() => new Store().absorb({ version: 1, tx: { x: { amount: 'NaN' } }, cats: {}, budgets: {}, learned: {} }));
});
