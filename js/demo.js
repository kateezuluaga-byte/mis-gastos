// Datos inventados para ?demo. No se guardan ni se sincronizan.
import { emptyData } from './store.js';
import { iso } from './parser.js';

const SAMPLE = [
  ['Almuerzo', 25000, 'salidas', 9], ['Uber oficina', 12500, 'transporte', 8], ['Merca Z', 310000, 'apartamento', 1], ['D1', 64000, 'apartamento', 2],
  ['Café', 9500, 'salidas', 5], ['Cine', 42000, 'salidas', 1], ['Netflix', 44900, 'plataformas', 1], ['Spotify', 18500, 'plataformas', 1],
  ['Gym', 99000, 'bienestar', 1], ['Vitaminas', 58000, 'bienestar', 1], ['Pila', 480000, 'seguridad', 1], ['Arriendo', 900000, 'apartamento', 1],
  ['Cejas', 55000, 'personales', 1], ['Camiseta', 79000, 'ropa', 1], ['Regalo cumpleaños', 60000, 'regalos', 1], ['Ahorro', 400000, 'ahorro', 1],
];

export function demoData() {
  const data = emptyData();
  const now = new Date();
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  let n = 0;
  const add = (d, amount, desc, cat) => { if (d <= now) data.tx[`demo${n++}`] = { date: iso(d), amount, desc, cat, u: 1 }; };
  for (let back = 0; back < 20; back++) {
    const y = now.getFullYear();
    const m = now.getMonth() - back;
    add(new Date(y, m, 1), 4200000, 'Nómina', 'salario');
    for (const [desc, amount, cat, times] of SAMPLE) {
      for (let i = 0; i < times; i++) add(new Date(y, m, 1 + Math.floor(rnd() * 27)), Math.round((amount * (0.75 + rnd() * 0.5)) / 100) * 100, desc, cat);
    }
  }
  const start = `${now.getFullYear() - 1}-01`;
  const budget = { apartamento: 1400000, transporte: 150000, salidas: 350000, bienestar: 180000, seguridad: 500000, ropa: 100000, regalos: 80000, personales: 90000, plataformas: 80000, ahorro: 400000 };
  for (const [cat, v] of Object.entries(budget)) data.budgets[`${start}|${cat}`] = { v, u: 1 };
  return data;
}
