// Sincronización con un repositorio PRIVADO de GitHub de la propia persona.
const API = 'https://api.github.com/repos/';
const FILE = 'datos.json';
const KEY = 'mis-gastos:sync';

export const loadConfig = () => {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
};
export const saveConfig = (c) =>
  (c ? localStorage.setItem(KEY, JSON.stringify(c)) : localStorage.removeItem(KEY));

export const encode = (text) => {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
};

async function call(cfg, path, opts = {}, accept = 'application/vnd.github+json') {
  const res = await fetch(API + cfg.repo + path, {
    ...opts,
    cache: 'no-store',
    headers: { Accept: accept, Authorization: `Bearer ${cfg.token}` },
  });
  if (res.status === 401) throw new Error('La llave de GitHub no es válida o ya venció.');
  if (res.status === 403) throw new Error('La llave no tiene permiso de escritura en ese repositorio.');
  return res;
}

export async function checkRepo(cfg) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(cfg.repo)) throw new Error('Escribe el repositorio como usuario/nombre.');
  const res = await call(cfg, '');
  if (!res.ok) throw new Error('No encuentro ese repositorio con esa llave.');
  if (!(await res.json()).private) throw new Error('Ese repositorio es público. Usa uno privado para tus finanzas.');
}

export async function syncNow(cfg, store) {
  await checkRepo(cfg);
  for (let attempt = 0; attempt < 3; attempt++) {
    let sha;
    let remote = null;
    const meta = await call(cfg, `/contents/${FILE}`, {}, 'application/vnd.github.object+json');
    if (meta.ok) {
      ({ sha } = await meta.json());
      const raw = await call(cfg, `/contents/${FILE}`, {}, 'application/vnd.github.raw+json');
      if (!raw.ok) throw new Error(`GitHub respondió ${raw.status}.`);
      remote = await raw.text();
      store.absorb(JSON.parse(remote));
    } else if (meta.status !== 404) throw new Error(`GitHub respondió ${meta.status}.`);

    const body = JSON.stringify(store.data);
    if (body === remote) return;
    const put = await call(cfg, `/contents/${FILE}`, {
      method: 'PUT',
      body: JSON.stringify({ message: 'Actualizar datos', content: encode(body), sha }),
    });
    if (put.ok) return;
    if (put.status !== 409 && put.status !== 422) throw new Error(`GitHub respondió ${put.status}.`);
  }
  throw new Error('No se pudo sincronizar. Intenta de nuevo.');
}
