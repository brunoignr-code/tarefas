// Perfil do aparelho (v48): as preferências que vão para a conta, para voltar ao entrar de novo.
// Sem rede nem banco, para poder testar tudo.
import { ACCENTS, DEFAULT_ACCENT, DEFAULT_MODE, MODES } from './theme.js';

const oneOf = (...options) => (value) => options.includes(value);
const isBoolean = (value) => typeof value === 'boolean';

// Preferência: [valor de fábrica, valores aceitos]. O que não está aqui não vai para a conta:
// lastExport (é um registro), login, inscrição de avisos e chave dos alarmes.
// Preferência nova em Config.? Acrescente aqui.
export const PROFILE_FIELDS = {
  mode: [DEFAULT_MODE, oneOf(...MODES.map(([id]) => id))],
  accent: [DEFAULT_ACCENT, oneOf(...ACCENTS.map((item) => item.id))],
  textSize: [5, (value) => Number.isInteger(value) && value >= 1 && value <= 10],
  startView: ['today', oneOf('today', 'upcoming', 'lists', 'inbox')],
  defaultList: ['inbox', (value) => typeof value === 'string' && value.length > 0 && value.length <= 100],
  afterAdd: ['open', oneOf('open', 'keep')],
  defaultRemindTime: ['09:00', (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)],
  weekStart: [0, oneOf(0, 1)],
  weekStrip: ['static', oneOf('static', 'dynamic')],
  confirmDelete: [false, isBoolean],
  swipeLeft: ['tomorrow', oneOf('tomorrow', 'trash')],
  untilMode: ['A', oneOf('A', 'B', 'C')],
  upcomingMode: ['list', oneOf('list', 'calendar', 'kanban')],
  notifySecond: ['tomorrow', oneOf('tomorrow', 'snooze')],
  searchDone: [false, isBoolean],
};

// Formatos antigos, que a preferência atual substitui.
const LEGACY_FIELDS = ['theme', 'fontSize'];

/** Só as preferências conhecidas e válidas, sempre na mesma ordem. */
export function pickProfile(settings) {
  const profile = {};
  Object.entries(PROFILE_FIELDS).forEach(([key, [, valid]]) => {
    if (settings?.[key] !== undefined && valid(settings[key])) profile[key] = settings[key];
  });
  return profile;
}

/** Troca as preferências pelas do perfil (o que falta nele volta ao padrão) e mantém os dados internos. */
export function applyProfile(settings, profile) {
  const internal = Object.fromEntries(Object.entries(settings)
    .filter(([key]) => !(key in PROFILE_FIELDS) && !LEGACY_FIELDS.includes(key)));
  return { ...internal, mode: DEFAULT_MODE, accent: DEFAULT_ACCENT, ...pickProfile(profile) };
}

/** Alguma preferência está diferente do padrão? */
export const isCustomized = (settings) => Object.entries(pickProfile(settings))
  .some(([key, value]) => value !== PROFILE_FIELDS[key][0]);

/** "Escuro · Azul · letra 7", para reconhecer o perfil na lista. */
export function profileSummary(settings) {
  const profile = { ...Object.fromEntries(Object.entries(PROFILE_FIELDS).map(([key, [value]]) => [key, value])), ...pickProfile(settings) };
  return [
    MODES.find(([id]) => id === profile.mode)[1],
    ACCENTS.find((item) => item.id === profile.accent).name,
    `letra ${profile.textSize}`,
  ].join(' · ');
}

/** Perfis vindos do servidor ou de um arquivo de backup, sem o que estiver estragado. */
export const cleanProfiles = (list) => (Array.isArray(list) ? list : [])
  .filter((item) => item && typeof item.id === 'string' && item.settings && typeof item.settings === 'object')
  .map((item) => ({
    id: item.id,
    name: (typeof item.name === 'string' && item.name.slice(0, 60)) || 'Aparelho',
    settings: pickProfile(item.settings),
    at: Number.isFinite(item.at) ? item.at : 0,
  }));

/**
 * Nome para reconhecer o aparelho: "Galaxy A55 · Chrome", "Windows · Edge". No app Android de tela
 * própria vale o nome do app: ele não é o mesmo aparelho que o Chrome do mesmo celular.
 */
export function deviceLabel(userAgent, model = '', app = '') {
  const galaxy = model.match(/^SM-A(\d\d)\d/);
  const system = galaxy ? `Galaxy A${galaxy[1]}`
    : model || (/Android/.test(userAgent) ? 'Android' : /iPhone|iPad/.test(userAgent) ? 'iPhone ou iPad'
      : /Windows/.test(userAgent) ? 'Windows' : /Macintosh/.test(userAgent) ? 'Mac' : /Linux/.test(userAgent) ? 'Linux' : 'Aparelho');
  const browser = app || (/Edg(A|iOS)?\//.test(userAgent) ? 'Edge' : /Firefox\//.test(userAgent) ? 'Firefox'
    : /Chrome\//.test(userAgent) ? 'Chrome' : /Safari\//.test(userAgent) ? 'Safari' : '');
  return (browser ? `${system} · ${browser}` : system).slice(0, 60);
}
