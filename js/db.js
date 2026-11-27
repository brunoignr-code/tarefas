// Armazenamento local em IndexedDB. Tudo fica só neste aparelho.

const STORES = ['lists', 'tasks', 'log', 'meta', 'notes'];
// v41: versão 2 acrescenta "notes". O service worker abre sem versão e nunca atrapalha a troca.
const DB_VERSION = 2;
let database;

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// O app de verdade usa o banco "tarefas"; a demonstração (v31), um banco próprio ("tarefas-demo").
// onBlocked: outra aba aberta com a versão antiga segura a atualização do banco até ser fechada.
export async function openDb(name = 'tarefas', { onBlocked } = {}) {
  const request = indexedDB.open(name, DB_VERSION);
  request.onupgradeneeded = () => {
    STORES.forEach((store) => {
      if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store, { keyPath: 'id' });
    });
  };
  request.onblocked = () => onBlocked?.();
  database = await promisify(request);
  // Uma versão mais nova do app (em outra aba) quer atualizar o banco: esta aba solta e recarrega.
  database.onversionchange = () => {
    database.close();
    location.reload();
  };
}

const store = (name, mode = 'readonly') => database.transaction(name, mode).objectStore(name);

export const getAll = (name) => promisify(store(name).getAll());
export const put = (name, value) => promisify(store(name, 'readwrite').put(value));
export const remove = (name, id) => promisify(store(name, 'readwrite').delete(id));

/** Substitui todos os dados de uma vez; se algo falhar, nada muda. */
export function replaceAll(data) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORES, 'readwrite');
    STORES.forEach((name) => {
      const target = transaction.objectStore(name);
      target.clear();
      (data[name] || []).forEach((item) => target.put(item));
    });
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
export const get = (name, id) => promisify(store(name).get(id));
