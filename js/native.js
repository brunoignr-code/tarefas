// Conversa com o app Android de tela própria (WebView), que faz o papel do Chrome.
// O objeto AfazeresAndroid só existe dentro dele: no navegador e no APK 1.6 (Chrome), NATIVE é false
// e nada daqui muda o app. Do outro lado, quem responde é a TelaActivity.
const port = typeof window !== 'undefined' && typeof window.AfazeresAndroid?.postMessage === 'function' ? window.AfazeresAndroid : null;

export const NATIVE = !!port;

/** O que o Android conta de si: nome do app, modelo, permissão de notificação, modo escuro, alarmes ativados e alarme exato liberado (null: APK de teste 1). */
export const device = { version: 0, app: '', model: '', permission: 'default', dark: null, alarms: null, exact: null };

const answers = new Map();
const listeners = {};
let lastId = 0;

/** Recado sem resposta. */
export function tell(type, data = {}) {
  port?.postMessage(JSON.stringify({ ...data, type }));
}

/** Pedido com resposta. Sem `timeout`, espera o tempo que a pessoa levar (permissão, arquivo). */
export function ask(type, data = {}, timeout = 0) {
  return new Promise((resolve, reject) => {
    if (!port) {
      reject(new Error('Só no app Android.'));
      return;
    }
    lastId += 1;
    const id = lastId;
    answers.set(id, resolve);
    if (timeout) setTimeout(() => { if (answers.delete(id)) reject(new Error('O Android não respondeu.')); }, timeout);
    tell(type, { ...data, id });
  });
}

/** Avisos que partem do Android: info, back, share, new e open. */
export const listen = (type, handler) => { listeners[type] = handler; };

function learn({ version, app, model, permission, dark, alarms = null, exact = null }) {
  const before = JSON.stringify(device);
  Object.assign(device, { version, app, model, permission, dark, alarms, exact });
  return JSON.stringify(device) !== before;
}

if (port) {
  port.onmessage = (event) => {
    let message;
    try { message = JSON.parse(event.data); } catch { return; }
    if (message.type === 'reply') {
      const resolve = answers.get(message.id);
      answers.delete(message.id);
      resolve?.(message);
    } else if (message.type === 'info') {
      if (learn(message)) listeners.info?.();
    } else {
      listeners[message.type]?.(message);
    }
  };
}

/** Apresenta o site ao Android. Chame com os avisos já ligados: os que esperavam chegam em seguida. */
export async function hello() {
  if (!port) return;
  try { learn(await ask('hello', {}, 1500)); } catch { /* Sem resposta: segue com os valores de fábrica. */ }
}

/** Pede a permissão de notificações do Android; devolve como ficou. */
export async function askPermission() {
  device.permission = (await ask('permission')).permission;
  return device.permission;
}
