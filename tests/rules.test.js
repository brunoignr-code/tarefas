import {
  addDays, applyEdit, completeTask, daysWaiting, dismissReminder, dueReminders, firstOccurrence, firstOnWeekdays,
  isOverdue, nextOccurrence, skipOccurrence, snooze, snoozeTo, todayTasks, upcomingTasks,
} from '../js/rules.js';
import {
  ACCENTS, accentVars, contrast, isHexColor, normalizeAccent, normalizeMode, resolveMode,
} from '../js/theme.js';
import { changedSince, merge, stamp, stampAll, toWire } from '../js/sync-core.js';
import {
  activeReminder, cleanTags, insistStep, isUrgent, notifyMark, reminderTimes, shownReminder,
} from '../js/rules.js';
import { alreadyNotified, buildSchedule, parsePushKey, pushKey } from '../js/push-core.js';
import { dateChanges, editFields, notificationAction, staleReminder } from '../js/actions-core.js';
import { demoData } from '../js/demo.js';
import { createSync } from '../js/sync.js';
import {
  applyProfile, cleanProfiles, deviceLabel, isCustomized, pickProfile, profileSummary,
} from '../js/profile.js';

const results = [];
const eq = (actual, expected) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`esperado ${e}, veio ${a}`);
};
const test = (name, fn) => {
  try {
    fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: error.message });
  }
};

const TODAY = '2026-11-02'; // segunda-feira
const base = { id: 't1', status: 'open', order: 1, steps: [] };
const edit = (fields, prev = null) => applyEdit(prev, { title: 'Tarefa', ...fields }, TODAY);
const make = (fields) => ({ ...base, ...edit(fields).task });

test('R1: Hoje inclui Quando de hoje e passado, sem futuro nem vazio', () => {
  const tasks = [
    { ...base, id: 'a', when: TODAY }, { ...base, id: 'b', when: '2026-10-30' },
    { ...base, id: 'c', when: '2026-11-03' }, { ...base, id: 'd', when: null },
  ];
  eq(todayTasks(tasks, TODAY).map((t) => t.id), ['a', 'b']);
  eq(upcomingTasks(tasks, TODAY).map((t) => t.id), ['c']);
});

test('R1: Até e Lembrar não colocam a tarefa em Hoje', () => {
  const task = make({ until: TODAY, remindAt: `${TODAY}T08:00` });
  eq(todayTasks([task], TODAY), []);
});

test('R2: tarefa parada mostra há quantos dias está em Hoje', () => {
  eq(daysWaiting({ when: '2026-10-30' }, TODAY), 3);
  eq(daysWaiting({ when: TODAY }, TODAY), 0);
});

test('R3: prazo vencido atrasa, e a tarefa continua aberta', () => {
  const task = make({ until: '2026-11-01' });
  eq(isOverdue(task, TODAY), true);
  eq(task.status, 'open');
});

test('R3: o fim de uma série não conta como atraso', () => {
  eq(isOverdue(make({ when: '2026-10-01', until: '2026-11-01', repeat: { freq: 'daily' } }), TODAY), false);
});

test('R4: o último dia da série é inclusive, e depois a série termina', () => {
  const series = make({ when: TODAY, until: '2026-11-03', repeat: { freq: 'daily' } });
  const second = completeTask(series, TODAY, 'x').task;
  eq(second.when, '2026-11-03');
  eq(second.status, 'open');
  const ended = completeTask(second, '2026-11-03', 'x');
  eq(ended.task.status, 'ended');
  eq(ended.log.occurrence, '2026-11-03');
});

test('R5: Repetir sem Quando preenche a próxima data compatível', () => {
  const result = edit({ repeat: { freq: 'weekly', weekdays: [5] } });
  eq(result.task.when, '2026-11-06');
  eq(result.whenFilled, true);
});

test('R5: Quando informado não é alterado', () => {
  const result = edit({ when: '2026-11-10', repeat: { freq: 'daily' } });
  eq(result.task.when, '2026-11-10');
  eq(result.whenFilled, false);
});

test('R6: Até anterior a Quando é bloqueado, com ou sem repetição', () => {
  eq(typeof edit({ when: '2026-11-10', until: '2026-11-09' }).error, 'string');
  eq(typeof edit({ when: '2026-11-10', until: '2026-11-09', repeat: { freq: 'daily' } }).error, 'string');
  eq(edit({ when: '2026-11-10', until: '2026-11-10' }).error, undefined);
});

test('Até vira Prazo sem repetição e Fim da série com repetição', () => {
  const single = make({ until: '2026-12-01' });
  eq([single.deadline, single.seriesEnd], ['2026-12-01', null]);
  const series = make({ when: TODAY, until: '2026-12-01', repeat: { freq: 'daily' } });
  eq([series.deadline, series.seriesEnd], [null, '2026-12-01']);
});

test('R7: dias perdidos não se acumulam', () => {
  const late = make({ when: '2026-10-20', repeat: { freq: 'daily' } });
  eq(completeTask(late, TODAY, 'x').task.when, '2026-11-03');
});

test('R8: mensal mantém o dia 31 nos meses seguintes', () => {
  let task = make({ when: '2027-01-31', repeat: { freq: 'monthly' } });
  const dates = [];
  for (let i = 0; i < 3; i += 1) {
    task = completeTask(task, task.when, 'x').task;
    dates.push(task.when);
  }
  eq(dates, ['2027-02-28', '2027-03-31', '2027-04-30']);
});

test('R8: anual em 29/02 cai em 28/02 e volta em ano bissexto', () => {
  const repeat = { freq: 'yearly', interval: 1, anchor: '2028-02-29' };
  eq(nextOccurrence(repeat, '2028-02-29'), '2029-02-28');
  eq(firstOccurrence(repeat, '2031-03-01'), '2032-02-29');
});

test('R8: semanal respeita os dias e o intervalo', () => {
  const repeat = { freq: 'weekly', interval: 2, weekdays: [1, 3], anchor: TODAY };
  eq(nextOccurrence(repeat, TODAY), '2026-11-04');
  eq(nextOccurrence(repeat, '2026-11-04'), '2026-11-16');
});

test('R8: a cada N dias conta a partir da âncora', () => {
  const repeat = { freq: 'daily', interval: 3, anchor: TODAY };
  eq(firstOccurrence(repeat, '2026-11-04'), '2026-11-05');
});

test('R9: lembrete recorrente acompanha a ocorrência no mesmo horário', () => {
  const task = make({ when: TODAY, repeat: { freq: 'daily' }, remindAt: `${TODAY}T08:00` });
  const next = completeTask({ ...task, ackedAt: 'x' }, TODAY, 'x').task;
  eq(next.remindAt, '2026-11-03T08:00');
  eq(next.ackedAt, null);
});

test('R9: lembrete único não acompanha a série', () => {
  const task = make({ when: TODAY, repeat: { freq: 'daily' }, remindAt: `${TODAY}T08:00`, remindEach: false });
  eq(completeTask(task, TODAY, 'x').task.remindAt, `${TODAY}T08:00`);
});

test('R10: lembrete funciona sem Quando nem Até', () => {
  const task = make({ remindAt: `${TODAY}T14:00` });
  eq(task.when, null);
  eq(dueReminders([task], `${TODAY}T13:59`).length, 0);
  eq(dueReminders([task], `${TODAY}T14:00`).length, 1);
});

test('R11: concluir cancela o lembrete pendente', () => {
  const task = make({ remindAt: `${TODAY}T14:00` });
  eq(dueReminders([completeTask(task, TODAY, 'x').task], `${TODAY}T15:00`).length, 0);
});

test('R12: editar a série preserva o histórico e a âncora', () => {
  const first = make({ when: '2027-01-31', repeat: { freq: 'monthly' } });
  const { task: second, log } = completeTask(first, '2027-01-31', 'x');
  const edited = applyEdit(second, {
    title: 'Novo título', when: second.when, repeat: { freq: 'monthly', interval: 1 },
  }, '2027-02-01').task;
  eq(edited.repeat.anchor, '2027-01-31');
  eq(log.title, 'Tarefa');
  eq(edited.title, 'Novo título');
});

test('Pular avança sem gerar histórico e pode encerrar a série', () => {
  const task = make({ when: TODAY, until: addDays(TODAY, 1), repeat: { freq: 'daily' } });
  const skipped = skipOccurrence(task, TODAY);
  eq(skipped.when, '2026-11-03');
  eq(skipOccurrence(skipped, '2026-11-03').status, 'ended');
});

test('Concluir recorrente desmarca as etapas', () => {
  const task = { ...make({ when: TODAY, repeat: { freq: 'daily' } }), steps: [{ title: 'a', done: true }] };
  eq(completeTask(task, TODAY, 'x').task.steps[0].done, false);
});

test('Adiar e dispensar controlam o lembrete', () => {
  const task = make({ remindAt: `${TODAY}T14:00` });
  const later = snooze(task, new Date(2026, 10, 2, 14, 0), 10);
  eq(later.snoozedUntil, `${TODAY}T14:10`);
  eq(dueReminders([later], `${TODAY}T14:05`).length, 0);
  eq(dueReminders([later], `${TODAY}T14:10`).length, 1);
  eq(dueReminders([dismissReminder(task, 'x')], `${TODAY}T15:00`).length, 0);
});

test('Adiar para amanhã 09:00 esconde o lembrete até lá', () => {
  const task = { id: 'a', status: 'open', remindAt: `${TODAY}T14:00` };
  const later = snoozeTo(task, `${addDays(TODAY, 1)}T09:00`, `${TODAY}T14:02`);
  eq(later.snoozedFor, `${TODAY}T14:00`);
  eq(dueReminders([later], `${TODAY}T20:00`).length, 0);
  eq(dueReminders([later], `${addDays(TODAY, 1)}T09:00`).length, 1);
});

test('Título vazio é recusado', () => {
  eq(typeof applyEdit(null, { title: '  ' }, TODAY).error, 'string');
});

test('Tema: Diamante vira a Folha escura e Marca-texto a Folha clara (v14)', () => {
  eq(normalizeMode(undefined, 'diamante'), 'dark');
  eq(normalizeMode(undefined, 'dark'), 'dark');
  eq(normalizeMode(undefined, 'marca-texto'), 'light');
  eq(normalizeMode(undefined, 'folha'), 'light');
  eq(normalizeMode(undefined, 'barquinho'), 'light');
  eq(normalizeMode('auto', 'diamante'), 'auto');
  eq(normalizeMode('qualquer', undefined), 'light');
});

test('Tema: Automático segue o celular', () => {
  eq(resolveMode('auto', true), 'dark');
  eq(resolveMode('auto', false), 'light');
  eq(resolveMode('dark', false), 'dark');
  eq(resolveMode('light', true), 'light');
});

test('Cor de destaque: 8 opções, Folha é o padrão', () => {
  eq(ACCENTS.length, 8);
  eq(normalizeAccent('roxo'), 'roxo');
  eq(normalizeAccent('qualquer'), 'folha');
  eq(Object.keys(accentVars('folha', 'light')).length, 0);
  eq(accentVars('azul', 'light')['--primary'], '#2B5F8E');
  eq(accentVars('roxo', 'dark')['--primary'], '#C4B2F5');
});

test('Cor de destaque: botões e fundo mantêm contraste de 4,5:1', () => {
  ACCENTS.forEach((a) => {
    eq(isHexColor(a.light) && isHexColor(a.dark) && isHexColor(a.onDark), true);
    if (contrast(a.light, '#FFFFFF') < 4.5) throw new Error(`${a.name} claro ficou abaixo de 4,5:1`);
    if (contrast(a.light, '#F3F8F3') < 4.5) throw new Error(`${a.name} claro no fundo ficou abaixo de 4,5:1`);
    if (contrast(a.dark, a.onDark) < 4.5) throw new Error(`${a.name} escuro ficou abaixo de 4,5:1`);
    if (contrast(a.dark, '#17221D') < 4.5) throw new Error(`${a.name} escuro no cartão ficou abaixo de 4,5:1`);
  });
});

test('Sync: só os campos alterados recebem hora', () => {
  const first = stampAll({ id: 'a', title: 'x', notes: '' }, 100);
  const next = stamp(first, { ...first, title: 'y' }, 200);
  eq([next._t.title, next._t.notes, next._dirty], [200, 100, true]);
});

test('Sync: edições em campos diferentes de dois aparelhos se somam', () => {
  const base = stampAll({ id: 'a', title: 'x', notes: '' }, 100);
  const phone = stamp(base, { ...base, title: 'celular' }, 200);
  const note = stamp(base, { ...base, notes: 'note' }, 300);
  const merged = merge(phone, toWire(note));
  eq([merged.title, merged.notes], ['celular', 'note']);
});

test('Sync: no mesmo campo, a edição mais recente vence', () => {
  const base = stampAll({ id: 'a', title: 'x' }, 100);
  const older = stamp(base, { ...base, title: 'antigo' }, 200);
  const newer = stamp(base, { ...base, title: 'novo' }, 300);
  eq(merge(newer, toWire(older)).title, 'novo');
  eq(merge(older, toWire(newer)).title, 'novo');
});

test('Sync: o aviso de cada aparelho não viaja nem gera envio', () => {
  const base = { ...stampAll({ id: 'a', title: 'x' }, 100), _dirty: false };
  const notified = stamp(base, { ...base, notifiedFor: 't' }, 200);
  eq(notified._dirty, false);
  eq('notifiedFor' in toWire(notified), false);
  eq(merge(notified, toWire(stamp(base, { ...base, title: 'y' }, 300))).notifiedFor, 't');
});

test('Sync: campo apagado em outro aparelho some aqui', () => {
  const base = stampAll({ id: 'a', title: 'x', notes: 'n' }, 100);
  const { notes, ...without } = base;
  const remote = stamp(base, without, 200);
  eq('notes' in merge(base, toWire(remote)), false);
});

test('Sync: detecta mudança depois do envio', () => {
  const record = stampAll({ id: 'a', title: 'x' }, 100);
  eq(changedSince(record, { ...record._t }), false);
  eq(changedSince(stamp(record, { ...record, title: 'y' }, 200), { ...record._t }), true);
});

test('Repetição: contar a partir da conclusão usa o dia em que foi feita', () => {
  const task = make({ when: '2026-10-25', repeat: { freq: 'daily', interval: 3, fromCompletion: true } });
  const next = completeTask(task, TODAY, 'x').task;
  eq(next.when, '2026-11-05');
  eq(next.repeat.anchor, '2026-11-05');
  const monthly = make({ when: '2026-10-10', repeat: { freq: 'monthly', fromCompletion: true } });
  eq(completeTask(monthly, TODAY, 'x').task.when, '2026-12-02');
});

test('Repetição: terminar após N vezes encerra na última', () => {
  let task = make({ when: TODAY, repeat: { freq: 'daily', count: 3 } });
  task = completeTask(task, TODAY, 'x').task;
  eq([task.status, task.repeat.done], ['open', 1]);
  task = skipOccurrence(task, task.when);
  eq([task.status, task.repeat.done], ['open', 2]);
  const last = completeTask(task, task.when, 'x');
  eq(last.task.status, 'ended');
  eq(!!last.log, true);
});

test('Repetição: editar a série mantém a contagem feita', () => {
  const task = completeTask(make({ when: TODAY, repeat: { freq: 'daily', count: 5 } }), TODAY, 'x').task;
  const edited = applyEdit(task, { title: 'Novo', when: task.when, repeat: { freq: 'daily', count: 5 } }, TODAY).task;
  eq(edited.repeat.done, 1);
});

test('Modo B/C: prazo da ocorrência anda junto e pode atrasar', () => {
  const task = make({ when: TODAY, repeat: { freq: 'weekly', weekdays: [1] }, deadline: '2026-11-06', seriesEnd: '2026-12-31' });
  eq([task.deadline, task.seriesEnd], ['2026-11-06', '2026-12-31']);
  const next = completeTask(task, TODAY, 'x').task;
  eq(next.deadline, '2026-11-13');
  eq(isOverdue(task, '2026-11-07'), true);
});

test('Modo A: salvar uma série não apaga o prazo criado em outro modo', () => {
  const task = make({ when: TODAY, repeat: { freq: 'daily' }, deadline: '2026-11-03', seriesEnd: null });
  const edited = applyEdit(task, { title: 'x', when: TODAY, until: '2026-11-30', repeat: { freq: 'daily' } }, TODAY).task;
  eq([edited.deadline, edited.seriesEnd], ['2026-11-03', '2026-11-30']);
});

test('Importante e tags são guardados e limpos', () => {
  const task = make({ important: true, tags: ' #casa, Casa ,  compras,' });
  eq([task.important, task.tags], [true, ['casa', 'compras']]);
  eq(cleanTags(['#a', 'a', 'b']), ['a', 'b']);
  eq(applyEdit(task, { title: 'Outro' }, TODAY).task.tags, ['casa', 'compras']);
});

test('Matriz: urgente quando Quando chegou ou o prazo vence em 2 dias', () => {
  eq(isUrgent({ when: TODAY }, TODAY), true);
  eq(isUrgent({ deadline: '2026-11-04' }, TODAY), true);
  eq(isUrgent({ deadline: '2026-11-05', when: '2026-11-03' }, TODAY), false);
});


/* ---------- Lote B: vários lembretes, insistência e agenda do push ---------- */

test('Vários lembretes: o primeiro fica em remindAt e os outros em ordem', () => {
  const task = make({ remindAt: `${TODAY}T18:00`, extraReminders: [`${TODAY}T09:00`, `${TODAY}T18:00`, 'lixo', `${TODAY}T12:00`] });
  eq(task.remindAt, `${TODAY}T18:00`);
  eq(task.extraReminders, [`${TODAY}T09:00`, `${TODAY}T12:00`]);
  eq(reminderTimes(task), [`${TODAY}T09:00`, `${TODAY}T12:00`, `${TODAY}T18:00`]);
  const only = make({ remindAt: '', extraReminders: [`${TODAY}T10:00`] });
  eq([only.remindAt, only.extraReminders], [`${TODAY}T10:00`, []]);
});

test('Vários lembretes: cada um dispara, e dispensar vale até a hora dispensada', () => {
  const task = make({ remindAt: `${TODAY}T09:00`, extraReminders: [`${TODAY}T12:00`] });
  eq(activeReminder(task, `${TODAY}T08:59`), null);
  eq(activeReminder(task, `${TODAY}T09:30`), `${TODAY}T09:00`);
  const acked = dismissReminder(task, `${TODAY}T09:30`);
  eq(activeReminder(acked, `${TODAY}T11:00`), null);
  eq(activeReminder(acked, `${TODAY}T12:00`), `${TODAY}T12:00`);
  eq(shownReminder(acked, `${TODAY}T11:00`), `${TODAY}T12:00`);
});

test('Vários lembretes: o adiamento segura o anterior, e o seguinte passa na frente', () => {
  const task = make({ remindAt: `${TODAY}T09:00`, extraReminders: [`${TODAY}T09:05`] });
  const later = snooze(task, new Date(2026, 10, 2, 9, 0), 10);
  eq(activeReminder({ ...later, extraReminders: [] }, `${TODAY}T09:05`), null);
  eq(activeReminder({ ...later, extraReminders: [] }, `${TODAY}T09:10`), `${TODAY}T09:10`);
  eq(activeReminder(later, `${TODAY}T09:05`), `${TODAY}T09:05`);
});

test('Vários lembretes: andam junto com a repetição', () => {
  const task = make({ when: TODAY, repeat: { freq: 'daily' }, remindAt: `${TODAY}T08:00`, extraReminders: [`${TODAY}T20:00`] });
  eq(completeTask(task, TODAY, 'x').task.extraReminders, ['2026-11-03T20:00']);
});

test('Insistir: só com lembrete e conta os passos até o máximo', () => {
  eq(make({ insist: true }).insist, false);
  const task = make({ remindAt: `${TODAY}T09:00`, insist: true });
  eq(task.insist, true);
  eq(insistStep(task, `${TODAY}T09:00`, new Date(2026, 10, 2, 9, 4), 5), 0);
  eq(insistStep(task, `${TODAY}T09:00`, new Date(2026, 10, 2, 9, 11), 5), 2);
  eq(insistStep(task, `${TODAY}T09:00`, new Date(2026, 10, 2, 15, 0), 5), 12);
  eq(insistStep({ ...task, insist: false }, `${TODAY}T09:00`, new Date(2026, 10, 2, 9, 11), 5), 0);
  eq([notifyMark('x', 0), notifyMark('x', 3)], ['x', 'x#3']);
});

test('Agenda do push: lembretes futuros, sem concluídas, com folga de 2 minutos', () => {
  const now = new Date(2026, 10, 2, 10, 0);
  const tasks = [
    { ...make({ remindAt: `${TODAY}T11:00` }), id: 'a' },
    { ...make({ remindAt: `${TODAY}T09:59` }), id: 'b' },
    { ...make({ remindAt: `${TODAY}T09:00` }), id: 'c' },
    { ...make({ remindAt: `${TODAY}T12:00` }), id: 'd', status: 'done' },
  ];
  const items = buildSchedule(tasks, now, {});
  eq(items.map((i) => i.key), [pushKey('b', `${TODAY}T09:59`, 0), pushKey('a', `${TODAY}T11:00`, 0)]);
  eq(items[1].at, new Date(2026, 10, 2, 11, 0).getTime());
  eq([items[1].kind, items[1].body], ['remind', 'Lembrete das 11:00']);
});

test('Agenda do push: adiamento substitui o lembrete adiado', () => {
  const now = new Date(2026, 10, 2, 9, 1);
  const task = snooze({ ...make({ remindAt: `${TODAY}T09:00` }), id: 'a' }, new Date(2026, 10, 2, 9, 0), 10);
  eq(buildSchedule([task], now, {}).map((i) => i.key), [pushKey('a', `${TODAY}T09:10`, 0)]);
});

test('Agenda do push: insistência para em 12 vezes e no próximo lembrete', () => {
  const now = new Date(2026, 10, 2, 8, 0);
  const task = { ...make({ remindAt: `${TODAY}T09:00`, extraReminders: [`${TODAY}T09:20`], insist: true }), id: 'a' };
  const keys = buildSchedule([task], now, { insistMinutes: 5 }).map((i) => i.key);
  eq(keys.slice(0, 5), ['a|2026-11-02T09:00|0', 'a|2026-11-02T09:00|1', 'a|2026-11-02T09:00|2', 'a|2026-11-02T09:00|3', 'a|2026-11-02T09:20|0']);
  eq(keys.filter((k) => k.includes('T09:20|')).length, 13);
  eq(parsePushKey(keys[1]), { taskId: 'a', time: '2026-11-02T09:00', step: 1 });
});

test('Agenda do push: insistência continua um lembrete passado sem resposta', () => {
  const now = new Date(2026, 10, 2, 9, 12);
  const task = { ...make({ remindAt: `${TODAY}T09:00`, insist: true }), id: 'a' };
  // 9:10 ainda está dentro da folga de 2 minutos; 9:05 já passou.
  eq(buildSchedule([task], now, { insistMinutes: 5 })[0].key, 'a|2026-11-02T09:00|2');
  eq(buildSchedule([dismissReminder(task, `${TODAY}T09:12`)], now, { insistMinutes: 5 }).length, 0);
});

test('Agenda do push: resumo diário com as tarefas de cada dia', () => {
  const now = new Date(2026, 10, 2, 7, 0);
  const tasks = [
    { ...base, id: 'a', title: 'Pagar luz', when: TODAY },
    { ...base, id: 'b', title: 'Mercado', when: '2026-11-03', important: true },
  ];
  const digests = buildSchedule(tasks, now, { digest: true, digestTime: '08:00' }).filter((i) => i.kind === 'digest');
  eq(digests.length, 8);
  eq([digests[0].key, digests[0].title, digests[0].body], ['digest|2026-11-02', 'Hoje: 1 tarefa', 'Pagar luz']);
  eq([digests[1].title, digests[1].body], ['Hoje: 2 tarefas', 'Mercado · Pagar luz']);
  eq(buildSchedule(tasks, now, {}).filter((i) => i.kind === 'digest').length, 0);
});

test('Push com o app aberto: não repete o que o app já avisou', () => {
  const task = { ...make({ remindAt: `${TODAY}T09:00` }), id: 'a', notifiedFor: `${TODAY}T09:00#2` };
  eq(alreadyNotified(task, 'a|2026-11-02T09:00|2'), true);
  eq(alreadyNotified(task, 'a|2026-11-02T09:00|3'), false);
  eq(alreadyNotified({ ...task, notifiedFor: null }, 'a|2026-11-02T09:00|0'), false);
  eq(alreadyNotified({ ...task, status: 'done' }, 'a|2026-11-02T09:00|0'), true);
  eq(alreadyNotified(undefined, 'a|2026-11-02T09:00|0'), false);
});

test('Concluir e ir para a próxima: a cada 3 dias conta a partir de hoje, com o mesmo horário', () => {
  const late = make({ when: '2026-10-30', repeat: { freq: 'daily', interval: 3 }, remindAt: '2026-10-30T17:00' });
  const next = completeTask(late, TODAY, 'x').task;
  eq([next.when, next.remindAt], ['2026-11-05', '2026-11-05T17:00']);
  eq(completeTask(next, TODAY, 'x').task.when, '2026-11-08');
});

test('Concluir e ir para a próxima: adiantada não volta para antes da data marcada', () => {
  eq(completeTask(make({ when: '2026-11-03', repeat: { freq: 'daily', interval: 3 } }), TODAY, 'x').task.when, '2026-11-05');
  eq(completeTask(make({ when: '2026-11-10', repeat: { freq: 'daily', interval: 3 } }), TODAY, 'x').task.when, '2026-11-13');
});

test('Concluir e ir para a próxima: semanal vai para o próximo dia da semana', () => {
  const saturday = make({ when: '2026-10-31', repeat: { freq: 'weekly', weekdays: [6] }, remindAt: '2026-10-31T06:30' });
  eq([completeTask(saturday, TODAY, 'x').task.when, completeTask(saturday, TODAY, 'x').task.remindAt], ['2026-11-07', '2026-11-07T06:30']);
});

test('Pular ocorrência segue o calendário da série', () => {
  const task = make({ when: '2026-11-02', repeat: { freq: 'daily', interval: 3 } });
  eq(skipOccurrence(task, TODAY).when, '2026-11-05');
  eq(skipOccurrence(make({ when: '2026-10-30', repeat: { freq: 'daily', interval: 3 } }), TODAY).when, '2026-11-05');
});

// Só esta vez: lavar roupa todo sábado 7h; a do dia 21 vai para sexta, 20, às 8h.
const laundry = () => make({ when: '2026-11-21', repeat: { freq: 'weekly', weekdays: [6] }, remindAt: '2026-11-21T07:00' });
const moveOnce = (task, when, remindAt, occurrenceOnly = true) => applyEdit(task, editFields(task, { when, remindAt, occurrenceOnly }), TODAY).task;

test('Só esta vez: a série e o horário continuam os de antes', () => {
  const task = laundry();
  const moved = moveOnce(task, '2026-11-20', '2026-11-20T08:00');
  eq([moved.when, moved.remindAt, moved.repeat], ['2026-11-20', '2026-11-20T08:00', task.repeat]);
  eq(moved.occurrence, { when: '2026-11-21', remindAt: '2026-11-21T07:00', extraReminders: [] });
  const after = completeTask(moved, '2026-11-20', 'x').task;
  eq([after.when, after.remindAt, after.occurrence], ['2026-11-28', '2026-11-28T07:00', null]);
});

test('Só esta vez: mudada para depois também volta ao sábado seguinte', () => {
  const moved = moveOnce(laundry(), '2026-11-23', '2026-11-23T08:00');
  eq(completeTask(moved, '2026-11-23', 'x').task.when, '2026-11-28');
  eq(skipOccurrence(moved, '2026-11-22').when, '2026-11-28');
  eq(skipOccurrence(moved, '2026-11-22').remindAt, '2026-11-28T07:00');
});

test('Só esta vez: mudar de novo guarda o dia oficial; voltar a ele limpa', () => {
  const twice = moveOnce(moveOnce(laundry(), '2026-11-20', '2026-11-20T08:00'), '2026-11-19', '2026-11-19T08:00');
  eq(twice.occurrence.when, '2026-11-21');
  eq(moveOnce(twice, '2026-11-21', '2026-11-21T07:00').occurrence, null);
  // Mudar o título não perde a marca.
  eq(applyEdit(twice, editFields(twice, { title: 'Lavar roupa' }), TODAY).task.occurrence.when, '2026-11-21');
});

test('Esta e as próximas: a série segue a data nova', () => {
  const moved = moveOnce(laundry(), '2026-11-20', '2026-11-20T08:00');
  const all = moveOnce(moved, '2026-11-22', '2026-11-22T08:00', false);
  eq([all.occurrence, all.repeat.anchor], [null, '2026-11-22']);
  eq(moveOnce(laundry(), '2026-11-21', '2026-11-21T08:00', false).occurrence, undefined);
});

test('Adiar uma tarefa que se repete vale só para a ocorrência', () => {
  const task = laundry();
  eq(dateChanges(task, '2026-11-22').occurrenceOnly, true);
  eq(dateChanges(make({ when: '2026-11-21' }), '2026-11-22').occurrenceOnly, undefined);
  const { task: tomorrow } = notificationAction(task, 'tomorrow', new Date(2026, 10, 21, 7, 0));
  eq([tomorrow.when, tomorrow.repeat.anchor, tomorrow.occurrence.when], ['2026-11-22', task.repeat.anchor, '2026-11-21']);
  eq(completeTask(tomorrow, '2026-11-22', 'x').task.when, '2026-11-28');
});

test('v38: o lembrete vai para o novo dia da tarefa, no mesmo horário', () => {
  // Mesmo dia de Quando (já funcionava).
  const same = make({ when: '2026-11-21', remindAt: '2026-11-21T09:00' });
  eq(dateChanges(same, '2026-11-28').remindAt, '2026-11-28T09:00');
  // Lembrete em outro dia vai para o dia escolhido; extras ficam à mesma distância do principal.
  const eve = make({ when: '2026-11-21', remindAt: '2026-11-20T20:00', extraReminders: ['2026-11-21T15:00'] });
  const moved = applyEdit(eve, editFields(eve, dateChanges(eve, '2026-11-28')), TODAY).task;
  eq([moved.when, moved.remindAt, moved.extraReminders], ['2026-11-28', '2026-11-28T20:00', ['2026-11-29T15:00']]);
  // Caso real: lembrete preso no dia 21 com a tarefa no 27. Mudar para 26, 28 ou 30 acerta.
  const stuck = make({ when: '2026-11-27', remindAt: '2026-11-21T09:00' });
  for (const day of ['2026-11-26', '2026-11-28', '2026-11-30']) eq(dateChanges(stuck, day).remindAt, `${day}T09:00`);
  // Já no dia escolhido: nada muda.
  eq(dateChanges(make({ when: '2026-11-20', remindAt: '2026-11-21T09:00' }), '2026-11-21').remindAt, undefined);
  // Sem Quando: o lembrete vai para o dia escolhido, no mesmo horário.
  const loose = make({ remindAt: '2026-11-21T15:00' });
  eq(dateChanges(loose, '2026-11-28').remindAt, '2026-11-28T15:00');
  // Tirar a data não mexe no lembrete.
  eq(dateChanges(same, null).remindAt, undefined);
});

test('v37: adiamento antigo não toca depois de mudar a data', () => {
  // Amanhã pela notificação numa tarefa sem Quando deixava o lembrete no dia antigo com um adiamento.
  const loose = make({ remindAt: '2026-11-20T09:00' });
  const { task: tomorrow } = notificationAction(loose, 'tomorrow', new Date(2026, 10, 20, 9, 30));
  eq([tomorrow.when, tomorrow.remindAt], ['2026-11-21', '2026-11-21T09:00']);
  const moved = applyEdit(tomorrow, editFields(tomorrow, dateChanges(tomorrow, '2026-11-28')), TODAY).task;
  eq([moved.when, moved.remindAt, moved.snoozedUntil || null], ['2026-11-28', '2026-11-28T09:00', null]);
  // Extras também vão para amanhã.
  const two = make({ when: '2026-11-20', remindAt: '2026-11-20T09:00', extraReminders: ['2026-11-20T15:00'] });
  const next = notificationAction(two, 'tomorrow', new Date(2026, 10, 20, 9, 30)).task;
  eq([next.remindAt, next.extraReminders], ['2026-11-21T09:00', ['2026-11-21T15:00']]);
});

test('Quinzenal: concluir', () => {
  const task = make({ when: '2026-11-07', repeat: { freq: 'weekly', interval: 2, weekdays: [6] } });
  eq(completeTask(task, '2026-11-07', 'x').task.when, '2026-11-21');
});

/* ---------- v24: repetir em dias específicos da semana ---------- */

test('Dias da semana: primeiro dia marcado a partir de uma data', () => {
  // TODAY é segunda, 02/11.
  eq(firstOnWeekdays([1, 3], TODAY), TODAY);
  eq(firstOnWeekdays([3, 5], TODAY), '2026-11-04');
  eq(firstOnWeekdays([0], '2026-11-05'), '2026-11-08');
  eq(firstOnWeekdays([], TODAY), TODAY);
  eq(firstOnWeekdays([2], null), null);
});

test('Dias da semana: a série anda pelos dias marcados', () => {
  const task = make({ when: '2026-11-02', repeat: { freq: 'weekly', interval: 1, weekdays: [3, 1] } });
  eq(task.repeat.weekdays, [1, 3]);
  const first = completeTask(task, '2026-11-02', 'x').task;
  eq(first.when, '2026-11-04');
  eq(completeTask(first, '2026-11-04', 'x').task.when, '2026-11-09');
  const workdays = make({ when: '2026-11-06', repeat: { freq: 'weekly', interval: 1, weekdays: [1, 2, 3, 4, 5] } });
  eq(completeTask(workdays, '2026-11-06', 'x').task.when, '2026-11-09');
});

test('Demonstração: dados de exemplo atuais em qualquer hora do dia, sem lembrete vencido', () => {
  // Quinta 12/11/2026 em várias horas, e uma segunda (academia já feita às 7h) e um sábado.
  const moments = [[2026, 10, 12, 0, 3], [2026, 10, 12, 7, 30], [2026, 10, 12, 19, 18], [2026, 10, 12, 23, 59], [2026, 10, 16, 9, 0], [2026, 10, 14, 10, 0]];
  moments.forEach(([y, m, d, h, mi]) => {
    const now = new Date(y, m, d, h, mi);
    const today = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const nowText = `${today}T${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}`;
    const data = demoData(now);
    eq(data.lists.map((l) => l.name), ['Entrada', 'Casa', 'Saúde', 'Finanças', 'Trabalho']);
    eq(dueReminders(data.tasks, nowText).length, 0);
    eq(new Set(data.tasks.map((t) => t.id)).size, data.tasks.length);
    eq(data.tasks.every((t) => data.lists.some((l) => l.id === t.listId)), true);
    const academia = data.tasks.find((t) => t.title === 'Academia');
    eq(academia.repeat.weekdays, [1, 3]);
    eq([1, 3].includes(new Date(`${academia.when}T12:00`).getDay()), true);
    eq(academia.remindAt, `${academia.when}T07:00`);
    eq(todayTasks(data.tasks, today).length >= 5, true);
    eq(data.tasks.some((t) => isOverdue(t, today)), true);
    eq(data.tasks.some((t) => t.status === 'done') && data.log.length >= 4, true);
    eq(data.meta.find((item) => item.id === 'demo').seededOn, today);
  });
  // Segunda às 9h: a academia das 7h já aparece feita hoje, no histórico, e a próxima é na quarta.
  const monday = demoData(new Date(2026, 10, 16, 9, 0));
  eq(monday.log.some((item) => item.title === 'Academia' && item.occurrence === '2026-11-16'), true);
  eq(monday.tasks.find((t) => t.title === 'Academia').when, '2026-11-18');
});

test('v35: botão de notificação já resolvida não age de novo', () => {
  const remedy = make({ when: '2026-11-15', repeat: { freq: 'daily', interval: 1, anchor: '2026-11-15' }, remindAt: '2026-11-15T05:00' });
  const at6 = new Date(2026, 10, 15, 6, 0);
  const first = notificationAction(remedy, 'done', at6);
  eq([first.task.when, first.log.occurrence], ['2026-11-16', '2026-11-15']);
  // A notificação ficou no outro celular: Concluir de novo não conclui a de amanhã.
  eq(notificationAction(first.task, 'done', at6).resolved, true);
  eq(notificationAction(first.task, 'tomorrow', at6).resolved, true);
  eq(notificationAction(first.task, 'snooze', at6).resolved, true);
  // Dispensado (X) e depois Concluir: ainda vale.
  eq(staleReminder(dismissReminder(remedy, '2026-11-15T05:10'), 'done', at6), false);
  // Adiado em outro aparelho: Concluir vale; Amanhã já aplicado não empurra de novo.
  eq(staleReminder(snoozeTo(remedy, '2026-11-15T06:30', '2026-11-15T06:00'), 'done', at6), false);
  const moved = notificationAction(remedy, 'tomorrow', at6).task;
  eq(notificationAction(moved, 'tomorrow', at6).resolved, true);
  // Sem repetição, Concluir continua valendo mesmo com o lembrete mudado para mais tarde.
  const once = make({ when: '2026-11-15', remindAt: '2026-11-15T20:00' });
  eq(notificationAction(once, 'done', at6).task.status, 'done');
  eq(notificationAction(once, 'tomorrow', at6).resolved, true);
  eq(notificationAction({ ...once, status: 'done' }, 'done', at6).resolved, true);
});


// ---------- v41: sincronização com notas (servidor falso, sem rede) ----------
const testAsync = async (name, fn) => {
  try {
    await fn();
    results.push({ name, ok: true });
  } catch (error) {
    results.push({ name, ok: false, message: error.message });
  }
};
function fakeSync(handler, config = {}) {
  const state = { tasks: [], lists: [], log: [], notes: [] };
  const conf = { token: 't', since: 0, tombstones: [], ...config };
  const conflicts = [];
  const engine = createSync({
    state, config: () => conf, saveConfig: async () => {}, put: async () => {}, remove: async () => {},
    onStatus: () => {}, onRemoteChange: () => {}, onConflict: async (kind, local, merged) => { conflicts.push([kind, local.text, merged.text]); },
  });
  const run = async () => {
    const real = window.fetch;
    window.fetch = async (url, init) => {
      const { status = 200, body } = handler(JSON.parse(init.body));
      return new Response(JSON.stringify(body), { status });
    };
    try { await engine.run(); } finally { window.fetch = real; }
  };
  return { state, conf, conflicts, engine, run };
}
const dirtyNote = (text, time) => ({ id: 'n1', title: '', text, _t: { text: time, title: time }, _dirty: true });

await testAsync('v41: servidor antigo recusa notas; as tarefas sincronizam e as notas ficam no aparelho', async () => {
  const sent = [];
  const s = fakeSync((body) => {
    sent.push(body.records.map((r) => r.kind).join());
    if (body.records.some((r) => r.kind === 'notes')) return { status: 400, body: { error: 'Registro inválido.' } };
    return { body: { since: 7, more: false, records: [] } };
  });
  s.state.tasks.push({ id: 't1', title: 'x', _t: { title: 1 }, _dirty: true });
  s.state.notes.push(dirtyNote('rascunho', 1));
  s.conf.tombstones = [{ kind: 'notes', id: 'velha' }, { kind: 'tasks', id: 'apagada' }];
  await s.run();
  eq([s.engine.status.state, s.engine.status.notesOff, s.state.tasks[0]._dirty, s.state.notes[0]._dirty], ['ok', true, false, true]);
  eq(sent, ['tasks,notes', 'tasks']);
  // A exclusão de nota espera o servidor novo; a de tarefa foi.
  eq(s.conf.tombstones, [{ kind: 'notes', id: 'velha' }]);
});

await testAsync('v41: tipo que esta versão não conhece, vindo do servidor, é ignorado', async () => {
  const s = fakeSync(() => ({ body: { since: 3, more: false, records: [
    { kind: 'futuro', id: 'f1', deleted: false, data: { _t: { a: 1 }, a: 1 } },
    { kind: 'notes', id: 'n2', deleted: false, data: { title: 'De outro aparelho', text: 'oi', _t: { title: 1, text: 1 } } },
  ] } }));
  await s.run();
  eq([s.engine.status.state, s.state.notes.map((n) => n.title)], ['ok', ['De outro aparelho']]);
});

await testAsync('v41: nota editada aqui que perde para outro aparelho vira cópia', async () => {
  const s = fakeSync(() => ({ body: { since: 9, more: false, records: [
    { kind: 'notes', id: 'n1', deleted: false, data: { title: '', text: 'versão do celular', _t: { title: 1, text: 2000 } } },
  ] } }), { syncedAt: 500 });
  s.state.notes.push(dirtyNote('versão do note', 1000));
  await s.run();
  eq(s.conflicts, [['notes', 'versão do note', 'versão do celular']]);
  eq(s.state.notes[0].text, 'versão do celular');
});

await testAsync('v41: sem edição nova aqui, a nota só se atualiza (sem cópia)', async () => {
  const s = fakeSync(() => ({ body: { since: 9, more: false, records: [
    { kind: 'notes', id: 'n1', deleted: false, data: { title: '', text: 'nova', _t: { title: 1, text: 2000 } } },
  ] } }), { syncedAt: 1500 });
  s.state.notes.push({ ...dirtyNote('antiga', 1000), _dirty: false });
  await s.run();
  eq([s.conflicts.length, s.state.notes[0].text], [0, 'nova']);
});

// ---------- v48: perfil do aparelho ----------
test('v48: só preferências vão para o perfil, sem dados internos nem valores estragados', () => {
  eq(pickProfile({ id: 'settings', lastExport: '2026-12-01', token: 'x', theme: 'diamante', mode: 'dark', accent: 'inventada', textSize: 7, weekStart: 1, confirmDelete: 'sim', defaultRemindTime: '99:99' }),
    { mode: 'dark', textSize: 7, weekStart: 1 });
});
test('v48: recuperar troca as preferências, volta o que falta ao padrão e mantém o último backup', () => {
  eq(applyProfile({ id: 'settings', lastExport: 'L', mode: 'light', accent: 'azul', fontSize: 5, swipeLeft: 'trash' }, { mode: 'dark', textSize: 8 }),
    { id: 'settings', lastExport: 'L', mode: 'dark', accent: 'folha', textSize: 8 });
});
test('v48: começar do zero deixa tudo no padrão', () => {
  eq(isCustomized(applyProfile({ id: 'settings', mode: 'dark', textSize: 9 }, {})), false);
  eq([isCustomized({ mode: 'light', accent: 'folha', textSize: 5 }), isCustomized({ weekStrip: 'dynamic' })], [false, true]);
});
test('v48: resumo e nomes dos aparelhos', () => {
  eq(profileSummary({ mode: 'dark', accent: 'azul', textSize: 7 }), 'Escuro · Azul · letra 7');
  eq(profileSummary({}), 'Claro · Folha · letra 5');
  const android = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36';
  eq([deviceLabel(android, 'SM-A556E'), deviceLabel(android, 'SM-A176B'), deviceLabel(android, 'Pixel 9'), deviceLabel(android)],
    ['Galaxy A55 · Chrome', 'Galaxy A17 · Chrome', 'Pixel 9 · Chrome', 'Android · Chrome']);
  // O app de tela própria não pode tomar o perfil do Chrome no mesmo celular.
  eq(deviceLabel(android, 'SM-A556E', 'Afazeres Teste'), 'Galaxy A55 · Afazeres Teste');
});
test('v48: perfis estragados num backup são ignorados', () => {
  eq(cleanProfiles([null, 3, { id: 'a' }, { id: 'b', settings: { mode: 'dark', x: 1 } }]), [{ id: 'b', name: 'Aparelho', settings: { mode: 'dark' }, at: 0 }]);
  eq([cleanProfiles(undefined), cleanProfiles('x')], [[], []]);
});

const failed = results.filter((r) => !r.ok);
document.title = failed.length ? `FALHOU ${failed.length}/${results.length}` : `OK ${results.length}/${results.length}`;
const pre = document.getElementById('results');
pre.textContent = [
  document.title,
  ...results.map((r) => `${r.ok ? 'ok   ' : 'FALHA'} ${r.name}${r.message ? ` -> ${r.message}` : ''}`),
].join('\n');
