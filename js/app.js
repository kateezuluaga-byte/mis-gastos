import { Store } from './store.js';
import { parseEntry, lessons, iso, norm } from './parser.js';
import { FALLBACK, INCOME } from './categories.js';
import { icon, CATEGORY_ICONS } from './icons.js';
import { donut, bars, money, compact, COLORS, REST } from './charts.js';
import { demoData } from './demo.js';
import * as sync from './sync.js';

const VERSION = 5;
const DEMO = new URLSearchParams(location.search).has('demo');
const store = DEMO ? new Store({ data: demoData() }) : new Store({ storage: localStorage });
const $ = (s, root = document) => root.querySelector(s);
const app = $('#app');
const sheet = $('#sheet');

const today = () => iso(new Date());
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const monthName = (m) => `${cap(MONTHS[+m.slice(5) - 1])} ${m.slice(0, 4)}`;
const shiftMonth = (m, n) => iso(new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1)).slice(0, 7);
const dayName = (d) => {
  if (d === today()) return 'Hoy';
  const y = new Date(); y.setDate(y.getDate() - 1);
  if (d === iso(y)) return 'Ayer';
  return `${+d.slice(8)} de ${MONTHS[+d.slice(5, 7) - 1]}`;
};
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const digits = (s) => +String(s).replace(/\D/g, '') || 0;

const ui = { view: 'inicio', month: today().slice(0, 7), year: today().slice(0, 4), q: '', cat: '', kind: '', bar: null, histBar: null, limit: 60 };
const newDraft = () => ({ text: '', picks: {}, income: false, card: false, date: '' });
let draft = newDraft();

// ---------- piezas ----------
const colorOf = (id) => {
  const i = store.categories.findIndex((c) => c.id === id);
  return i >= 0 && i < COLORS.length ? COLORS[i] : REST;
};
const badge = (cat) => `<span class="badge" style="--c:${cat.income ? '#00a894' : colorOf(cat.id)}">${icon(cat.icon)}</span>`;

const txRow = (t, withDay = true) => {
  const c = store.category(t.cat);
  return `<button class="row" data-act="edit" data-id="${esc(t.id)}">${badge(c)}
    <span class="grow"><b>${esc(t.desc)}</b><small>${esc(c.name)}${withDay ? ` · ${dayName(t.date)}` : ''}${t.card && !c.income ? `<span class="tag ${t.card}"> · ${t.card === 'due' ? 'Por pagar' : 'Tarjeta pagada'}</span>` : ''}</small></span>
    <span class="amount${c.income ? ' in' : ''}">${c.income ? '+' : ''}${money(t.amount)}</span></button>`;
};
const empty = (text) => `<p class="empty">${text}</p>`;
const monthPicker = () => `<div class="picker"><button class="round" data-act="month" data-n="-1" aria-label="Mes anterior">${icon('chevron-left')}</button>
  <b>${monthName(ui.month)}</b><button class="round" data-act="month" data-n="1" aria-label="Mes siguiente">${icon('chevron-right')}</button></div>`;
const meter = (value, max) => {
  const state = value > max ? 'over' : value > max * 0.85 ? 'near' : '';
  return `<div class="meter ${state}"><i style="width:${Math.min(100, max ? (value / max) * 100 : 100)}%"></i></div>`;
};

function parts(byCat) {
  const slots = store.categories.slice(0, COLORS.length);
  const main = slots.filter((c) => byCat[c.id]).map((c) => ({ id: c.id, name: esc(c.name), value: byCat[c.id], color: colorOf(c.id) }));
  const shown = new Set(main.map((p) => p.id));
  const rest = Object.entries(byCat).filter(([id]) => !shown.has(id)).reduce((s, [, v]) => s + v, 0);
  if (rest) main.push({ id: '', name: 'Resto', value: rest, color: REST });
  return main;
}

const monthGroup = (key) => {
  const t = store.totals(key);
  return { key, label: monthName(key), short: MONTHS[+key.slice(5) - 1].slice(0, 3), income: t.income, expense: t.expense };
};
const legend = `<div class="legend"><span><i style="background:#00a894"></i>Ingresos</span><span><i style="background:#7457e8"></i>Gastos</span></div>`;
const barDetail = (g) => `<div class="bar-detail"><b>${g.label}</b><span>Ingresos <b>${money(g.income)}</b></span><span>Gastos <b>${money(g.expense)}</b></span>${g.income ? `<span>${g.income >= g.expense ? 'Te quedó' : 'Faltó'} <b>${money(Math.abs(g.income - g.expense))}</b></span>` : ''}</div>`;

// ---------- pantallas ----------
function quickBox() {
  return `<section class="card quick"><div class="between"><label for="quick"><b>${draft.income ? '¿Qué te ingresó?' : '¿Qué gastaste?'}</b></label>
    <div class="switch"><button class="${draft.income ? '' : 'on'}" data-act="kind" data-id="" aria-pressed="${!draft.income}">Gasto</button><button class="${draft.income ? 'on' : ''}" data-act="kind" data-id="1" aria-pressed="${draft.income}">Ingreso</button></div></div>
    <div class="quick-line"><textarea id="quick" rows="1" placeholder="${draft.income ? 'salario 4.500.000' : 'almuerzo 25.000'}" autocomplete="off" enterkeyhint="done">${esc(draft.text)}</textarea>
    <button class="send" data-act="save-quick" aria-label="Guardar">${icon('plus')}</button></div>
    <label class="when">${icon('calendar')}<span>Fecha</span><input type="date" id="quick-date" value="${draft.date || today()}" max="${today()}"></label>
    ${draft.income ? '' : `<label class="when">${icon('credit-card')}<span>Con tarjeta de crédito</span><input type="checkbox" class="toggle" id="quick-card"${draft.card ? ' checked' : ''}></label>`}
    <div id="preview"></div></section>`;
}

function previewHtml() {
  if (!draft.text.trim()) return draft.income ? '<small class="hint">Ejemplos: «salario 4.500.000», «mamá mercado 80.000»</small>' : '<small class="hint">Puedes escribir varios y la fecha: «almuerzo 25.000, uber 12 mil ayer»</small>';
  const items = parsed();
  if (!items.length) return '<small class="hint">Falta el valor. Ejemplo: «almuerzo 25.000»</small>';
  return items.map((t, i) => {
    const c = store.category(t.cat);
    return `<div class="pre">${badge(c)}<span class="grow"><b>${esc(t.desc)}</b><small>${dayName(t.date)}${t.card ? ' · Tarjeta' : ''}</small></span>
      <span class="pre-end"><b>${c.income ? '+' : ''}${money(t.amount)}</b>
      <select data-pick="${i}" aria-label="Categoría de ${esc(t.desc)}">${options(t.cat)}</select></span></div>`;
  }).join('');
}
const options = (sel) => [['Gastos', false], ['Ingresos', true]].map(([label, income]) => `<optgroup label="${label}">${store.categories.filter((c) => !!c.income === income)
  .map((c) => `<option value="${esc(c.id)}"${c.id === sel ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('');

function parsed() {
  return parseEntry(draft.text, { categories: store.categories, learned: store.learned, income: draft.income, date: draft.date || today() })
    .map((t) => {
      const cat = draft.picks[norm(t.desc)] || t.cat;
      const card = (draft.card || t.card) && !store.category(cat).income ? 'due' : '';
      return { ...t, cat, card, guess: t.cat };
    });
}

/** La misma plata medida contra lo que entró en el mes, aparte del presupuesto. */
function incomeCard(t, budget) {
  if (!t.income) {
    return `<section class="card income"><span>Según tus ingresos</span><p class="hint">Anota lo que te ingresó en ${monthName(ui.month).toLowerCase()} para ver si te alcanza.</p>
      <button class="btn soft" data-act="add-income">Anotar ingreso</button></section>`;
  }
  const left = t.balance;
  const over = budget > 0 && t.expense > budget;
  let note = '';
  if (left < 0) note = over ? 'Te pasaste del presupuesto y también de lo que te ingresó.' : 'Vas dentro del presupuesto, pero gastaste más de lo que te ingresó.';
  else if (over) note = 'Te pasaste del presupuesto, pero tus ingresos lo cubren.';
  else if (budget) note = 'Vas bien con tu presupuesto y con tus ingresos.';
  return `<section class="card income"><span>${left >= 0 ? 'Te queda de tus ingresos' : 'Gastaste más de lo que ingresó'}</span>
    <strong class="big">${money(Math.abs(left))}</strong>${meter(t.expense, t.income)}
    <div class="between small"><span>Gastado ${money(t.expense)}</span><span>${pct(t.expense, t.income)}% de ${money(t.income)}</span></div>
    ${note ? `<p class="note ${left < 0 ? 'bad' : 'ok'}">${icon(left < 0 ? 'x' : 'check')}${note}</p>` : ''}</section>`;
}

function inicio() {
  const m = ui.month;
  const t = store.totals(m);
  const budget = Object.values(store.budget(m)).reduce((a, b) => a + b, 0);
  const left = budget - t.expense;
  const months = Array.from({ length: 6 }, (_, i) => monthGroup(shiftMonth(m, i - 5)));
  const sel = months.find((g) => g.key === ui.bar) || months.at(-1);
  const ps = parts(t.byCat);
  const recent = store.list(m).slice(0, 5);
  const top = Object.entries(t.byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const due = store.cardList('due');
  return `<div class="grid">
    <div class="col">${quickBox()}
    <section class="card hero"><div class="between"><span>${budget ? (left >= 0 ? 'Te queda del presupuesto' : 'Te pasaste del presupuesto') : 'Gastado este mes'}</span>
      <span class="pill">${monthName(m)}</span></div>
      <strong class="big">${money(budget ? Math.abs(left) : t.expense)}</strong>
      ${budget ? `${meter(t.expense, budget)}<div class="between small"><span>Gastado ${money(t.expense)}</span><span>${pct(t.expense, budget)}% de ${money(budget)}</span></div>`
    : '<button class="link" data-act="go" data-view="presupuesto">Crear mi presupuesto</button>'}</section>
    ${incomeCard(t, budget)}
    <div class="tiles"><button class="card tile out" data-act="kind-list" data-id="out"><span class="chip">${icon('arrow-up-right')}</span><span>Gastos<b>${money(t.expense)}</b></span></button>
      <button class="card tile inc" data-act="kind-list" data-id="in"><span class="chip">${icon('arrow-down-left')}</span><span>Ingresos<b>${money(t.income)}</b></span></button></div>
    ${due.length ? `<button class="card tile due" data-act="kind-list" data-id="card"><span class="chip">${icon('credit-card')}</span><span class="grow">Tarjeta por pagar<b>${money(sumOf(due))}</b></span><small>${due.length} ${due.length === 1 ? 'compra' : 'compras'}</small>${icon('chevron-right')}</button>` : ''}
    </div>
    <section class="card"><div class="between"><h2>En qué se va</h2><button class="link" data-act="go" data-view="gastos">Ver todo</button></div>
      ${ps.length ? donut(ps, `<small>Gastos</small><b>${compact(t.expense)}</b>`, 'Gastos por categoría') : empty('Aún no hay gastos este mes.')}
      <div class="list">${top.map(([id, v]) => { const c = store.category(id); return `<button class="row slim" data-act="cat" data-id="${esc(id)}"><i class="dot" style="background:${colorOf(id)}"></i><span class="grow">${esc(c.name)}</span><small>${pct(v, t.expense)}%</small><b>${money(v)}</b></button>`; }).join('')}</div></section>
    <section class="card"><div class="between"><h2>Últimos 6 meses</h2>${legend}</div>${bars(months, sel.key)}${barDetail(sel)}</section>
    <section class="card"><div class="between"><h2>Recientes</h2><button class="link" data-act="go" data-view="gastos">Ver todo</button></div>
      <div class="list">${recent.map((x) => txRow(x)).join('') || empty('Escribe tu primer gasto arriba.')}</div></section>
  </div>`;
}

const sumOf = (list) => list.reduce((s, t) => s + t.amount, 0);

function cardView() {
  const due = store.cardList('due');
  const paid = store.cardList('paid');
  const rows = (list, next, label, name) => list.map((t) => `<div class="card-row">${txRow(t)}<button class="round check${next === 'due' ? ' done' : ''}" data-act="card" data-id="${esc(t.id)}" data-to="${next}" aria-label="${label}: ${esc(t.desc)}">${icon(name)}</button></div>`).join('');
  return `<section class="card hero"><span>Tarjeta por pagar</span><strong class="big">${money(sumOf(due))}</strong>
    <div class="between small"><span>${due.length} ${due.length === 1 ? 'compra' : 'compras'}</span></div>
    ${due.length ? '<button class="btn dark" data-act="card-all">Marcar todas como pagadas</button>' : ''}</section>
    <section class="card list"><h2>Por pagar</h2>${due.length ? '<p class="hint">Toca el chulito cuando pagues una compra.</p>' : ''}
    ${rows(due, 'paid', 'Marcar como pagada', 'check') || empty('No tienes compras por pagar.')}</section>
    ${paid.length ? `<section class="card list"><h2>Pagadas</h2>${rows(paid.slice(0, ui.limit), 'due', 'Volver a por pagar', 'check')}
      ${paid.length > ui.limit ? '<button class="btn soft" data-act="more">Ver más</button>' : ''}</section>` : ''}`;
}

function txList() {
  const q = norm(ui.q);
  // Con búsqueda se mira todo el historial; sin ella, solo el mes.
  const all = store.list(q ? '' : ui.month).filter((t) =>
    (!ui.kind || store.isIncome(t) === (ui.kind === 'in')) && (!ui.cat || store.category(t.cat).id === ui.cat) && (!q || norm(`${t.desc} ${store.category(t.cat).name}`).includes(q)));
  const sum = (income) => all.filter((t) => store.isIncome(t) === income).reduce((s, t) => s + t.amount, 0);
  const totals = [ui.kind !== 'in' && `${money(sum(false))} en gastos`, ui.kind !== 'out' && sum(true) > 0 && `${money(sum(true))} en ingresos`].filter(Boolean).join('<br>');
  let day = '';
  const rows = all.slice(0, ui.limit).map((t) => {
    const head = t.date !== day ? `<h3>${dayName(t.date)}${q ? ` de ${t.date.slice(0, 4)}` : ''}</h3>` : '';
    day = t.date;
    return head + txRow(t, false);
  }).join('');
  return `<div class="between small sum"><span>${all.length} movimientos${q ? ' en todo el historial' : ''}</span><b>${totals || money(0)}</b></div>
    ${rows || empty('No hay movimientos aquí.')}${all.length > ui.limit ? '<button class="btn soft" data-act="more">Ver más</button>' : ''}`;
}

function gastos() {
  const used = store.categories.filter((c) => !ui.kind || !!c.income === (ui.kind === 'in'));
  const kinds = [['', 'Todo'], ['out', 'Gastos'], ['in', 'Ingresos'], ['card', 'Tarjeta']];
  const segment = `<div class="segment">${kinds.map(([k, l]) => `<button class="${ui.kind === k ? 'on' : ''}" data-act="kind-list" data-id="${k}">${l}</button>`).join('')}</div>`;
  if (ui.kind === 'card') return segment + cardView();
  return `${segment}${monthPicker()}<label class="search">${icon('search')}<input id="q" type="search" placeholder="Buscar en todo el historial" value="${esc(ui.q)}"></label>
    <div class="chips"><button class="chip-btn${ui.cat ? '' : ' on'}" data-act="filter" data-id="">Todas</button>
    ${used.map((c) => `<button class="chip-btn${ui.cat === c.id ? ' on' : ''}" data-act="filter" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join('')}</div>
    <section class="card list" id="tx">${txList()}</section>`;
}

function presupuesto() {
  const b = store.budget(ui.month);
  const t = store.totals(ui.month);
  const total = Object.values(b).reduce((x, y) => x + y, 0);
  const cats = store.categories.filter((c) => !c.income)
    .sort((x, y) => (b[y.id] || 0) - (b[x.id] || 0));
  const left = total - t.expense;
  return `${monthPicker()}<section class="card hero"><span>Presupuesto del mes</span><strong class="big">${money(total)}</strong>
    ${meter(t.expense, total)}<div class="between small"><span>Gastado ${money(t.expense)}</span><span>${left >= 0 ? `Quedan ${money(left)}` : `Te pasaste por ${money(-left)}`}</span></div></section>${incomeCard(t, total)}
    <section class="card list"><p class="hint">Toca una categoría para cambiar su valor. El cambio aplica desde ${monthName(ui.month).toLowerCase()} en adelante.</p>
    ${cats.map((c) => {
    const max = b[c.id] || 0;
    const v = t.byCat[c.id] || 0;
    const status = !max ? (v ? 'Sin presupuesto' : 'Sin definir') : v > max ? `Te pasaste por ${money(v - max)}` : `Quedan ${money(max - v)}`;
    return `<button class="row bud" data-act="budget" data-id="${esc(c.id)}">${badge(c)}<span class="grow"><span class="between"><b>${esc(c.name)}</b><b>${money(v)}</b></span>
      ${meter(v, max || (v ? 0 : 1))}<span class="between small"><span>${status}</span><span>${max ? `de ${money(max)}` : ''}</span></span></span></button>`;
  }).join('')}</section>`;
}

function historial() {
  const y = ui.year;
  const prev = String(+y - 1);
  const t = store.totals(y);
  const p = store.totals(prev);
  const months = Array.from({ length: 12 }, (_, i) => monthGroup(`${y}-${String(i + 1).padStart(2, '0')}`));
  const sel = months.find((g) => g.key === ui.histBar) || months.findLast((g) => g.expense || g.income) || months[0];
  const withData = months.filter((g) => g.expense).length;
  const cats = store.categories.filter((c) => !c.income && (t.byCat[c.id] || p.byCat[c.id]))
    .sort((a, b) => (t.byCat[b.id] || 0) - (t.byCat[a.id] || 0));
  const incomes = store.categories.filter((c) => c.income && (t.incomeByCat[c.id] || p.incomeByCat[c.id]));
  const ps = parts(t.byCat);
  return `<div class="segment">${store.years().map((x) => `<button class="${x === y ? 'on' : ''}" data-act="year" data-id="${x}">${x}</button>`).join('')}</div>
    <div class="grid"><div class="col"><section class="card hero"><span>Gastado en ${y}</span><strong class="big">${money(t.expense)}</strong>
      <div class="between small"><span>Promedio al mes ${money(withData ? t.expense / withData : 0)}</span><span>${p.expense ? `${prev}: ${money(p.expense)}` : ''}</span></div></section>
      <section class="card"><div class="between"><h2>Mes a mes</h2>${legend}</div>${bars(months, sel.key)}${barDetail(sel)}
      <button class="btn soft" data-act="open-month" data-id="${sel.key}">Ver ${monthName(sel.key).toLowerCase()}</button></section></div>
    <section class="card"><h2>Por categoría</h2>${ps.length ? donut(ps, `<small>${y}</small><b>${compact(t.expense)}</b>`, `Gastos por categoría en ${y}`) : empty('Sin gastos este año.')}
      <table><thead><tr><th>Categoría</th><th>${prev}</th><th>${y}</th></tr></thead><tbody>
      ${cats.map((c) => `<tr><td><i class="dot" style="background:${colorOf(c.id)}"></i>${esc(c.name)}</td><td>${money(p.byCat[c.id] || 0)}</td><td><b>${money(t.byCat[c.id] || 0)}</b></td></tr>`).join('')}
      </tbody></table></section>
    ${incomes.length ? `<section class="card"><h2>Ingresos</h2><table><thead><tr><th>Tipo</th><th>${prev}</th><th>${y}</th></tr></thead><tbody>
      ${incomes.map((c) => `<tr><td>${esc(c.name)}</td><td>${money(p.incomeByCat[c.id] || 0)}</td><td><b>${money(t.incomeByCat[c.id] || 0)}</b></td></tr>`).join('')}
      </tbody></table></section>` : ''}</div>`;
}

const VIEWS = { inicio, gastos, presupuesto, historial };
const NAV = [['inicio', 'house', 'Inicio'], ['gastos', 'receipt-text', 'Movimientos'], ['presupuesto', 'target', 'Presupuesto'], ['historial', 'history', 'Historial']];

function render() {
  const nav = NAV.map(([v, i, l]) => `<button class="${ui.view === v ? 'on' : ''}" data-act="go" data-view="${v}"${ui.view === v ? ' aria-current="page"' : ''}>${icon(i)}<span>${l}</span></button>`);
  nav.splice(2, 0, `<button class="fab" data-act="add" aria-label="Agregar gasto">${icon('plus')}</button>`);
  app.innerHTML = `<header><div class="brand"><img src="icons/icon-192.png" alt="" width="46" height="46"><div><small>${DEMO ? 'Datos de ejemplo' : 'Mis gastos'}</small><h1>${ui.view === 'inicio' ? monthName(ui.month) : NAV.find((n) => n[0] === ui.view)[2]}</h1></div></div>
    <div class="head-btns"><button class="round" id="sync-btn" data-act="sync" aria-label="Sincronizar"></button>
    <button class="round" data-act="settings" aria-label="Ajustes">${icon('settings')}</button></div></header>
    <main class="${ui.view}">${VIEWS[ui.view]()}</main><nav>${nav.join('')}</nav>`;
  if ($('#preview')) $('#preview').innerHTML = previewHtml();
  paintSync();
}

let toastTimer;
function toast(text, undo) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(text)}</span>${undo ? '<button>Deshacer</button>' : ''}`;
  // Un <dialog> modal tapa todo lo que está fuera de él.
  (sheet.open ? sheet : document.body).append(el);
  el.className = 'show';
  if (undo) $('button', el).onclick = () => { undo(); el.className = ''; };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, undo ? 6000 : 3500);
}

// ---------- hojas ----------
function openSheet(title, body) {
  sheet.innerHTML = `<div class="between"><h2>${esc(title)}</h2><button class="round" data-act="close" aria-label="Cerrar">${icon('x')}</button></div>${body}`;
  if (!sheet.open) sheet.showModal();
}

function editTx(id) {
  const t = store.data.tx[id];
  if (!t || t.d) return;
  openSheet('Editar movimiento', `<form data-form="tx" data-id="${esc(id)}">
    <label>Valor<input name="amount" inputmode="numeric" data-money value="${t.amount.toLocaleString('es-CO')}" required></label>
    <label>Descripción<input name="desc" value="${esc(t.desc)}" maxlength="120" required></label>
    <label>Categoría<select name="cat">${options(store.category(t.cat).id)}</select></label>
    <label>Fecha<input name="date" type="date" value="${t.date}" required></label>
    ${store.isIncome(t) ? '' : `<label>Pago<select name="card">${[['', 'Efectivo, débito o transferencia'], ['due', 'Tarjeta de crédito: por pagar'], ['paid', 'Tarjeta de crédito: pagada']]
    .map(([v, l]) => `<option value="${v}"${(t.card || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`}
    <div class="actions"><button type="button" class="btn danger" data-act="delete-tx" data-id="${esc(id)}">${icon('trash-2')}Borrar</button><button class="btn">Guardar</button></div></form>`);
}

function editBudget(id) {
  const v = store.budget(ui.month)[id] || 0;
  openSheet(store.category(id).name, `<form data-form="budget" data-id="${esc(id)}">
    <label>Presupuesto al mes<input name="v" inputmode="numeric" data-money value="${v ? v.toLocaleString('es-CO') : ''}" placeholder="0"></label>
    <p class="hint">Aplica desde ${monthName(ui.month).toLowerCase()} en adelante. Déjalo en 0 para quitarlo.</p>
    <div class="actions"><button class="btn">Guardar</button></div></form>`);
}

function settings() {
  const cfg = sync.loadConfig();
  openSheet('Ajustes', `<section><h3>Sincronizar celular y PC</h3>
    ${cfg ? `<p class="hint">Conectado a <b>${esc(cfg.repo)}</b>. ${syncState.error ? esc(syncState.error) : 'Se sincroniza solo.'}</p>
      <button class="btn soft" data-act="disconnect">Desconectar este dispositivo</button>`
    : `<p class="hint">Tus datos se guardan en un repositorio privado tuyo de GitHub.</p><form data-form="sync">
      <label>Repositorio privado<input name="repo" placeholder="usuario/mis-gastos-datos" autocapitalize="off" autocorrect="off" required></label>
      <label>Llave de GitHub<input name="token" type="password" placeholder="github_pat_…" autocomplete="off" required></label>
      <button class="btn">Conectar</button></form>`}</section>
    <section><h3>Categorías</h3><div class="chips wrap">${store.categories.map((c) => `<button class="chip-btn" data-act="edit-cat" data-id="${esc(c.id)}">${esc(c.name)}</button>`).join('')}
      <button class="chip-btn on" data-act="edit-cat" data-id="">Nueva</button></div></section>
    <section><h3>Respaldo</h3><div class="actions"><button class="btn soft" data-act="export">${icon('download')}Descargar</button>
      <label class="btn soft">${icon('upload')}Cargar<input id="import" type="file" accept="application/json,.json" hidden></label></div></section><p class="hint">Versión ${VERSION}</p>`);
}

function editCat(id) {
  const c = id ? store.category(id) : { name: '', icon: 'tag', words: '' };
  const fixed = [FALLBACK, INCOME].includes(id);
  openSheet(id ? 'Editar categoría' : 'Nueva categoría', `<form data-form="cat" data-id="${esc(id)}">
    <label>Nombre<input name="name" value="${esc(c.name)}" maxlength="30" required></label>
    <label>Palabras que la identifican<textarea name="words" rows="3" placeholder="mamá papá sobrino">${esc(c.words || '')}</textarea></label>
    ${id ? '' : '<label class="check"><input type="checkbox" name="income">Es un ingreso, no un gasto</label>'}
    <fieldset><legend>Ícono</legend><div class="icons">${CATEGORY_ICONS.map((n) => `<label><input type="radio" name="icon" value="${n}"${n === c.icon ? ' checked' : ''}>${icon(n)}</label>`).join('')}</div></fieldset>
    <div class="actions">${id && !fixed ? `<button type="button" class="btn danger" data-act="delete-cat" data-id="${esc(id)}">Borrar</button>` : ''}<button class="btn">Guardar</button></div></form>`);
}

// ---------- sincronización ----------
const syncState = { busy: false, pending: false, error: '', timer: 0 };
function paintSync() {
  const b = $('#sync-btn');
  if (!b) return;
  const cfg = !DEMO && sync.loadConfig();
  b.innerHTML = icon(!cfg || syncState.error ? 'cloud-off' : syncState.busy ? 'refresh-cw' : 'cloud');
  b.classList.toggle('spin', syncState.busy);
  b.classList.toggle('bad', !!syncState.error);
}
async function runSync(loud = false) {
  const cfg = !DEMO && sync.loadConfig();
  if (!cfg) return;
  if (syncState.busy) { syncState.pending = true; return; }
  syncState.busy = true;
  syncState.pending = false;
  paintSync();
  try {
    await sync.syncNow(cfg, store);
    syncState.error = '';
    if (loud) toast('Todo sincronizado');
  } catch (e) {
    syncState.error = navigator.onLine && !(e instanceof TypeError) ? e.message : 'Sin conexión. Se guardó en este dispositivo.';
    if (loud) toast(syncState.error);
  }
  syncState.busy = false;
  paintSync();
  if (syncState.pending) queueSync();
}
function queueSync() {
  clearTimeout(syncState.timer);
  syncState.timer = setTimeout(runSync, 1500);
}

store.listeners.add(() => {
  // No redibujar mientras alguien escribe: se perdería el foco.
  const typing = ['quick', 'q'].includes(document.activeElement?.id);
  if (!typing) render();
  if (syncState.busy) syncState.pending = true; else queueSync();
});

// ---------- acciones ----------
function saveQuick() {
  const items = parsed();
  if (!items.length) { toast('Escribe qué fue y cuánto. Ejemplo: almuerzo 25.000'); return; }
  $('#quick')?.blur();
  const ids = items.map((t) => {
    if (t.cat !== t.guess) learn(t.desc, t.cat);
    return store.saveTx(t);
  });
  draft = newDraft();
  ui.month = items[0].date.slice(0, 7);
  render();
  toast(items.length === 1 ? `Guardado en ${store.category(items[0].cat).name}` : `${items.length} movimientos guardados`,
    () => ids.forEach((id) => store.remove('tx', id)));
}
const learn = (desc, cat) => lessons(desc, store.categories).forEach((k) => store.put('learned', k, { cat }));

const go = (view) => { ui.view = view; ui.limit = 60; render(); scrollTo(0, 0); };

const actions = {
  go: (d) => { if (d.view === 'gastos') { ui.cat = ''; ui.q = ''; ui.kind = ''; } go(d.view); },
  add: () => { if (ui.view !== 'inicio') go('inicio'); scrollTo(0, 0); $('#quick').focus(); },
  'save-quick': saveQuick,
  kind: (d) => { draft.income = !!d.id; draft.picks = {}; render(); $('#quick').focus(); },
  'add-income': () => {
    draft.income = true;
    draft.picks = {};
    // En un mes pasado se propone su último día en vez de la fecha de hoy.
    if (ui.month < today().slice(0, 7)) draft.date = iso(new Date(+ui.month.slice(0, 4), +ui.month.slice(5), 0));
    actions.add();
    render();
    $('#quick').focus();
  },
  'kind-list': (d) => { ui.kind = d.id; ui.cat = ''; if (ui.view !== 'gastos') ui.q = ''; go('gastos'); },
  month: (d) => { ui.month = shiftMonth(ui.month, +d.n); ui.limit = 60; render(); },
  year: (d) => { ui.year = d.id; ui.histBar = null; render(); },
  bar: (d) => { if (ui.view === 'historial') ui.histBar = d.id; else ui.bar = d.id; render(); },
  'open-month': (d) => { ui.month = d.id; ui.cat = ''; ui.kind = ''; ui.q = ''; go('gastos'); },
  arc: (d) => { if (ui.view === 'inicio' && d.id) actions.cat(d); },
  cat: (d) => { ui.cat = d.id; ui.kind = ''; ui.q = ''; go('gastos'); },
  filter: (d, el) => {
    ui.cat = d.id; ui.limit = 60; $('#tx').innerHTML = txList();
    el.parentElement.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('on', b === el));
  },
  more: () => { ui.limit += 100; if (ui.kind === 'card') render(); else $('#tx').innerHTML = txList(); },
  card: (d) => {
    store.setCard([d.id], d.to);
    toast(d.to === 'paid' ? 'Marcada como pagada' : 'Vuelve a estar por pagar', () => store.setCard([d.id], d.to === 'paid' ? 'due' : 'paid'));
  },
  'card-all': () => {
    const ids = store.cardList('due').map((t) => t.id);
    store.setCard(ids, 'paid');
    toast(`${ids.length} ${ids.length === 1 ? 'compra pagada' : 'compras pagadas'}`, () => store.setCard(ids, 'due'));
  },
  edit: (d) => editTx(d.id),
  budget: (d) => editBudget(d.id),
  settings,
  close: () => sheet.close(),
  sync: () => { if (!DEMO && sync.loadConfig()) runSync(true); else settings(); },
  disconnect: () => { sync.saveConfig(null); syncState.error = ''; paintSync(); settings(); },
  'edit-cat': (d) => editCat(d.id),
  'delete-tx': (d) => {
    const old = store.data.tx[d.id];
    sheet.close();
    store.remove('tx', d.id);
    toast('Movimiento borrado', () => store.put('tx', d.id, old));
  },
  'delete-cat': (d) => {
    const old = store.data.cats[d.id];
    sheet.close();
    store.remove('cats', d.id);
    toast(`Categoría borrada. Sus movimientos pasan a ${old.income ? 'Otros ingresos' : 'Otros'}.`, () => store.put('cats', d.id, old));
  },
  export: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(store.data)], { type: 'application/json' }));
    a.download = `mis-gastos-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

const forms = {
  tx: (f, id) => {
    const amount = digits(f.amount);
    if (!amount) return toast('Escribe un valor mayor que cero');
    const old = store.data.tx[id];
    sheet.close();
    if (f.cat !== old.cat) learn(f.desc, f.cat);
    store.saveTx({ id, amount, desc: f.desc.trim(), cat: f.cat, date: f.date, card: f.card });
    return toast('Guardado');
  },
  budget: (f, id) => { sheet.close(); store.setBudget(ui.month, id, digits(f.v)); },
  cat: (f, id) => {
    const words = norm(f.words).split(/[^a-z0-9ñ]+/).filter(Boolean).join(' ');
    const old = id ? store.data.cats[id] : { order: Math.max(...store.categories.map((c) => c.order)) + 1, ...(f.income && { income: true }) };
    sheet.close();
    store.put('cats', id || crypto.randomUUID(), { ...old, name: f.name.trim(), icon: f.icon || 'tag', words });
  },
  sync: async (f) => {
    const cfg = { repo: f.repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), token: f.token.trim() };
    try {
      if (DEMO) throw new Error('En modo de ejemplo no se sincroniza.');
      await sync.checkRepo(cfg);
      sync.saveConfig(cfg);
      sheet.close();
      await runSync(true);
      render();
    } catch (e) { toast(e.message); }
  },
};

document.addEventListener('click', (e) => {
  if (e.target === sheet) { sheet.close(); return; }
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act](el.dataset, el);
});
document.addEventListener('submit', (e) => {
  e.preventDefault();
  forms[e.target.dataset.form](Object.fromEntries(new FormData(e.target)), e.target.dataset.id);
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'quick' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveQuick(); }
  if (e.target.matches?.('.bar') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); actions.bar(e.target.dataset); }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'quick') {
    draft.text = el.value;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
    $('#preview').innerHTML = previewHtml();
  } else if (el.id === 'quick-card') {
    draft.card = el.checked;
    $('#preview').innerHTML = previewHtml();
  } else if (el.id === 'quick-date') {
    draft.date = el.value;
    $('#preview').innerHTML = previewHtml();
  } else if (el.id === 'q') {
    ui.q = el.value; ui.limit = 60;
    $('#tx').innerHTML = txList();
  } else if ('money' in el.dataset) {
    el.value = digits(el.value) ? digits(el.value).toLocaleString('es-CO') : '';
  }
});
document.addEventListener('change', async (e) => {
  if (e.target.dataset.pick) {
    draft.picks[norm(parsed()[+e.target.dataset.pick].desc)] = e.target.value;
    $('#preview').innerHTML = previewHtml();
  } else if (e.target.id === 'import') {
    try {
      const changed = store.absorb(JSON.parse(await e.target.files[0].text()));
      sheet.close();
      toast(changed ? 'Respaldo cargado' : 'Ya tenías estos datos');
    } catch (err) { toast(err instanceof SyntaxError ? 'Ese archivo no es un respaldo de esta app.' : err.message); }
  }
});
document.addEventListener('pointerover', (e) => {
  const bar = e.pointerType === 'mouse' && e.target.closest('.bar');
  if (bar) bar.closest('section').querySelector('.bar-detail').outerHTML = barDetail(monthGroup(bar.dataset.id));
});
document.addEventListener('visibilitychange', () => { if (document.hidden) return;
  // Si la app quedó abierta de un día para otro, la fecha debe volver a ser la de hoy.
  if (!draft.text && !draft.date && !draft.card && !sheet.open && ui.view === 'inicio') render();
  runSync();
});
addEventListener('online', () => runSync());

render();
runSync();
if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
