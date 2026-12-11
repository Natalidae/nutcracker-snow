// «Жедел» — интерактивный прототип: приложение пациента + пульт 103 + планшет бригады + SMS близким.
// Три языка интерфейса (ru / kk / en), тексты в i18n.js. Всё работает в браузере, без сервера.
// Время в демо ускорено в 30 раз (1 минута = 2 секунды).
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

/* ================= языки ================= */
const L = window.ZH_L, IT = window.ZH_ITEMS, ST = window.ZH_STREETS;
const LANGS = [['ru','РУС','Русский'], ['kk','ҚАЗ','Қазақша'], ['en','ENG','English']];
const VOICE_LANG = {ru:'ru-RU', kk:'kk-KZ', en:'en-US'};
let lang = LANGS.some(x => x[0] === store.get('lang')) ? store.get('lang') : 'ru';
// тема: светлая / тёмная, выбор запоминается; по умолчанию — как в системе
let theme = ['light', 'dark'].includes(store.get('theme')) ? store.get('theme')
  : (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
const isDark = () => theme === 'dark';
function applyTheme(){
  document.documentElement.dataset.theme = theme;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = isDark() ? '#0b0e12' : '#f4f5f7';
}
applyTheme();
function t(k, ...a){
  let v = (L[lang] || L.ru)[k];
  if (v == null) v = L.ru[k];
  if (v == null) return k;
  return typeof v === 'function' ? v(...a) : v;
}
const li = () => lang === 'kk' ? 0 : 1;
// болезнь, лекарство, родство: русское значение → текущий язык (своё, введённое человеком, остаётся как есть)
function tr(v){
  if (!v || lang === 'ru') return v;
  if (IT[v]) return IT[v][li()];
  const m = /^(.*?)\s*(\([^)]*\))$/.exec(v);
  if (m && IT[m[1]]) return IT[m[1]][li()] + ' ' + m[2];
  return v;
}
const trList = a => (a || []).map(tr).join(', ');
const street = s => lang === 'ru' || !ST[s] ? s : ST[s][li()];
// аргументы сообщений, которые переводятся в момент показа
function arg(x){
  if (!x || typeof x !== 'object') return x;
  if (x.k) return t(x.k);
  if (x.it) return tr(x.it);
  if (x.p){ const p = state.people[x.p]; return p ? names(p).short : x.n; }
  if (x.addr){ const p = state.people[x.addr]; return p ? `${street(p.addr.street)} ${p.addr.house}, ${t('entrance_l')} ${p.addr.entrance}` : ''; }
  return '';
}
const say = m => m.k ? t(m.k, ...(m.a || []).map(arg)) : m.text;
const P_ = pid => ({p:pid, n: state.people[pid] ? names(state.people[pid]).short : ''});

function ageOf(b){
  if (!b) return null;
  const d = new Date(b + 'T00:00'); if (isNaN(d)) return null;
  const n = new Date(); let a = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--;
  return a;
}
const yrs = a => a == null ? t('age_unknown') : t('yrs', a);
const maskIIN = s => s && s.length >= 12 ? s.slice(0, 4) + '••••••' + s.slice(10) : (s || t('not_set'));
const maskPhone = p => (p || '').replace(/\d{3} \d{2} (\d{2})$/, '••• •• $1');
const pname = p => p['name_' + lang] || p.name;
const cname = p => (p.contact && (p.contact['name_' + lang] || p.contact.name)) || '';
function names(p){
  const w = (pname(p) || '').trim().split(/\s+/).filter(Boolean);
  return {
    short: w[0] ? w[0] + (w[1] ? ' ' + w[1][0] + '.' : '') + (w[2] ? ' ' + w[2][0] + '.' : '') : t('no_name'),
    greet: w.length >= 3 ? w[1] + ' ' + w[2] : (w[1] || w[0] || t('friend')),
    first: w[1] || w[0] || ''
  };
}
const has = (arr, re) => (arr || []).some(s => re.test(String(s).toLowerCase()));
const find = (arr, re) => (arr || []).find(s => re.test(String(s).toLowerCase()));
const lower = s => String(s || '').toLowerCase();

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
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
  check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  play:'<circle cx="12" cy="12" r="9.5"/><path d="M10 8.5v7l6-3.5z" fill="currentColor"/>',
  monitor:'<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><path d="M6 11h3l1.5-2.5 2 5 1.5-2.5H18"/>',
  amb:'<path d="M2.5 16V8a1 1 0 0 1 1-1h10v9"/><path d="M13.5 10h4l3 3.5V16h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M8 9.5v4M6 11.5h4"/>',
  eye:'<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  home:'<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>'
};
const ic = (k, sz) => `<svg viewBox="0 0 24 24" ${sz ? `width="${sz}" height="${sz}"` : ''} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

/* ================= справочники (значения хранятся по-русски, показываются через tr) ================= */
const DISEASES = ['Перенесённый инфаркт','Ишемическая болезнь сердца','Гипертония','Мерцательная аритмия','Сердечная недостаточность','Перенесённый инсульт','Сахарный диабет','Бронхиальная астма','ХОБЛ','Эпилепсия','Болезнь почек','Деменция','Беременность'];
const ALLERGIES = ['Пенициллин','Аспирин','Новокаин / лидокаин','Йод','Сульфаниламиды','Латекс','Укусы пчёл и ос'];
const MEDS = ['Варфарин','Ривароксабан (Ксарелто)','Аспирин кардио','Клопидогрел','Бисопролол','Эналаприл','Метформин','Инсулин','Нитроглицерин','Карбамазепин','Сальбутамол (ингалятор)'];
const BLOOD = ['O(I) Rh+','O(I) Rh−','A(II) Rh+','A(II) Rh−','B(III) Rh+','B(III) Rh−','AB(IV) Rh+','AB(IV) Rh−','Не знаю'];
const FILLERS = ['Я сам(а)','Помогает родственник','Медсестра поликлиники'];
// распознавание работает по всем трём языкам: человек мог вписать своё на любом
const RX = {
  heart:/инфаркт|ишем|стенокард|аритм|сердеч|клапан|жүрек|heart|coronary|fibrillation|valve|angina/,
  stroke:/инсульт|stroke/, diab:/диабет|инсулин|diabet|insulin/,
  asthma:/астм|хобл|сальбутамол|демікпе|asthma|copd|salbutamol/, epi:/эпилеп|карбамазеп|epilep|carbamazep/,
  anticoag:/варфарин|ривароксабан|ксарелто|апиксабан|клопидогрел|warfarin|rivaroxaban|xarelto|apixaban|clopidogrel/,
  peni:/пеницил|амоксиц|penicil|amoxic/, lido:/новокаин|лидокаин|novocain|lidocain/, aspirin:/аспирин|aspirin/
};
const SYM_I = {chest:'heart', stroke:'face', breath:'lungs', trauma:'drop', seizure:'bolt', other:'dots', unconscious:'down'};
const KINDS = {dtp:'car', unconscious:'down', street:'walk', other:'dots'};
const SRCK = {'app-sos':'src_app_sos', 'voice':'src_voice', 'app-other':'src_app_other', 'qr':'src_qr'};
const symT = k => t('sym_' + k), symS = k => t('sym_' + k + '_s');

/* ================= люди (вымышленные) ================= */
const PEOPLE = {
  G:{name:'Ахметова Гульнара Сабитовна', name_kk:'Ахметова Гүлнара Сабитқызы', name_en:'Akhmetova Gulnara Sabitovna',
     iin:'520314450128', birth:'1952-03-14', phone:'+7 701 555 01 23', filledBy:'Помогла дочь',
     addr:{street:'ул. Ерубаева', house:'35', apt:'48', entrance:'2', floor:'4', code:'4815'}, pos:{x:190, y:250},
     diseases:['Перенесённый инфаркт (2023)','Гипертония'], allergies:['Пенициллин'], meds:['Аспирин кардио','Бисопролол'],
     blood:'A(II) Rh+', deaf:false, speech:false, alone:true, contact:{name:'Айгерим', name_kk:'Айгерім', name_en:'Aigerim', rel:'дочь', phone:'+7 705 555 14 70'}, app:true,
     say:{ru:'Я перенесла инфаркт. Если у меня болит или давит в груди — усадите меня и звоните 103. В сумке, в боковом кармане, нитроглицерин: дайте мне его, я приму сама, сидя.',
          kk:'Маған бұрын инфаркт болған. Кеудем ауырса не қысса — мені отырғызып, 103-ке қоңырау шалыңыз. Сөмкемнің бүйір қалтасында нитроглицерин бар: беріңіз, өзім отырып ішемін.',
          en:'I’ve had a heart attack. If my chest hurts or feels tight, sit me down and call 103. There’s nitroglycerin in the side pocket of my bag: hand it to me and I’ll take it myself, sitting down.'},
     band:{ru:'Инфаркт в прошлом. Нитроглицерин — в сумке. Аллергия на пенициллин.', kk:'Бұрын инфаркт. Нитроглицерин — сөмкеде. Пенициллинге аллергия.', en:'Past heart attack. Nitroglycerin in bag. Penicillin allergy.'},
     carry:[{what:{ru:'Нитроглицерин (спрей)', kk:'Нитроглицерин (спрей)', en:'Nitroglycerin (spray)'}, where:{ru:'сумка, боковой карман', kk:'сөмке, бүйір қалта', en:'bag, side pocket'}}],
     medNote:{ru:'Инфаркт 2023, стент в ПНА. Бисопролол 5 мг утром, аспирин 100 мг. Аллергия на пенициллин: анафилаксия в 2015.',
              kk:'Инфаркт 2023, АҚТ-да стент. Бисопролол 5 мг таңертең, аспирин 100 мг. Пенициллинге аллергия: 2015 жылы анафилаксия.',
              en:'MI 2023, LAD stent. Bisoprolol 5 mg mornings, aspirin 100 mg. Penicillin allergy: anaphylaxis in 2015.'}},
  N:{name:'Ким Николай Петрович', name_en:'Kim Nikolay Petrovich', iin:'450702350211', birth:'1945-07-02', phone:'+7 777 555 33 18', filledBy:'Медсестра поликлиники',
     addr:{street:'пр. Нуркена Абдирова', house:'12', apt:'7', entrance:'1', floor:'2', code:'0712'}, pos:{x:600, y:150},
     diseases:['Перенесённый инсульт (2021)','Мерцательная аритмия'], allergies:[], meds:['Варфарин'],
     blood:'B(III) Rh+', deaf:false, speech:false, alone:true, contact:{name:'Виктор', name_en:'Viktor', rel:'сын', phone:'+7 702 555 40 08'}, app:false},
  E:{name:'Жумабеков Ерлан Маратович', name_kk:'Жұмабеков Ерлан Маратұлы', name_en:'Zhumabekov Yerlan Maratovich',
     iin:'921020350447', birth:'1992-10-20', phone:'+7 708 555 21 12', filledBy:'Я сам(а)',
     addr:{street:'ул. Гоголя', house:'51', apt:'112', entrance:'3', floor:'6', code:'112'}, pos:{x:330, y:320},
     diseases:['Эпилепсия'], allergies:['Новокаин / лидокаин'], meds:['Карбамазепин'],
     blood:'O(I) Rh+', deaf:true, speech:false, alone:false, contact:{name:'Сауле', name_kk:'Сәуле', name_en:'Saule', rel:'мама', phone:'+7 701 555 63 05'}, app:true},
  S:{name:'Иванов Сергей Владимирович', name_en:'Ivanov Sergey Vladimirovich', iin:'680511350902', birth:'1968-05-11', phone:'+7 701 555 77 20', filledBy:'Я сам(а)',
     addr:{street:'ул. Алиханова', house:'8', apt:'15', entrance:'1', floor:'3', code:'15'}, pos:{x:680, y:250},
     diseases:['Протез митрального клапана','Гипертония'], allergies:[], meds:['Варфарин'],
     blood:'O(I) Rh−', deaf:false, speech:false, alone:false, contact:{name:'Елена', name_en:'Yelena', rel:'жена', phone:'+7 701 555 77 21'}, app:true,
     say:{ru:'У меня искусственный клапан сердца, я пью варфарин: кровь сворачивается плохо. Если я упал, ударился головой или кровоточу — сразу звоните 103 и сильно прижмите рану.',
          kk:'Менде жасанды жүрек қақпақшасы бар, варфарин ішемін: қаным нашар ұюы мүмкін. Құласам, басымды соқсам немесе қан ақса — бірден 103-ке қоңырау шалып, жараны қатты басыңыз.',
          en:'I have an artificial heart valve and take warfarin, so my blood clots poorly. If I fell, hit my head or am bleeding, call 103 at once and press hard on the wound.'},
     band:{ru:'Клапан сердца, пью варфарин: риск кровотечения.', kk:'Жүрек қақпақшасы, варфарин ішемін: қан кету қаупі.', en:'Heart valve, on warfarin: bleeding risk.'},
     carry:[{what:{ru:'Карточка пациента на варфарине', kk:'Варфарин қабылдайтын пациент картасы', en:'Warfarin patient card'}, where:{ru:'паспорт, обложка', kk:'паспорт мұқабасы', en:'passport cover'}}],
     medNote:{ru:'Механический протез митрального клапана (2019). Варфарин 5 мг вечером, целевое МНО 2,5–3,5. При травме головы — срочная КТ; антидот — по протоколу стационара.',
              kk:'Митральды қақпақшаның механикалық протезі (2019). Варфарин 5 мг кешке, мақсатты ХҚҚ 2,5–3,5. Бас жарақатында — шұғыл КТ; антидот — стационар хаттамасы бойынша.',
              en:'Mechanical mitral valve (2019). Warfarin 5 mg evenings, target INR 2.5–3.5. Head injury → urgent CT; reversal per hospital protocol.'}},
  D:{name:'Нурланов Арман Серикович', name_kk:'Нұрланов Арман Серікұлы', name_en:'Nurlanov Arman Serikovich', iin:'920814350577', birth:'1992-08-14',
     phone:'+7 707 555 30 41', filledBy:'Я сам(а)',
     addr:{street:'пр. Бухар-Жырау', house:'47', apt:'63', entrance:'2', floor:'5', code:'63'}, pos:{x:520, y:470},
     diseases:['Сахарный диабет 1 типа'], allergies:[], meds:['Инсулин (помпа)'],
     blood:'B(III) Rh+', deaf:false, speech:false, alone:false, contact:{name:'Айдана', name_kk:'Айдана', name_en:'Aidana', rel:'жена', phone:'+7 707 555 30 42'}, app:true,
     say:{ru:'У меня диабет 1 типа. Если я бледный, потный, дрожу или путаюсь — это низкий сахар. В левом кармане куртки глюкоза в таблетках: дайте мне 4 штуки, если я могу глотать. Если я без сознания — ничего в рот, звоните 103, глюкагон в рюкзаке.',
          kk:'Менде 1 типті қант диабеті бар. Бозарып, терлеп, қалтырап не шатасып жатсам — бұл қант төмендеуі. Күртешемнің сол қалтасында таблеткалы глюкоза бар: жұта алсам, 4 дана беріңіз. Есімнен танып қалсам — аузыма ештеңе салмаңыз, 103-ке қоңырау шалыңыз, глюкагон рюкзакта.',
          en:'I have type 1 diabetes. If I’m pale, sweaty, shaky or confused, my sugar is low. Glucose tablets are in my left jacket pocket: give me 4 if I can swallow. If I’m unconscious, nothing by mouth: call 103. Glucagon is in my backpack.'},
     band:{ru:'Диабет 1 типа. Глюкоза — левый карман. Без сознания — ничего в рот.', kk:'1 типті диабет. Глюкоза — сол қалтада. Есінен танса — аузына ештеңе салмаңыз.', en:'Type 1 diabetes. Glucose in left pocket. Unconscious: nothing by mouth.'},
     carry:[{what:{ru:'Глюкоза в таблетках', kk:'Таблеткалы глюкоза', en:'Glucose tablets'}, where:{ru:'левый карман куртки', kk:'күртешенің сол қалтасы', en:'left jacket pocket'}},
            {what:{ru:'Глюкагон 1 мг (шприц-ручка)', kk:'Глюкагон 1 мг (шприц-қалам)', en:'Glucagon 1 mg (pen)'}, where:{ru:'рюкзак, передний карман', kk:'рюкзак, алдыңғы қалта', en:'backpack, front pocket'}}],
     medNote:{ru:'СД 1 типа с 2005, инсулиновая помпа (аспарт). Склонен к гипогликемиям. Без сознания: глюкагон 1 мг в/м (в рюкзаке) или глюкоза 40% в/в. Помпу при гипогликемии — остановить.',
              kk:'1 типті ҚД 2005 жылдан, инсулин помпасы (аспарт). Гипогликемияға бейім. Есінен танса: глюкагон 1 мг б/і (рюкзакта) немесе 40% глюкоза к/і. Гипогликемияда помпаны тоқтату.',
              en:'Type 1 DM since 2005, insulin pump (aspart). Prone to hypos. Unconscious: glucagon 1 mg IM (in backpack) or IV glucose 40%. Suspend the pump in hypoglycaemia.'}},
  A:{name:'Сейткали Асель Нурлановна', name_kk:'Сейтқали Әсел Нұрланқызы', name_en:'Seitkali Assel Nurlanovna',
     iin:'990405450331', birth:'1999-04-05', phone:'+7 747 555 12 40', filledBy:'Я сам(а)',
     addr:{street:'ул. Ермекова', house:'58', apt:'21', entrance:'1', floor:'3', code:'21'}, pos:{x:420, y:230},
     diseases:['Бронхиальная астма'], allergies:['Аспирин'], meds:['Сальбутамол (ингалятор)'],
     blood:'A(II) Rh−', deaf:false, speech:false, alone:false, contact:{name:'Нурлан', name_kk:'Нұрлан', name_en:'Nurlan', rel:'папа', phone:'+7 701 555 90 90'}, app:true}
};
const SAMPLE = {
  name:{ru:'Пак Ольга Ивановна', kk:'Пак Ольга Ивановна', en:'Pak Olga Ivanovna'},
  cname:{ru:'Даурен', kk:'Дәурен', en:'Dauren'},
  data:{iin:'591103450215', birth:'1959-11-03', phone:'+7 701 555 48 31', filledBy:'Помогает родственник',
    addr:{street:'ул. Ермекова', house:'58', apt:'21', entrance:'1', floor:'3', code:'2109'},
    diseases:['Сахарный диабет','Гипертония'], allergies:['Аспирин'], meds:['Метформин','Инсулин','Эналаприл'],
    blood:'B(III) Rh+', deaf:false, speech:false, alone:true, contact:{rel:'сын', phone:'+7 702 555 88 19'}, consent:false},
  note:{ru:'У меня диабет. Если я путаюсь или потею — дайте сладкий сок, он в сумке. Звоните сыну.',
        kk:'Менде диабет бар. Шатассам не терлесем — тәтті шырын беріңіз, ол сөмкеде. Ұлыма қоңырау шалыңыз.',
        en:'I have diabetes. If I’m confused or sweating, give me the sweet juice in my bag. Call my son.'}
};
const blank = () => ({name:'', iin:'', birth:'', phone:'', filledBy:'Я сам(а)', addr:{street:'', house:'', apt:'', entrance:'', floor:'', code:''},
  diseases:[], allergies:[], meds:[], blood:'', deaf:false, speech:false, alone:false, contact:{name:'', rel:'', phone:''}, note:'', consent:false});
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
           gps:{x:560, y:385, k:'pl_default'}},
    fs: store.get('fs') || 1, voice: !!store.get('voice'), scn:null, pane:'patient', pings:{}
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
// место вызова: ключ словаря (улица по GPS) или домашний адрес из карточки
function placeOf(c){
  if (c.placeK) return t(c.placeK);
  const p = state.people[c.homeOf];
  return p ? `${street(p.addr.street)} ${p.addr.house}` : '';
}

function audit(k, a, pid){ state.audit.unshift({t:new Date(), k, a, pid}); }
function sms(person, k, a){
  if (!person || !person.contact || !person.contact.phone) return;
  state.sms.unshift({t:new Date(), pid:person, k, a});
  ping('family');
}
const smsTo = m => { const p = m.pid, c = p.contact; return `${cname(p)}${c.rel ? ' (' + tr(c.rel) + ')' : ''} · ${maskPhone(c.phone)}`; };
function sys(c, k, ...a){ c.chat.push({from:'sys', k, a, t:new Date()}); }
function speak(text){
  if (!state.voice || !('speechSynthesis' in window)) return;
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = VOICE_LANG[lang]; u.rate = .92; speechSynthesis.speak(u); } catch {}
}
function ping(pane){
  if (state.pane !== pane) state.pings[pane] = true;
}

/* ================= логика вызова ================= */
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
    if (heart) flags.push(['r', t('fl_heart')]);
    if (stroke) flags.push(['r', t('fl_stroke')]);
    if (anti) flags.push(['r', t('fl_anti')]);
    if (p.deaf) flags.push(['b', t('fl_deaf')]);
    if (p.speech) flags.push(['b', t('fl_speech')]);
    if (al.length) flags.push(['y', t('fl_allergy')]);
    if (diab) flags.push(['y', t('fl_diab')]);
    if (epi) flags.push(['y', t('fl_epi')]);
    if (asth) flags.push(['y', t('fl_asthma')]);
    if (p.alone) flags.push(['y', t('fl_alone')]);
    if (age >= 70) flags.push(['y', yrs(age)]);
  }
  if (S.has('trauma') || c.kind === 'dtp'){
    type = 'trauma'; pr = 'r';
    reasons.push(t(c.kind === 'dtp' ? 'r_dtp' : S.has('unconscious') ? 'r_fall' : 'r_trauma'));
  } else if (S.has('stroke')){
    type = 'neuro'; pr = 'r'; reasons.push(t('r_stroke'));
    if (stroke) reasons.push(t('r_stroke_hist'));
    if (has(dz, /аритм|fibrill/)) reasons.push(t('r_afib'));
  } else if (S.has('chest')){
    type = 'cardio'; pr = 'r'; reasons.push(t('r_chest'));
    if (heart) reasons.push(t('r_hist', tr(find(dz, RX.heart))));
  } else if (S.has('seizure')){
    type = 'neuro'; pr = 'r'; reasons.push(t('r_seizure'));
    if (epi) reasons.push(t('r_epi'));
  } else if (S.has('breath')){
    type = heart ? 'cardio' : 'line'; pr = 'r'; reasons.push(t('r_breath'));
    if (asth) reasons.push(t('r_asthma'));
    if (heart) reasons.push(t('r_heart'));
  } else if (S.has('unconscious')){
    type = heart ? 'cardio' : stroke ? 'neuro' : 'line'; pr = 'r'; reasons.push(t('r_unconscious'));
  } else if (p){
    if (heart){ type = 'cardio'; reasons.push(t('r_by_card', tr(find(dz, RX.heart)))); }
    else if (stroke){ type = 'neuro'; reasons.push(t('r_by_card', tr(find(dz, RX.stroke)))); }
    else reasons.push(t('r_no_heavy'));
    pr = (heart || stroke || age >= 70) ? 'r' : 'y';
  } else reasons.push(t('r_no_card'));
  if (age != null && age < 14 && type !== 'trauma'){ type = 'ped'; reasons.push(t('r_child', yrs(age))); }

  if (has(al, RX.peni)) warns.push(['r', t('w_peni')]);
  if (has(al, RX.lido)) warns.push(['r', t('w_lido')]);
  if (has(al, RX.aspirin)) warns.push(['r', t('w_aspirin')]);
  al.filter(a => !RX.peni.test(lower(a)) && !RX.lido.test(lower(a)) && !RX.aspirin.test(lower(a))).forEach(a => warns.push(['r', t('w_allergy', tr(a))]));
  if (anti) warns.push(['r', t('w_anti', lower(tr(find(meds, RX.anticoag))), type === 'trauma')]);
  if (diab) warns.push(['y', t('w_diab')]);
  if (p && p.deaf) warns.push(['y', t('w_deaf')]);
  if (p && p.alone && c.mode !== 'other') warns.push(['y', t('w_alone', p.addr.code || t('not_set'))]);
  if (type === 'neuro' && S.has('stroke')) warns.push(['y', t('w_time')]);
  if (c.count > 1) warns.push(['y', t('w_count', c.count)]);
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
  if (p){ const pid = c.mode === 'other' ? c.victimId : c.patientId; audit('a_opened', [P_(pid), c.id], pid); }
  if (c.mode === 'other' && !c.victimId && c.patientId) audit('a_hidden', [c.id], c.patientId);
  sys(c, 'm_accepted');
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
  audit('a_merged', [c.id, p.id, Math.round(dist(p.pos, c.pos) * 1.5)]);
  if (p.brigadeId) sys(c, 'm_merged_go', p.brigadeId, leftMin(brig(p.brigadeId))); else sys(c, 'm_merged');
  if (state.sel === c.id) state.sel = p.id;
}
function dispatch(cid, bid){
  const c = call(cid), b = brig(bid);
  if (!c || !b || b.status !== 'free' || c.brigadeId) return;
  const d = dist(b, c.pos);
  Object.assign(b, {status:'enroute', callId:c.id, from:{x:b.x, y:b.y}, to:{...c.pos}, eta:etaMin(d), start:Date.now()});
  b.dur = b.eta * MIN_MS;
  c.status = 'dispatched'; c.brigadeId = b.id;
  [c, ...c.linked.map(call)].forEach(x => { x.status = 'dispatched'; x.brigadeId = b.id; sys(x, 'm_dispatched', b.id, {k:'btl_' + b.type}, b.eta); });
  audit('a_dispatched', [b.id, {k:'bts_' + b.type}, c.id, b.eta]);
  const p = cardOf(c);
  if (p){
    const pid = c.victimId || c.patientId;
    const where = c.victimId ? {k:c.placeK} : {addr:pid};
    sms(p, c.victimId ? 's_victim' : 's_self', [hhmm(), P_(pid), b.id, {k:'bts_' + b.type}, b.eta, where]);
  }
  state.tabletSel = b.id; ping('brigade');
  if (isMine(c)) speak(t('sp_go', b.id, b.eta));
}
function arrive(b){
  const c = call(b.callId); if (!c) return;
  b.status = 'onsite'; b.x = b.to.x; b.y = b.to.y;
  [c, ...c.linked.map(call)].forEach(x => { if (x.status !== 'closed'){ x.status = 'arrived'; sys(x, 'm_arrived', b.id); } });
  audit('a_arrived', [b.id, c.id]);
  const p = cardOf(c); if (p) sms(p, 's_arrived', [b.id, P_(c.victimId || c.patientId)]);
  if (isMine(c)) speak(t('sp_arrived'));
}
function closeCall(cid){
  const c = call(cid); if (!c || c.status === 'closed') return;
  const p = cardOf(c), b = brig(c.brigadeId);
  if (p && c.hospital) sms(p, 's_hosp', []);
  [c, ...c.linked.map(call)].forEach(x => { x.status = 'closed'; sys(x, 'm_closed'); });
  if (b){ b.status = 'free'; b.callId = null; const q = bpos(b); b.x = q.x; b.y = q.y; }
  audit('a_closed', [c.id], c.patientId || c.victimId);
}
function hospital(cid){
  const c = call(cid); if (!c || c.hospital) return;
  c.hospital = true;
  const A = analyze(c);
  c.hospK = A.type === 'trauma' && has(A.p ? A.p.meds : [], RX.anticoag) ? 'h_anti' : A.type === 'cardio' ? 'h_cardio' : A.type === 'neuro' ? 'h_neuro' : 'h_line';
  audit('a_hosp', [c.brigadeId, {k:c.hospK}]);
}
function setSym(cid, k, by){
  const c = call(cid); if (!c) return;
  const i = c.symptoms.findIndex(s => s.k === k);
  if (i >= 0){ if (by === 'disp') c.symptoms.splice(i, 1); return; }
  c.symptoms.push({k, by});
  if (by === 'patient') sys(c, 'm_patient_marked', {k:'sym_' + k});
}
function chat(cid, from, msg){
  const c = call(cid); if (!c || !msg) return;
  if (msg.text != null){ msg.text = msg.text.trim(); if (!msg.text) return; }
  c.chat.push(Object.assign({from, t:new Date()}, msg));
  if (from === 'disp' && isMine(c)){ const p = state.people[state.phone.owner]; if (!p || !p.deaf) speak(say(msg)); }
  if (from === 'patient') ping('dispatcher'); else ping('patient');
}
const isMine = c => c && state.phone.callId && (state.phone.callId === c.id || prim(call(state.phone.callId)) === c);

/* ---- действия с телефона ---- */
function myCall(){ const c = call(state.phone.callId); return c && c.status !== 'closed' ? c : null; }
function sosStart(){
  const P = state.phone;
  if (myCall()){ P.screen = 'active'; return; }
  if (P.screen === 'countdown') return;
  P.screen = 'countdown'; P.cd = 2; speak(t('sp_countdown'));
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
  const c = createCall({source:'app-sos', mode:'self', patientId:P.owner, callerId:P.owner, pos:{...p.pos}, homeOf:P.owner, locK:'loc_sos'});
  P.callId = c.id; P.screen = 'active';
}
function sendOther(){
  const P = state.phone, me = state.people[P.owner];
  const c = createCall({source:'app-other', mode:'other', patientId:P.owner, callerId:P.owner, callerPhone: me ? me.phone : '',
    kind: P.kind || 'other', count: P.count, pos:{x:P.gps.x, y:P.gps.y}, placeK:P.gps.k, locK:'loc_other'});
  P.callId = c.id; P.screen = 'active';
}
// сценарий 3: мужчина упал на остановке — тот же путь, что и при настоящем скане
function doScan(){ showScanned({pid:'S', token:'1S5WM'}); state.phone.bv.fall = true; state.phone.bv.conscious = false; }
function callScanned(){
  const P = state.phone, me = state.people[P.owner], bv = P.bv; if (!bv || !state.people[bv.pid]) return;
  const symptoms = bv.conscious === true ? [] : [{k:'unconscious', by:'caller'}];
  if (bv.fall) symptoms.push({k:'trauma', by:'caller'});
  const c = createCall({source:'qr', mode:'other', victimId:bv.pid, patientId:P.owner, callerId:P.owner, callerPhone: me ? me.phone : '',
    kind: bv.conscious === true ? 'street' : 'unconscious', symptoms, pos:{x:P.gps.x, y:P.gps.y}, placeK:P.gps.k, locK:'loc_qr'});
  P.callId = c.id; P.screen = 'active';
}
function voiceCall(pid){
  const p = state.people[pid];
  const c = createCall({source:'voice', mode:'ask', patientId:pid, callerId:pid, pos:{...p.pos}, homeOf:pid, locK:'loc_voice'});
  if (state.phone.owner === pid) state.phone.callId = c.id;
  return c;
}
function resolveAsk(cid, self){
  const c = call(cid); if (!c) return;
  if (self){ c.mode = 'self'; audit('a_self', [c.id], c.patientId); }
  else { c.mode = 'other'; c.kind = c.kind || 'street'; audit('a_hidden', [c.id], c.patientId); tryMerge(c); }
}

/* ================= QR ================= */
function emergText(p){
  const n = names(p), q = t('qr_lines');
  return [q[0], `${n.short}, ${yrs(ageOf(p.birth))}`,
    `${q[1]}: ${trList(p.diseases) || t('no_data')}`,
    `${q[2]}: ${trList(p.allergies) || t('unknown_al')}`,
    `${q[3]}: ${trList(p.meds) || t('none')}`,
    `${q[4]}: ${tr(p.blood) || t('not_set')}`,
    p.contact.phone ? `${q[5]}: ${cname(p)} (${tr(p.contact.rel)}) ${p.contact.phone}` : '',
    q[6]].filter(Boolean).join('\n');
}
const qrCache = {};
function qrSVG(text, ec = 'M'){
  const key = ec + text;
  if (qrCache[key]) return qrCache[key];
  try {
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
    const q = qrcode(0, ec); q.addData(text, 'Byte'); q.make();
    return (qrCache[key] = q.createSvgTag({cellSize:4, margin:2, scalable:true, alt:'QR'}));
  } catch { return '<p>QR —</p>'; }
}

/* ================= QR-браслет: ссылка → экстренная карточка ================= */
// Код на браслете — обычная ссылка. Её открывает камера любого телефона (без приложения),
// а сканер в приложении распознаёт её сам. #b-КОД — демо-браслет, #e-… — своя карточка из приложения.
const PUBLIC_URL = 'https://natalidae.github.io/nutcracker-snow/zhedel/';
const BR = {'7G2KQ':'G', '4D9XA':'D', '1S5WM':'S'};
const brURL = tok => PUBLIC_URL + '#b-' + tok;
const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
// в свою ссылку не кладём ИИН и адрес: только то, что нужно для помощи на улице
function packCard(p){
  return b64e(JSON.stringify({n:p.name, b:p.birth, d:p.diseases, a:p.allergies, m:p.meds, bl:p.blood, df:p.deaf ? 1 : 0,
    c: p.contact && p.contact.phone ? [p.contact.name, p.contact.rel, p.contact.phone] : null, s:p.note || ''}));
}
function unpackCard(x){
  const o = JSON.parse(b64d(x));
  return Object.assign(blank(), {name:String(o.n || ''), birth:String(o.b || ''), diseases:[].concat(o.d || []).map(String), allergies:[].concat(o.a || []).map(String),
    meds:[].concat(o.m || []).map(String), blood:String(o.bl || ''), deaf:!!o.df, note:String(o.s || ''), own:true,
    contact: o.c ? {name:String(o.c[0] || ''), rel:String(o.c[1] || ''), phone:String(o.c[2] || '')} : {name:'', rel:'', phone:''}});
}
function parseZh(text){
  const m = /#([be])-([A-Za-z0-9_-]+)/.exec(String(text || '').trim());
  if (!m) return null;
  if (m[1] === 'b'){ const tok = m[2].toUpperCase(), pid = BR[tok]; return pid ? {pid, token:tok} : null; }
  try { return {card: unpackCard(m[2])}; } catch { return null; }
}
function openBV(hit){
  let pid = hit.pid;
  if (hit.card){ state.people.qr = hit.card; pid = 'qr'; }
  return {pid, token: hit.token || '', role:'help', conscious:null, unlocked:false, code:'', err:false, fall:false};
}
const curBV = () => document.body.dataset.mode === 'bracelet' ? state.bv : state.phone.bv;
const loc = o => !o ? '' : typeof o === 'string' ? o : (o[lang] || o.ru);

// первая помощь под болезни человека: прохожему — простыми словами
function aidSteps(p, conscious){
  const dz = p.diseases, meds = p.meds;
  const heart = has(dz, RX.heart), diab = has(dz, RX.diab) || has(meds, RX.diab), asth = has(dz, RX.asthma),
        epi = has(dz, RX.epi) || has(meds, RX.epi), anti = has(meds, RX.anticoag);
  const s = ['fa_safe', 'fa_call'];
  if (!conscious){
    s.push('fa_breath', 'fa_cpr');
    if (heart) s.push('fa_aed');
    s.push('fa_side');
    if (diab) s.push('fa_diab_u');
    if (epi) s.push('fa_epi_u');
    s.push('fa_no_food');
  } else {
    if (diab) s.push('fa_diab_c');
    if (heart) s.push('fa_heart_c');
    if (asth) s.push('fa_asthma_c');
    if (epi) s.push('fa_epi_c');
    if (!diab && !heart && !asth && !epi) s.push('fa_generic_c');
    if (p.deaf) s.push('fa_deaf');
  }
  if (anti) s.push('fa_bleed');
  s.push('fa_stay');
  return s;
}
function bvHTML(bv, inApp){
  const p = bv && state.people[bv.pid];
  if (!p) return `<h1>${t('qr_unknown')}</h1>`;
  const A = analyze({symptoms:[], mode:'other', victimId:bv.pid, status:'new', count:1, linked:[], kind:null});
  const n = names(p), code = bv.token ? 'B-' + bv.token : t('em_qr');
  A.flags = A.flags.filter(f => f[1] !== t('fl_alone'));
  let h = `<div class="emerg"><header><span>${t('em_title')}</span><span class="small">${esc(code)}</span></header><div class="body">
    <div><b style="font-size:1.15em">${esc(n.short)}</b>, ${yrs(A.age)}</div>
    ${A.flags.length ? `<div class="flags">${A.flags.map(([k, x]) => `<span class="tag ${k}">${esc(x)}</span>`).join('')}</div>` : ''}</div></div>`;
  h += inApp ? `<button class="btn red" data-act="call-scanned">${ic('phone')} ${t('call_scanned')}</button>`
             : `<a class="btn red" href="tel:103">${ic('phone')} ${t('call103_btn')}</a><p class="small muted" style="text-align:center">${t('say_dispatcher', `<b class="nw">${esc(code)}</b>`)}</p>`;
  h += `<div class="seg role" role="tablist" aria-label="${esc(t('role_q'))}">${['help', 'medic'].map(r => `<button role="tab" class="${bv.role === r ? 'on' : ''}" aria-selected="${bv.role === r}" data-act="bv-role" data-v="${r}">${ic(r === 'help' ? 'heart' : 'shield')}${t('role_' + r)}</button>`).join('')}</div>`;
  h += `<div class="offline">${ic('check', 18)}<span>${t('bv_offline')}</span></div>`;
  return h + (bv.role === 'help' ? helpHTML(bv, p) : medicHTML(bv, p, A));
}
function helpHTML(bv, p){
  const said = loc(p.say) || p.note, carry = p.carry || [];
  let h = said ? `<div class="said"><small>${t('bv_said')}</small><p>${esc(said)}</p></div>` : '';
  if (carry.length) h += `<div class="carry"><b>${t('carry_t')}</b>${carry.map(c => `<div><b>${esc(loc(c.what))}</b> — ${esc(loc(c.where))}</div>`).join('')}</div>`;
  h += `<div class="bask"><b>${t('conscious_q')}</b><span class="small muted">${t('conscious_x')}</span><div class="row">
    <button class="btn ${bv.conscious === true ? 'dark' : 'line'}" data-act="bv-c" data-v="1" aria-pressed="${bv.conscious === true}">${t('yes_c')}</button>
    <button class="btn ${bv.conscious === false ? 'red' : 'line'}" data-act="bv-c" data-v="0" aria-pressed="${bv.conscious === false}">${t('no_c')}</button></div></div>`;
  if (bv.conscious != null) h += `<h3>${t('aid_t')}</h3><ol class="aid">${aidSteps(p, bv.conscious).map(k => `<li>${t(k)}</li>`).join('')}</ol>`;
  return h + `<p class="small muted">${t('aid_note')}</p>`;
}
function medicHTML(bv, p, A){
  if (!bv.unlocked) return `<div class="medlock">${ic('lock', 28)}<p>${t('md_lock')}</p>
    <div class="send"><input id="bv-code" data-bvcode="1" inputmode="numeric" autocomplete="off" value="${esc(bv.code)}" placeholder="${esc(t('md_code_ph'))}" aria-label="${esc(t('md_code_ph'))}"><button data-act="bv-unlock">${t('md_open')}</button></div>
    ${bv.err ? `<p class="warn small" role="alert">${t('md_wrong')}</p>` : ''}<p class="small muted">${t('md_demo')}</p></div>`;
  const a = p.addr || {};
  return `<div class="sum med">
    <div><b>${esc(pname(p))}</b>${p.birth ? ', ' + esc(p.birth.split('-').reverse().join('.')) : ''} · ${yrs(A.age)}</div>
    <div><b>${t('blood_s')}:</b> ${esc(tr(p.blood) || t('not_set'))}</div>
    <div><b>${t('dz')}:</b> ${esc(trList(p.diseases) || t('none'))}</div>
    <div${p.allergies.length ? ' class="warn"' : ''}><b>${t('al')}:</b> ${esc(trList(p.allergies) || t('none'))}</div>
    <div><b>${t('meds')}:</b> ${esc(trList(p.meds) || t('none'))}</div>
    ${p.medNote ? `<div class="mnote"><b>${t('md_note')}:</b> ${esc(loc(p.medNote))}</div>` : ''}
    ${(p.carry || []).length ? `<div><b>${t('carry_t')}:</b> ${p.carry.map(c => esc(loc(c.what) + ' — ' + loc(c.where))).join('; ')}</div>` : ''}
    ${a.street ? `<div><b>${t('md_addr')}:</b> ${esc(street(a.street))} ${esc(a.house)}, ${t('apt_s')} ${esc(a.apt)}</div>` : ''}
    ${p.contact && p.contact.phone ? `<div><b>${t('sms_contact')}:</b> ${esc(cname(p))} (${esc(tr(p.contact.rel))}) <a href="tel:${esc(p.contact.phone.replace(/\s/g, ''))}">${esc(p.contact.phone)}</a></div>` : ''}
  </div>
  ${A.warns.length ? `<div class="mwarns">${A.warns.map(([k, x]) => `<div class="w ${k === 'y' ? 'y' : ''}">${esc(x)}</div>`).join('')}</div>` : ''}
  <div class="note lock">${ic('lock')}<span>${t('md_logged', hhmm())}</span></div>`;
}

/* ================= настоящий сканер (камера + jsQR) ================= */
const SC = {stream:null, raf:0};
function scanOpen(){
  const el = $('#scanner'); el.hidden = false;
  el.innerHTML = `<div class="sbox" role="dialog" aria-modal="true" aria-label="${esc(t('scan_title'))}">
    <div class="sview"><video playsinline muted autoplay></video><div class="sframe" aria-hidden="true"></div></div>
    <p class="smsg" role="status">${t('scan_starting')}</p>
    <div class="row"><label class="btn line">${t('scan_photo')}<input type="file" accept="image/*" data-scanfile="1" hidden></label>
    <button class="btn soft" data-act="scan-close">${t('close')}</button></div></div>`;
  const v = el.querySelector('video'), msg = el.querySelector('.smsg');
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){ msg.textContent = t('cam_none'); return; }
  navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}, audio:false}).then(st => {
    if (el.hidden || !el.contains(v)){ st.getTracks().forEach(x => x.stop()); return; }
    SC.stream = st; v.srcObject = st; v.play().catch(() => {}); msg.textContent = t('scan_aim'); scanLoop(v);
  }).catch(() => { msg.textContent = t('cam_denied'); });
}
function scanLoop(v){
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d', {willReadFrequently:true});
  let n = 0;
  const step = () => {
    if (!SC.stream) return;
    if (v.readyState >= 2 && v.videoWidth && (n++ & 1) === 0){
      const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k);
      ctx.drawImage(v, 0, 0, cv.width, cv.height);
      const r = window.jsQR && jsQR(ctx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, {inversionAttempts:'dontInvert'});
      if (r && r.data && onCode(r.data)) return;
    }
    SC.raf = requestAnimationFrame(step);
  };
  SC.raf = requestAnimationFrame(step);
}
function scanClose(){
  cancelAnimationFrame(SC.raf);
  if (SC.stream) SC.stream.getTracks().forEach(x => x.stop());
  SC.stream = null;
  const el = $('#scanner'); el.hidden = true; el.innerHTML = '';
}
function onCode(text){
  const hit = parseZh(text);
  if (!hit){ const m = $('#scanner .smsg'); if (m) m.textContent = t('qr_unknown'); else state.phone.err = 'qr_unknown'; return false; }
  scanClose(); showScanned(hit); render(); return true;
}
function scanFile(file){
  if (!file) return;
  const img = new Image(), url = URL.createObjectURL(file);
  const fail = k => { URL.revokeObjectURL(url); const m = $('#scanner .smsg'); if (m) m.textContent = t(k); else { state.phone.err = k; render(); } };
  img.onerror = () => fail('qr_notfound');
  img.onload = () => {
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
    const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, cv.width, cv.height);
    const r = window.jsQR && jsQR(ctx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height);
    if (!r) return fail('qr_notfound');
    URL.revokeObjectURL(url);
    if (!onCode(r.data)) fail('qr_unknown');
  };
  img.src = url;
}
function showScanned(hit){
  const P = state.phone, me = state.people[P.owner];
  P.bv = openBV(hit); P.scanned = true; P.screen = 'scanned'; P.err = '';
  audit('a_qr', [P_(P.bv.pid), me ? maskPhone(me.phone) : t('anon')], P.bv.pid);
  if (navigator.vibrate) try { navigator.vibrate(60); } catch {}
}

/* ================= отдельные страницы: браслет и печать ================= */
const LOGO = '<svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#d7262e"/><path d="M16 8h8v8h8v8h-8v8h-8v-8H8v-8h8z" fill="#fff"/></svg>';
function renderBracelet(){
  document.title = t('bv_title');
  $('#bview').innerHTML = `<div class="bhead">${LOGO}<b>Жедел</b><span class="sp"></span>${langSeg(false)}</div>
    <div class="screen bscreen${state.fs > 1 ? ' fs' + state.fs : ''}"><div class="scr">${bvHTML(state.bv, false)}</div></div>
    <p class="bfoot">${t('bv_foot')} <a href="./">${t('bv_more')}</a></p>`;
}
function renderPrint(){
  document.title = t('print_title');
  const lbl = tok => { const p = state.people[BR[tok]]; return `<figure class="label">
      <div class="lq">${qrSVG(brURL(tok), 'Q')}</div>
      <figcaption><span class="lt">${LOGO}ЖЕДЕЛ · 103</span><b class="ln">${esc(names(p).short)}</b><span class="lband">${esc(loc(p.band))}</span><span class="lc">B-${tok}</span>
      <span class="ls" lang="ru">Сканируйте, если мне плохо</span><span class="ls" lang="kk">Маған көмек керек болса, сканерлеңіз</span><span class="ls" lang="en">Scan if I’m unwell</span></figcaption></figure>`; };
  $('#bview').innerHTML = `<div class="bhead noprint">${LOGO}<b>${t('print_title')}</b><span class="sp"></span>${langSeg(false)}<button class="btn dark" data-act="print" style="width:auto">${t('print_btn')}</button></div>
    <p class="noprint pnote">${t('print_x')}</p>
    <div class="labels">${Object.keys(BR).map(lbl).join('')}</div>
    <div class="labels strip">${Object.keys(BR).map(tok => `<div class="band"><div class="lq">${qrSVG(brURL(tok), 'Q')}</div><span>ЖЕДЕЛ<br>B-${tok}<br>103</span></div>`).join('')}</div>`;
}

/* ================= карта ================= */
const H_ST = [[150,'пр. Нуркена Абдирова'],[320,'ул. Гоголя'],[470,'пр. Бухар-Жырау']];
const V_ST = [[180,'ул. Ерубаева'],[420,'ул. Ермекова'],[680,'ул. Алиханова'],[880,'пр. Строителей']];
function mapSVG(kind, focus){
  const mini = kind === 'mini';
  const C = isDark() ? {blk:'#151c25', minor:'#1c2530', road:'#2b3646', park:'#15301f', water:'#13324f', txt:'#7f8c9e', lbl:'#ffffff'}
          : mini ? {blk:'#f2f3ef', minor:'#ffffff', road:'#ffffff', park:'#d3ebcf', water:'#bdd7f0', txt:'#6a7380', lbl:'#12161c'}
                 : {blk:'#e6e9e3', minor:'#f3f4f0', road:'#ffffff', park:'#cde5c7', water:'#b6d2ec', txt:'#5b6472', lbl:'#12161c'};
  const F = 'font-family="Golos Text,system-ui,sans-serif"';
  let s = `<svg viewBox="0 0 1000 620" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(t('map_aria'))}"><rect width="1000" height="620" fill="${C.blk}"/>`;
  s += `<path d="M0 598 C180 570 320 612 520 590 S820 560 1000 585" fill="none" stroke="${C.water}" stroke-width="18"/>`;
  s += `<rect x="470" y="182" width="175" height="112" rx="10" fill="${C.park}"/>`;
  [60,300,550,790,960].forEach(x => s += `<line x1="${x}" y1="0" x2="${x}" y2="620" stroke="${C.minor}" stroke-width="7"/>`);
  [60,235,395,560].forEach(y => s += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="${C.minor}" stroke-width="7"/>`);
  H_ST.forEach(([y]) => s += `<line x1="0" y1="${y}" x2="1000" y2="${y}" stroke="${C.road}" stroke-width="16"/>`);
  V_ST.forEach(([x]) => s += `<line x1="${x}" y1="0" x2="${x}" y2="620" stroke="${C.road}" stroke-width="16"/>`);
  if (!mini){
    s += `<g font-size="22" font-weight="600" fill="${C.txt}" ${F}>`;
    H_ST.forEach(([y, n]) => s += `<text x="12" y="${y - 13}">${esc(street(n))}</text>`);
    V_ST.forEach(([x, n]) => s += `<text transform="translate(${x + 13} 338) rotate(90)">${esc(street(n))}</text>`);
    s += `<text x="557" y="244" text-anchor="middle">${esc(t('map_park'))}</text><text x="980" y="612" text-anchor="end">${esc(t('map_river'))}</text></g>`;
  }
  s += `<g transform="translate(${HOSP.x} ${HOSP.y})"><rect x="-15" y="-15" width="30" height="30" rx="7" fill="#fff" stroke="#d7262e" stroke-width="3"/><path d="M-3-9h6v6h6v6h-6v6h-6v-6h-6v-6h6z" fill="#d7262e"/>${mini ? '' : `<text y="40" text-anchor="middle" font-size="20" font-weight="600" fill="${C.txt}" ${F}>${esc(t('map_hosp'))}</text>`}</g>`;

  const calls = mini ? (focus ? [focus] : []) : state.calls.filter(c => !c.mergedInto && c.status !== 'closed');
  calls.forEach(c => {
    c.linked.map(call).forEach(l => s += `<circle cx="${l.pos.x}" cy="${l.pos.y}" r="7" fill="#ff8a90" stroke="#fff" stroke-width="2"/>`);
    const sel = !mini && state.sel === c.id;
    const lbl = mini ? t(focus.mode === 'other' ? 'map_here' : 'map_you') : '#' + c.id;
    s += `<g transform="translate(${c.pos.x} ${c.pos.y})"><circle r="26" fill="#d7262e" opacity=".22" class="pulse"/><circle r="13" fill="#d7262e" stroke="#fff" stroke-width="${sel ? 4 : 3}"/>
      <text y="-22" text-anchor="middle" font-size="${mini ? 30 : 22}" font-weight="800" fill="${C.lbl}" ${F}>${esc(lbl)}</text></g>`;
  });
  const bs = mini ? (focus && focus.brigadeId ? [brig(focus.brigadeId)] : []) : state.brigades;
  bs.forEach(b => {
    const q = bpos(b);
    const col = {free:'#14935a', enroute:'#d7262e', onsite:'#e79a00', busy:'#5b6472'}[b.status];
    if (b.status === 'enroute') s += `<line x1="${q.x}" y1="${q.y}" x2="${b.to.x}" y2="${b.to.y}" stroke="${col}" stroke-width="${mini ? 6 : 3}" stroke-dasharray="${mini ? '14 10' : '8 7'}"/>`;
    s += `<g transform="translate(${q.x} ${q.y}) scale(${mini ? 1.7 : 1})"><rect x="-21" y="-13" width="42" height="26" rx="7" fill="${col}" stroke="#fff" stroke-width="2"/>
      <text y="6" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" ${F}>${b.id}</text></g>`;
  });
  return s + '</svg>';
}

/* ================= ТЕЛЕФОН ================= */
function langSeg(big){
  return `<div class="seg lang" role="group" aria-label="${esc(t('lang_label'))}">${LANGS.map(([k, s, full]) => `<button class="${lang === k ? 'on' : ''}" data-act="lang" data-v="${k}" lang="${k}" aria-pressed="${lang === k}" title="${full}">${big ? full : s}</button>`).join('')}</div>`;
}
function fld(label, path, val, attrs = ''){
  const id = 'f-' + path.replace('.', '-');
  return `<div class="fld"><label for="${id}">${label}</label><input id="${id}" data-f="${path}" value="${esc(val)}" ${attrs}></div>`;
}
function chipsHTML(key, list){
  const d = state.phone.draft, sel = d[key];
  const all = [...list, ...sel.filter(x => !list.includes(x))];
  return `<div class="chips">${all.map(v => `<button class="chip ${sel.includes(v) ? 'on' : ''}" data-act="chip" data-k="${key}" data-v="${esc(v)}" aria-pressed="${sel.includes(v)}">${esc(tr(v))}</button>`).join('')}</div>
    <div class="addrow"><input id="add-${key}" placeholder="${esc(t('add_own'))}" aria-label="${esc(t('add_own'))}"><button data-act="addc" data-k="${key}">${t('add')}</button></div>`;
}
function sw(key, label){
  const on = state.phone.draft[key];
  return `<button class="switch ${on ? 'on' : ''}" data-act="sw" data-k="${key}" role="switch" aria-checked="${on}"><i></i><span>${label}</span></button>`;
}
function regBody(){
  const d = state.phone.draft, st = state.phone.step;
  switch (st){
    case 0: return `<div class="chips" role="group" aria-label="${esc(t('who_fills'))}">${FILLERS.map(v => `<button class="chip ${d.filledBy === v ? 'on' : ''}" data-act="by" data-v="${v}">${esc(tr(v))}</button>`).join('')}</div>
      ${fld(t('f_name'), 'name', d.name, `autocomplete="name" placeholder="${esc(t('f_name_ph'))}"`)}
      ${fld(t('f_iin'), 'iin', d.iin, 'inputmode="numeric" maxlength="12" placeholder="520314450128"')}
      ${fld(t('f_birth'), 'birth', d.birth, 'type="date"')}
      ${fld(t('f_phone'), 'phone', d.phone, 'type="tel" inputmode="tel" placeholder="+7 701 555 01 23"')}
      <p class="hint">${t('h_phone')}</p>
      <button class="lnk" data-act="sample">${t('sample')}</button>`;
    case 1: return `${fld(t('f_street'), 'addr.street', d.addr.street, `autocomplete="address-line1" placeholder="${esc(t('f_street_ph'))}"`)}
      <div class="row">${fld(t('f_house'), 'addr.house', d.addr.house)}${fld(t('f_apt'), 'addr.apt', d.addr.apt, 'inputmode="numeric"')}</div>
      <div class="row">${fld(t('f_ent'), 'addr.entrance', d.addr.entrance, 'inputmode="numeric"')}${fld(t('f_floor'), 'addr.floor', d.addr.floor, 'inputmode="numeric"')}</div>
      ${fld(t('f_code'), 'addr.code', d.addr.code, `placeholder="${esc(t('f_code_ph'))}"`)}
      <p class="hint">${t('h_addr')}</p>`;
    case 2: return `<p class="muted small">${t('h_dz')}</p>${chipsHTML('diseases', DISEASES)}`;
    case 3: return `<p class="muted small">${t('h_al')}</p>${chipsHTML('allergies', ALLERGIES)}`;
    case 4: return `<p class="muted small">${t('h_meds')}</p>${chipsHTML('meds', MEDS)}
      <button class="btn soft" disabled>${t('passport')}</button>`;
    case 5: return `${sw('deaf', t('sw_deaf'))}${sw('speech', t('sw_speech'))}${sw('alone', t('sw_alone'))}
      <h3>${t('blood')}</h3><div class="chips">${BLOOD.map(v => `<button class="chip ${d.blood === v ? 'on' : ''}" data-act="blood" data-v="${v}">${esc(tr(v))}</button>`).join('')}</div>
      <h3>${t('sms_to')}</h3>
      <div class="row">${fld(t('f_cname'), 'contact.name', d.contact.name, `placeholder="${esc(t('f_cname_ph'))}"`)}${fld(t('f_rel'), 'contact.rel', tr(d.contact.rel), `placeholder="${esc(t('f_rel_ph'))}"`)}</div>
      ${fld(t('f_cphone'), 'contact.phone', d.contact.phone, 'type="tel" placeholder="+7 705 555 14 70"')}
      <div class="fld"><label for="f-note">${t('f_note')}</label><textarea id="f-note" data-f="note" rows="3" placeholder="${esc(t('f_note_ph'))}">${esc(d.note || '')}</textarea></div>
      <p class="hint">${t('h_note')}</p>`;
    default: return `<div class="sum">
        <div><b>${esc(d.name || t('name_missing'))}</b>, ${yrs(ageOf(d.birth))}</div>
        <div>${t('iin')}: ${esc(maskIIN(d.iin))}</div>
        <div>${esc(street(d.addr.street))} ${esc(d.addr.house)}, ${t('apt_s')} ${esc(d.addr.apt || '—')}, ${t('ent_s')} ${esc(d.addr.entrance || '—')}, ${t('floor_s')} ${esc(d.addr.floor || '—')}, ${t('code_s')} ${esc(d.addr.code || '—')}</div>
        <div><b>${t('dz')}:</b> ${esc(trList(d.diseases) || t('none'))}</div>
        <div><b>${t('al')}:</b> ${esc(trList(d.allergies) || t('none'))}</div>
        <div><b>${t('meds')}:</b> ${esc(trList(d.meds) || t('none'))}</div>
        <div><b>${t('blood_s')}:</b> ${esc(tr(d.blood) || t('not_set'))}${d.deaf ? ' · ' + t('deaf_s') : ''}${d.alone ? ' · ' + t('alone_s') : ''}</div>
        <div><b>${t('sms_s')}:</b> ${esc(d.contact.name || t('nobody'))} ${esc(d.contact.phone)}</div>
      </div>
      <label class="consent"><input type="checkbox" data-f="consent" ${d.consent ? 'checked' : ''}><span>${t('consent')}</span></label>
      <p class="hint">${t('h_store')}</p>`;
  }
}
function phoneScreen(){
  const P = state.phone, me = state.people[P.owner];
  const back = to => `<button class="lnk" data-act="go" data-v="${to}" style="align-self:flex-start;text-decoration:none">${t('back_arrow')}</button>`;
  switch (P.screen){
  case 'welcome': return `<div class="scr">
      <div class="langpick">${ic('globe', 22)}<span>${t('choose_lang')}</span></div>${langSeg(true)}
      <svg viewBox="0 0 40 40" width="60" height="60" aria-hidden="true" style="margin-top:.3em"><rect width="40" height="40" rx="11" fill="#d7262e"/><path d="M16 8h8v8h8v8h-8v8h-8v-8H8v-8h8z" fill="#fff"/></svg>
      <h1>${t('w_title')}</h1>
      <p class="muted">${t('w_text')}</p>
      <div class="note">${ic('shield')}<span>${t('w_note')}</span></div>
      <button class="btn red" data-act="reg-start">${t('w_create')}</button>
      <button class="btn line" data-act="owner" data-v="G">${t('w_sample')}</button>
      <button class="btn soft" data-act="go" data-v="scan">${ic('qr')} ${t('w_scan')}</button>
      <p class="small muted">${t('w_who')}</p></div>`;
  case 'reg': {
    const st = P.step, steps = t('steps_reg'), n = steps.length;
    return `<div class="scr">
      <div class="prog" aria-hidden="true">${steps.map((_, i) => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div>
      <p class="small muted">${t('step_of', st + 1, n)}</p>
      <h1>${steps[st]}</h1>
      ${regBody()}
      ${P.err ? `<p class="warn small" role="alert">${t(P.err)}</p>` : ''}
      <div class="navbar"><button class="btn soft" data-act="reg-back">${st ? t('back') : t('cancel')}</button>
      ${st < n - 1 ? `<button class="btn dark" data-act="reg-next">${t('next')}</button>` : `<button class="btn red" data-act="reg-save" ${P.draft.consent ? '' : 'disabled'}>${t('save')}</button>`}</div></div>`;
  }
  case 'home': {
    const n = names(me), c = myCall();
    return `<div class="scr">
      <div class="hello"><div><p class="muted small">${t('hello')}</p><h1>${esc(n.greet)}</h1></div><span class="badge">${ic('check', 14)} ${t('active_card')}</span></div>
      ${me.deaf ? `<div class="note">${ic('chat')}<span>${t('deaf_note')}</span></div>` : ''}
      ${c ? `<button class="btn green" data-act="go" data-v="active">${t('ongoing')}</button>` : ''}
      <button class="sos" data-act="sos" aria-label="${esc(t('sos_aria'))}"><b>SOS</b><span>${t('sos_sub')}</span></button>
      <div class="row"><button class="btn red" data-act="sos">${t('bad')}</button><button class="btn dark" data-act="go" data-v="other">${t('help_other')}</button></div>
      <div class="tiles">
        <button class="tile" data-act="go" data-v="card">${ic('card')}${t('my_card')}<small>${t('my_card_s')}</small></button>
        <button class="tile" data-act="go" data-v="qr">${ic('qr')}${t('qr_t')}<small>${t('qr_s')}</small></button>
        <button class="tile wide" data-act="go" data-v="scan">${ic('qr')}${t('home_scan')}<small>${t('home_scan_s')}</small></button>
      </div>
      <div class="tools">
        <div class="seg" role="group" aria-label="${esc(t('text_size'))}">${[1,2,3].map(i => `<button class="${state.fs === i ? 'on' : ''}" data-act="fs" data-v="${i}" aria-label="${esc(t('text_size'))} ${i}">${lang === 'en' ? 'A' : 'А'}</button>`).join('')}</div>
        <button class="tgl ${state.voice ? 'on' : ''}" data-act="voice" aria-pressed="${state.voice}">${ic('sound', 20)} ${t('voice')} ${state.voice ? t('on') : t('off')}</button>
      </div>
      <div class="tools langrow">${ic('globe', 22)}${langSeg(false)}</div></div>`;
  }
  case 'countdown': return `<div class="count" role="alertdialog" aria-label="${esc(t('cd_aria'))}">
      <p style="font-size:1.15em;font-weight:700;margin:0">${t('cd_title')}</p><div class="num">${P.cd}</div>
      <p style="margin:0">${t('cd_text')}</p>
      <button class="btn" data-act="sos-cancel">${t('cd_cancel')}</button></div>`;
  case 'active': return activeScreen();
  case 'other': return `<div class="scr">${back('home')}
      <h1>${t('what')}</h1>
      <div class="note lock">${ic('lock')}<span>${t('lock_other')}</span></div>
      <div class="tiles">${Object.entries(KINDS).map(([k, i]) => `<button class="tile ${P.kind === k ? 'on' : ''}" data-act="kind" data-v="${k}" aria-pressed="${P.kind === k}">${ic(i)}${t('kind_' + k)}</button>`).join('')}</div>
      <h3>${t('how_many')}</h3>
      <div class="seg" role="group" aria-label="${esc(t('how_many'))}" style="align-self:flex-start">${[1,2,3].map(i => `<button class="${P.count === i ? 'on' : ''}" data-act="count" data-v="${i}" style="font-size:1em;min-width:3.2em">${i === 3 ? '3+' : i}</button>`).join('')}</div>
      <button class="btn red" data-act="send-other" ${P.kind ? '' : 'disabled'}>${t('call_here')}</button>
      <p class="small muted">${t('place')}: ${esc(t(P.gps.k))}</p>
      <button class="btn line" data-act="go" data-v="scan">${ic('qr')} ${t('scan_btn')}</button></div>`;
  case 'scan': return `<div class="scr">${back(!me ? 'welcome' : P.kind ? 'other' : 'home')}
      <h1>${t('scan_title')}</h1>
      <p class="muted small">${t('scan_lead')}</p>
      <button class="btn red" data-act="scan-open">${ic('qr')} ${t('scan_open')}</button>
      <label class="btn line">${t('scan_photo')}<input type="file" accept="image/*" data-scanfile="1" hidden></label>
      ${P.err ? `<p class="warn small" role="alert">${t(P.err)}</p>` : ''}
      <h3>${t('scan_demo')}</h3>
      <div class="demo-br">${Object.keys(BR).map(tok => `<button class="tile" data-act="scan-demo" data-v="${tok}"><span class="mq">${qrSVG(brURL(tok))}</span><span>${esc(names(state.people[BR[tok]]).short)}<small>${t('br_' + BR[tok])}</small></span></button>`).join('')}</div>
      <p class="small muted">${t('scan_note')}</p></div>`;
  case 'scanned': return `<div class="scr">${back('scan')}${bvHTML(P.bv, true)}
      <div class="note lock">${ic('lock')}<span>${t('scanned_note', hhmm())}</span></div></div>`;
  case 'card': return cardScreen();
  case 'qr': return `<div class="scr">${back('home')}
      <h1>${t('qr_title')}</h1>
      <div class="qrbox">${qrSVG(PUBLIC_URL + '#e-' + packCard(me))}<b>${t('qr_cap')}</b><span class="small muted">${t('qr_scan')}</span></div>
      <p class="small">${t('qr_text')}</p>
      <a class="btn line" href="#e-${packCard(me)}" target="_blank" rel="noopener">${t('qr_preview')}</a>
      <div class="note lock">${ic('lock')}<span>${t('qr_note')}</span></div></div>`;
  case 'dumb': {
    const c = call(P.callId), live = c && c.status !== 'closed';
    return `<div class="scr" style="background:var(--s-soft);border-radius:0 0 35px 35px">
      <div style="align-self:center;width:8em;border-radius:1.2em;background:#2b3038;padding:.8em .7em 1.6em;margin-top:.6em">
        <div style="background:#b9d3b0;border-radius:.4em;padding:.6em .4em;text-align:center;font-weight:800;color:#1f2a1b;font-size:.85em;min-height:3.6em;display:grid;place-items:center">${live ? t('dumb_screen') : '103'}</div>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.3em;margin-top:.7em">${'123456789*0#'.split('').map(k => `<span style="background:#464c56;color:#fff;border-radius:.4em;text-align:center;font-size:.7em;padding:.2em 0">${k}</span>`).join('')}</div></div>
      <h1 style="text-align:center">${t('dumb_title')}</h1>
      <p style="text-align:center">${esc(t('dumb_text', names(me).greet))}</p>
      ${live ? statusBlock(c) : `<button class="btn red" data-act="voice-me">${ic('phone')} ${t('call103')}</button>`}
      <div class="tools langrow" style="justify-content:center">${ic('globe', 22)}${langSeg(false)}</div></div>`;
  }
  case 'deleted': return `<div class="scr"><h1>${t('del_title')}</h1><p>${t('del_text')}</p>
      <button class="btn red" data-act="reg-start">${t('recreate')}</button></div>`;
  }
  return '';
}
function emergHTML(p){
  const n = names(p), anti = find(p.meds, RX.anticoag), q = t('qr_lines');
  return `<div class="emerg"><header><span>${t('em_title')}</span><span class="small">${t('em_qr')}</span></header><div class="body">
    <div><b style="font-size:1.15em">${esc(n.short)}</b>, ${yrs(ageOf(p.birth))}</div>
    <div><span class="k">${q[1]}</span>${esc(trList(p.diseases) || t('no_data'))}</div>
    <div><span class="k">${q[2]}</span>${esc(trList(p.allergies) || t('unknown_al'))}</div>
    <div><span class="k">${q[3]}</span>${esc(trList(p.meds) || t('none'))}</div>
    ${anti ? `<div class="warn">${esc(t('em_anti', lower(tr(anti))))}</div>` : ''}
    <div><span class="k">${q[4]}</span>${esc(tr(p.blood) || t('not_set'))}</div>
    <div><span class="k">${t('em_contact')}</span>${esc(cname(p))} (${esc(tr(p.contact.rel))}) — ${t('em_sms')}</div></div></div>`;
}
function statusBlock(c){
  const m = prim(c), b = brig(m.brigadeId);
  let cls = 'wait', big = t('st_card'), sub = t('st_choosing');
  if (c.mode === 'other' && m.status === 'new'){ big = t('st_at_disp'); sub = c.mergedInto ? t('st_merged') : t('st_choosing'); }
  if (m.status === 'dispatched' && b){ cls = 'ok'; big = t('st_going', b.id, `<span data-eta="${b.id}">${leftMin(b)}</span>`); sub = t('st_brig', t('bt_' + b.type)); }
  if (m.status === 'arrived'){ cls = 'ok'; big = t('st_onsite'); sub = t('st_door'); }
  if (m.status === 'closed'){ cls = 'done'; big = t('st_done'); sub = t('st_well'); }
  return `<div class="stat ${cls}" role="status"><span class="big">${big}</span><span class="small">${sub}</span></div>`;
}
function activeScreen(){
  const P = state.phone, me = state.people[P.owner], c = call(P.callId);
  if (!c) return '';
  const m = prim(c), done = m.status === 'closed', self = c.mode !== 'other';
  const st = [t('ps_sent'), self ? t('ps_card') : t('ps_place'), t('ps_assigned'), t('ps_onsite')];
  const lvl = {new:2, dispatched:3, arrived:4, closed:4}[m.status];
  const chosen = c.symptoms.find(s => s.by === 'patient');
  let h = `<div class="scr">${statusBlock(c)}
    <ul class="steps">${st.map((x, i) => `<li class="${i < lvl ? 'on' : ''}">${x}</li>`).join('')}</ul>
    <div class="mini" data-map="mini" data-c="${m.id}">${mapSVG('mini', m)}</div>`;
  if (self && !done){
    h += `<h3>${t('tap_what')}</h3>
      <div class="tiles">${['chest','stroke','breath','trauma','seizure','other'].map(k => `<button class="tile ${c.symptoms.some(s => s.k === k) ? 'on' : ''}" data-act="psym" data-v="${k}">${ic(SYM_I[k])}${symT(k)}<small>${symS(k)}</small></button>`).join('')}</div>`;
    h += `<div class="advice"><b>${t('while_go')}</b><ul>${t('adv_' + (chosen ? chosen.k : 'other')).map(a => `<li>${a}</li>`).join('')}</ul></div>`;
  }
  if (!self) h += `<div class="note lock">${ic('lock')}<span>${t('lock_hidden')} ${c.mergedInto ? t('lock_merged') : t('lock_place')}</span></div>`;
  if (self && me && me.contact && me.contact.phone && m.status !== 'new') h += `<div class="note">${ic('check')}<span>${esc(t('sms_sent', cname(me), tr(me.contact.rel)))}</span></div>`;
  h += chatHTML(c, 'patient', me && me.deaf);
  if (done) h += `<button class="btn dark" data-act="go" data-v="home">${t('home_btn')}</button>`;
  return h + '</div>';
}
function chatHTML(c, side, emph){
  const mine = side === 'patient' ? 'patient' : 'disp';
  const quick = side === 'patient' ? ['q_p1','q_p2','q_p3','q_p4'] : ['q_d1','q_d2','q_d3','q_d4'];
  const key = side + c.id;
  const who = m => m.from === 'disp' ? t('disp103') : side === 'patient' ? t('you') : t('patient');
  return `<div class="chat"><h3 style="margin:0">${emph ? `<b style="color:#d7262e">${t('chat_disp_live')}</b>` : side === 'patient' ? t('chat_with_disp') : t('chat_with_pat')}</h3>
    <div class="msgs" aria-live="polite">${c.chat.map(m => `<div class="msg ${m.from === 'sys' ? 'sys' : m.from === mine ? 'me' : 'them'}">${m.from !== 'sys' ? `<small>${who(m)} · ${hhmm(m.t)}</small>` : ''}${esc(say(m))}</div>`).join('')}</div>
    ${c.status === 'closed' ? '' : `<div class="quick">${quick.map(q => `<button data-act="say" data-c="${c.id}" data-side="${mine}" data-v="${q}">${esc(t(q))}</button>`).join('')}</div>
    <div class="send"><input id="in-${key}" data-draft="${key}" value="${esc(state.drafts[key] || '')}" placeholder="${esc(t('write'))}" aria-label="${esc(t('msg_aria'))}"><button data-act="send" data-c="${c.id}" data-side="${mine}" data-key="${key}">${t('send')}</button></div>`}</div>`;
}
function cardScreen(){
  const P = state.phone, me = state.people[P.owner];
  const log = state.audit.filter(a => a.pid === P.owner).slice(0, 6);
  return `<div class="scr"><button class="lnk" data-act="go" data-v="home" style="align-self:flex-start;text-decoration:none">${t('back_arrow')}</button>
    <h1>${t('c_title')}</h1>
    <div class="sum">
      <div><b>${esc(pname(me))}</b>, ${yrs(ageOf(me.birth))}</div>
      <div>${t('iin')}: ${esc(maskIIN(me.iin))} · ${esc(me.phone)}</div>
      <div>${esc(street(me.addr.street))} ${esc(me.addr.house)}, ${t('apt_s')} ${esc(me.addr.apt)}, ${t('ent_s')} ${esc(me.addr.entrance)}, ${t('floor_s')} ${esc(me.addr.floor)}, ${t('code_s')} ${esc(me.addr.code)}</div>
      <div><b>${t('dz')}:</b> ${esc(trList(me.diseases) || t('none'))}</div>
      <div><b>${t('al')}:</b> ${esc(trList(me.allergies) || t('none'))}</div>
      <div><b>${t('meds')}:</b> ${esc(trList(me.meds) || t('none'))}</div>
      <div><b>${t('blood_s')}:</b> ${esc(tr(me.blood) || t('not_set'))}</div>
      <div><b>${t('sms_contact')}:</b> ${esc(cname(me))} (${esc(tr(me.contact.rel))}) ${esc(me.contact.phone)}</div>
      <div class="muted">${t('filled_by')}: ${esc(tr(me.filledBy) || '—')}</div>
    </div>
    <h3>${t('who_opened')}</h3>
    <div class="sum">${log.length ? log.map(a => `<div>${hhmm(a.t)} · ${esc(say(a))}</div>`).join('') : `<div class="muted">${t('nobody_opened')}</div>`}</div>
    <div class="row"><button class="btn line" data-act="edit">${t('edit')}</button><button class="btn soft" data-act="del" style="color:var(--red-d)">${t('delete')}</button></div></div>`;
}
function renderPhone(){
  const P = state.phone, sc = $('#screen'), me = state.people[P.owner];
  sc.className = 'screen' + (state.fs > 1 ? ' fs' + state.fs : '');
  $('#owner-label').textContent = me ? `· ${names(me).short}, ${yrs(ageOf(me.birth))}` : '· ' + t('new_user');
  sc.innerHTML = `<div class="sbar"><span>${hhmm()}</span><span>${P.screen === 'dumb' ? '' : 'Жедел'}</span></div>` + phoneScreen();
}

/* ================= ПУЛЬТ ================= */
function renderConsole(){
  const act = state.calls.filter(c => !c.mergedInto && c.status !== 'closed');
  const closed = state.calls.filter(c => !c.mergedInto && c.status === 'closed').slice(-2);
  const free = state.brigades.filter(b => b.status === 'free').length;
  let h = `<div class="chead"><b>${t('c_head')}</b><span>${t('c_op')}</span><span class="sp"></span><span>${t('c_free', free, state.brigades.length)}</span><span>${hhmm()}</span></div>`;
  h += `<div class="queue" role="list">${[...act, ...closed].map(c => {
    const A = analyze(c), p = A.p;
    const who = p ? `${names(p).short}${A.age != null ? ', ' + A.age : ''}` : c.kind ? t('kind_' + c.kind) : t('call_word');
    const n = c.linked.length ? ` · ${t('calls_n', c.linked.length + 1)}` : '';
    return `<button role="listitem" class="qi ${state.sel === c.id ? 'on' : ''}" data-act="sel" data-v="${c.id}"><span class="dot ${c.status === 'closed' ? '' : A.pr === 'r' ? 'r' : 'y'}"></span><span><b>#${c.id} ${esc(who)}</b><small>${t(SRCK[c.source])}${n} · ${t('q_status_' + c.status)}</small></span></button>`;
  }).join('')}</div>`;
  const c = call(state.sel);
  if (!c) h += `<div class="empty"><div><b>${t('e_none')}</b>${t('e_none_x')}</div></div>`;
  else if (c.status === 'closed') h += `<div class="empty"><div><b>${t('e_closed', c.id)}</b>${t('e_closed_x')}</div></div>`;
  else h += `<div class="cgrid"><div class="ccol">${cardBox(c)}</div><div class="ccol">${recBox(c)}<div class="map" data-map="console" data-c="${c.id}">${mapSVG('console')}</div>${c.source === 'voice' ? `<div class="box"><h4>${t('link')}</h4>${t('voice_link')}</div>` : `<div class="box">${chatHTML(c, 'disp', false)}</div>`}</div></div>`;
  h += `<details class="box" ${state.audit.length ? 'open' : ''}><summary>${t('audit')} (${state.audit.length})</summary><div class="audit">${state.audit.slice(0, 30).map(a => `<div><span>${hhmm(a.t)}</span><b>${esc(say(a))}</b></div>`).join('') || `<div><span></span>${t('empty')}</div>`}</div></details>`;
  $('#console').innerHTML = h;
}
function cardBox(c){
  const A = analyze(c), p = A.p;
  const secs = (c.openMs / 1000).toFixed(1);
  let h = `<div class="box"><div class="src"><span class="tag ${A.pr}">${A.pr === 'r' ? t('urgent') : t('clarify')}</span><span class="tag">${t(SRCK[c.source])}</span><span>#${c.id} · ${hhmm(new Date(c.t))}</span>${p ? `<span class="tag g">${t('opened_in', lang === 'en' ? secs : secs.replace('.', ','))}</span>` : ''}</div>`;
  if (c.mode === 'ask') h += `<div class="ask" style="margin-top:10px"><span>${t('ask')}</span><div class="row2"><button class="cbtn white" data-act="ask" data-c="${c.id}" data-v="self">${t('ask_self')}</button><button class="cbtn" data-act="ask" data-c="${c.id}" data-v="other">${t('ask_other')}</button></div></div>`;
  if (c.mode === 'other'){
    const caller = state.people[c.patientId];
    const ph = c.callerPhone ? maskPhone(c.callerPhone) : caller ? maskPhone(caller.phone) : t('num_hidden');
    h += `<div class="hid">${ic('lock')}<div><b>${t('caller')}:</b> ${esc(ph)}. ${caller ? t('hidden_caller') : t('no_card')}<br>${c.kind ? `${t('what_happened')}: <b>${t('kind_' + c.kind)}</b>` : ''}${c.count > 1 ? ` · ${t('victims')}: <b>${c.count}</b>` : ''}</div></div>`;
    if (c.victimId) h += `<div class="flags"><span class="tag b">${t('by_qr')}</span></div>`;
  }
  if (p){
    h += `<div class="pname">${esc(pname(p))}</div><div class="pmeta"><span>${yrs(A.age)}</span><span>${t('iin')} <span class="iin">${esc(c.iinShown ? p.iin : maskIIN(p.iin))}</span></span><button class="mini-btn" data-act="iin" data-c="${c.id}">${c.iinShown ? t('hide') : t('show_iin')}</button><span>${esc(p.phone)}</span></div>`;
    if (c.victimId) h += `<div class="addr"><div class="a1">${esc(placeOf(c))}</div><div class="a3">${t(c.locK)}. ${t('street_note')}</div></div>`;
    else h += `<div class="addr"><div class="a1">${esc(street(p.addr.street))}, ${esc(p.addr.house)}</div><div class="a2"><span>${t('ent')} <b>${esc(p.addr.entrance || '—')}</b></span><span>${t('floor')} <b>${esc(p.addr.floor || '—')}</b></span><span>${t('apt')} <b>${esc(p.addr.apt || '—')}</b></span><span>${t('intercom')} <b>${esc(p.addr.code || '—')}</b></span></div><div class="a3">${t(c.locK)}</div></div>`;
    h += `<dl class="facts"><dt>${t('dz')}</dt><dd>${esc(trList(p.diseases) || t('none'))}</dd><dt>${t('al')}</dt><dd class="${p.allergies.length ? 'al' : ''}">${esc(trList(p.allergies) || t('none'))}</dd><dt>${t('meds')}</dt><dd>${esc(trList(p.meds) || t('none'))}</dd><dt>${t('blood_short')}</dt><dd>${esc(tr(p.blood) || '—')}</dd><dt>${t('contact')}</dt><dd>${esc(cname(p))} (${esc(tr(p.contact.rel))}), ${esc(p.contact.phone)}</dd></dl>`;
    if (A.flags.length) h += `<div class="flags">${A.flags.map(([k, x]) => `<span class="tag ${k}">${esc(x)}</span>`).join('')}</div>`;
  } else if (c.mode !== 'ask'){
    h += `<div class="addr"><div class="a1">${esc(placeOf(c))}</div><div class="a3">${t(c.locK)}</div></div>`;
  }
  if (c.linked.length){
    h += `<h4 style="margin-top:12px">${t('one_incident', t('calls_n', c.linked.length + 1))}</h4><div class="merged">${[c, ...c.linked.map(call)].map(x => {
      const ph = x.callerPhone || (state.people[x.patientId] || {}).phone || '';
      return `<div><span>#${x.id} · ${t(SRCK[x.source])} · ${esc(maskPhone(ph))}</span><span>${x === c ? t('first') : Math.round(dist(x.pos, c.pos) * 1.5) + ' ' + t('m')} · ${hhmm(new Date(x.t))}</span></div>`;
    }).join('')}</div>`;
  }
  h += `<h4 style="margin-top:12px">${t('complaints')} <span style="font-weight:500">${t('complaints_x')}</span></h4><div class="symp">${['chest','stroke','breath','trauma','seizure','unconscious'].map(k => {
    const s = c.symptoms.find(x => x.k === k);
    return `<button class="${s ? 'on' : ''}" data-act="dsym" data-c="${c.id}" data-v="${k}">${symT(k)}${s && s.by === 'patient' ? ' · ' + t('from_patient') : ''}</button>`;
  }).join('')}</div>`;
  return h + '</div>';
}
function recBox(c){
  const A = analyze(c);
  const warns = A.warns.length ? `<div class="warns">${A.warns.map(([k, x]) => `<div class="w ${k === 'y' ? 'y' : ''}">${esc(x)}</div>`).join('')}</div>` : '';
  if (c.brigadeId){
    const b = brig(c.brigadeId);
    return `<div class="box rec"><h4>${t('brigade')}</h4><div class="rt">${t('brig_n', b.id, t('btl_' + b.type))}</div>
      <p style="margin:0 0 8px;font-size:15px">${c.status === 'arrived' ? t('onsite_dot') : `${t('going_left')}<span data-eta="${b.id}">${leftMin(b)}</span> ${t('min_dot')}`}${c.hospital ? ' ' + esc(t('hosp_ready', t(c.hospK))) : ''}</p>
      ${warns}
      <div class="alts">${c.hospital ? '' : `<button class="cbtn" data-act="hosp" data-c="${c.id}">${t('warn_hosp')}</button>`}<button class="cbtn white" data-act="close" data-c="${c.id}">${t('finish')}</button></div></div>`;
  }
  const o = options(c), best = bestOf(c);
  return `<div class="box rec"><h4>${t('hint_sys')}</h4><div class="rt">${t('recommend', t('btl_' + A.type))}</div>
    <ul>${A.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
    ${warns}
    ${best ? `${best.b.type !== A.type ? `<p style="margin:0 0 8px;font-size:13px;color:var(--tag-y-i)">${t('no_profile')}</p>` : ''}
      <button class="cbtn red" style="width:100%" data-act="dispatch" data-c="${c.id}" data-b="${best.b.id}">${t('send_brig', best.b.id, best.eta)}</button>
      <div class="alts">${o.filter(x => x !== best).slice(0, 4).map(x => `<button class="mini-btn" data-act="dispatch" data-c="${c.id}" data-b="${x.b.id}">${x.b.id} · ${t('bts_' + x.b.type)} · ${x.eta} ${t('min')}</button>`).join('')}</div>`
      : `<p>${t('no_free')}</p>`}</div>`;
}

/* ================= ПЛАНШЕТ ================= */
function renderTablet(){
  const list = state.brigades.filter(b => b.callId);
  let h = '<div class="tscr">';
  if (!list.length) h += `<div class="tempty"><b>${t('t_none')}</b><br>${t('t_none_x')}</div>`;
  else {
    if (!list.some(b => b.id === state.tabletSel)) state.tabletSel = list[0].id;
    const b = brig(state.tabletSel), c = call(b.callId), A = analyze(c), p = A.p;
    if (list.length > 1) h += `<div class="tbar">${list.map(x => `<button class="${x.id === b.id ? 'on' : ''}" data-act="tab" data-v="${x.id}">${t('t_brig', x.id)}</button>`).join('')}</div>`;
    h += `<div class="thead"><b>${t('brig_n', b.id, t('btl_' + b.type))}</b><span class="eta">${b.status === 'enroute' ? `~<span data-eta="${b.id}">${leftMin(b)}</span> ${t('min')}` : t('onsite_dot').replace('.', '')}</span></div>`;
    if (p && !c.victimId) h += `<div class="taddr"><b>${esc(street(p.addr.street))}, ${esc(p.addr.house)}, ${t('apt_s')} ${esc(p.addr.apt)}</b><span>${t('ent')} ${esc(p.addr.entrance)} · ${t('floor_s')} ${esc(p.addr.floor)} · ${lower(t('intercom'))} ${esc(p.addr.code)}</span></div>`;
    else h += `<div class="taddr"><b>${esc(placeOf(c))}</b><span>${t(c.locK)}</span></div>`;
    h += A.warns.map(([k, x]) => `<div class="alarm ${k === 'y' ? 'y' : ''}">${esc(x)}</div>`).join('');
    if (p) h += `<dl class="tlist"><dt>${t('t_patient')}</dt><dd><b>${esc(pname(p))}</b>, ${yrs(A.age)}</dd><dt>${t('dz')}</dt><dd>${esc(trList(p.diseases) || t('none'))}</dd><dt>${t('meds')}</dt><dd>${esc(trList(p.meds) || t('none'))}</dd><dt>${t('al')}</dt><dd>${esc(trList(p.allergies) || t('none'))}</dd><dt>${t('blood_short')}</dt><dd>${esc(tr(p.blood) || '—')}</dd><dt>${t('t_complaints')}</dt><dd>${esc(c.symptoms.map(s => lower(symT(s.k))).join(', ') || t('t_clarify'))}</dd><dt>${t('contact')}</dt><dd>${esc(cname(p))} (${esc(tr(p.contact.rel))}) ${esc(p.contact.phone)}</dd></dl>`;
    else h += `<dl class="tlist"><dt>${t('t_victim')}</dt><dd>${t('t_unknown')}</dd><dt>${t('t_what')}</dt><dd>${c.kind ? t('kind_' + c.kind) : t('t_clarify')}${c.count > 1 ? `, ${t('victims')}: ${c.count}` : ''}</dd><dt>${t('t_calls')}</dt><dd>${c.linked.length + 1}</dd></dl>`;
    if (c.hospital) h += `<div class="alarm y" style="background:var(--green-l);color:var(--green-d)">${esc(t('t_hosp', t(c.hospK)))}</div>`;
    h += `<div class="row" style="display:flex;gap:8px"><button class="tbtn" style="flex:1" data-act="arrive" data-v="${b.id}" ${b.status === 'enroute' ? '' : 'disabled'}>${t('t_arrived')}</button><button class="tbtn green" style="flex:1" data-act="hosp" data-c="${c.id}" ${c.hospital ? 'disabled' : ''}>${t('t_hosp_btn')}</button></div>`;
  }
  $('#tablet').innerHTML = h + '</div>';
}
function renderSMS(){
  $('#sms').innerHTML = `<div class="in">${state.sms.length ? state.sms.map(m => `<div class="sm"><div class="to"><span>${esc(smsTo(m))}</span><span>${hhmm(m.t)}</span></div>${esc(say(m))}</div>`).join('')
    : `<div class="smempty">${t('sms_empty')}</div>`}</div>`;
}

/* ================= СЦЕНАРИИ ДЛЯ ЖЮРИ ================= */
const by = pid => last(c => c.callerId === pid || c.patientId === pid);
const qrc = () => last(c => c.source === 'qr');
const SCN = [
  {setup(){ setOwner('G'); }, steps:[
    {do: sosStart, done: () => by('G')},
    {do: () => setSym(by('G').id, 'chest', 'patient'), done: () => by('G') && by('G').symptoms.some(s => s.k === 'chest')},
    {do: () => dispatchBest(by('G')), done: () => by('G') && by('G').brigadeId},
    {do: () => fast(by('G')), done: () => ['arrived','closed'].includes(by('G').status)},
    {do: () => closeCall(by('G').id), done: () => by('G').status === 'closed'}
  ]},
  {setup(){ setOwner('A'); state.phone.gps = {x:425, y:462, k:'pl_dtp'}; }, steps:[
    {do(){ const P = state.phone; P.kind = 'dtp'; P.count = 2; sendOther(); }, done: () => by('A')},
    {do: injectDTP, done: () => by('A') && prim(by('A')).linked.length >= 3},
    {do: () => dispatchBest(prim(by('A'))), done: () => prim(by('A')).brigadeId},
    {do: () => fast(prim(by('A'))), done: () => ['arrived','closed'].includes(prim(by('A')).status)},
    {do: () => closeCall(prim(by('A')).id), done: () => prim(by('A')).status === 'closed'}
  ]},
  {setup(){ setOwner('A'); state.phone.gps = {x:880, y:300, k:'pl_stop'}; state.phone.screen = 'other'; }, steps:[
    {do(){ state.phone.screen = 'scan'; }, done: () => ['scan','scanned'].includes(state.phone.screen) || by('A')},
    {do: doScan, done: () => state.phone.scanned},
    {do: callScanned, done: () => qrc()},
    {do: () => dispatchBest(qrc()), done: () => qrc().brigadeId},
    {do: () => hospital(qrc().id), done: () => qrc().hospital}
  ]},
  {setup(){ setOwner('E'); }, steps:[
    {do: sosStart, done: () => by('E')},
    {do: () => chat(by('E').id, 'disp', {k:'chat_erlan'}), done: () => by('E') && by('E').chat.some(m => m.from === 'disp')},
    {do: () => setSym(by('E').id, 'seizure', 'patient'), done: () => by('E').symptoms.some(s => s.k === 'seizure')},
    {do: () => dispatchBest(by('E')), done: () => by('E').brigadeId},
    {do: () => fast(by('E')), done: () => ['arrived','closed'].includes(by('E').status)}
  ]},
  {setup(){ setOwner('N'); }, steps:[
    {do: () => voiceCall('N'), done: () => by('N')},
    {do(){ const c = by('N'); resolveAsk(c.id, true); setSym(c.id, 'stroke', 'disp'); }, done: () => by('N') && by('N').mode === 'self' && by('N').symptoms.some(s => s.k === 'stroke')},
    {do: () => dispatchBest(by('N')), done: () => by('N').brigadeId},
    {do: () => fast(by('N')), done: () => ['arrived','closed'].includes(by('N').status)}
  ]}
];
function dispatchBest(c){ if (!c) return; const b = bestOf(c); if (b) dispatch(c.id, b.b.id); }
function fast(c){ const b = c && brig(c.brigadeId); if (b && b.status === 'enroute') b.start = Date.now() - b.dur + 900; }
function injectDTP(){
  const base = by('A'); if (!base) return;
  const mk = (src, phone, dx, dy, extra = {}) => createCall(Object.assign({source:src, mode:'other', kind:'dtp', count:2, callerPhone:phone,
    pos:{x:base.pos.x + dx, y:base.pos.y + dy}, placeK:base.placeK, locK: src === 'voice' ? 'loc_aml' : 'loc_gps'}, extra));
  mk('app-other', '+7 775 555 20 11', 18, -10);
  mk('voice', '+7 708 555 63 91', -20, 14);
  mk('voice', PEOPLE.G.phone, 10, 22, {patientId:'G'});
}
function setOwner(pid){
  const P = state.phone; P.owner = pid; P.callId = null; P.scanned = false; P.bv = null; P.err = ''; P.kind = null; P.count = 1;
  P.screen = pid === 'N' ? 'dumb' : 'home';
}
// куда смотреть на каждом шаге каждой истории (первая часть — главная, на телефоне откроется она)
const AT = [
  [['patient'], ['dispatcher', 'patient'], ['dispatcher'], ['brigade', 'family'], ['dispatcher']],
  [['patient'], ['dispatcher'], ['dispatcher'], ['patient'], ['dispatcher']],
  [['patient'], ['patient'], ['dispatcher'], ['dispatcher', 'family'], ['brigade', 'dispatcher']],
  [['patient'], ['dispatcher', 'patient'], ['patient', 'dispatcher'], ['dispatcher', 'patient'], ['brigade', 'family']],
  [['dispatcher', 'patient'], ['dispatcher'], ['dispatcher'], ['family', 'brigade']]
];
const SCN_IC = ['heart', 'car', 'qr', 'chat', 'phone'];
function lookNow(){
  const s = state.scn;
  if (document.body.dataset.mode !== 'demo' || !s || s.i < 0 || s.step >= SCN[s.i].steps.length) return [];
  return AT[s.i][s.step] || [];
}
function setPane(p){ state.pane = p; delete state.pings[p]; }
function startScn(i){
  reset();
  if (i < 0){ state.scn = {i:-1}; return; }
  state.scn = {i, step:0, shown:false}; SCN[i].setup();
  setPane(AT[i][0][0]);
}
// шаг в два касания: «Показать» выполняет действие, «Дальше» переходит к следующему шагу
function advance(){
  const s = state.scn; if (!s || s.i < 0) return;
  const st = SCN[s.i].steps[s.step];
  if (st && !s.shown && st.done()) s.shown = true;
}
function tourNext(){
  const s = state.scn; if (!s || s.i < 0) return;
  const steps = SCN[s.i].steps;
  if (s.step >= steps.length) return;
  if (!s.shown){ steps[s.step].do(); s.shown = true; }
  else { s.step++; s.shown = false; }
  const at = lookNow(); if (at[0]) setPane(at[0]);
}
const PANES = [['patient', 'phone', 'tab_patient'], ['dispatcher', 'monitor', 'tab_disp'], ['brigade', 'amb', 'tab_brig'], ['family', 'chat', 'tab_family']];
const paneName = p => t(PANES.find(x => x[0] === p)[2]);
function storyCards(){
  return `<div class="stories">${SCN.map((x, i) => `<button class="story" data-act="story" data-v="${i}"><span class="sic">${ic(SCN_IC[i])}</span><span><b>${t('scn' + i)}</b><small>${t('scn' + i + '_goal')}</small></span>${ic('arrow')}</button>`).join('')}</div>`;
}
function renderStart(){
  $('#start').innerHTML = `<div class="hero">
      <h1>${t('st_h1')}</h1>
      <p class="lead">${t('st_lead')}</p>
    </div>
    <h2>${t('st_choose')}</h2>
    <div class="choices">
      <button class="choice main" data-act="story" data-v="0">${ic('play')}<span><b>${t('ch_tour')}</b><small>${t('ch_tour_x')}</small></span></button>
      <button class="choice" data-act="mode" data-v="app">${ic('phone')}<span><b>${t('ch_app')}</b><small>${t('ch_app_x')}</small></span></button>
      <button class="choice" data-act="mode" data-v="help">${ic('qr')}<span><b>${t('ch_help')}</b><small>${t('ch_help_x')}</small></span></button>
      <button class="choice" data-act="console">${ic('monitor')}<span><b>${t('ch_console')}</b><small>${t('ch_console_x')}</small></span></button>
    </div>
    <h2>${t('st_how')}</h2>
    <ol class="how">${[['card', 'how1'], ['phone', 'how2'], ['amb', 'how3']].map(([k, x], i) => `<li><span class="hic">${ic(k)}</span><span><b>${i + 1}. ${t(x)}</b><small>${t(x + '_x')}</small></span></li>`).join('')}</ol>
    <h2>${t('st_stories')}</h2>
    ${storyCards()}
    <p class="small muted printlink">${ic('qr', 18)} <a href="#print">${t('st_print')}</a></p>`;
}
function renderTour(){
  const s = state.scn;
  let h;
  if (!s) h = `<div class="tour-in"><div class="tmeta"><b>${t('tour_pick')}</b></div>${storyCards()}</div>`;
  else if (s.i < 0) h = `<div class="tour-in row1"><div class="ttext"><b>${t('free_mode')}.</b> ${t('free_mode_x')}</div>
      <button class="tb ghost" data-act="tour-list">${t('tour_all')}</button></div>`;
  else {
    const steps = SCN[s.i].steps, n = steps.length, done = s.step >= n;
    const dots = `<span class="dots" aria-hidden="true">${steps.map((_, k) => `<i class="${k < s.step || (k === s.step && s.shown) ? 'on' : k === s.step ? 'cur' : ''}"></i>`).join('')}</span>`;
    const head = `<div class="tmeta"><span class="sic">${ic(SCN_IC[s.i])}</span><b>${t('scn' + s.i)}</b>${dots}<span class="muted">${done ? t('scn_done') : t('step_of', s.step + 1, n)}</span><span class="sp"></span><button class="tx" data-act="tour-list" aria-label="${esc(t('tour_all'))}">${t('tour_all')}</button></div>`;
    if (done) h = `<div class="tour-in">${head}<p class="ttext">${ic('check', 22)} ${t('scn_done_x')}</p>
      <div class="tfoot"><span class="sp"></span><button class="tb ghost" data-act="scn" data-v="${s.i}">${t('again')}</button>${s.i < SCN.length - 1 ? `<button class="tb main" data-act="story" data-v="${s.i + 1}">${t('tour_next_story')} ${ic('arrow')}</button>` : `<button class="tb main" data-act="home">${t('home')}</button>`}</div></div>`;
    else {
      const at = AT[s.i][s.step];
      h = `<div class="tour-in">${head}<p class="ttext">${t(`scn${s.i}_${s.step}`)}</p>
        <div class="tfoot"><span class="tlook">${ic('eye')} ${t('look_at')} ${at.map(p => `<button class="lchip" data-act="pane" data-v="${p}">${paneName(p)}</button>`).join('')}</span><span class="sp"></span>
        <button class="tb main ${s.shown ? '' : 'pulse-b'}" data-act="next">${s.shown ? `${t('next_btn')} ${ic('arrow')}` : `${ic('play')} ${t('show_btn')}`}</button></div>
        <p class="thint">${s.shown ? t('tour_hint_next') : t('tour_hint_show')}</p></div>`;
    }
  }
  const el = $('#tour'); el.innerHTML = h; el.classList.toggle('pick', !s); fitTour();
}
function fitTour(){
  const el = $('#tour'); if (!el) return;
  document.body.style.setProperty('--tourh', el.classList.contains('pick') ? '0px' : (el.offsetHeight + 16) + 'px');
}
function renderAppSide(){
  $('#appside').innerHTML = `<h2>${t('as_h')}</h2><ol>${t('as_steps').map(x => `<li>${x}</li>`).join('')}</ol>
    <button class="btn line" data-act="console">${ic('monitor')} ${t('as_console')}</button>
    <button class="btn soft" data-act="home">${ic('home')} ${t('home')}</button>`;
}
function applyLook(){
  const look = lookNow();
  document.body.dataset.pane = state.pane;
  document.body.classList.toggle('looking', look.length > 0);
  [['patient', '#pane-patient'], ['dispatcher', '#pane-dispatcher'], ['brigade', '#pane-brigade'], ['family', '#pane-family']].forEach(([p, sel]) => {
    const el = $(sel); el.classList.toggle('looked', look.includes(p)); el.classList.toggle('dimmed', look.length > 0 && !look.includes(p));
  });
  $('#tabs').innerHTML = PANES.map(([p, i, k]) => `<button data-act="pane" data-v="${p}" class="${state.pane === p ? 'on' : ''} ${look.includes(p) ? 'lk' : ''} ${state.pings[p] ? 'ping' : ''}" aria-current="${state.pane === p ? 'page' : 'false'}">${ic(i)}<span>${t(k)}</span></button>`).join('');
}

/* ================= статичный текст страницы ================= */
function renderStatic(){
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
  $('#langs').innerHTML = langSeg(false);
  $('#homebtn').innerHTML = `${ic('home')}<span>${t('home')}</span>`;
  $('#themebtn').innerHTML = `${ic(isDark() ? 'sun' : 'moon')}<span>${t(isDark() ? 'theme_light' : 'theme_dark')}</span>`;
  $('#themebtn').setAttribute('aria-label', t(isDark() ? 'theme_light' : 'theme_dark'));
  document.querySelectorAll('.pic[data-ic]').forEach(el => { if (!el.firstChild) el.innerHTML = ic(el.dataset.ic); });
}

/* ================= рендер и события ================= */
function render(){
  advance();
  const a = document.activeElement, id = a && a.id, sel = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  const scrolls = [...document.querySelectorAll('.screen,.msgs,.audit,.queue')].map(el => el.scrollTop);
  const mode = document.body.dataset.mode;
  renderStatic();
  if (mode === 'bracelet') renderBracelet();
  else if (mode === 'print') renderPrint();
  else if (mode === 'start') renderStart();
  else if (mode === 'app'){ renderPhone(); renderAppSide(); applyLook(); }
  else { renderTour(); renderPhone(); renderConsole(); renderTablet(); renderSMS(); applyLook(); }
  document.querySelectorAll('.screen,.msgs,.audit,.queue').forEach((el, i) => { if (el.classList.contains('msgs')) el.scrollTop = el.scrollHeight; else if (scrolls[i] != null) el.scrollTop = scrolls[i]; });
  if (id){ const el = document.getElementById(id); if (el){ el.focus({preventScroll:true}); if (sel && el.setSelectionRange) try { el.setSelectionRange(sel[0], sel[1]); } catch {} } }
}
function reset(){
  clearInterval(cdTimer); cdTimer = null;
  const fs = state ? state.fs : 1, voice = state ? state.voice : false, pane = state ? state.pane : 'patient';
  state = fresh(); state.fs = fs; state.voice = voice; state.pane = pane;
}
function setPath(o, path, v){ const k = path.split('.'); let x = o; while (k.length > 1) x = x[k.shift()]; x[k[0]] = v; }
function modal(title, text, yes, onYes){
  const m = $('#modal');
  m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true" aria-labelledby="m-t"><h3 id="m-t">${title}</h3><p>${text}</p><div class="row"><button class="btn soft" data-m="no">${t('cancel')}</button><button class="btn red" data-m="yes">${yes}</button></div></div>`;
  m.hidden = false; m.querySelector('[data-m=no]').focus();
  m.onclick = e => { const b = e.target.closest('[data-m]'); if (!b && e.target !== m) return; m.hidden = true; if (b && b.dataset.m === 'yes'){ onYes(); render(); } };
}
function regValidate(){
  const d = state.phone.draft, st = state.phone.step;
  if (st === 0){
    if (d.name.trim().split(/\s+/).length < 2) return 'err_name';
    if (d.iin && !/^\d{12}$/.test(d.iin)) return 'err_iin';
  }
  if (st === 1 && (!d.addr.street.trim() || !d.addr.house.trim())) return 'err_addr';
  return '';
}

const ACT = {
  lang(d){ lang = d.v; store.set('lang', lang); speak(t('sp_voice')); },
  'reg-start'(){ const P = state.phone; P.draft = blank(); P.step = 0; P.err = ''; P.screen = 'reg'; },
  sample(){ const d = clone(SAMPLE.data); d.name = SAMPLE.name[lang]; d.contact.name = SAMPLE.cname[lang]; d.note = SAMPLE.note[lang]; state.phone.draft = Object.assign(blank(), d); },
  'reg-back'(){ const P = state.phone; P.err = ''; if (P.step) P.step--; else P.screen = P.owner ? 'home' : 'welcome'; },
  'reg-next'(){ const P = state.phone; P.err = regValidate(); if (!P.err){ P.step++; speak(t('steps_reg')[P.step]); } },
  'reg-save'(){
    const P = state.phone, d = P.draft; if (!d.consent) return;
    const prev = state.people.me;
    const me = Object.assign(clone(d), {app:true, pos: prev ? prev.pos : {x:560, y:385}});
    state.people.me = me; store.set('me', me); P.owner = 'me'; P.screen = 'home';
    audit('a_created', [P_('me'), {it:d.filledBy}], 'me');
  },
  by(d){ state.phone.draft.filledBy = d.v; },
  chip(d){ const a = state.phone.draft[d.k], i = a.indexOf(d.v); if (i >= 0) a.splice(i, 1); else a.push(d.v); },
  addc(d){ const inp = $('#add-' + d.k), v = inp && inp.value.trim(); if (v && !state.phone.draft[d.k].includes(v)) state.phone.draft[d.k].push(v); },
  sw(d){ state.phone.draft[d.k] = !state.phone.draft[d.k]; },
  blood(d){ state.phone.draft.blood = d.v; },
  owner(d){ setOwner(d.v); },
  go(d){ state.phone.screen = d.v; state.phone.err = ''; },
  'scan-open': scanOpen,
  'scan-close': scanClose,
  'scan-demo'(d){ showScanned({pid:BR[d.v], token:d.v}); },
  'bv-role'(d){ const bv = curBV(); if (bv) bv.role = d.v; },
  'bv-c'(d){ const bv = curBV(); if (bv) bv.conscious = d.v === '1'; },
  'bv-unlock'(){
    const bv = curBV(); if (!bv) return;
    bv.err = bv.code.replace(/\D/g, '') !== '103';
    if (!bv.err){ bv.unlocked = true; audit('a_medic', [P_(bv.pid)], bv.pid); }
  },
  print(){ window.print(); },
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
  voice(){ state.voice = !state.voice; store.set('voice', state.voice); speak(t('sp_voice')); },
  edit(){ const P = state.phone; P.draft = Object.assign(blank(), clone(state.people[P.owner]), {consent:false}); P.step = 0; P.err = ''; P.screen = 'reg'; },
  del(){
    modal(t('m_del_t'), t('m_del_x'), t('delete'), () => {
      const P = state.phone; if (P.owner === 'me') store.del('me');
      audit('a_deleted', [P_(P.owner)], P.owner);
      delete state.people[P.owner]; P.owner = null; P.screen = 'deleted';
    });
  },
  say(d){ chat(+d.c, d.side, {k:d.v}); },
  send(d){ chat(+d.c, d.side, {text:state.drafts[d.key] || ''}); state.drafts[d.key] = ''; },
  sel(d){ state.sel = +d.v; },
  ask(d){ resolveAsk(+d.c, d.v === 'self'); },
  iin(d){ const c = call(+d.c); c.iinShown = !c.iinShown; if (c.iinShown){ const pid = c.victimId || c.patientId; audit('a_iin', [P_(pid), c.id], pid); } },
  dsym(d){ setSym(+d.c, d.v, 'disp'); },
  dispatch(d){ dispatch(+d.c, +d.b); },
  hosp(d){ hospital(+d.c); },
  close(d){ closeCall(+d.c); },
  arrive(d){ const b = brig(+d.v); if (b && b.status === 'enroute') arrive(b); },
  tab(d){ state.tabletSel = +d.v; },
  scn(d){ startScn(+d.v); },
  next: tourNext,
  home(){ scanClose(); goHash(''); },
  mode(d){ goHash(d.v); },
  story(d){ startScn(+d.v); goHash('demo'); window.scrollTo(0, 0); },
  console(){ if (!state.scn) state.scn = {i:-1}; setPane('dispatcher'); goHash('demo'); window.scrollTo(0, 0); },
  'tour-list'(){ reset(); state.scn = null; setPane('patient'); },
  pane(d){
    setPane(d.v);
    if (matchMedia('(min-width:900px)').matches){ const el = $(d.v === 'patient' ? '#pane-patient' : d.v === 'dispatcher' ? '#pane-dispatcher' : '#pane-' + d.v); if (el) el.scrollIntoView({behavior:'smooth', block:'nearest'}); }
    else window.scrollTo(0, 0);
  },
  theme(){ theme = isDark() ? 'light' : 'dark'; store.set('theme', theme); applyTheme(); },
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
  if (el.dataset.bvcode){ const bv = curBV(); if (bv) bv.code = el.value; }
});
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.scanfile){ scanFile(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape'){ $('#modal').hidden = true; if (!$('#scanner').hidden) scanClose(); return; }
  if (e.key !== 'Enter') return;
  const el = e.target;
  if (el.dataset && el.dataset.draft){ e.preventDefault(); const b = el.parentElement.querySelector('[data-act=send]'); if (b) b.click(); }
  if (el.dataset && el.dataset.bvcode){ e.preventDefault(); ACT['bv-unlock'](); render(); }
  if (el.id && el.id.startsWith('add-')){ e.preventDefault(); const b = el.parentElement.querySelector('[data-act=addc]'); if (b) b.click(); }
});

/* вкладки на узком экране */
let bvHash = null, lastHash = null;
function goHash(h){ if (location.hash.slice(1) === h) { route(); render(); } else location.hash = h; }
function route(){
  const h = location.hash.slice(1);
  if (/^[be]-/.test(h)){
    document.body.dataset.mode = 'bracelet';
    if (h !== bvHash){ bvHash = h; scanClose(); const hit = parseZh('#' + h); state.bv = hit ? openBV(hit) : null; window.scrollTo(0, 0); }
    return;
  }
  bvHash = null;
  const first = lastHash !== h; lastHash = h;
  let mode = 'start';
  if (h === 'print') mode = 'print';
  else if (h === 'app' || h === 'help') mode = 'app';
  else if (['demo', 'patient', 'dispatcher', 'brigade', 'family'].includes(h)){
    mode = 'demo';
    if (h !== 'demo') setPane(h);
  }
  document.body.dataset.mode = mode;
  if (mode === 'app' && first){
    if (state.scn && state.scn.i >= 0) reset();
    const P = state.phone;
    if (h === 'help'){ P.screen = 'scan'; P.err = ''; }
    else if (['scan', 'scanned'].includes(P.screen)) P.screen = P.owner ? 'home' : 'welcome';
  }
}
window.addEventListener('hashchange', () => { route(); render(); });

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
// высота шапки и нижней подсказки — чтобы вкладки и содержимое не прятались под ними
if (window.ResizeObserver){
  const ro = new ResizeObserver(() => {
    document.body.style.setProperty('--toph', $('.top').offsetHeight + 'px');
    fitTour();
  });
  ro.observe($('.top')); ro.observe($('#tour'));
}
// работает без интернета: после первого открытия всё приложение хранится в телефоне
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
