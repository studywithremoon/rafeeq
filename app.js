/* رفيق - تطبيق مذاكرة مجاني. إعداد Remoon Esam. كل البيانات على جهازك بس. */
(() => {
const $app = document.getElementById('app');
const KEY = 'rafeeq.v1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const DAY = 864e5;
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

let db = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.materials) return d; } catch (e) {}
  return { materials: [], plan: null, days: [], v: 1 };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('المساحة على الجهاز مليانة، اعمل نسخة احتياطية وامسح حاجات قديمة'); } }
function toast(t) { const el = document.getElementById('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2400); }
function mark() { const t = today(); if (!db.days.includes(t)) { db.days.push(t); save(); } }
function streak() { let n = 0, t = today(); const s = new Set(db.days); if (!s.has(t)) t -= DAY; while (s.has(t)) { n++; t -= DAY; } return n; }
const P={home:'<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',lib:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 7h6"/>',game:'<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 10v5M5.5 12.5h5"/><circle cx="15.5" cy="11.5" r=".8"/><circle cx="18" cy="14" r=".8"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',sum:'<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',term:'<circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/>',cards:'<rect x="3" y="6" width="14" height="14" rx="3"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',quiz:'<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',plan:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',sheet:'<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',brain:'<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V4a3 3 0 0 0-3 0z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',code:'<path d="M8 8l-5 4 5 4M16 8l5 4-5 4M14 5l-4 14"/>',book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>',timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',spark:'<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',party:'<path d="M4 20l5-13 8 8z"/><path d="M14 4v2M19 9h2M18 4l-1 2"/>',plus:'<path d="M12 5v14M5 12h14"/>',heart:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/>',fire:'<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>'};
const ic = (n, sz = 24) => `<svg class="svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
const SUP = (window.RAFEEQ_CONFIG && window.RAFEEQ_CONFIG.support) || {};
const hasSupport = () => !!SUP.number;
const supportCard = () => hasSupport() ? `<a class="support" href="#/support"><span class="ic">${ic('heart')}</span><span class="tx"><b>ادعم رفيق</b><small>اختياري خالص، ومفيش حاجة بتتقفل لو مدعمتش</small></span><span class="chev">‹</span></a>` : '';
const mat = id => db.materials.find(m => m.id === id);

const BOX_DAYS = [0, 1, 3, 7, 14, 30];
function rate(card, good) {
  card.box = good ? Math.min(5, (card.box || 0) + 1) : 0;
  card.due = today() + BOX_DAYS[card.box] * DAY + (good ? 0 : 0);
  if (!good) card.due = Date.now();
}

/* ---------- الواجهة ---------- */
const TABS = [['', 'home', 'الرئيسية'], ['lib', 'lib', 'مكتبتي'], ['games', 'game', 'ألعاب'], ['me', 'user', 'حسابي']];
function nav(cur) {
  return `<nav class="nav">${TABS.map(([r, i, t]) => `<a href="#/${r}" class="${cur === r ? 'on' : ''}"><i>${ic(i)}</i>${t}</a>`).join('')}</nav>`;
}
function hero(title, sub, back) {
  return `<header class="hero"><div class="wrap"><div class="row">${back ? `<button class="back" data-a="back" aria-label="رجوع">→</button>` : `<div class="logo">ر</div>`}<div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div></div></header>`;
}
const page = (h, body, cur) => { $app.innerHTML = h + `<main class="wrap">${body}</main>` + nav(cur); window.scrollTo(0, 0); };

const TOOLS = [
  ['summary', 'sum', 'لخّص لي', 'ملخص على قدّك من مادتك', 't2'],
  ['terms', 'term', 'مصطلحات وتعريفات', 'بنطلعلك الكلمات المهمة ومعناها', 't1'],
  ['cards', 'cards', 'كروت المراجعة', 'كروت بتتكرر على حسب حفظك', 't4'],
  ['quiz', 'quiz', 'اختبر نفسك', 'أسئلة اختيار وصح وغلط', 't3'],
  ['plan', 'plan', 'خطة المذاكرة', 'جدول يومي لحد الامتحان', 't6'],
  ['sheet', 'sheet', 'ورقة مراجعة', 'ورقة واحدة تتطبع أو تتحفظ', 't5'],
  ['games', 'brain', 'ألعاب الذاكرة', 'ثبّت المعلومة وانت بتلعب', 't8'],
  ['code', 'code', 'مساعد الكود', 'جرّب كود واتعلم البرمجة', 't7'],
];

function viewHome() {
  const n = db.materials.length;
  const due = db.materials.reduce((a, m) => a + dueCards(m).length, 0);
  page(hero('رفيق', 'ذاكر بذكاء ومن غير ما تدفع جنيه'),
    `<div class="quick"><b>ذاكرلي بسرعة</b><small>الصق أي كلام وهنطلعلك الملخص والكروت والأسئلة</small>
      <textarea id="qtext" placeholder="الصق درسك هنا..."></textarea>
      <button class="btn block" style="margin-top:10px" data-a="quick">يلا نذاكر</button></div>
    ${due ? `<div class="card" style="background:#fef3c7;border-color:#fde68a"><b>عندك ${due} كارت مستني مراجعتك النهاردة</b><button class="btn sm" style="margin-top:8px" data-go="#/review">راجع دلوقتي</button></div>` : ''}
    <h2 class="sec">الأقسام</h2>
    <div class="grid">${TOOLS.map(([k, icn, t, d, c, soon]) => `<a class="tile ${c}" href="#/tool/${k}"><span class="ic">${ic(icn)}</span><span><b>${t}</b><small>${d}</small></span>${soon ? `<span class="soon">${soon}</span>` : ''}</a>`).join('')}</div>
    <h2 class="sec">مواديك (${n})</h2>
    ${n ? db.materials.slice().reverse().slice(0, 3).map(itemM).join('') : `<div class="empty"><div class="big">${ic('book',48)}</div>لسه مفيش مواد. ضيف أول مادة وابدأ.</div>`}
    <button class="btn block" data-go="#/add">+ ضيف مادة جديدة</button>
    ${supportCard()}
    <div class="credit">إعداد ✨ Remoon Esam ✨</div>`, '');
}
function itemM(m) {
  return `<a class="item" href="#/m/${m.id}"><span class="ic">${ic('book')}</span><span class="tx"><b>${esc(m.title)}</b><small>${m.text.length.toLocaleString('ar-EG')} حرف · ${m.cards.length.toLocaleString('ar-EG')} كارت</small></span><span class="chev">‹</span></a>`;
}
function viewLib() {
  page(hero('مكتبتي', 'كل موادك على جهازك'),
    (db.materials.length ? db.materials.slice().reverse().map(itemM).join('') : `<div class="empty"><div class="big">${ic('lib',48)}</div>مكتبتك فاضية.</div>`) +
    `<button class="btn block" data-go="#/add">+ ضيف مادة جديدة</button>`, 'lib');
}
function viewAdd(fromQuick) {
  page(hero('مادة جديدة', 'الصق أو اكتب أو ارفع ملف نصي', true),
    `<div class="card"><label>اسم المادة</label><input type="text" id="mt" placeholder="مثلاً: أحياء - الخلية" value="">
    <label>المحتوى</label><textarea class="in" id="mx" placeholder="الصق الدرس هنا...">${esc(fromQuick || '')}</textarea>
    <label>أو ارفع ملف نصي (txt / md)</label><input type="file" id="mf" accept=".txt,.md,text/plain">
    <label>أو ارفع PDF أو صورة (بنقرا الكلام منها)</label><input type="file" id="mf2" accept="application/pdf,image/*">
    <label>أو صوّر صفحة بالكاميرا</label><input type="file" id="mf3" accept="image/*" capture="environment">
    <div id="impst"></div>
    <p class="muted">الملفات والنصوص بتفضل على جهازك ومبتتبعتش لأي مكان. قراءة الصور بتشتغل أحسن مع الطباعة الواضحة، والخط اليدوي ممكن يطلع فيه غلطات فراجع النص.</p>
    <button class="btn block" data-a="saveMat">احفظ وابدأ</button></div>`, 'lib');
  const f = document.getElementById('mf');
  f && f.addEventListener('change', () => { const file = f.files[0]; if (!file) return; const r = new FileReader(); r.onload = () => { document.getElementById('mx').value = r.result; const t = document.getElementById('mt'); if (!t.value) t.value = file.name.replace(/\.[^.]+$/, ''); }; r.readAsText(file); });
}
function newMaterial(title, text) {
  text = text.trim();
  const cards = NLP.cards(text, 40).map(c => ({ id: uid(), ...c, box: 0, due: 0 }));
  const m = { id: uid(), title: title || text.slice(0, 30), text, created: Date.now(), cards };
  db.materials.push(m); save(); return m;
}

const MTABS = [['summary', 'الملخص'], ['terms', 'المصطلحات'], ['cards', 'الكروت'], ['quiz', 'اختبار'], ['sheet', 'الورقة'], ['text', 'النص']];
let sumCount = null, quiz = null, fc = null;
function viewMat(id, tab) {
  const m = mat(id); if (!m) return go('#/lib');
  tab = tab || 'summary';
  const tabs = `<div class="tabs">${MTABS.map(([k, t]) => `<button class="${tab === k ? 'on' : ''}" data-go="#/m/${id}/${k}">${t}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'summary') {
    const pts = NLP.summarize(m.text, sumCount);
    body = `<div class="card"><h3>الملخص</h3>${pts.map(p => `<div class="pt">${esc(p)}</div>`).join('') || '<p class="muted">النص قصير أوي، ضيف كلام أكتر.</p>'}
      <div class="row2"><button class="btn alt sm" data-a="sumLess">أقصر</button><button class="btn alt sm" data-a="sumMore">أطول</button><button class="btn alt sm" data-a="copySum">انسخ</button></div></div>
      <div class="card"><h3>أهم الكلمات</h3>${NLP.keywords(m.text, 12).map(k => `<span class="chip">${esc(k.word)}</span>`).join('')}</div>`;
  } else if (tab === 'terms') {
    const d = NLP.definitions(m.text);
    body = `<div class="card"><h3>المصطلحات والتعريفات</h3>${d.length ? d.map(x => `<div class="term"><b>${esc(x.term)}</b><span>${esc(x.def)}</span></div>`).join('') : '<p class="muted">مالقيناش تعريفات واضحة. الجمل اللي بتبدأ بـ "X هو..." أو "X: ..." بتبان أحسن.</p>'}</div>`;
  } else if (tab === 'cards') {
    body = viewCardsTab(m);
  } else if (tab === 'quiz') {
    body = viewQuiz(m);
  } else if (tab === 'sheet') {
    const d = NLP.definitions(m.text);
    body = `<div class="card"><h3>${esc(m.title)}</h3><b>الخلاصة</b>${NLP.summarize(m.text, 6).map(p => `<div class="pt">${esc(p)}</div>`).join('')}<b>كلمات مفتاحية</b><div>${NLP.keywords(m.text, 10).map(k => `<span class="chip">${esc(k.word)}</span>`).join('')}</div>${d.length ? '<b>تعريفات</b>' + d.slice(0, 8).map(x => `<div class="term"><b>${esc(x.term)}</b><span>${esc(x.def)}</span></div>`).join('') : ''}<div class="credit">إعداد ✨ Remoon Esam ✨ · رفيق</div></div><button class="btn block" data-a="print">اطبع أو احفظ PDF</button>`;
  } else {
    body = `<div class="card"><h3>النص الأصلي</h3><div style="white-space:pre-wrap">${esc(m.text)}</div></div><button class="btn danger block" data-a="delMat" data-id="${id}">امسح المادة</button>`;
  }
  page(hero(m.title, '', true), tabs + body, 'lib');
}
function dueCards(m) { const now = Date.now(); return m.cards.filter(c => (c.due || 0) <= now); }
function viewCardsTab(m) {
  const due = dueCards(m);
  return `<div class="card center"><div class="score">${m.cards.length.toLocaleString('ar-EG')}</div><div class="muted">كارت · ${due.length.toLocaleString('ar-EG')} مستني المراجعة</div>
    <button class="btn block" style="margin-top:12px" data-a="studyCards" data-id="${m.id}" ${m.cards.length ? '' : 'disabled'}>ابدأ المراجعة</button></div>
    <div class="card"><h3>كل الكروت</h3>${m.cards.map(c => `<div class="term"><b>${esc(c.front).slice(0, 60)}</b><span>${esc(c.back)}</span></div>`).join('') || '<p class="muted">مفيش كروت لسه.</p>'}</div>`;
}
function viewStudy(id) {
  const m = id === 'all' ? { id: 'all', title: 'كل الكروت', cards: db.materials.flatMap(x => x.cards) } : mat(id);
  if (!m) return go('#/lib');
  if (!fc || fc.id !== id) { fc = { id, list: (id === 'all' ? m.cards.filter(c => (c.due || 0) <= Date.now()) : (dueCards(m).length ? dueCards(m) : m.cards)).slice(0, 30), i: 0, flip: false, ok: 0 }; }
  const body = fc.i >= fc.list.length
    ? `<div class="card center"><div class="big">${ic('party',52)}</div><h3>خلصت الجلسة</h3><p>حفظت ${fc.ok.toLocaleString('ar-EG')} من ${fc.list.length.toLocaleString('ar-EG')}</p><button class="btn block" data-go="#/m/${id === 'all' ? '' : id}">رجوع</button></div>`
    : (() => { const c = fc.list[fc.i]; return `<div class="muted center">${(fc.i + 1).toLocaleString('ar-EG')} / ${fc.list.length.toLocaleString('ar-EG')}</div><div class="prog"><i style="width:${fc.i / fc.list.length * 100}%"></i></div>
      <div class="flash" data-a="flip"><div class="face ${fc.flip ? 'back' : ''}">${esc(fc.flip ? c.back : c.front)}</div></div>
      ${fc.flip ? `<div class="row2"><button class="btn danger" data-a="rate0">لسه مش حافظه</button><button class="btn" data-a="rate1">حافظه</button></div>` : `<button class="btn alt block" data-a="flip">اقلب الكارت</button>`}`; })();
  page(hero(m.title, 'مراجعة', true), body, 'lib');
}

function viewQuiz(m) {
  if (!quiz || quiz.id !== m.id) return `<div class="card center"><h3>اختبر نفسك</h3><p class="muted">أسئلة بتتعمل من مادتك، كل مرة مختلفة.</p><button class="btn block" data-a="startQuiz" data-id="${m.id}">ابدأ اختبار ١٠ أسئلة</button></div>`;
  if (!quiz.qs.length) return `<div class="card center"><p>المادة قصيرة أو مش كفاية لأسئلة. ضيف نص أطول.</p></div>`;
  if (quiz.i >= quiz.qs.length) {
    return `<div class="card center"><div class="score">${quiz.ok}/${quiz.qs.length}</div><p>${quiz.ok / quiz.qs.length >= .8 ? 'برافو عليك!' : quiz.ok / quiz.qs.length >= .5 ? 'كويس، كمّل مراجعة.' : 'محتاج مراجعة تانية، ولا يهمك.'}</p><button class="btn block" data-a="startQuiz" data-id="${m.id}">اختبار جديد</button></div>`;
  }
  const q = quiz.qs[quiz.i];
  const opts = q.type === 'mcq' ? q.options : [true, false];
  return `<div class="muted center">سؤال ${(quiz.i + 1).toLocaleString('ar-EG')} من ${quiz.qs.length.toLocaleString('ar-EG')}</div><div class="prog"><i style="width:${quiz.i / quiz.qs.length * 100}%"></i></div>
    <div class="card"><b>${q.type === 'tf' ? 'صح ولا غلط؟' : 'كمّل الجملة:'}</b><p style="font-size:17px">${esc(q.q)}</p>
    ${opts.map((o, k) => { let cls = ''; if (quiz.pick !== null) { if (o === q.a) cls = 'ok'; else if (k === quiz.pick) cls = 'bad'; } return `<button class="opt ${cls}" data-a="pick" data-k="${k}" ${quiz.pick !== null ? 'disabled' : ''}>${q.type === 'tf' ? (o ? 'صح' : 'غلط') : esc(o)}</button>`; }).join('')}
    ${quiz.pick !== null ? `<div class="pt">${q.type === 'tf' && !q.a ? 'الجملة الصح: ' : ''}${esc(q.why)}</div><button class="btn block" style="margin-top:10px" data-a="nextQ">${quiz.i + 1 >= quiz.qs.length ? 'شوف النتيجة' : 'السؤال اللي بعده'}</button>` : ''}</div>`;
}

function viewTool(name) {
  if (name === 'plan') return go('#/plan');
  if (name === 'games') return go('#/games');
  if (name === 'code') return go('#/code');
  const t = TOOLS.find(x => x[0] === name); if (!t) return go('#/');
  page(hero(t[2], 'اختار المادة', true), db.materials.length ? db.materials.map(m => `<a class="item" href="#/m/${m.id}/${name}"><span class="ic">${ic(t[1])}</span><span class="tx"><b>${esc(m.title)}</b><small>${t[3]}</small></span><span class="chev">‹</span></a>`).join('') : `<div class="empty"><div class="big">${ic('book',48)}</div>ضيف مادة الأول.<br><br><button class="btn" data-go="#/add">+ ضيف مادة</button></div>`, '');
}

function viewReview() { fc = null; viewStudy('all'); }

/* ---------- الخطة ---------- */
function viewPlan() {
  const p = db.plan;
  if (!db.materials.length) return page(hero('خطة المذاكرة', '', true), `<div class="empty"><div class="big">${ic('plan',48)}</div>ضيف مادة الأول عشان نعمل خطة.<br><br><button class="btn" data-go="#/add">+ ضيف مادة</button></div>`, '');
  const tom = new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10);
  const form = `<div class="card"><h3>${p ? 'عدّل الخطة' : 'اعمل خطتك'}</h3>
    <label>المواد اللي هتذاكرها</label>${db.materials.map(m => `<label style="display:block;color:var(--ink)"><input type="checkbox" class="pm" value="${m.id}" ${!p || p.ids.includes(m.id) ? 'checked' : ''}> ${esc(m.title)}</label>`).join('')}
    <label style="display:block;margin-top:10px">تاريخ الامتحان</label><input type="date" id="pd" value="${p ? p.exam : tom}" min="${new Date().toISOString().slice(0, 10)}">
    <label>ساعات المذاكرة في اليوم</label><input type="number" id="ph" min="0.5" max="12" step="0.5" value="${p ? p.hours : 2}">
    <button class="btn block" data-a="makePlan">${p ? 'اعمل الخطة من جديد' : 'اعمل الخطة'}</button></div>`;
  let list = '';
  if (p) {
    const done = p.days.reduce((a, d) => a + d.tasks.filter(t => t.done).length, 0), all = p.days.reduce((a, d) => a + d.tasks.length, 0);
    list = `<div class="card"><h3>خطتك · خلصت ${done.toLocaleString('ar-EG')} من ${all.toLocaleString('ar-EG')}</h3><div class="prog"><i style="width:${all ? done / all * 100 : 0}%"></i></div>
      ${p.days.map((d, di) => `<div style="margin-top:10px"><b>اليوم ${(di + 1).toLocaleString('ar-EG')}</b> <span class="muted">${new Date(d.date).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</span>${d.tasks.map((t, ti) => `<label class="day ${t.done ? 'dn' : ''}"><input type="checkbox" data-a="tick" data-d="${di}" data-t="${ti}" ${t.done ? 'checked' : ''}><span class="t">${esc(t.text)}</span></label>`).join('')}</div>`).join('')}</div>`;
  }
  page(hero('خطة المذاكرة', 'جدول يومي لحد الامتحان', true), list + form, '');
}
function buildPlan(ids, exam, hours) {
  const start = today(), end = new Date(exam + 'T00:00:00').getTime();
  let n = Math.max(1, Math.round((end - start) / DAY));
  n = Math.min(n, 60);
  const study = Math.max(1, Math.round(n * (n > 3 ? 0.75 : 0.5)));
  const chunks = [];
  ids.forEach(id => { const m = mat(id); const ss = NLP.sentences(m.text); const per = Math.max(8, Math.round(hours * 25)); for (let i = 0; i < ss.length; i += per) chunks.push({ m, from: i + 1, to: Math.min(ss.length, i + per), total: ss.length }); if (!ss.length) chunks.push({ m, from: 0, to: 0, total: 0 }); });
  const days = [];
  for (let d = 0; d < n; d++) {
    const tasks = [];
    if (d < study) {
      const a = Math.floor(chunks.length * d / study), b = Math.floor(chunks.length * (d + 1) / study);
      chunks.slice(a, Math.max(b, a)).forEach(c => tasks.push({ text: `ذاكر "${c.m.title}" (الجمل ${c.from}–${c.to} من ${c.total})`, done: false }));
      if (!tasks.length && chunks.length) { const c = chunks[Math.min(chunks.length - 1, a)]; tasks.push({ text: `كمّل مذاكرة "${c.m.title}"`, done: false }); }
      tasks.push({ text: 'راجع كروت اليوم', done: false });
    } else {
      ids.forEach(id => tasks.push({ text: `اعمل اختبار في "${mat(id).title}"`, done: false }));
      tasks.push({ text: 'راجع الكروت اللي لسه مش حافظها', done: false });
    }
    days.push({ date: start + d * DAY, tasks });
  }
  return { ids, exam, hours, days };
}

/* ---------- الألعاب ---------- */
let memo = null, tm = null;
function viewGames() {
  page(hero('ألعاب الذاكرة', 'العب وثبّت معلوماتك', true),
    `<div class="card"><h3>لاقي الزوج</h3><p class="muted">وصّل المصطلح بمعناه. بتتعمل من كروت مادتك.</p>${db.materials.filter(m => m.cards.some(c => c.kind === 'def')).map(m => `<button class="item" style="width:100%;font:inherit" data-a="startMemo" data-id="${m.id}"><span class="ic">${ic('cards')}</span><span class="tx"><b>${esc(m.title)}</b></span></button>`).join('') || '<p class="muted">محتاج مادة فيها تعريفات (جمل زي "X هو ..." أو "X: ...").</p>'}</div>
    <div class="card center"><h3>تايمر التركيز</h3><div class="timer" id="tmv">25:00</div><div class="row2"><button class="btn" data-a="tStart">ابدأ ٢٥ دقيقة</button><button class="btn alt" data-a="tStop">وقّف</button></div><p class="muted">٢٥ دقيقة تركيز وبعدها ٥ راحة.</p></div>`, 'games');
  tick();
}
function tick() { const el = document.getElementById('tmv'); if (!el) return; const s = tm ? Math.max(0, Math.round((tm - Date.now()) / 1000)) : 1500; el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); if (tm && s === 0) { tm = null; mark(); toast('خلص الوقت! خد راحة ٥ دقايق'); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} } else if (tm) setTimeout(tick, 500); }
function viewMemo() {
  if (!memo) return go('#/games');
  page(hero('لاقي الزوج', `محاولات: ${memo.tries.toLocaleString('ar-EG')}`, true),
    `<div class="mem">${memo.cards.map((c, i) => `<button class="${c.done ? 'done' : c.up ? 'up' : ''}" data-a="flipM" data-i="${i}">${c.done || c.up ? esc(c.t) : '؟'}</button>`).join('')}</div>
    ${memo.cards.every(c => c.done) ? `<div class="card center" style="margin-top:12px"><h3>كسبت في ${memo.tries.toLocaleString('ar-EG')} محاولة</h3><button class="btn block" data-a="startMemo" data-id="${memo.id}">العب تاني</button></div>` : ''}`, 'games');
}

function viewSupport() {
  if (!hasSupport()) return go('#/');
  const row = (label, v, k) => v ? `<div class="pay"><div><small>${label}</small><b dir="ltr">${esc(v)}</b></div><button class="btn alt sm" data-a="copyPay" data-v="${esc(v)}">انسخ</button></div>` : '';
  page(hero('ادعم رفيق', 'لو التطبيق فادك', true),
    `<div class="card center"><div class="big" style="color:var(--p2)">${ic('heart', 48)}</div><h3>شكراً إنك هنا</h3>
    <p>رفيق مجاني وهيفضل مجاني لكل الطلبة. مفيش إعلانات ومفيش اشتراكات، وكل حاجة شغالة على موبايلك.</p>
    <p>لو حبيت تساهم في إنه يكمل ويتطور، تقدر تبعت أي مبلغ على قدّك. ولو مش عايز، كمّل مذاكرة وانت مبسوط، ومفيش حاجة هتتغير.</p></div>
    <div class="card"><h3>طرق الدعم</h3>${row(SUP.label || 'إنستاباي وأورنج كاش', SUP.number)}<p class="muted">ابعت على إنستاباي أو أورنج كاش للرقم ده.</p>
    <p class="muted">التحويل بيتم من تطبيق البنك أو المحفظة اللي عندك مباشرة. رفيق مبيستلمش فلوس ومبيحفظش أي بيانات دفع.</p></div>
    <div class="credit">إعداد ✨ Remoon Esam ✨</div>`, 'me');
}
function viewMe() {
  const total = db.materials.length, cards = db.materials.reduce((a, m) => a + m.cards.length, 0);
  page(hero('حسابي', 'بياناتك عندك انت بس', false),
    `<div class="grid"><div class="card center"><div class="score">${streak().toLocaleString('ar-EG')}</div><div class="muted">يوم متتالي</div></div><div class="card center"><div class="score">${cards.toLocaleString('ar-EG')}</div><div class="muted">كارت في ${total.toLocaleString('ar-EG')} مادة</div></div></div>
    <div class="card"><h3>النسخة الاحتياطية</h3><p class="muted">كل حاجة متخزنة على موبايلك. لو هتغير الموبايل أو تمسح المتصفح، خد نسخة الأول.</p><div class="row2"><button class="btn alt" data-a="export">حفظ نسخة</button><button class="btn alt" data-a="import">استرجاع نسخة</button></div><input type="file" id="imp" accept="application/json" hidden></div>
    <div class="card"><h3>عن رفيق</h3><p>تطبيق مذاكرة مجاني للكل. بيلخص ويعمل كروت وأسئلة وخطة، وكله شغال على جهازك من غير حساب ومن غير ما موادك تتبعت لأي مكان.</p><p class="muted">التلخيص والأسئلة بتتعمل بطرق ذكية على الجهاز، مش بذكاء اصطناعي، فالنتيجة بتبقى أحسن مع النصوص الواضحة والمرتبة.</p></div>
    ${supportCard()}
    <button class="btn danger block" data-a="wipe">امسح كل البيانات</button>
    <div class="credit">إعداد ✨ Remoon Esam ✨</div>`, 'me');
  const imp = document.getElementById('imp');
  imp.addEventListener('change', () => { const f = imp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { const d = JSON.parse(r.result); if (!d.materials) throw 0; db = d; db.days = db.days || []; save(); toast('اتسترجعت النسخة'); route(); } catch (e) { toast('الملف ده مش نسخة من رفيق'); } }; r.readAsText(f); });
}

/* ---------- الأحداث ---------- */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); return go(g.dataset.go); }
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, id = el.dataset.id;
  const h = location.hash.replace(/^#\//, '').split('/');
  if (a === 'back') { if (history.length > 1) history.back(); else go('#/'); }
  else if (a === 'quick') { const t = document.getElementById('qtext').value.trim(); if (t.length < 40) return toast('الصق كلام أطول شوية'); viewAdd(t); }
  else if (a === 'saveMat') { const t = document.getElementById('mx').value; if (t.trim().length < 40) return toast('النص قصير، ضيف كلام أكتر'); const m = newMaterial(document.getElementById('mt').value.trim(), t); mark(); toast('اتحفظت'); go('#/m/' + m.id); }
  else if (a === 'sumLess' || a === 'sumMore') { const m = mat(h[1]); const cur = sumCount || Math.max(3, Math.min(12, Math.round(NLP.sentences(m.text).length * .25))); sumCount = Math.max(2, cur + (a === 'sumMore' ? 2 : -2)); route(); }
  else if (a === 'copySum') { const m = mat(h[1]); navigator.clipboard && navigator.clipboard.writeText(NLP.summarize(m.text, sumCount).join('\n')).then(() => toast('اتنسخ')); }
  else if (a === 'print') window.print();
  else if (a === 'delMat') { if (confirm('تمسح المادة دي؟')) { db.materials = db.materials.filter(m => m.id !== id); save(); go('#/lib'); } }
  else if (a === 'studyCards') { fc = null; go('#/study/' + id); }
  else if (a === 'flip') { fc.flip = !fc.flip; route(); }
  else if (a === 'rate0' || a === 'rate1') { const c = fc.list[fc.i]; rate(c, a === 'rate1'); if (a === 'rate1') fc.ok++; fc.i++; fc.flip = false; mark(); save(); route(); }
  else if (a === 'startQuiz') { const m = mat(id); quiz = { id, qs: NLP.questions(m.text, 10), i: 0, ok: 0, pick: null }; mark(); route(); }
  else if (a === 'pick') { const q = quiz.qs[quiz.i]; const opts = q.type === 'mcq' ? q.options : [true, false]; quiz.pick = +el.dataset.k; if (opts[quiz.pick] === q.a) quiz.ok++; route(); }
  else if (a === 'nextQ') { quiz.i++; quiz.pick = null; route(); }
  else if (a === 'makePlan') { const ids = [...document.querySelectorAll('.pm:checked')].map(x => x.value); const exam = document.getElementById('pd').value; const hrs = +document.getElementById('ph').value || 2; if (!ids.length || !exam) return toast('اختار مادة وتاريخ'); db.plan = buildPlan(ids, exam, hrs); save(); mark(); route(); }
  else if (a === 'startMemo') { const m = mat(id); const defs = NLP.shuffle(m.cards.filter(c => c.kind === 'def')).slice(0, 6); if (defs.length < 3) return toast('محتاج ٣ تعريفات على الأقل'); const short = s => s.length > 42 ? s.slice(0, 40) + '…' : s; memo = { id, tries: 0, sel: [], cards: NLP.shuffle(defs.flatMap((c, k) => [{ k, t: c.front }, { k, t: short(c.back) }])).map(x => ({ ...x, up: false, done: false })) }; go('#/memo'); route(); }
  else if (a === 'flipM') { const c = memo.cards[+el.dataset.i]; if (c.up || c.done || memo.sel.length >= 2) return; c.up = true; memo.sel.push(+el.dataset.i); if (memo.sel.length === 2) { memo.tries++; const [x, y] = memo.sel.map(i => memo.cards[i]); if (x.k === y.k) { x.done = y.done = true; x.up = y.up = false; memo.sel = []; mark(); } else setTimeout(() => { x.up = y.up = false; memo.sel = []; route(); }, 900); } route(); }
  else if (a === 'tStart') { tm = Date.now() + 25 * 60 * 1000; tick(); }
  else if (a === 'tStop') { tm = null; tick(); }
  else if (a === 'tick') { const d = db.plan.days[+el.dataset.d].tasks[+el.dataset.t]; d.done = el.checked; save(); mark(); route(); }
  else if (a === 'export') { const b = new Blob([JSON.stringify(db)], { type: 'application/json' }); const u = document.createElement('a'); u.href = URL.createObjectURL(b); u.download = 'rafeeq-backup.json'; u.click(); }
  else if (a === 'copyPay') { navigator.clipboard && navigator.clipboard.writeText(el.dataset.v).then(() => toast('اتنسخ')); }
  else if (a === 'import') document.getElementById('imp').click();
  else if (a === 'wipe') { if (confirm('هتمسح كل حاجة من على الجهاز. متأكد؟')) { db = { materials: [], plan: null, days: [], v: 1 }; save(); toast('اتمسح'); route(); } }
});

window.RAF = { esc, ic, page, hero, toast, mark, go: h => go(h), routes: {} };
function go(h) { if (location.hash === h) route(); else location.hash = h; }
function route() {
  const p = location.hash.replace(/^#\/?/, '').split('/');
  switch (p[0]) {
    case '': return viewHome();
    case 'lib': return viewLib();
    case 'add': return viewAdd();
    case 'm': return viewMat(p[1], p[2]);
    case 'tool': return viewTool(p[1]);
    case 'study': return viewStudy(p[1]);
    case 'review': return viewReview();
    case 'plan': return viewPlan();
    case 'games': return viewGames();
    case 'memo': return viewMemo();
    case 'me': return viewMe();
    case 'support': return viewSupport();
    default: return (window.RAF.routes[p[0]] || viewHome)(p);
  }
}
window.addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
