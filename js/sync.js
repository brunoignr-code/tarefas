// Conversa com o servidor: envia o que mudou aqui e recebe o que mudou nos outros aparelhos.
import { changedSince, deriveProof, merge, normalizeLogin, toWire } from './sync-core.js';
import { DEMO } from './demo.js';

export const SYNC_URL = 'https://tarefas-sync.brunoignr-code.workers.dev';
const BATCH = 25;
const MAX_ROUNDS = 40;
const KINDS = ['tasks', 'lists', 'log', 'notes'];
// v41: um servidor que ainda não conhece as notas recusa o lote inteiro. Aí as notas ficam só
// neste aparelho (até o servidor ser atualizado) e o resto continua sincronizando.
const NEW_KINDS = ['notes'];

// Uma requisição presa (rede ruim no celular) não pode travar a sincronização nem os avisos.
const REQUEST_TIMEOUT_MS = 20000;
const timeoutSignal = () => (AbortSignal.timeout ? AbortSignal.timeout(REQUEST_TIMEOUT_MS) : undefined);

async function post(path, payload, token) {
  // Demonstração (v31): nenhuma chamada ao servidor, nem por engano.
  if (DEMO) throw new Error('Desligado na demonstração.');
  let response;
  try {
    response = await fetch(`${SYNC_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload),
      signal: timeoutSignal(),
    });
  } catch {
    throw new Error('Sem conexão com o servidor.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(body.error || 'O servidor não respondeu como esperado.'), { status: response.status });
  return body;
}

/** Cria a conta ou entra nela e devolve a sessão deste aparelho. */
export async function authenticate(mode, login, password) {
  const clean = normalizeLogin(login);
  const proof = await deriveProof(clean, password);
  const { token } = await post(mode === 'register' ? '/register' : '/login', { login: clean, proof });
  return { token, login: clean };
}

export const endSession = (token) => post('/logout', {}, token);

/** Chamada simples ao servidor (Google, Drive). */
export const callServer = (path, payload, token) => post(path, payload, token);

export async function changePassword(login, token, current, next) {
  await post('/password', {
    proof: await deriveProof(login, current),
    newProof: await deriveProof(login, next),
  }, token);
}

/**
 * hooks: state (coleções em memória), config() e saveConfig() com { token, login, since, tombstones },
 * put(kind, record), remove(kind, id), onStatus(), onRemoteChange() e onSynced(), opcional.
 * onConflict(kind, local, merged), opcional: o texto de uma nota editada aqui (ainda não enviada)
 * perdeu para uma edição mais nova de outro aparelho; o app guarda uma cópia.
 */
export function createSync(hooks) {
  const status = { state: 'idle', message: '', at: null, notesOff: false };
  const kinds = () => KINDS.filter((kind) => !(status.notesOff && NEW_KINDS.includes(kind)));
  let running = false;
  let again = false;
  let timer;

  const setStatus = (state, message = '') => {
    status.state = state;
    status.message = message;
    if (state === 'ok') status.at = new Date();
    hooks.onStatus();
  };

  async function round(config) {
    const records = [];
    const sent = [];
    kinds().forEach((kind) => {
      hooks.state[kind].filter((item) => item._dirty).forEach((item) => {
        if (records.length < BATCH) {
          records.push({ kind, id: item.id, data: toWire(item) });
          sent.push({ kind, id: item.id, times: { ...item._t } });
        }
      });
    });
    const deletes = (config.tombstones || []).filter((item) => kinds().includes(item.kind)).slice(0, BATCH);

    const response = await fetch(`${SYNC_URL}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.token}` },
      body: JSON.stringify({ since: config.since || 0, records, deletes }),
    });
    if (response.status === 401) throw Object.assign(new Error('Sessão encerrada. Saia e entre novamente.'), { fatal: true });
    const hasNew = [...records, ...deletes].some((item) => NEW_KINDS.includes(item.kind));
    if (response.status === 400 && hasNew && !status.notesOff) {
      // Servidor antigo: tenta de novo sem as notas.
      status.notesOff = true;
      return true;
    }
    if (!response.ok) throw new Error('O servidor não respondeu como esperado.');
    const body = await response.json();

    let changed = false;
    for (const item of body.records) {
      const list = hooks.state[item.kind];
      // Tipo que esta versão não conhece (de um app mais novo em outro aparelho): fica no servidor.
      if (!list) continue;
      const index = list.findIndex((record) => record.id === item.id);
      if (item.deleted) {
        if (index >= 0) {
          list.splice(index, 1);
          await hooks.remove(item.kind, item.id);
          changed = true;
        }
      } else {
        const local = index >= 0 ? list[index] : null;
        const merged = merge(local, item.data);
        // Edição daqui, feita depois da última sincronização completa, que perdeu para outro aparelho.
        if (item.kind === 'notes' && local?._dirty && local.text && merged.text !== local.text
          && (local._t?.text || 0) > (config.syncedAt || 0)) {
          await hooks.onConflict?.(item.kind, local, merged);
        }
        merged.id = item.id;
        if (JSON.stringify(merged) !== JSON.stringify(local)) {
          if (index >= 0) list[index] = merged; else list.push(merged);
          await hooks.put(item.kind, merged);
          changed = true;
        }
      }
    }
    for (const entry of sent) {
      const list = hooks.state[entry.kind];
      const index = list.findIndex((record) => record.id === entry.id);
      if (index >= 0 && !changedSince(list[index], entry.times) && list[index]._dirty) {
        list[index] = { ...list[index], _dirty: false };
        await hooks.put(entry.kind, list[index]);
      }
    }
    const gone = new Set(deletes);
    config.tombstones = (config.tombstones || []).filter((item) => !gone.has(item));
    config.since = body.since;
    await hooks.saveConfig(config);
    if (changed) hooks.onRemoteChange();

    const pending = kinds().some((kind) => hooks.state[kind].some((item) => item._dirty));
    return body.more || pending || config.tombstones.some((item) => kinds().includes(item.kind));
  }

  async function run() {
    const config = hooks.config();
    if (!config?.token) return;
    if (running) {
      again = true;
      return;
    }
    if (!navigator.onLine) {
      setStatus('offline', 'Sem internet. As mudanças serão enviadas quando a conexão voltar.');
      return;
    }
    running = true;
    setStatus('running');
    try {
      let rounds = 0;
      let startedAt = Date.now();
      while (await round(config)) {
        rounds += 1;
        startedAt = Date.now();
        if (rounds >= MAX_ROUNDS) throw new Error('A sincronização não terminou. Tente de novo.');
      }
      // O que foi editado antes do começo da última volta já está no servidor.
      config.syncedAt = startedAt;
      await hooks.saveConfig(config);
      setStatus('ok');
      hooks.onSynced?.();
    } catch (error) {
      setStatus('error', error.fatal ? error.message : (navigator.onLine ? error.message : 'Sem internet.'));
    } finally {
      running = false;
      if (again) {
        again = false;
        schedule();
      }
    }
  }

  function schedule(delay = 1500) {
    clearTimeout(timer);
    timer = setTimeout(run, delay);
  }

  return { run, schedule, status };
}
