// «Жедел» — интерактивный прототип: приложение пациента + пульт 103 + планшет бригады + SMS близким.
// Всё работает в браузере, без сервера. Время в демо ускорено в 30 раз (1 минута = 2 секунды).
{
'use strict';

/* ================= помощники ================= */
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hhmm = (d = new Date()) => d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'});
const SPEED = 30, MIN_MS = 60000 / SPEED;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const etaMin = d => Math.max(2, Math.round(d / 45) + 1);
const clone = o => JSON.parse(JSON.stringify(o));
const store = {
  get(k){ try { return JSON.parse(localStorage.getItem('zhedel.' + k)); } catch { return null; } },
  set(k, v){ try { localStorage.setItem('zhedel.' + k, JSON.stringify(v)); } catch {} },
  del(k){ try { localStorage.removeItem('zhedel.' + k); } catch {} }
};
function ageOf(b){
  if (!b) return null;
  const d = new Date(b + 'T00:00'); if (isNaN(d)) return null;
  const n = new Date(); let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}
function yrs(a){
  if (a == null) return 'возраст не указан';
  const m = a % 10, h = a % 100;
  return a + ' ' + ((m === 1 && h !== 11) ? 'год' : (m >= 2 && m <= 4 && (h < 12 || h > 14)) ? 'года' : 'лет');
}
const maskIIN = s => s && s.length >= 12 ? s.slice(0, 4) + '••••••' + s.slice(10) : (s || 'не указан');
const maskPhone = p => (p || '').replace(/\d{3} \d{2} (\d{2})$/, '••• •• $1');
function names(p){
  const w = (p.name || '').trim().split(/\s+/);
  return {
    short: w[0] ? w[0] + (w[1] ? ' ' + w[1][0] + '.' : '') + (w[2] ? ' ' + w[2][0] + '.' : '') : 'Без имени',
    greet: w.length >= 3 ? w[1] + ' ' + w[2] : (w[1] || w[0] || 'друг'),
    first: w[1] || w[0] || ''
  };
}
const has = (arr, re) => (arr || []).some(s => re.test(String(s).toLowerCase()));
const find = (arr, re) => (arr || []).find(s => re.test(String(s).toLowerCase()));

/* ================= иконки ================= */
const I = {
  heart:'<path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/>',
  face:'<circle cx="9" cy="9" r="5"/><path d="M3 21c.8-3.5 3.3-5 6-5s5.2 1.5 6 5"/><path d="M16 3h6v5h-3l-3 2z"/>',
  lungs:'<path d="M12 3v9l-3 2M12 12l3 2"/><path d="M8.5 7C5 7 3 13 3 17c0 2 1.5 3 3 3 2.5 0 3.5-2 3.5-4V8.5"/><path d="M15.5 7C19 7 21 13 21 17c0 2-1.5 3-3 3-2.5 0-3.5-2-3.5-4V8.5"/>',
  drop:'<path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5z"/>',
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  dots:'<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  car:'<path d="M5 15l1.6-5a2 2 0 0 1 1.9-1.4h7a2 2 0 0 1 1.9 1.4L19 15"/><rect x="3" y="15" width="18" height="4" rx="1.2"/><path d="M6 19v2M18 19v2"/>',
  down:'<circle cx="5" cy="14" r="2.2"/><path d="M8.5 15.5H18a3 3 0 0 0 3-3V11"/><path d="M2 20h20"/>',
  walk:'<circle cx="12" cy="4.5" r="2"/><path d="M12 7v7l-3 7M12 14l3 7M8 10.5h8"/>',
  qr:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/>',
  card:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.5-1.5 1.7-2.2 3-2.2s2.5.7 3 2.2M14 10h5M14 13h4"/>',
  shield:'<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  sound:'<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  phone:'<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.5 3.3-5.5 6.5-5.5s5.9 2 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>'
};
const ic = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

/* ================= справочники ================= */
const DISEASES = ['Перенесённый инфаркт','Ишемическая болезнь сердца','Гипертония','Мерцательная аритмия','Сердечная недостаточность','Перенесённый инсульт','Сахарный диабет','Бронхиальная астма','ХОБЛ','Эпилепсия','Болезнь почек','Деменция','Беременность'];
const ALLERGIES = ['Пенициллин','Аспирин','Новокаин / лидокаин','Йод','Сульфаниламиды','Латекс','Укусы пчёл и ос'];
const MEDS = ['Варфарин','Ривароксабан (Ксарелто)','Аспирин кардио','Клопидогрел','Бисопролол','Эналаприл','Метформин','Инсулин','Нитроглицерин','Карбамазепин','Сальбутамол (ингалятор)'];
const BLOOD = ['O(I) Rh+','O(I) Rh−','A(II) Rh+','A(II) Rh−','B(III) Rh+','B(III) Rh−','AB(IV) Rh+','AB(IV) Rh−','Не знаю'];
const RX = {
  heart:/инфаркт|ишем|стенокард|аритм|сердеч|клапан/, stroke:/инсульт/, diab:/диабет|инсулин/,
  asthma:/астм|хобл|сальбутамол/, epi:/эпилеп|карбамазеп/, anticoag:/варфарин|ривароксабан|ксарелто|апиксабан|клопидогрел/,
  peni:/пеницил|амоксиц/, lido:/новокаин|лидокаин/, aspirin:/аспирин/
};
const BT = {cardio:'Кардиологическая', neuro:'Неврологическая', trauma:'Травматологическая', ped:'Педиатрическая', line:'Общая'};
const BTs = {cardio:'кардио', neuro:'невро', trauma:'травма', ped:'детская', line:'общая'};
const SYM = {
  chest:{t:'Боль в груди', s:'давит, жжёт', i:'heart'},
  stroke:{t:'Трудно говорить', s:'онемела рука, лицо', i:'face'},
  breath:{t:'Трудно дышать', s:'не хватает воздуха', i:'lungs'},
  trauma:{t:'Травма, кровь', s:'упал, ударился', i:'drop'},
  seizure:{t:'Судороги', s:'был приступ', i:'bolt'},
  other:{t:'Другое', s:'напишу в чат', i:'dots'},
  unconscious:{t:'Без сознания', s:'', i:'down'}
};
const ADVICE = {
  chest:['Сядьте или полулягте, не ходите.','Расстегните тесную одежду, откройте окно.','Если врач назначал нитроглицерин, примите его, как назначено.','Откройте входную дверь, если можете.'],
  stroke:['Лягте, приподнимите голову.','Ничего не ешьте и не пейте.','Запомните, во сколько стало плохо. Это важно врачу.','Откройте дверь, если можете.'],
  breath:['Сядьте, обопритесь руками о колени.','Если есть ингалятор, используйте его.','Откройте окно.'],
  trauma:['Не двигайтесь, если болит шея или спина.','Прижмите рану чистой тканью.'],
  seizure:['Уберите острые предметы вокруг.','Ничего не кладите в рот.','После приступа лягте на бок.'],
  other:['Откройте входную дверь, если можете.','Приготовьте лекарства, которые принимаете.','Держите телефон рядом.']
};
const KINDS = {dtp:{t:'ДТП', i:'car'}, unconscious:{t:'Человек без сознания', i:'down'}, street:{t:'Человеку плохо', i:'walk'}, other:{t:'Другое', i:'dots'}};
const SRC = {'app-sos':'SOS из приложения', 'voice':'Голосовой звонок', 'app-other':'Приложение: «Помочь другому»', 'qr':'QR-браслет + приложение'};

/* ================= люди (вымышленные) ================= */
const PEOPLE = {
  G:{name:'Ахметова Гульнара Сабитовна', iin:'520314450128', birth:'1952-03-14', phone:'+7 701 555 01 23', filledBy:'Помогла дочь',
     addr:{street:'ул. Ерубаева', house:'35', apt:'48', entrance:'2', floor:'4', code:'48В'}, pos:{x:190, y:250},
     diseases:['Перенесённый инфаркт (2023)','Гипертония'], allergies:['Пенициллин'], meds:['Аспирин кардио','Бисопролол'],
     blood:'A(II) Rh+', deaf:false, speech:false, alone:true, contact:{name:'Айгерим', rel:'дочь', phone:'+7 705 555 14 70'}, app:true},
  N:{name:'Ким Николай Петрович', iin:'450702350211', birth:'1945-07-02', phone:'+7 777 555 33 18', filledBy:'Медсестра поликлиники',
     addr:{street:'пр. Нуркена Абдирова', house:'12', apt:'7', entrance:'1', floor:'2', code:'7К'}, pos:{x:600, y:150},
     diseases:['Перенесённый инсульт (2021)','Мерцательная аритмия'], allergies:[], meds:['Варфарин'],
     blood:'B(III) Rh+', deaf:false, speech:false, alone:true, contact:{name:'Виктор', rel:'сын', phone:'+7 702 555 40 08'}, app:false},
  E:{name:'Жумабеков Ерлан Маратович', iin:'921020350447', birth:'1992-10-20', phone:'+7 708 555 21 12', filledBy:'Я сам(а)',
     addr:{street:'ул. Гоголя', house:'51', apt:'112', entrance:'3', floor:'6', code:'112'}, pos:{x:330, y:320},
     diseases:['Эпилепсия'], allergies:['Новокаин / лидокаин'], meds:['Карбамазепин'],
     blood:'O(I) Rh+', deaf:true, speech:false, alone:false, contact:{name:'Сауле', rel:'мама', phone:'+7 701 555 63 05'}, app:true},
  S:{name:'Иванов Сергей Владимирович', iin:'680511350902', birth:'1968-05-11', phone:'+7 701 555 77 20', filledBy:'Я сам(а)',
     addr:{street:'ул. Алиханова', house:'8', apt:'15', entrance:'1', floor:'3', code:'15'}, pos:{x:680, y:250},
     diseases:['Протез митрального клапана','Гипертония'], allergies:[], meds:['Варфарин'],
     blood:'O(I) Rh−', deaf:false, speech:false, alone:false, contact:{name:'Елена', rel:'жена', phone:'+7 701 555 77 21'}, app:true},
  A:{name:'Сейткали Асель Нурлановна', iin:'990405450331', birth:'1999-04-05', phone:'+7 747 555 12 40', filledBy:'Я сам(а)',
     addr:{street:'ул. Ермекова', house:'58', apt:'21', entrance:'1', floor:'3', code:'21'}, pos:{x:420, y:230},
     diseases:['Бронхиальная астма'], allergies:['Аспирин'], meds:['Сальбутамол (ингалятор)'],
     blood:'A(II) Rh−', deaf:false, speech:false, alone:false, contact:{name:'Нурлан', rel:'папа', phone:'+7 701 555 90 90'}, app:true}
};
const SAMPLE = {name:'Пак Ольга Ивановна', iin:'591103450215', birth:'1959-11-03', phone:'+7 701 555 48 31', filledBy:'Помогает родственник',
  addr:{street:'ул. Ермекова', house:'58', apt:'21', entrance:'1', floor:'3', code:'21К'},
  diseases:['Сахарный диабет','Гипертония'], allergies:['Аспирин'], meds:['Метформин','Инсулин','Эналаприл'],
  blood:'B(III) Rh+', deaf:false, speech:false, alone:true, contact:{name:'Даурен', rel:'сын', phone:'+7 702 555 88 19'}, consent:false};
const blank = () => ({name:'', iin:'', birth:'', phone:'', filledBy:'Я сам(а)', addr:{street:'', house:'', apt:'', entrance:'', floor:'', code:''},
  diseases:[], allergies:[], meds:[], blood:'', deaf:false, speech:false, alone:false, contact:{name:'', rel:'', phone:''}, consent:false});
const BRIG = [
  {id:3, type:'line', x:770, y:540}, {id:5, type:'ped', x:300, y:540}, {id:7, type:'cardio', x:330, y:85},
  {id:9, type:'neuro', x:640, y:85}, {id:11, type:'trauma', x:610, y:540}, {id:12, type:'line', x:70, y:330},
  {id:14, type:'cardio', x:930, y:420, busy:true}, {id:16, type:'trauma', x:960, y:200}
];
const HOSP = {x:760, y:395};

/* ================= состояние ================= */
let state;
function fresh(){
  const people = clone(PEOPLE);
  const me = store.get('me'); if (me) people.me = me;
  return {
    people, calls:[], nextId:1043, sel:null, audit:[], sms:[], tabletSel:null, drafts:{},
    brigades: BRIG.map(b => ({...b, status: b.busy ? 'busy' : 'free', callId:null})),
    phone:{owner: me ? 'me' : null, screen: me ? 'home' : 'welcome', step:0, draft:null, cd:0, callId:null, kind:null, count:1, scanned:false, err:'',
           gps:{x:560, y:385, place:'пр. Бухар-Жырау, 54 (по GPS)'}},
    fs: store.get('fs') || 1, voice: !!store.get('voice'), scn:null
  };
}
let cdTimer = null;
const call = id => state.calls.find(c => c.id === id);
const brig = id => state.brigades.find(b => b.id === id);
const prim = c => c && c.mergedInto ? call(c.mergedInto) : c;
const last = fn => [...state.calls].reverse().find(fn);
function bpos(b){
  if (b.status !== 'enroute') return {x:b.x, y:b.y};
  const k = Math.min(1, (Date.now() - b.start) / b.dur);
  return {x: b.from.x + (b.to.x - b.from.x) * k, y: b.from.y + (b.to.y - b.from.y) * k};
}
const leftMin = b => b.status === 'enroute' ? Math.max(1, Math.ceil((b.dur - (Date.now() - b.start)) / MIN_MS)) : 0;

function audit(text, pid){ state.audit.unshift({t:new Date(), text, pid}); }
function sms(person, text){
  if (!person || !person.contact || !person.contact.phone) return;
  const c = person.contact;
  state.sms.unshift({t:new Date(), to:`${c.name}${c.rel ? ' (' + c.rel + ')' : ''} · ${maskPhone(c.phone)}`, text});
  ping('family');
}
function sys(c, text){ c.chat.push({from:'sys', text, t:new Date()}); }
function speak(text){
  if (!state.voice || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ru-RU'; u.rate = .92; speechSynthesis.speak(u); } catch {}
}
function ping(pane){
  if (document.body.dataset.pane === pane) return;
  const a = document.querySelector(`.tabs a[data-pane="${pane}"]`); if (a) a.classList.add('ping');
}

/* ================= логика вызова ================= */
// Чья медкарта видна диспетчеру в этом вызове
function cardOf(c){
  if (!c || c.status === 'closed') return null;
  if (c.mode === 'self' || c.mode === 'ask') return state.people[c.patientId] || null;
  if (c.victimId) return state.people[c.victimId] || null;
  return null;
}
function analyze(c){
  const p = cardOf(c), S = new Set(c.symptoms.map(s => s.k));
  const reasons = [], warns = [], flags = [];
  let type = 'line', pr = 'y';
  const age = p ? ageOf(p.birth) : null;
  const dz = p ? p.diseases : [], meds = p ? p.meds : [], al = p ? p.allergies : [];
  const heart = has(dz, RX.heart), stroke = has(dz, RX.stroke), diab = has(dz, RX.diab) || has(meds, RX.diab),
        asth = has(dz, RX.asthma), epi = has(dz, RX.epi) || has(meds, RX.epi), anti = has(meds, RX.anticoag);
  if (p){
    if (heart) flags.push(['r','Сердце']);
    if (stroke) flags.push(['r','Инсульт в анамнезе']);
    if (anti) flags.push(['r','Антикоагулянт']);
    if (p.deaf) flags.push(['b','Не слышит — только чат']);
    if (p.speech) flags.push(['b','Трудно говорить']);
    if (al.length) flags.push(['y','Аллергия']);
    if (diab) flags.push(['y','Диабет']);
    if (epi) flags.push(['y','Эпилепсия']);
    if (asth) flags.push(['y','Астма']);
    if (p.alone) flags.push(['y','Живёт один']);
    if (age >= 70) flags.push(['y', yrs(age)]);
  }
  if (S.has('trauma') || c.kind === 'dtp'){
    type = 'trauma'; pr = 'r';
    reasons.push(c.kind === 'dtp' ? 'ДТП, есть пострадавшие' : S.has('unconscious') ? 'Без сознания после падения' : 'Травма');
  } else if (S.has('stroke')){
    type = 'neuro'; pr = 'r'; reasons.push('Нарушена речь или онемение: признаки инсульта');
    if (stroke) reasons.push('Инсульт в анамнезе');
    if (has(dz, /аритм/)) reasons.push('Мерцательная аритмия повышает риск инсульта');
  } else if (S.has('chest')){
    type = 'cardio'; pr = 'r'; reasons.push('Боль в груди');
    if (heart) reasons.push('В анамнезе: ' + find(dz, RX.heart));
  } else if (S.has('seizure')){
    type = 'neuro'; pr = 'r'; reasons.push('Судорожный приступ');
    if (epi) reasons.push('Эпилепсия в анамнезе');
  } else if (S.has('breath')){
    type = heart ? 'cardio' : 'line'; pr = 'r'; reasons.push('Трудно дышать');
    if (asth) reasons.push('Астма или ХОБЛ в анамнезе');
    if (heart) reasons.push('Болезнь сердца в анамнезе');
  } else if (S.has('unconscious')){
    type = heart ? 'cardio' : stroke ? 'neuro' : 'line'; pr = 'r'; reasons.push('Без сознания');
  } else if (p){
    if (heart){ type = 'cardio'; reasons.push('Жалобы уточняются. По карточке: ' + find(dz, RX.heart)); }
    else if (stroke){ type = 'neuro'; reasons.push('Жалобы уточняются. По карточке: ' + find(dz, RX.stroke)); }
    else reasons.push('Жалобы уточняются, тяжёлых диагнозов в карточке нет');
    pr = (heart || stroke || age >= 70) ? 'r' : 'y';
  } else reasons.push('Жалобы уточняются, медкарты нет');
  if (age != null && age < 14 && type !== 'trauma'){ type = 'ped'; reasons.push('Ребёнок, ' + yrs(age)); }

  if (has(al, RX.peni)) warns.push(['r','Аллергия на пенициллин: не вводить пенициллины (амоксициллин, ампициллин)']);
  if (has(al, RX.lido)) warns.push(['r','Аллергия на новокаин и лидокаин: обезболивать другими препаратами']);
  if (has(al, RX.aspirin)) warns.push(['r','Аллергия на аспирин: не давать аспирин']);
  al.filter(a => !RX.peni.test(a.toLowerCase()) && !RX.lido.test(a.toLowerCase()) && !RX.aspirin.test(a.toLowerCase()))
    .forEach(a => warns.push(['r','Аллергия: ' + a]));
  if (anti) warns.push(['r', `Принимает ${find(meds, RX.anticoag).toLowerCase()}: риск сильного кровотечения${type === 'trauma' ? ', предупредить больницу' : ''}`]);
  if (diab) warns.push(['y','Диабет: проверить уровень сахара']);
  if (p && p.deaf) warns.push(['y','Не слышит: связь только через чат']);
  if (p && p.alone && c.mode !== 'other') warns.push(['y', `Живёт один: дверь может быть закрыта. Код домофона ${p.addr.code || 'не указан'}`]);
  if (type === 'neuro' && S.has('stroke')) warns.push(['y','Отметить время начала симптомов: важно для лечения инсульта']);
  if (c.count > 1) warns.push(['y', `Пострадавших: ${c.count}. При необходимости вторая бригада`]);
  return {p, type, pr, reasons, warns, flags, age};
}
function options(c){
  return state.brigades.filter(b => b.status === 'free')
    .map(b => ({b, eta: etaMin(dist(b, c.pos))})).sort((a, b) => a.eta - b.eta);
}
function bestOf(c){ const A = analyze(c), o = options(c); return o.find(x => x.b.type === A.type) || o[0]; }

function createCall(o){
  const c = Object.assign({id: state.nextId++, t: Date.now(), symptoms:[], chat:[], status:'new', brigadeId:null, linked:[],
    mergedInto:null, hospital:false, iinShown:false, count:1, openMs: 300 + Math.round(Math.random() * 400)}, o);
  state.calls.push(c);
  const p = cardOf(c);
  if (p) audit(`Карточка открыта автоматически: ${names(p).short} (вызов #${c.id})`, c.mode === 'other' ? c.victimId : c.patientId);
  if (c.mode === 'other' && !c.victimId && c.patientId) audit(`Вызов #${c.id}: помощь нужна другому, карточка звонящего скрыта`, c.patientId);
  sys(c, 'Вызов принят. Диспетчер 103 на связи.');
  tryMerge(c);
  if (!c.mergedInto) state.sel = c.id;
  ping('dispatcher');
  return c;
}
function tryMerge(c){
  if (c.mode !== 'other' || !c.kind || c.mergedInto) return;
  const p = state.calls.find(x => x !== c && !x.mergedInto && x.status !== 'closed' && x.kind === c.kind && dist(x.pos, c.pos) < 90 && c.t - x.t < 10 * 60000);
  if (!p) return;
  c.mergedInto = p.id; p.linked.push(c.id);
  p.count = Math.max(p.count, c.count);
  audit(`Звонок #${c.id} объединён с происшествием #${p.id}: та же точка, ${Math.round(dist(p.pos, c.pos) * 1.5)} м`);
  sys(c, p.brigadeId ? `Об этом уже сообщили. Бригада ${p.brigadeId} едет, ~${leftMin(brig(p.brigadeId))} мин.` : 'Об этом происшествии уже сообщили. Диспетчер отправляет бригаду.');
  if (state.sel === c.id) state.sel = p.id;
}
function dispatch(cid, bid){
  const c = call(cid), b = brig(bid);
  if (!c || !b || b.status !== 'free' || c.brigadeId) return;
  const d = dist(b, c.pos);
  Object.assign(b, {status:'enroute', callId:c.id, from:{x:b.x, y:b.y}, to:{...c.pos}, eta:etaMin(d), start:Date.now()});
  b.dur = b.eta * MIN_MS;
  c.status = 'dispatched'; c.brigadeId = b.id;
  const msg = `Диспетчер отправил бригаду ${b.id} (${BT[b.type].toLowerCase()}). Будет примерно через ${b.eta} мин.`;
  [c, ...c.linked.map(call)].forEach(x => { x.status = 'dispatched'; x.brigadeId = b.id; sys(x, msg); });
  audit(`Бригада ${b.id} (${BTs[b.type]}) отправлена на вызов #${c.id}, ~${b.eta} мин`);
  const p = cardOf(c);
  if (p){
    const n = names(p);
    const who = c.victimId ? `прохожий вызвал скорую. Пострадавший: ${n.short}` : `вызвана скорая. Пациент: ${n.short}`;
    const where = c.victimId ? c.place : `${p.addr.street} ${p.addr.house}, подъезд ${p.addr.entrance}`;
    sms(p, `Жедел: в ${hhmm()} ${who}. Бригада ${b.id} (${BTs[b.type]}) едет, ~${b.eta} мин. Место: ${where}. Диспетчер 103 на связи.`);
  }
  state.tabletSel = b.id; ping('brigade');
  if (isMine(c)) speak(`Бригада ${b.id} едет. Примерно ${b.eta} минут.`);
}
function arrive(b){
  const c = call(b.callId); if (!c) return;
  b.status = 'onsite'; b.x = b.to.x; b.y = b.to.y;
  [c, ...c.linked.map(call)].forEach(x => { if (x.status !== 'closed'){ x.status = 'arrived'; sys(x, `Бригада ${b.id} на месте.`); } });
  audit(`Бригада ${b.id} прибыла на вызов #${c.id}`);
  const p = cardOf(c); if (p) sms(p, `Жедел: бригада ${b.id} на месте, врач с пациентом (${names(p).short}). Мы сообщим, куда повезут.`);
  if (isMine(c)) speak('Бригада на месте.');
}
function closeCall(cid){
  const c = call(cid); if (!c || c.status === 'closed') return;
  const p = cardOf(c), b = brig(c.brigadeId);
  if (p && c.hospital) sms(p, `Жедел: пациента везут в областную больницу. Приёмный покой предупреждён.`);
  [c, ...c.linked.map(call)].forEach(x => { x.status = 'closed'; sys(x, 'Вызов завершён.'); });
  if (b){ b.status = 'free'; b.callId = null; const q = bpos(b); b.x = q.x; b.y = q.y; }
  audit(`Вызов #${c.id} завершён. Карточка снова скрыта от диспетчера`, c.patientId || c.victimId);
}
function hospital(cid){
  const c = call(cid); if (!c || c.hospital) return;
  c.hospital = true;
  const A = analyze(c);
  c.hospMsg = A.type === 'trauma' && has(A.p ? A.p.meds : [], RX.anticoag) ? 'готовят КТ головы и антидот к варфарину'
    : A.type === 'cardio' ? 'готовят ангиографию сердца' : A.type === 'neuro' ? 'инсультный центр готовит КТ' : 'приёмный покой готов';
  audit(`Бригада ${c.brigadeId} предупредила областную больницу: ${c.hospMsg}`);
}
function setSym(cid, k, by){
  const c = call(cid); if (!c) return;
  const i = c.symptoms.findIndex(s => s.k === k);
  if (i >= 0){ if (by === 'disp') c.symptoms.splice(i, 1); return; }
  c.symptoms.push({k, by});
  if (by === 'patient') sys(c, `Пациент отметил: ${SYM[k].t.toLowerCase()}`);
}
function chat(cid, from, text){
  const c = call(cid); text = (text || '').trim(); if (!c || !text) return;
  c.chat.push({from, text, t:new Date()});
  if (from === 'disp' && isMine(c)){ const p = state.people[state.phone.owner]; if (!p || !p.deaf) speak(text); }
  if (from === 'patient') ping('dispatcher'); else ping('patient');
}
const isMine = c => c && state.phone.callId && (state.phone.callId === c.id || prim(call(state.phone.callId)) === c);

/* ---- действия с телефона ---- */
function myCall(){ const c = call(state.phone.callId); return c && c.status !== 'closed' ? c : null; }
function sosStart(){
  const P = state.phone;
  if (myCall()){ P.screen = 'active'; return; }
  if (P.screen === 'countdown') return;
  P.screen = 'countdown'; P.cd = 2; speak('Вызываем скорую. Нажмите «Отменить», если нажали случайно.');
  clearInterval(cdTimer);
  cdTimer = setInterval(() => {
    P.cd--;
    if (P.cd <= 0){ clearInterval(cdTimer); cdTimer = null; sosSend(); }
    render();
  }, 1000);
}
function sosCancel(){ clearInterval(cdTimer); cdTimer = null; state.phone.screen = 'home'; }
function sosSend(){
  const P = state.phone, p = state.people[P.owner];
  const c = createCall({source:'app-sos', mode:'self', patientId:P.owner, callerId:P.owner, pos:{...p.pos},
    place:`${p.addr.street} ${p.addr.house}`, loc:'GPS телефона ±8 м, совпадает с домашним адресом'});
  P.callId = c.id; P.screen = 'active';
}
function sendOther(){
  const P = state.phone, me = state.people[P.owner];
  const c = createCall({source:'app-other', mode:'other', patientId:P.owner, callerId:P.owner, callerPhone: me ? me.phone : '',
    kind: P.kind || 'other', count: P.count, pos:{...P.gps}, place:P.gps.place, loc:'GPS телефона звонящего ±10 м'});
  P.callId = c.id; P.screen = 'active';
}
function doScan(){
  const P = state.phone, me = state.people[P.owner];
  P.scanned = true; P.screen = 'scanned';
  audit(`QR-браслет: ${names(state.people.S).short} — открыт прохожим ${me ? maskPhone(me.phone) : ''}, место по GPS`, 'S');
}
function callScanned(){
  const P = state.phone, me = state.people[P.owner];
  const c = createCall({source:'qr', mode:'other', victimId:'S', patientId:P.owner, callerId:P.owner, callerPhone: me ? me.phone : '',
    kind:'unconscious', symptoms:[{k:'unconscious', by:'caller'}, {k:'trauma', by:'caller'}], pos:{...P.gps}, place:P.gps.place,
    loc:'GPS телефона прохожего ±12 м'});
  P.callId = c.id; P.screen = 'active';
}
function voiceCall(pid){
  const p = state.people[pid];
  const c = createCall({source:'voice', mode:'ask', patientId:pid, callerId:pid, pos:{...p.pos}, place:`${p.addr.street} ${p.addr.house}`,
    loc:'Адрес из карточки: номер привязан. Координаты AML: после подключения 103'});
  if (state.phone.owner === pid) state.phone.callId = c.id;
  return c;
}
function resolveAsk(cid, self){
  const c = call(cid); if (!c) return;
  if (self){ c.mode = 'self'; audit(`Вызов #${c.id}: помощь нужна самому звонящему`, c.patientId); }
  else { c.mode = 'other'; c.kind = c.kind || 'street'; audit(`Вызов #${c.id}: помощь нужна другому, карточка звонящего скрыта`, c.patientId); tryMerge(c); }
}

/* ================= QR ================= */
function emergText(p){
  const n = names(p);
  return ['ЖЕДЕЛ · ЭКСТРЕННЫЙ МИНИМУМ', `${n.short}, ${yrs(ageOf(p.birth))}`,
    'Болезни: ' + (p.diseases.join(', ') || 'нет данных'),
    'Аллергии: ' + (p.allergies.join(', ') || 'не известны'),
    'Лекарства: ' + (p.meds.join(', ') || 'нет'),
    'Группа крови: ' + (p.blood || 'не указана'),
    p.contact.phone ? `Близкий: ${p.contact.name} (${p.contact.rel}) ${p.contact.phone}` : '',
    'Звоните 103 и скажите: QR «Жедел»'].filter(Boolean).join('\n');
}
const qrCache = {};
function qrSVG(text){
  if (qrCache[text]) return qrCache[text];
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make();
    return (qrCache[text] = q.createSvgTag({cellSize:4, margin:2, scalable:true, alt:'QR-код с экстренным минимумом'}));
  } catch { return '<p>QR недоступен</p>'; }
}

/* ================= карта ================= */
const H_ST = [[150,'пр. Нуркена Абдирова'],[320,'ул. Гоголя'],[470,'пр. Бухар-Жырау']];
const V_ST = [[180,'ул. Ерубаева'],[420,'ул. Ермекова'],[680,'ул. Алиханова'],[880,'пр. Строителей']];
function mapSVG(kind, focus){
  const mini = kind === 'mini';
  const C = mini ? {blk:'#f2f3ef', minor:'#ffffff', road:'#ffffff', edge:'#dcdfd8', park:'#d3ebcf', water:'#bdd7f0', txt:'#6a7380'}
                 : {blk:'#151c25', minor:'#1c2530', road:'#2b3646', edge:'#2b3646', park:'#15301f', water:'#13324f', txt:'#7f8c9e'};
  let s = `<svg viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Карта Караганды: вызовы и бригады"><rect width="1000" height="620" fill="${C.blk}"/>`;
  s += `<path d="M0 598 C180 570 320 612 520 590 S820 560 1000 585" fill="none" stroke="${C.water}" stroke-width="18"/>`;
  s += `<rect x="470" y="182" width="175" height="112" rx="10" fill="${C.park}"/>`;
  [60,300,550,790,960].forEach(x => s += `<line x1="${x}" y1="0" x2="${x}" y2="620" stroke="${C.minor}" stroke-width="7"/>`);
  [60,235,395,560].forEach(y => s += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="${C.minor}" stroke-width="7"/>`);
  H_ST.forEach(([y]) => s += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="${C.road}" stroke-width="16"/>`);
  V_ST.forEach(([x]) => s += `<line x1="${x}" y1="0" x2="${x}" y2="620" stroke="${C.road}" stroke-width="16"/>`);
  if (!mini){
    s += `<g font-size="22" font-weight="600" fill="${C.txt}" font-family="Golos Text,system-ui,sans-serif">`;
    H_ST.forEach(([y, n]) => s += `<text x="12" y="${y - 13}">${n}</text>`);
    V_ST.forEach(([x, n]) => s += `<text transform="translate(${x + 13} 338) rotate(90)">${n}</text>`);
    s += `<text x="557" y="244" text-anchor="middle">Центральный парк</text><text x="980" y="612" text-anchor="end">р. Букпа</text></g>`;
  }
  s += `<g transform="translate(${HOSP.x} ${HOSP.y})"><rect x="-15" y="-15" width="30" height="30" rx="7" fill="#fff" stroke="#d7262e" stroke-width="3"/><path d="M-3-9h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="#d7262e"/>${mini ? '' : `<text y="40" text-anchor="middle" font-size="20" font-weight="600" fill="${C.txt}" font-family="Golos Text,system-ui,sans-serif">Областная больница</text>`}</g>`;

  const calls = mini ? (focus ? [focus] : []) : state.calls.filter(c => !c.mergedInto && c.status !== 'closed');
  calls.forEach(c => {
    c.linked.map(call).forEach(l => s += `<circle cx="${l.pos.x}" cy="${l.pos.y}" r="7" fill="#ff8a90" stroke="#fff" stroke-width="2"/>`);
    const sel = !mini && state.sel === c.id;
    s += `<g transform="translate(${c.pos.x} ${c.pos.y})"><circle r="26" fill="#d7262e" opacity=".22" class="pulse"/><circle r="13" fill="#d7262e" stroke="#fff" stroke-width="${sel ? 4 : 3}"/>
      <text y="-22" text-anchor="middle" font-size="${mini ? 30 : 22}" font-weight="800" fill="${mini ? '#12161c' : '#fff'}" font-family="Golos Text,system-ui,sans-serif">${mini ? (focus.mode === 'other' ? 'Здесь' : 'Вы') : '#' + c.id}</text></g>`;
  });
  const bs = mini ? (focus && focus.brigadeId ? [brig(focus.brigadeId)] : []) : state.brigades;
  bs.forEach(b => {
    const q = bpos(b);
    const col = {free:'#14935a', enroute:'#d7262e', onsite:'#e79a00', busy:'#5b6472'}[b.status];
    if (b.status === 'enroute') s += `<line x1="${q.x}" y1="${q.y}" x2="${b.to.x}" y2="${b.to.y}" stroke="${col}" stroke-width="${mini ? 6 : 3}" stroke-dasharray="${mini ? '14 10' : '8 7'}"/>`;
    const sc = mini ? 1.7 : 1;
    s += `<g transform="translate(${q.x} ${q.y}) scale(${sc})"><rect x="-21" y="-13" width="42" height="26" rx="7" fill="${col}" stroke="#fff" stroke-width="2"/>
      <text y="6" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="Golos Text,system-ui,sans-serif">${b.id}</text></g>`;
  });
  return s + '</svg>';
}

/* ================= ТЕЛЕФОН ================= */
const REG_STEPS = ['Кто вы','Где вы живёте','Болезни','Аллергии','Лекарства','Важно знать','Проверьте и согласитесь'];
function fld(label, path, val, attrs = ''){
  const id = 'f-' + path.replace('.', '-');
  return `<div class="fld"><label for="${id}">${label}</label><input id="${id}" data-f="${path}" value="${esc(val)}" ${attrs}></div>`;
}
function chipsHTML(key, list){
  const d = state.phone.draft, sel = d[key];
  const all = [...list, ...sel.filter(x => !list.includes(x))];
  return `<div class="chips">${all.map(v => `<button class="chip ${sel.includes(v) ? 'on' : ''}" data-act="chip" data-k="${key}" data-v="${esc(v)}" aria-pressed="${sel.includes(v)}">${esc(v)}</button>`).join('')}</div>
    <div class="addrow"><input id="add-${key}" placeholder="Добавить своё, например «Инфаркт (2023)»" aria-label="Добавить своё"><button data-act="addc" data-k="${key}">Добавить</button></div>`;
}
function sw(key, label){
  const on = state.phone.draft[key];
  return `<button class="switch ${on ? 'on' : ''}" data-act="sw" data-k="${key}" role="switch" aria-checked="${on}"><i></i><span>${label}</span></button>`;
}
function regBody(){
  const d = state.phone.draft, st = state.phone.step;
  switch (st){
    case 0: return `<div class="chips" role="group" aria-label="Кто заполняет">${['Я сам(а)','Помогает родственник','Медсестра поликлиники'].map(v => `<button class="chip ${d.filledBy === v ? 'on' : ''}" data-act="by" data-v="${v}">${v}</button>`).join('')}</div>
      ${fld('Фамилия, имя, отчество', 'name', d.name, 'autocomplete="name" placeholder="Ахметова Гульнара Сабитовна"')}
      ${fld('ИИН (12 цифр)', 'iin', d.iin, 'inputmode="numeric" maxlength="12" placeholder="520314450128"')}
      ${fld('Дата рождения', 'birth', d.birth, 'type="date"')}
      ${fld('Номер телефона', 'phone', d.phone, 'type="tel" inputmode="tel" placeholder="+7 701 555 01 23"')}
      <p class="hint">По этому номеру карточка откроется у диспетчера, даже если вы позвоните на 103 с кнопочного телефона.</p>
      <button class="lnk" data-act="sample">Заполнить примером для показа</button>`;
    case 1: return `${fld('Улица', 'addr.street', d.addr.street, 'autocomplete="address-line1" placeholder="ул. Ерубаева"')}
      <div class="row">${fld('Дом', 'addr.house', d.addr.house)}${fld('Квартира', 'addr.apt', d.addr.apt, 'inputmode="numeric"')}</div>
      <div class="row">${fld('Подъезд', 'addr.entrance', d.addr.entrance, 'inputmode="numeric"')}${fld('Этаж', 'addr.floor', d.addr.floor, 'inputmode="numeric"')}</div>
      ${fld('Код домофона', 'addr.code', d.addr.code, 'placeholder="например 48В"')}
      <p class="hint">Подъезд, этаж и код домофона экономят бригаде минуты у двери.</p>`;
    case 2: return `<p class="muted small">Отметьте всё, что есть. Можно добавить год, например «Инфаркт (2023)».</p>${chipsHTML('diseases', DISEASES)}`;
    case 3: return `<p class="muted small">На какие лекарства или вещества у вас аллергия?</p>${chipsHTML('allergies', ALLERGIES)}`;
    case 4: return `<p class="muted small">Что вы принимаете постоянно?</p>${chipsHTML('meds', MEDS)}
      <button class="btn soft" disabled>Загрузить из паспорта здоровья · скоро</button>`;
    case 5: return `${sw('deaf', 'Я не слышу: со мной только переписка')}${sw('speech', 'Мне трудно говорить')}${sw('alone', 'Я живу один (одна)')}
      <h3>Группа крови</h3><div class="chips">${BLOOD.map(v => `<button class="chip ${d.blood === v ? 'on' : ''}" data-act="blood" data-v="${v}">${v}</button>`).join('')}</div>
      <h3>Кому отправить SMS, если вызовут скорую</h3>
      <div class="row">${fld('Имя', 'contact.name', d.contact.name, 'placeholder="Айгерим"')}${fld('Кем приходится', 'contact.rel', d.contact.rel, 'placeholder="дочь"')}</div>
      ${fld('Телефон', 'contact.phone', d.contact.phone, 'type="tel" placeholder="+7 705 555 14 70"')}`;
    default: return `<div class="sum">
        <div><b>${esc(d.name || 'Имя не указано')}</b>, ${yrs(ageOf(d.birth))}</div>
        <div>ИИН: ${esc(maskIIN(d.iin))}</div>
        <div>${esc(d.addr.street)} ${esc(d.addr.house)}, кв. ${esc(d.addr.apt || '—')}, подъезд ${esc(d.addr.entrance || '—')}, этаж ${esc(d.addr.floor || '—')}, код ${esc(d.addr.code || '—')}</div>
        <div><b>Болезни:</b> ${esc(d.diseases.join(', ') || 'нет')}</div>
        <div><b>Аллергии:</b> ${esc(d.allergies.join(', ') || 'нет')}</div>
        <div><b>Лекарства:</b> ${esc(d.meds.join(', ') || 'нет')}</div>
        <div><b>Группа крови:</b> ${esc(d.blood || 'не указана')}${d.deaf ? ' · не слышит' : ''}${d.alone ? ' · живёт один' : ''}</div>
        <div><b>SMS:</b> ${esc(d.contact.name || 'никому')} ${esc(d.contact.phone)}</div>
      </div>
      <label class="consent"><input type="checkbox" data-f="consent" ${d.consent ? 'checked' : ''}><span>Согласен(на): диспетчер 103 и бригада видят мою карточку <b>только во время моего вызова</b>. Каждое открытие записывается. Карточку можно удалить в любой момент.</span></label>
      <p class="hint">Данные хранятся на серверах в Казахстане (в прототипе — только в этом браузере).</p>`;
  }
}
function phoneScreen(){
  const P = state.phone, me = state.people[P.owner];
  const back = to => `<button class="lnk" data-act="go" data-v="${to}" style="align-self:flex-start;text-decoration:none">← Назад</button>`;
  switch (P.screen){
  case 'welcome': return `<div class="scr">
      <svg viewBox="0 0 40 40" width="64" height="64" aria-hidden="true" style="margin-top:.6em"><rect width="40" height="40" rx="11" fill="#d7262e"/><path d="M16 8h8v8h8v8h-8v8h-8v-8H8v-8h8z" fill="#fff"/></svg>
      <h1>Скорая узнает о вас главное с первой секунды</h1>
      <p class="muted">Заполните карточку один раз. Когда вы нажмёте SOS или позвоните на 103, она сама откроется у диспетчера и у бригады.</p>
      <div class="note">${ic('shield')}<span>Карточку видят только во время вашего вызова. Удалить её можно в любой момент. Бесплатно.</span></div>
      <button class="btn red" data-act="reg-start">Создать карточку</button>
      <button class="btn line" data-act="owner" data-v="G">Пример: Гульнара, 74 года</button>
      <p class="small muted">Заполнить может сам человек, его дети или медсестра поликлиники.</p></div>`;
  case 'reg': {
    const st = P.step, n = REG_STEPS.length;
    return `<div class="scr">
      <div class="prog" aria-hidden="true">${REG_STEPS.map((_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>
      <p class="small muted">Шаг ${st + 1} из ${n}</p>
      <h1>${REG_STEPS[st]}</h1>
      ${regBody()}
      ${P.err ? `<p class="warn small" role="alert">${esc(P.err)}</p>` : ''}
      <div class="navbar"><button class="btn soft" data-act="reg-back">${st ? 'Назад' : 'Отмена'}</button>
      ${st < n - 1 ? `<button class="btn dark" data-act="reg-next">Далее</button>` : `<button class="btn red" data-act="reg-save" ${P.draft.consent ? '' : 'disabled'}>Сохранить</button>`}</div></div>`;
  }
  case 'home': {
    const n = names(me), c = myCall();
    return `<div class="scr">
      <div class="hello"><div><p class="muted small">Здравствуйте,</p><h1>${esc(n.greet)}</h1></div><span class="badge">${ic('check').replace('<svg', '<svg width="14" height="14"')} Карточка активна</span></div>
      ${me.deaf ? `<div class="note">${ic('chat')}<span>Звонить не нужно. После SOS диспетчер напишет вам в чат.</span></div>` : ''}
      ${c ? `<button class="btn green" data-act="go" data-v="active">Идёт вызов: открыть</button>` : ''}
      <button class="sos" data-act="sos" aria-label="SOS: вызвать скорую себе"><b>SOS</b><span>вызвать скорую</span></button>
      <div class="row"><button class="btn red" data-act="sos">Мне плохо</button><button class="btn dark" data-act="go" data-v="other">Помочь другому</button></div>
      <div class="tiles">
        <button class="tile" data-act="go" data-v="card">${ic('card')}Моя карточка<small>болезни, лекарства</small></button>
        <button class="tile" data-act="go" data-v="qr">${ic('qr')}QR-браслет<small>если я без сознания</small></button>
      </div>
      <div class="tools">
        <div class="seg" role="group" aria-label="Размер текста">${[1,2,3].map(i => `<button class="${state.fs === i ? 'on' : ''}" data-act="fs" data-v="${i}" aria-label="Размер текста ${i}">А</button>`).join('')}</div>
        <button class="tgl ${state.voice ? 'on' : ''}" data-act="voice" aria-pressed="${state.voice}">${ic('sound').replace('<svg', '<svg width="20" height="20"')} Озвучка ${state.voice ? 'вкл' : 'выкл'}</button>
      </div></div>`;
  }
  case 'countdown': return `<div class="count" role="alertdialog" aria-label="Вызов скорой">
      <p style="font-size:1.15em;font-weight:700;margin:0">Вызываем скорую через</p><div class="num">${P.cd}</div>
      <p style="margin:0">Диспетчер 103 получит вашу карточку и место по GPS</p>
      <button class="btn" data-act="sos-cancel">Отменить</button></div>`;
  case 'active': return activeScreen();
  case 'other': return `<div class="scr">${back('home')}
      <h1>Что случилось?</h1>
      <div class="note lock">${ic('lock')}<span>Ваша медкарта <b>не уйдёт</b> в вызов. Диспетчер получит только место по GPS вашего телефона.</span></div>
      <div class="tiles">${Object.entries(KINDS).map(([k, v]) => `<button class="tile ${P.kind === k ? 'on' : ''}" data-act="kind" data-v="${k}" aria-pressed="${P.kind === k}">${ic(v.i)}${v.t}</button>`).join('')}</div>
      <h3>Сколько пострадавших?</h3>
      <div class="seg" role="group" aria-label="Сколько пострадавших" style="align-self:flex-start">${[1,2,3].map(i => `<button class="${P.count === i ? 'on' : ''}" data-act="count" data-v="${i}" style="font-size:1em;min-width:3.2em">${i === 3 ? '3+' : i}</button>`).join('')}</div>
      <button class="btn red" data-act="send-other" ${P.kind ? '' : 'disabled'}>Вызвать скорую сюда</button>
      <p class="small muted">Место: ${esc(P.gps.place)}</p>
      <button class="btn line" data-act="go" data-v="scan">${ic('qr')} Сканировать QR-браслет пострадавшего</button></div>`;
  case 'scan': return `<div class="scr">${back('other')}
      <h1>Наведите камеру на QR-код</h1>
      <div class="cam"><svg class="scene" viewBox="0 0 400 340" aria-hidden="true"><rect width="400" height="340" fill="#3a3f46"/><path d="M-20 250 C80 200 160 190 420 170 L420 300 C200 300 80 320 -20 340z" fill="#c99a7a"/><rect x="120" y="160" width="160" height="150" rx="18" fill="#1f2937" transform="rotate(-6 200 235)"/></svg>
        <div class="frame" style="display:grid;place-items:center;background:#fff;padding:6%">${qrSVG(emergText(state.people.S))}</div>
        <span class="lbl">Браслет «Жедел» на руке пострадавшего</span></div>
      <button class="btn red" data-act="scan">Сканировать</button>
      <p class="small muted">В прототипе камера имитируется. Настоящий код справа на экране QR-браслета можно отсканировать любым телефоном.</p></div>`;
  case 'scanned': {
    const s = state.people.S;
    return `<div class="scr">${back('other')}${emergHTML(s)}
      <div class="note lock">${ic('lock')}<span>Открытие записано в журнал: вы, ${hhmm()}, место по GPS. ИИН и домашний адрес не показываются.</span></div>
      <button class="btn red" data-act="call-scanned">Вызвать скорую к этому человеку</button></div>`;
  }
  case 'card': return cardScreen();
  case 'qr': return `<div class="scr">${back('home')}
      <h1>Ваш QR для браслета</h1>
      <div class="qrbox">${qrSVG(emergText(me))}<b>Жедел · экстренный минимум</b><span class="small muted">Отсканируйте камерой телефона</span></div>
      <p class="small">Распечатайте на браслет, наклейку на телефон, паспорт или трость. Любой телефон покажет болезни, аллергии, лекарства и номер близкого даже без интернета.</p>
      <div class="note lock">${ic('lock')}<span>В пилоте код будет вести на защищённую ссылку: каждое открытие записывается в журнал.</span></div></div>`;
  case 'dumb': {
    const c = call(P.callId);
    return `<div class="scr" style="background:#eceff2;border-radius:0 0 35px 35px">
      <div style="align-self:center;width:8em;border-radius:1.2em;background:#2b3038;padding:.8em .7em 1.6em;margin-top:.6em">
        <div style="background:#b9d3b0;border-radius:.4em;padding:.6em .4em;text-align:center;font-weight:800;color:#1f2a1b;font-size:.9em;min-height:3.6em;display:grid;place-items:center">${c && c.status !== 'closed' ? 'Вызов 103<br>идёт' : '103'}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.3em;margin-top:.7em">${'123456789*0#'.split('').map(k => `<span style="background:#464c56;color:#fff;border-radius:.4em;text-align:center;font-size:.7em;padding:.2em 0">${k}</span>`).join('')}</div></div>
      <h1 style="text-align:center">Кнопочный телефон</h1>
      <p style="text-align:center">${esc(names(me).greet)} не нужно приложение: его номер привязан к карточке. Он просто звонит на 103.</p>
      ${c && c.status !== 'closed' ? statusBlock(c) : `<button class="btn red" data-act="voice-me">${ic('phone')} Позвонить на 103</button>`}</div>`;
  }
  case 'deleted': return `<div class="scr"><h1>Карточка удалена</h1><p>Данные стёрты с этого устройства. Диспетчер больше не увидит карточку при звонке с вашего номера.</p>
      <button class="btn red" data-act="reg-start">Создать заново</button></div>`;
  }
  return '';
}
function emergHTML(p){
  const n = names(p), anti = find(p.meds, RX.anticoag);
  return `<div class="emerg"><header><span>Экстренный минимум</span><span class="small">QR «Жедел»</span></header><div class="body">
    <div><b style="font-size:1.15em">${esc(n.short)}</b>, ${yrs(ageOf(p.birth))}</div>
    <div><span class="k">Болезни</span>${esc(p.diseases.join(', ') || 'нет данных')}</div>
    <div><span class="k">Аллергии</span>${esc(p.allergies.join(', ') || 'не известны')}</div>
    <div><span class="k">Лекарства</span>${esc(p.meds.join(', ') || 'нет')}</div>
    ${anti ? `<div class="warn">Принимает ${esc(anti.toLowerCase())}: при травме возможно сильное кровотечение</div>` : ''}
    <div><span class="k">Группа крови</span>${esc(p.blood || 'не указана')}</div>
    <div><span class="k">Близкий</span>${esc(p.contact.name)} (${esc(p.contact.rel)}) — получит SMS после вызова</div></div></div>`;
}
function statusBlock(c){
  const m = prim(c), b = brig(m.brigadeId);
  let cls = 'wait', big = 'Диспетчер видит вашу карточку', sub = 'Выбирает бригаду…';
  if (c.mode === 'other' && m.status === 'new'){ big = 'Вызов у диспетчера'; sub = c.mergedInto ? 'Об этом уже сообщили, вызовы объединены' : 'Выбирает бригаду…'; }
  if (m.status === 'dispatched' && b){ cls = 'ok'; big = `Бригада ${b.id} едет · ~<span data-eta="${b.id}">${leftMin(b)}</span> мин`; sub = BT[b.type] + ' бригада'; }
  if (m.status === 'arrived'){ cls = 'ok'; big = 'Бригада на месте'; sub = 'Откройте дверь, если можете'; }
  if (m.status === 'closed'){ cls = 'done'; big = 'Вызов завершён'; sub = 'Выздоравливайте'; }
  return `<div class="stat ${cls}" role="status"><span class="big">${big}</span><span class="small">${sub}</span></div>`;
}
function activeScreen(){
  const P = state.phone, me = state.people[P.owner], c = call(P.callId);
  if (!c) return '';
  const m = prim(c), done = m.status === 'closed', self = c.mode !== 'other';
  const st = ['Вызов отправлен', self ? 'Карточка у диспетчера' : 'Место у диспетчера', 'Бригада назначена', 'Бригада на месте'];
  const lvl = {new:2, dispatched:3, arrived:4, closed:4}[m.status];
  const chosen = c.symptoms.find(s => s.by === 'patient');
  let h = `<div class="scr">${statusBlock(c)}
    <ul class="steps">${st.map((t, i) => `<li class="${i < lvl ? 'on' : ''}">${t}</li>`).join('')}</ul>
    <div class="mini" data-map="mini" data-c="${m.id}">${mapSVG('mini', m)}</div>`;
  if (self && !done){
    h += `<h3>Что случилось? Нажмите — диспетчер увидит сразу</h3>
      <div class="tiles">${['chest','stroke','breath','trauma','seizure','other'].map(k => `<button class="tile ${c.symptoms.some(s => s.k === k) ? 'on' : ''}" data-act="psym" data-v="${k}">${ic(SYM[k].i)}${SYM[k].t}<small>${SYM[k].s}</small></button>`).join('')}</div>`;
    const adv = ADVICE[chosen ? chosen.k : 'other'];
    h += `<div class="advice"><b>Пока бригада едет</b><ul>${adv.map(a => `<li>${a}</li>`).join('')}</ul></div>`;
  }
  if (!self) h += `<div class="note lock">${ic('lock')}<span>Ваша медкарта скрыта. ${c.mergedInto ? `Ваш звонок объединён с другими об этом же происшествии: лишняя бригада не поедет.` : 'Диспетчер видит только место.'}</span></div>`;
  if (self && me && me.contact && me.contact.phone && m.status !== 'new') h += `<div class="note">${ic('check')}<span>SMS отправлено: ${esc(me.contact.name)} (${esc(me.contact.rel)})</span></div>`;
  h += chatHTML(c, 'patient', me && me.deaf);
  if (done) h += `<button class="btn dark" data-act="go" data-v="home">На главный экран</button>`;
  return h + '</div>';
}
function chatHTML(c, side, emph){
  const mine = side === 'patient' ? 'patient' : 'disp';
  const quick = side === 'patient' ? ['Я в сознании','Дверь открыта','Не могу открыть дверь','Мне хуже']
    : ['Бригада уже едет к вам','Откройте дверь, если можете','Вы в сознании? Ответьте «да»','Что случилось? Можно отвечать кнопками'];
  const key = side + c.id;
  return `<div class="chat"><h3 style="margin:0">${emph ? '<b style="color:#d7262e">Диспетчер на связи в чате</b>' : side === 'patient' ? 'Чат с диспетчером' : 'Чат с пациентом'}</h3>
    <div class="msgs" aria-live="polite">${c.chat.map(m => `<div class="msg ${m.from === 'sys' ? 'sys' : m.from === mine ? 'me' : 'them'}">${m.from !== 'sys' ? `<small>${m.from === 'disp' ? 'Диспетчер 103' : side === 'patient' ? 'Вы' : 'Пациент'} · ${hhmm(m.t)}</small>` : ''}${esc(m.text)}</div>`).join('')}</div>
    ${c.status === 'closed' ? '' : `<div class="quick">${quick.map(q => `<button data-act="say" data-c="${c.id}" data-side="${mine}" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="send"><input id="in-${key}" data-draft="${key}" value="${esc(state.drafts[key] || '')}" placeholder="Написать…" aria-label="Сообщение"><button data-act="send" data-c="${c.id}" data-side="${mine}" data-key="${key}">Отпр.</button></div>`}</div>`;
}
function cardScreen(){
  const P = state.phone, me = state.people[P.owner], n = names(me);
  const log = state.audit.filter(a => a.pid === P.owner).slice(0, 6);
  return `<div class="scr"><button class="lnk" data-act="go" data-v="home" style="align-self:flex-start;text-decoration:none">← Назад</button>
    <h1>Моя карточка</h1>
    <div class="sum">
      <div><b>${esc(me.name)}</b>, ${yrs(ageOf(me.birth))}</div>
      <div>ИИН: ${esc(maskIIN(me.iin))} · ${esc(me.phone)}</div>
      <div>${esc(me.addr.street)} ${esc(me.addr.house)}, кв. ${esc(me.addr.apt)}, подъезд ${esc(me.addr.entrance)}, этаж ${esc(me.addr.floor)}, код ${esc(me.addr.code)}</div>
      <div><b>Болезни:</b> ${esc(me.diseases.join(', ') || 'нет')}</div>
      <div><b>Аллергии:</b> ${esc(me.allergies.join(', ') || 'нет')}</div>
      <div><b>Лекарства:</b> ${esc(me.meds.join(', ') || 'нет')}</div>
      <div><b>Группа крови:</b> ${esc(me.blood || 'не указана')}</div>
      <div><b>SMS близкому:</b> ${esc(me.contact.name)} (${esc(me.contact.rel)}) ${esc(me.contact.phone)}</div>
      <div class="muted">Заполнил(а): ${esc(me.filledBy || '—')}</div>
    </div>
    <h3>Кто открывал мою карточку</h3>
    <div class="sum">${log.length ? log.map(a => `<div>${hhmm(a.t)} · ${esc(a.text)}</div>`).join('') : '<div class="muted">Пока никто. Карточку видят только во время вашего вызова.</div>'}</div>
    <div class="row"><button class="btn line" data-act="edit">Изменить</button><button class="btn soft" data-act="del" style="color:#a8161d">Удалить</button></div></div>`;
}
function renderPhone(){
  const P = state.phone, sc = $('#screen'), me = state.people[P.owner];
  sc.className = 'screen' + (state.fs > 1 ? ' fs' + state.fs : '');
  $('#owner-label').textContent = me ? `· ${names(me).short}, ${yrs(ageOf(me.birth))}` : '· новый пользователь';
  sc.innerHTML = `<div class="sbar"><span>${hhmm()}</span><span>${P.screen === 'dumb' ? '' : 'Жедел'}</span></div>` + phoneScreen();
}

/* ================= ПУЛЬТ ================= */
function renderConsole(){
  const act = state.calls.filter(c => !c.mergedInto && c.status !== 'closed');
  const closed = state.calls.filter(c => !c.mergedInto && c.status === 'closed').slice(-2);
  const free = state.brigades.filter(b => b.status === 'free').length;
  let h = `<div class="chead"><b>Пульт 103 · Караганда</b><span>Диспетчер №4</span><span class="sp"></span><span>Свободно бригад: ${free} из ${state.brigades.length}</span><span>${hhmm()}</span></div>`;
  h += `<div class="queue" role="list">${[...act, ...closed].map(c => {
    const A = analyze(c), p = A.p;
    const who = p ? `${names(p).short}${A.age != null ? ', ' + A.age : ''}` : c.kind ? KINDS[c.kind].t : 'Звонок';
    const n = c.linked.length ? ` · ${c.linked.length + 1} звонка` : '';
    return `<button role="listitem" class="qi ${state.sel === c.id ? 'on' : ''}" data-act="sel" data-v="${c.id}"><span class="dot ${c.status === 'closed' ? '' : A.pr === 'r' ? 'r' : 'y'}"></span><span><b>#${c.id} ${esc(who)}</b><small>${SRC[c.source]}${n} · ${c.status === 'closed' ? 'завершён' : {new:'новый', dispatched:'бригада едет', arrived:'на месте'}[c.status]}</small></span></button>`;
  }).join('') || ''}</div>`;
  const c = call(state.sel);
  if (!c) h += `<div class="empty"><div><b>Нет активных вызовов</b>Запустите сценарий вверху страницы или нажмите SOS на телефоне пациента.</div></div>`;
  else if (c.status === 'closed') h += `<div class="empty"><div><b>Вызов #${c.id} завершён</b>Карточка пациента скрыта: диспетчер видит её только во время активного вызова.</div></div>`;
  else h += `<div class="cgrid"><div class="ccol">${cardBox(c)}</div><div class="ccol">${recBox(c)}<div class="map" data-map="console" data-c="${c.id}">${mapSVG('console')}</div>${c.source === 'voice' ? `<div class="box"><h4>Связь</h4>Голосовой звонок: диспетчер говорит с пациентом по телефону.</div>` : `<div class="box">${chatHTML(c, 'disp', false)}</div>`}</div></div>`;
  h += `<details class="box" ${state.audit.length ? 'open' : ''}><summary>Журнал доступа к медданным (${state.audit.length})</summary><div class="audit">${state.audit.slice(0, 30).map(a => `<div><span>${hhmm(a.t)}</span><b>${esc(a.text)}</b></div>`).join('') || '<div><span></span>Пусто</div>'}</div></details>`;
  $('#console').innerHTML = h;
}
function cardBox(c){
  const A = analyze(c), p = A.p;
  let h = `<div class="box"><div class="src"><span class="tag ${A.pr}">${A.pr === 'r' ? 'Срочно' : 'Уточнить'}</span><span class="tag">${SRC[c.source]}</span><span>#${c.id} · ${hhmm(new Date(c.t))}</span>${p ? `<span class="tag g">Карточка открыта за ${(c.openMs / 1000).toFixed(1).replace('.', ',')} с</span>` : ''}</div>`;
  if (c.mode === 'ask') h += `<div class="ask" style="margin-top:10px"><span><b>Спросите:</b> «Помощь нужна вам или другому человеку?»</span><div class="row2"><button class="cbtn white" data-act="ask" data-c="${c.id}" data-v="self">Звонящему</button><button class="cbtn" data-act="ask" data-c="${c.id}" data-v="other">Другому человеку</button></div></div>`;
  if (c.mode === 'other'){
    const caller = state.people[c.patientId];
    h += `<div class="hid">${ic('lock')}<div><b>Звонящий:</b> ${esc(c.callerPhone ? maskPhone(c.callerPhone) : caller ? maskPhone(caller.phone) : 'номер скрыт')}. ${caller ? 'Его медкарта <b>скрыта</b>: помощь нужна другому, чужие диагнозы не попадут в вызов.' : 'Карточки нет.'}<br>${c.kind ? `Что случилось: <b>${KINDS[c.kind].t}</b>` : ''}${c.count > 1 ? ` · пострадавших: <b>${c.count}</b>` : ''}</div></div>`;
    if (c.victimId) h += `<div class="flags"><span class="tag b">Пострадавший опознан по QR-браслету</span></div>`;
  }
  if (p){
    const n = names(p);
    h += `<div class="pname">${esc(p.name)}</div><div class="pmeta"><span>${yrs(A.age)}</span><span>ИИН <span class="iin">${esc(c.iinShown ? p.iin : maskIIN(p.iin))}</span></span><button class="mini-btn" data-act="iin" data-c="${c.id}">${c.iinShown ? 'Скрыть' : 'Показать ИИН'}</button><span>${esc(p.phone)}</span></div>`;
    if (c.victimId) h += `<div class="addr"><div class="a1">${esc(c.place)}</div><div class="a3">${esc(c.loc)}. Домашний адрес не нужен: человек на улице.</div></div>`;
    else h += `<div class="addr"><div class="a1">${esc(p.addr.street)}, ${esc(p.addr.house)}</div><div class="a2"><span>Подъезд <b>${esc(p.addr.entrance || '—')}</b></span><span>Этаж <b>${esc(p.addr.floor || '—')}</b></span><span>Кв. <b>${esc(p.addr.apt || '—')}</b></span><span>Домофон <b>${esc(p.addr.code || '—')}</b></span></div><div class="a3">${esc(c.loc)}</div></div>`;
    h += `<dl class="facts"><dt>Болезни</dt><dd>${esc(p.diseases.join(', ') || 'нет')}</dd><dt>Аллергии</dt><dd class="${p.allergies.length ? 'al' : ''}">${esc(p.allergies.join(', ') || 'нет')}</dd><dt>Лекарства</dt><dd>${esc(p.meds.join(', ') || 'нет')}</dd><dt>Кровь</dt><dd>${esc(p.blood || '—')}</dd><dt>Близкий</dt><dd>${esc(p.contact.name)} (${esc(p.contact.rel)}), ${esc(p.contact.phone)}</dd></dl>`;
    if (A.flags.length) h += `<div class="flags">${A.flags.map(([k, t]) => `<span class="tag ${k}">${esc(t)}</span>`).join('')}</div>`;
    void n;
  } else if (c.mode !== 'ask'){
    h += `<div class="addr"><div class="a1">${esc(c.place)}</div><div class="a3">${esc(c.loc)}</div></div>`;
  }
  if (c.linked.length){
    h += `<h4 style="margin-top:12px">Одно происшествие: ${c.linked.length + 1} звонка из одной точки</h4><div class="merged">${[c, ...c.linked.map(call)].map(x => {
      const who = x.callerPhone || (state.people[x.patientId] || {}).phone || '';
      return `<div><span>#${x.id} · ${SRC[x.source]} · ${esc(maskPhone(who))}</span><span>${x === c ? 'первый' : Math.round(dist(x.pos, c.pos) * 1.5) + ' м'} · ${hhmm(new Date(x.t))}</span></div>`;
    }).join('')}</div>`;
  }
  h += `<h4 style="margin-top:12px">Жалобы <span style="font-weight:500">(отметьте со слов звонящего)</span></h4><div class="symp">${['chest','stroke','breath','trauma','seizure','unconscious'].map(k => {
    const s = c.symptoms.find(x => x.k === k);
    return `<button class="${s ? 'on' : ''}" data-act="dsym" data-c="${c.id}" data-v="${k}">${SYM[k].t}${s && s.by === 'patient' ? ' · от пациента' : ''}</button>`;
  }).join('')}</div>`;
  return h + '</div>';
}
function recBox(c){
  const A = analyze(c);
  if (c.brigadeId){
    const b = brig(c.brigadeId);
    return `<div class="box rec"><h4>Бригада</h4><div class="rt">Бригада ${b.id} · ${BT[b.type].toLowerCase()}</div>
      <p style="margin:0 0 8px;font-size:15px">${c.status === 'arrived' ? 'На месте.' : `Едет, осталось ~<span data-eta="${b.id}">${leftMin(b)}</span> мин.`}${c.hospital ? ` Больница предупреждена: ${esc(c.hospMsg)}.` : ''}</p>
      ${A.warns.length ? `<div class="warns">${A.warns.map(([k, t]) => `<div class="w ${k === 'y' ? 'y' : ''}">${esc(t)}</div>`).join('')}</div>` : ''}
      <div class="alts">${c.hospital ? '' : `<button class="cbtn" data-act="hosp" data-c="${c.id}">Предупредить больницу</button>`}<button class="cbtn white" data-act="close" data-c="${c.id}">Завершить вызов</button></div></div>`;
  }
  const o = options(c), best = bestOf(c);
  return `<div class="box rec"><h4>Подсказка системы</h4><div class="rt">Рекомендуем: ${BT[A.type].toLowerCase()} бригада</div>
    <ul>${A.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    ${A.warns.length ? `<div class="warns">${A.warns.map(([k, t]) => `<div class="w ${k === 'y' ? 'y' : ''}">${esc(t)}</div>`).join('')}</div>` : ''}
    ${best ? `${best.b.type !== A.type ? '<p style="margin:0 0 8px;font-size:13px;color:#ffe3a3">Свободной профильной бригады нет: предлагаем ближайшую.</p>' : ''}
      <button class="cbtn red" style="width:100%" data-act="dispatch" data-c="${c.id}" data-b="${best.b.id}">Отправить бригаду ${best.b.id} · ~${best.eta} мин</button>
      <div class="alts">${o.filter(x => x !== best).slice(0, 4).map(x => `<button class="mini-btn" data-act="dispatch" data-c="${c.id}" data-b="${x.b.id}">${x.b.id} · ${BTs[x.b.type]} · ${x.eta} мин</button>`).join('')}</div>`
      : '<p>Свободных бригад нет.</p>'}</div>`;
}

/* ================= ПЛАНШЕТ ================= */
function renderTablet(){
  const list = state.brigades.filter(b => b.callId);
  let h = '<div class="tscr">';
  if (!list.length) h += `<div class="tempty"><b>Нет активного вызова</b><br>Когда диспетчер назначит бригаду, карточка пациента появится здесь ещё до выезда.</div>`;
  else {
    if (!list.some(b => b.id === state.tabletSel)) state.tabletSel = list[0].id;
    const b = brig(state.tabletSel), c = call(b.callId), A = analyze(c), p = A.p;
    if (list.length > 1) h += `<div class="tbar">${list.map(x => `<button class="${x.id === b.id ? 'on' : ''}" data-act="tab" data-v="${x.id}">Бригада ${x.id}</button>`).join('')}</div>`;
    h += `<div class="thead"><b>Бригада ${b.id} · ${BT[b.type].toLowerCase()}</b><span class="eta">${b.status === 'enroute' ? `~<span data-eta="${b.id}">${leftMin(b)}</span> мин` : 'На месте'}</span></div>`;
    if (p && !c.victimId) h += `<div class="taddr"><b>${esc(p.addr.street)}, ${esc(p.addr.house)}, кв. ${esc(p.addr.apt)}</b><span>Подъезд ${esc(p.addr.entrance)} · этаж ${esc(p.addr.floor)} · домофон ${esc(p.addr.code)}</span></div>`;
    else h += `<div class="taddr"><b>${esc(c.place)}</b><span>${esc(c.loc)}</span></div>`;
    h += A.warns.map(([k, t]) => `<div class="alarm ${k === 'y' ? 'y' : ''}">${esc(t)}</div>`).join('');
    if (p) h += `<dl class="tlist"><dt>Пациент</dt><dd><b>${esc(p.name)}</b>, ${yrs(A.age)}</dd><dt>Болезни</dt><dd>${esc(p.diseases.join(', ') || 'нет')}</dd><dt>Лекарства</dt><dd>${esc(p.meds.join(', ') || 'нет')}</dd><dt>Аллергии</dt><dd>${esc(p.allergies.join(', ') || 'нет')}</dd><dt>Кровь</dt><dd>${esc(p.blood || '—')}</dd><dt>Жалобы</dt><dd>${esc(c.symptoms.map(s => SYM[s.k].t.toLowerCase()).join(', ') || 'уточняются')}</dd><dt>Близкий</dt><dd>${esc(p.contact.name)} (${esc(p.contact.rel)}) ${esc(p.contact.phone)}</dd></dl>`;
    else h += `<dl class="tlist"><dt>Пострадавший</dt><dd>Не опознан, медкарты нет</dd><dt>Что случилось</dt><dd>${c.kind ? KINDS[c.kind].t : 'уточняется'}${c.count > 1 ? `, пострадавших: ${c.count}` : ''}</dd><dt>Звонков</dt><dd>${c.linked.length + 1}</dd></dl>`;
    if (c.hospital) h += `<div class="alarm y" style="background:#e2f5eb;color:#0c6b40">✓ Областная больница предупреждена: ${esc(c.hospMsg)}</div>`;
    h += `<div class="row" style="display:flex;gap:8px"><button class="tbtn" style="flex:1" data-act="arrive" data-v="${b.id}" ${b.status === 'enroute' ? '' : 'disabled'}>Прибыли</button><button class="tbtn green" style="flex:1" data-act="hosp" data-c="${c.id}" ${c.hospital ? 'disabled' : ''}>Предупредить больницу</button></div>`;
  }
  $('#tablet').innerHTML = h + '</div>';
}
function renderSMS(){
  $('#sms').innerHTML = `<div class="in">${state.sms.length ? state.sms.map(m => `<div class="sm"><div class="to"><span>${esc(m.to)}</span><span>${hhmm(m.t)}</span></div>${esc(m.text)}</div>`).join('')
    : '<div class="smempty">Здесь появятся SMS, которые получат близкие пациента: дочь, сын, жена.</div>'}</div>`;
}

/* ================= СЦЕНАРИИ ДЛЯ ЖЮРИ ================= */
const by = pid => last(c => c.callerId === pid || c.patientId === pid);
const SCN = [
  {t:'1 · Инфаркт у бабушки', setup(){ setOwner('G'); }, steps:[
    {h:'Гульнара Сабитовна, 74 года, нажимает <b>SOS</b>. Есть 2 секунды, чтобы отменить случайное нажатие.', do: sosStart, done: () => by('G')},
    {h:'Карточка открылась у диспетчера меньше чем за секунду: адрес с подъездом, инфаркт в 2023, аллергия на пенициллин. Бабушка отмечает на телефоне <b>«Боль в груди»</b>.', do: () => setSym(by('G').id, 'chest', 'patient'), done: () => by('G') && by('G').symptoms.some(s => s.k === 'chest')},
    {h:'Система советует <b>кардиологическую бригаду</b> и ближайшую свободную. Диспетчер подтверждает одним нажатием.', do: () => dispatchBest(by('G')), done: () => by('G') && by('G').brigadeId},
    {h:'Бригада видит на планшете аллергию и лекарства, <b>дочь получила SMS</b>, бабушка видит «Бригада едет». Ждём прибытия.', do: () => fast(by('G')), done: () => ['arrived','closed'].includes(by('G').status)},
    {h:'Бригада на месте. Диспетчер завершает вызов, и карточка у него <b>снова скрыта</b>.', do: () => closeCall(by('G').id), done: () => by('G').status === 'closed'}
  ]},
  {t:'2 · ДТП, звонят прохожие', setup(){ setOwner('A'); state.phone.gps = {x:425, y:462, place:'пр. Бухар-Жырау × ул. Ермекова (GPS ±10 м)'}; }, steps:[
    {h:'Асель видит аварию и выбирает <b>«Помочь другому» → «ДТП»</b>. У неё самой астма, но её медкарта <b>не уйдёт</b> в вызов.', do(){ const P = state.phone; P.kind = 'dtp'; P.count = 2; sendOther(); }, done: () => by('A')},
    {h:'С того же перекрёстка звонят ещё трое: двое из приложения и один голосом с номера бабушки Гульнары. Её карточка тоже <b>скрыта</b>: помощь нужна не ей.', do: injectDTP, done: () => by('A') && prim(by('A')).linked.length >= 3},
    {h:'Система объединила 4 звонка в <b>одно происшествие</b>. Диспетчер отправляет одну травматологическую бригаду, а не четыре.', do: () => dispatchBest(prim(by('A'))), done: () => prim(by('A')).brigadeId},
    {h:'Каждый звонивший видит в приложении, что бригада уже едет. Ждём прибытия.', do: () => fast(prim(by('A'))), done: () => ['arrived','closed'].includes(prim(by('A')).status)},
    {h:'Бригада на месте, вызов закрыт.', do: () => closeCall(prim(by('A')).id), done: () => prim(by('A')).status === 'closed'}
  ]},
  {t:'3 · Без сознания: QR-браслет', setup(){ setOwner('A'); state.phone.gps = {x:880, y:300, place:'пр. Строителей, остановка у дома 31 (GPS ±12 м)'}; state.phone.screen = 'other'; }, steps:[
    {h:'На остановке лежит мужчина без сознания, на руке браслет «Жедел». Асель нажимает <b>«Сканировать QR-браслет»</b>.', do(){ state.phone.screen = 'scan'; }, done: () => ['scan','scanned'].includes(state.phone.screen) || by('A')},
    {h:'Скан показывает <b>экстренный минимум</b>: протез клапана, варфарин. Открытие записано в журнал.', do: doScan, done: () => state.phone.scanned},
    {h:'Асель нажимает «Вызвать скорую к этому человеку». Диспетчер видит карточку <b>пострадавшего</b>, а не Асель.', do: callScanned, done: () => last(c => c.source === 'qr')},
    {h:'Падение + варфарин = риск кровотечения. Система советует <b>травматологическую бригаду</b>, жене уходит SMS.', do: () => dispatchBest(last(c => c.source === 'qr')), done: () => last(c => c.source === 'qr').brigadeId},
    {h:'Бригада <b>заранее предупреждает больницу</b>: там готовят КТ и антидот к варфарину.', do: () => hospital(last(c => c.source === 'qr').id), done: () => last(c => c.source === 'qr').hospital}
  ]},
  {t:'4 · Человек не слышит', setup(){ setOwner('E'); }, steps:[
    {h:'Ерлан не слышит. Он нажимает <b>SOS</b>: звонить не нужно.', do: sosStart, done: () => by('E')},
    {h:'Диспетчер сразу видит отметку <b>«Не слышит — только чат»</b> и пишет ему.', do: () => chat(by('E').id, 'disp', 'Ерлан, это 103. Что случилось? Можно отвечать кнопками.'), done: () => by('E') && by('E').chat.some(m => m.from === 'disp')},
    {h:'Ерлан отвечает одной кнопкой: <b>«Судороги»</b>. В карточке: эпилепсия, карбамазепин, аллергия на лидокаин.', do: () => setSym(by('E').id, 'seizure', 'patient'), done: () => by('E').symptoms.some(s => s.k === 'seizure')},
    {h:'Система советует <b>неврологическую бригаду</b>. Ерлан читает в чате, что бригада едет.', do: () => dispatchBest(by('E')), done: () => by('E').brigadeId},
    {h:'Ждём бригаду. Мама Ерлана получила SMS.', do: () => fast(by('E')), done: () => ['arrived','closed'].includes(by('E').status)}
  ]},
  {t:'5 · Кнопочный телефон', setup(){ setOwner('N'); }, steps:[
    {h:'Николай Петрович, 81 год, звонит на 103 с <b>кнопочного телефона</b>. Номер привязан к карточке, и она открылась сама.', do: () => voiceCall('N'), done: () => by('N')},
    {h:'Диспетчер спрашивает: «Помощь нужна вам?» Речь невнятная. Диспетчер отмечает: помощь <b>звонящему</b>, <b>нарушение речи</b>.', do(){ const c = by('N'); resolveAsk(c.id, true); setSym(c.id, 'stroke', 'disp'); }, done: () => by('N') && by('N').mode === 'self' && by('N').symptoms.some(s => s.k === 'stroke')},
    {h:'Инсульт в прошлом, аритмия и варфарин: система советует <b>неврологическую бригаду</b>. Адрес с подъездом и кодом взят из карточки.', do: () => dispatchBest(by('N')), done: () => by('N').brigadeId},
    {h:'Сын Виктор получил SMS. Бригада едет.', do: () => fast(by('N')), done: () => ['arrived','closed'].includes(by('N').status)}
  ]}
];
function dispatchBest(c){ if (!c) return; const b = bestOf(c); if (b) dispatch(c.id, b.b.id); }
function fast(c){ const b = c && brig(c.brigadeId); if (b && b.status === 'enroute') b.start = Date.now() - b.dur + 900; }
function injectDTP(){
  const base = by('A'); if (!base) return;
  const mk = (src, phone, dx, dy, extra = {}) => createCall(Object.assign({source:src, mode:'other', kind:'dtp', count:2, callerPhone:phone,
    pos:{x:base.pos.x + dx, y:base.pos.y + dy}, place:base.place, loc:src === 'voice' ? 'Координаты AML (пилот МЧС)' : 'GPS телефона звонящего'}, extra));
  mk('app-other', '+7 775 555 20 11', 18, -10);
  mk('voice', '+7 708 555 63 91', -20, 14);
  const g = mk('voice', PEOPLE.G.phone, 10, 22, {patientId:'G'});
  void g;
}
function setOwner(pid){
  const P = state.phone; P.owner = pid; P.callId = null; P.scanned = false; P.kind = null; P.count = 1;
  P.screen = pid === 'N' ? 'dumb' : 'home';
}
function startScn(i){
  reset();
  if (i < 0){ state.scn = {i:-1}; return; }
  state.scn = {i, step:0}; SCN[i].setup();
}
function advance(){
  const s = state.scn; if (!s || s.i < 0) return;
  const steps = SCN[s.i].steps;
  while (s.step < steps.length && steps[s.step].done()) s.step++;
}
function renderGuide(){
  const s = state.scn;
  let h = `<div class="scn" role="group" aria-label="Сценарии для показа">${SCN.map((x, i) => `<button class="${s && s.i === i ? 'on' : ''}" data-act="scn" data-v="${i}">${x.t}</button>`).join('')}<button class="${s && s.i === -1 ? 'on' : ''}" data-act="scn" data-v="-1">Свой вызов</button></div>`;
  if (!s) h += `<div class="step"><p><span class="n">Как смотреть</span>Выберите сценарий: подсказка проведёт по шагам. Можно нажимать сами на телефоне и на пульте или кнопкой <b>«Дальше»</b>.</p></div>`;
  else if (s.i < 0) h += `<div class="step"><p><span class="n">Свободный режим</span>Заполните свою карточку на телефоне и нажмите SOS. Пульт, бригада и SMS отреагируют на ваши данные.</p></div>`;
  else {
    const steps = SCN[s.i].steps;
    if (s.step >= steps.length) h += `<div class="step"><p><span class="n">Сценарий пройден</span>Всё, что видели жюри, работало в связке. Выберите следующий сценарий.</p><button class="ghost" data-act="scn" data-v="${s.i}">Ещё раз</button></div>`;
    else h += `<div class="step"><p><span class="n">Шаг ${s.step + 1} из ${steps.length}</span>${steps[s.step].h}</p><button data-act="next">Дальше ▶</button></div>`;
  }
  $('#guide').innerHTML = h;
}

/* ================= рендер и события ================= */
function render(){
  advance();
  const a = document.activeElement, id = a && a.id, sel = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  const scrolls = [...document.querySelectorAll('.screen,.msgs,.audit,.queue')].map(el => el.scrollTop);
  renderGuide(); renderPhone(); renderConsole(); renderTablet(); renderSMS();
  document.querySelectorAll('.screen,.msgs,.audit,.queue').forEach((el, i) => { if (el.classList.contains('msgs')) el.scrollTop = el.scrollHeight; else if (scrolls[i] != null) el.scrollTop = scrolls[i]; });
  if (id){ const el = document.getElementById(id); if (el){ el.focus({preventScroll:true}); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch {} } }
}
function reset(){
  clearInterval(cdTimer); cdTimer = null;
  const fs = state ? state.fs : 1, voice = state ? state.voice : false;
  state = fresh(); state.fs = fs; state.voice = voice;
}
function setPath(o, path, v){ const k = path.split('.'); let t = o; while (k.length > 1) t = t[k.shift()]; t[k[0]] = v; }
function modal(title, text, yes, onYes){
  const m = $('#modal');
  m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true" aria-labelledby="m-t"><h3 id="m-t">${title}</h3><p>${text}</p><div class="row"><button class="btn soft" data-m="no">Отмена</button><button class="btn red" data-m="yes">${yes}</button></div></div>`;
  m.hidden = false; m.querySelector('[data-m=no]').focus();
  m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b && e.target !== m) return; m.hidden = true; if (b && b.dataset.m === 'yes'){ onYes(); render(); } };
}
function regValidate(){
  const d = state.phone.draft, st = state.phone.step;
  if (st === 0){
    if (d.name.trim().split(/\s+/).length < 2) return 'Напишите хотя бы фамилию и имя.';
    if (d.iin && !/^\d{12}$/.test(d.iin)) return 'ИИН состоит из 12 цифр.';
  }
  if (st === 1 && (!d.addr.street.trim() || !d.addr.house.trim())) return 'Укажите улицу и дом: без них бригада не найдёт вас.';
  return '';
}

const ACT = {
  'reg-start'(){ const P = state.phone; P.draft = blank(); P.step = 0; P.err = ''; P.screen = 'reg'; },
  sample(){ state.phone.draft = clone(SAMPLE); },
  'reg-back'(){ const P = state.phone; P.err = ''; if (P.step) P.step--; else P.screen = P.owner ? 'home' : 'welcome'; },
  'reg-next'(){ const P = state.phone; P.err = regValidate(); if (!P.err){ P.step++; speak(REG_STEPS[P.step]); } },
  'reg-save'(){
    const P = state.phone, d = P.draft; if (!d.consent) return;
    const prev = state.people.me;
    const me = Object.assign(clone(d), {app:true, pos: prev ? prev.pos : {x:560, y:385}});
    state.people.me = me; store.set('me', me); P.owner = 'me'; P.screen = 'home';
    audit(`Карточка создана: ${names(me).short} (${d.filledBy}). Согласие получено`, 'me');
  },
  by(d){ state.phone.draft.filledBy = d.v; },
  chip(d){ const a = state.phone.draft[d.k], i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); },
  addc(d){ const inp = $('#add-' + d.k), v = inp && inp.value.trim(); if (v && !state.phone.draft[d.k].includes(v)) state.phone.draft[d.k].push(v); },
  sw(d){ state.phone.draft[d.k] = !state.phone.draft[d.k]; },
  blood(d){ state.phone.draft.blood = d.v; },
  owner(d){ setOwner(d.v); },
  go(d){ state.phone.screen = d.v; },
  sos: sosStart,
  'sos-cancel': sosCancel,
  kind(d){ state.phone.kind = d.v; },
  count(d){ state.phone.count = +d.v; },
  'send-other': sendOther,
  scan: doScan,
  'call-scanned': callScanned,
  'voice-me'(){ voiceCall(state.phone.owner); },
  psym(d){ const c = myCall(); if (c) setSym(c.id, d.v, 'patient'); ping('dispatcher'); },
  fs(d){ state.fs = +d.v; store.set('fs', state.fs); },
  voice(){ state.voice = !state.voice; store.set('voice', state.voice); speak('Озвучка включена'); },
  edit(){ const P = state.phone; P.draft = Object.assign(blank(), clone(state.people[P.owner]), {consent:false}); P.step = 0; P.err = ''; P.screen = 'reg'; },
  del(){
    modal('Удалить карточку?', 'Диспетчер больше не увидит ваши данные при вызове. Это можно отменить, только заполнив карточку заново.', 'Удалить', () => {
      const P = state.phone; if (P.owner === 'me') store.del('me');
      audit(`Карточка удалена владельцем: ${names(state.people[P.owner]).short}`, P.owner);
      delete state.people[P.owner]; P.owner = null; P.screen = 'deleted';
    });
  },
  say(d){ chat(+d.c, d.side, d.v); },
  send(d){ chat(+d.c, d.side, state.drafts[d.key]); state.drafts[d.key] = ''; },
  sel(d){ state.sel = +d.v; },
  ask(d){ resolveAsk(+d.c, d.v === 'self'); },
  iin(d){ const c = call(+d.c); c.iinShown = !c.iinShown; if (c.iinShown) audit(`Диспетчер №4 открыл полный ИИН: ${names(cardOf(c)).short} (вызов #${c.id})`, c.victimId || c.patientId); },
  dsym(d){ setSym(+d.c, d.v, 'disp'); },
  dispatch(d){ dispatch(+d.c, +d.b); },
  hosp(d){ hospital(+d.c); },
  close(d){ closeCall(+d.c); },
  arrive(d){ const b = brig(+d.v); if (b && b.status === 'enroute') arrive(b); },
  tab(d){ state.tabletSel = +d.v; },
  scn(d){ startScn(+d.v); },
  next(){ const s = state.scn; if (!s || s.i < 0) return; const st = SCN[s.i].steps[s.step]; if (st) st.do(); }
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  const f = ACT[el.dataset.act]; if (!f) return;
  e.preventDefault(); f(el.dataset, el); render();
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.f && state.phone.draft){
    setPath(state.phone.draft, el.dataset.f, el.type === 'checkbox' ? el.checked : el.value);
    if (el.type === 'checkbox') render();
  }
  if (el.dataset.draft) state.drafts[el.dataset.draft] = el.value;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape'){ $('#modal').hidden = true; return; }
  if (e.key !== 'Enter') return;
  const el = e.target;
  if (el.dataset && el.dataset.draft){ e.preventDefault(); const b = el.parentElement.querySelector('[data-act=send]'); if (b) b.click(); }
  if (el.id && el.id.startsWith('add-')){ e.preventDefault(); const b = el.parentElement.querySelector('[data-act=addc]'); if (b) b.click(); }
});

/* вкладки на узком экране */
function route(){
  const h = location.hash.slice(1);
  const pane = ['patient','dispatcher','brigade','family'].includes(h) ? h : 'patient';
  document.body.dataset.pane = pane;
  document.querySelectorAll('.tabs a').forEach(a => { const on = a.dataset.pane === pane; a.classList.toggle('on', on); if (on) a.classList.remove('ping'); a.setAttribute('aria-current', on ? 'page' : 'false'); });
}
window.addEventListener('hashchange', route);

/* такт: движение бригад, таймеры */
let lastMin = new Date().getMinutes();
setInterval(() => {
  let changed = false;
  state.brigades.forEach(b => { if (b.status === 'enroute' && Date.now() - b.start >= b.dur){ arrive(b); changed = true; } });
  if (new Date().getMinutes() !== lastMin){ lastMin = new Date().getMinutes(); changed = true; }
  if (changed){ render(); return; }
  document.querySelectorAll('[data-map]').forEach(el => { const c = call(+el.dataset.c); el.innerHTML = mapSVG(el.dataset.map, el.dataset.map === 'mini' ? c : null); });
  document.querySelectorAll('[data-eta]').forEach(el => { const b = brig(+el.dataset.eta); if (b) el.textContent = leftMin(b); });
}, 250);

state = fresh();
route();
render();
}
