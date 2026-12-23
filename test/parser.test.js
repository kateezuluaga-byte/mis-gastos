import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, lessons, classify } from '../js/parser.js';
import { DEFAULT_CATEGORIES as categories } from '../js/categories.js';

const now = new Date(2026, 11, 22, 20); // martes
const p = (t, learned) => parseEntry(t, { categories, learned, now });
const one = (t, learned) => { const r = p(t, learned); assert.equal(r.length, 1, t); return r[0]; };

test('valores en formatos colombianos', () => {
  for (const [t, v] of [
    ['almuerzo 25.000', 25000], ['almuerzo $25.000', 25000], ['almuerzo 25,000', 25000], ['almuerzo 25000', 25000],
    ['almuerzo 25k', 25000], ['almuerzo 25 mil', 25000], ['almuerzo 25 mil pesos', 25000], ['uber 12', 12000], ['cafe 6.5k', 6500],
    ['arriendo 1.200.000', 1200000], ["arriendo 1'200.000", 1200000], ['arriendo 1,5 millones', 1500000],
    ['tenis 200 lucas', 200000], ['2 empanadas 5000', 5000], ['25.000 almuerzo', 25000], ['gasté 30.000 en taxi', 30000],
  ]) assert.equal(one(t).amount, v, t);
});

test('clasifica', () => {
  for (const [t, c] of [
    ['almuerzo 25.000', 'salidas'], ['Café con Ana 9.000', 'salidas'], ['D1 45.300', 'apartamento'], ['gasolina 80.000', 'transporte'],
    ['uber cejas 9.000', 'transporte'], ['uñas 40.000', 'personales'], ['me pagaron 3.500.000', 'ingreso'], ['me pagaron la nómina 3.500.000', 'salario'], ['mi mamá me devolvió 80.000', 'reembolso'], ['Omnilife mamá 80.000', 'otros'], ['uber mamá 8.000', 'transporte'], ['pagué la luz 90.000', 'apartamento'], ['xyz 10.000', 'otros'],
  ]) assert.equal(one(t).cat, c, t);
});

test('fechas', () => {
  for (const [t, d] of [
    ['almuerzo 25.000', '2026-12-22'], ['almuerzo 25.000 ayer', '2026-12-21'], ['antier taxi 9.000', '2026-12-20'],
    ['mercado 80.000 el 5', '2026-12-05'], ['mercado 80.000 el 28', '2026-11-28'], ['cine 30.000 el 5 de marzo', '2026-03-05'],
    ['cine 30.000 5 de marzo de 2025', '2025-03-05'], ['cine 30.000 12/03/2025', '2025-03-12'], ['taxi 9.000 el lunes', '2026-12-21'],
    ['taxi 9.000 el martes', '2026-12-15'], ['regalo 50.000 el 30 de diciembre', '2025-12-30'],
  ]) assert.equal(one(t).date, d, t);
});

test('modo ingreso y fecha elegida', () => {
  const inc = (t) => parseEntry(t, { categories, now, income: true, date: '2026-11-30' })[0];
  assert.deepEqual([inc('salario 4.500.000').cat, inc('mamá mercado 80.000').cat, inc('Luis 50.000').cat], ['salario', 'reembolso', 'ingreso']);
  assert.equal(inc('salario 4.500.000').date, '2026-11-30');
  assert.equal(inc('salario 4.500.000 ayer').date, '2026-12-21');
});

test('tarjeta de crédito', () => {
  for (const t of ['almuerzo 25.000 con tarjeta', 'almuerzo con tarjeta de crédito 25.000', 'almuerzo 25.000 con la tc', 'almuerzo 25.000 a crédito']) {
    const r = one(t);
    assert.deepEqual([r.desc, r.amount, r.card], ['Almuerzo', 25000, true], t);
  }
  for (const t of ['almuerzo 25.000', 'cuota manejo tarjeta 15.000', 'almuerzo 25.000 con tarjeta débito', 'me pagaron 50.000 con tarjeta']) assert.equal(one(t).card, false, t);
});

test('varios gastos en una frase', () => {
  const r = p('almuerzo 25.000, uber 12 mil y café 6.000');
  assert.deepEqual(r.map((x) => [x.desc, x.amount, x.cat]), [['Almuerzo', 25000, 'salidas'], ['Uber', 12000, 'transporte'], ['Café', 6000, 'salidas']]);
  assert.equal(one('pan y leche 9.000').desc, 'Pan y leche');
  assert.equal(p('almuerzo').length, 0);
});

test('descripción limpia', () => {
  assert.equal(one('gasté 30.000 en taxi').desc, 'Taxi');
  assert.equal(one('mercado en el Éxito 80.000 ayer').desc, 'Mercado en el Éxito');
});

test('aprende de las correcciones sin dañar palabras conocidas', () => {
  const learned = Object.fromEntries(lessons('Almuerzo Firulais', categories).map((k) => [k, 'trabajo']));
  assert.equal(classify('Firulais baño', categories, learned), 'trabajo');
  assert.equal(classify('Almuerzo', categories, learned), 'salidas');
  assert.equal(classify('constructor', categories, {}), 'otros');
});
