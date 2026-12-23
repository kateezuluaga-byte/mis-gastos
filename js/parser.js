// Convierte texto libre ("almuerzo 25.000, uber 12 mil ayer") en movimientos.
import { FALLBACK, INCOME } from './categories.js';

// Sin tildes, pero conserva la ñ ("uñas" no es "unas").
export const norm = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC').replace(/\s+/g, ' ').trim();

export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DAYS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const STOP = new Set('de del la el los las un una unos unas en con para por y a al mi mis me que lo le se su gaste pague compre fue hoy ayer pago'.split(' '));
const INCOME_PHRASE = /\b(me (pag|consign|transfiri|deposit|entr|lleg|gir)(o|aron|eron)|me (devolvio|devolvieron|dio|dieron|puso|pusieron)|recibi|gane|vendi)\b/;

// Quita tildes sin cambiar la longitud, para usar los mismos índices en ambos textos.
const flat = (s) => [...s].map((c) => c.normalize('NFD')[0].toLowerCase()).join('');

function validDate(y, m, d) {
  const x = new Date(y, m, d);
  return x.getMonth() === m && x.getDate() === d ? x : null;
}

function extractDate(text, now) {
  const day = (n) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n);
  // Sin año explícito, una fecha futura se entiende como la anterior.
  const past = (m, d, y) => {
    if (y != null) return validDate(y, m, d);
    const x = validDate(now.getFullYear(), m, d);
    return x && x > now ? validDate(now.getFullYear() - 1, m, d) : x;
  };
  const rules = [
    [/\b(anteayer|antier|antes de ayer)\b/, () => day(2)],
    [/\bayer\b/, () => day(1)],
    [/\bhoy\b/, () => day(0)],
    [new RegExp(`\\b(?:el )?(\\d{1,2}) de (${MONTHS.join('|')})(?: (?:de |del )?(20\\d\\d))?\\b`),
      (m) => past(MONTHS.indexOf(m[2]), +m[1], m[3] ? +m[3] : null)],
    [/\b(?:el )?(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?(?![\d/.,-])/,
      (m) => past(+m[2] - 1, +m[1], m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : null)],
    [new RegExp(`\\b(?:el )?(?:pasado )?(${DAYS.join('|')})(?: pasado)?\\b`),
      (m) => day(((now.getDay() - DAYS.indexOf(m[1]) + 7) % 7) || 7)],
    [/\bel (?:dia )?(\d{1,2})\b(?![.,']?\d)(?!\s*(?:mil|k|m|lucas?|lukas?|palos?|millon(?:es)?)\b)/, (m) => {
      const month = now.getMonth() - (+m[1] > now.getDate() ? 1 : 0);
      const first = new Date(now.getFullYear(), month, 1);
      return validDate(first.getFullYear(), first.getMonth(), +m[1]);
    }],
  ];
  const f = flat(text);
  for (const [re, fn] of rules) {
    const m = re.exec(f);
    if (!m) continue;
    const date = fn(m);
    if (date) return { date: iso(date), rest: text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length) };
  }
  return { date: null, rest: text };
}

const UNIT = { mil: 1e3, k: 1e3, luca: 1e3, lucas: 1e3, luka: 1e3, lukas: 1e3, m: 1e6, millon: 1e6, millones: 1e6, palo: 1e6, palos: 1e6 };
const NUM = /(?<![\w.,])\$?\s?(\d[\d.,']*)\s*(mil|k|lucas?|lukas?|m|millon(?:es)?|palos?)?(?![\w])(?:\s*(?:de\s+)?(?:pesos|cop)\b)?/g;

function toNumber(raw, unit) {
  const s = raw.replace(/[.,']+$/, '');
  let n;
  if (/^\d{1,3}([.,']\d{3})+$/.test(s) && !unit) n = +s.replace(/\D/g, '');
  else if (/^\d+[.,]\d{1,2}$/.test(s) || (unit && /^\d+[.,]\d+$/.test(s))) n = +s.replace(',', '.');
  else n = +s.replace(/\D/g, '');
  return Math.round(n * (unit ? UNIT[unit] : 1));
}

function extractAmount(text) {
  const f = flat(text);
  const found = [...f.matchAll(NUM)].map((m) => {
    const amount = toNumber(m[1], m[2]);
    return { m, amount, clear: !!m[2] || amount >= 1000 };
  }).filter((x) => x.amount > 0);
  if (!found.length) return null;
  const clear = found.filter((x) => x.clear);
  const pick = clear.length ? clear.reduce((a, b) => (b.amount > a.amount ? b : a)) : found.at(-1);
  // En Colombia "uber 12" quiere decir 12 mil.
  const amount = pick.clear ? pick.amount : pick.amount * 1000;
  const { index } = pick.m;
  return { amount, rest: text.slice(0, index) + ' ' + text.slice(index + pick.m[0].length) };
}

export const tokens = (desc) =>
  norm(desc).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 1 && !STOP.has(w));

/**
 * learned: { palabraOFrase: idCategoria } — lo que la persona ha corregido manda.
 * income: true si ya se sabe que es un ingreso.
 */
export function classify(desc, all, learned = {}, income = false) {
  const phrase = norm(desc);
  const isIncome = income || INCOME_PHRASE.test(phrase);
  const categories = isIncome ? all.filter((c) => c.income) : all;
  const exists = (id) => categories.some((c) => c.id === id);
  if (Object.hasOwn(learned, phrase) && exists(learned[phrase])) return learned[phrase];
  const words = tokens(desc);
  const byField = (field) => {
    for (const w of words) {
      const hit = categories.find((c) => (field === 'strong' || !c.income || isIncome) && (c[field] || '').split(' ').includes(w));
      if (hit) return hit.id;
    }
    return null;
  };
  const byName = () => categories.find((c) => words.includes(norm(c.name)))?.id;
  const byLearned = () => learned[words.find((w) => Object.hasOwn(learned, w) && exists(learned[w]))];
  return byName() || byField('strong') || byLearned() || byField('words') || (isIncome ? INCOME : FALLBACK);
}

/** Qué recordar cuando se corrige una categoría: la frase y sus palabras no conocidas. */
export function lessons(desc, categories) {
  const known = new Set(categories.flatMap((c) => `${c.strong || ''} ${c.words || ''}`.split(' ')));
  const words = tokens(desc).filter((w) => w.length > 3 && !known.has(w) && !/^\d+$/.test(w));
  return [...new Set([norm(desc), ...words])].filter(Boolean);
}

// "con tarjeta" es crédito, salvo que diga débito. "Cuota de manejo tarjeta" no cuenta.
const CARD = /\b(?:con (?:la |mi )?(?:tarjeta|tc)(?: de)?(?: credito)?|a credito)\b(?!\s*(?:de )?debito)/;

function extractCard(text) {
  const m = CARD.exec(flat(text));
  return m ? { card: true, rest: `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}` } : { card: false, rest: text };
}

function clean(s) {
  const t = s.replace(/\s+/g, ' ').trim()
    .replace(/^(?:hoy |ayer )?(?:me )?(?:gast[eé]|pagu[eé]|compr[eé])\s+/i, '')
    .replace(/^(?:(?:en|de|por|el|la|los|las|un|una)\s+)+/i, '')
    .replace(/(?:\s+(?:en|de|por|el|a|con|y))+$/i, '')
    .replace(/^[\s,.:;$-]+|[\s,.:;$-]+$/g, '');
  return t ? t[0].toUpperCase() + t.slice(1) : '';
}

function split(text) {
  const parts = text.split(/\n|;|,(?=\s)|\s\+\s|\s+y\s+/i);
  const seps = text.match(/\n|;|,(?=\s)|\s\+\s|\s+y\s+/gi) || [];
  // Solo se separa donde cada pedazo tiene su propio valor ("pan y leche 9.000" es uno).
  const out = [];
  let acc = '';
  parts.forEach((p, i) => {
    acc += p;
    if (extractAmount(extractDate(acc, new Date()).rest)) { out.push(acc); acc = ''; } else acc += seps[i] ?? '';
  });
  if (acc.trim()) { if (out.length) out[out.length - 1] += ' ' + acc; else out.push(acc); }
  return out;
}

/** date: fecha para lo que no traiga una escrita. */
export function parseEntry(text, { categories, learned = {}, now = new Date(), date: chosen = iso(now), income = false }) {
  return split(text).flatMap((piece) => {
    const { card, rest: plain } = extractCard(piece);
    const { date, rest } = extractDate(plain, now);
    const found = extractAmount(rest);
    if (!found) return [];
    const cat = classify(found.rest, categories, learned, income);
    const category = categories.find((c) => c.id === cat);
    return [{ date: date || chosen, amount: found.amount, desc: clean(found.rest) || category?.name || 'Gasto', cat, card: card && !category?.income }];
  });
}
