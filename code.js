/* مساعد الكود: ملعب كود، تمارين بتصحح نفسها، شرح للأخطاء، وملخصات برمجة. كله على جهازك. */
(() => {
const R = window.RAF; if (!R) return;
const { esc, ic, page, hero, toast, mark } = R;
const K = 'rafeeq.code.';
const lget = (k, d) => { try { const v = localStorage.getItem(K + k); return v === null ? d : v; } catch (e) { return d; } };
const lset = (k, v) => { try { localStorage.setItem(K + k, v); } catch (e) {} };

/* ---------- تشغيل جافاسكريبت في Worker معزول ---------- */
function runJS(code, tests, ms = 3000) {
  return new Promise(res => {
    const src = `
      const out = [];
      const fmt = v => { try { if (typeof v === 'string') return v; if (v === undefined) return 'undefined'; if (typeof v === 'function') return String(v); return JSON.stringify(v, (k, x) => typeof x === 'bigint' ? String(x) : x); } catch (e) { return String(v); } };
      const mk = t => (...a) => out.push({ t, s: a.map(fmt).join(' ') });
      const console = { log: mk('log'), info: mk('log'), warn: mk('warn'), error: mk('err') };
      self.onmessage = e => {
        const { code, tests } = e.data;
        let err = null, results = null;
        try {
          const f = new Function('console', code + '\\n;return typeof __exports !== "undefined" ? __exports : null;');
          if (tests) {
            const names = tests.names;
            const body = code + '\\n;return {' + names.map(n => n + ':(typeof ' + n + '!=="undefined"?' + n + ':undefined)').join(',') + '};';
            const fns = new Function('console', body)(console);
            results = tests.list.map(t => {
              try { const fn = fns[tests.fn]; if (typeof fn !== 'function') return { ok: false, got: 'الدالة ' + tests.fn + ' مش موجودة' , args: t[0] };
                const got = fn(...JSON.parse(JSON.stringify(t[0]))); return { ok: JSON.stringify(got) === JSON.stringify(t[1]), got: fmt(got), exp: fmt(t[1]), args: t[0] }; }
              catch (x) { return { ok: false, got: String(x && x.message || x), exp: fmt(t[1]), args: t[0] }; }
            });
          } else f(console);
        } catch (x) { err = (x && x.name ? x.name + ': ' : '') + (x && x.message || x); }
        postMessage({ out, err, results });
      };`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    const done = r => { clearTimeout(t); w.terminate(); URL.revokeObjectURL(url); res(r); };
    const t = setTimeout(() => done({ out: [], err: 'الكود اتأخر أكتر من ' + ms / 1000 + ' ثواني، غالباً فيه لوب مبتخلصش.', results: null, timeout: true }), ms);
    w.onmessage = e => done(e.data);
    w.onerror = e => done({ out: [], err: e.message || 'خطأ', results: null });
    w.postMessage({ code, tests: tests ? { fn: tests.fn, names: [tests.fn], list: tests.list } : null });
  });
}

/* ---------- الصفحة الرئيسية للكود ---------- */
const CARDS = [
  ['play', 'code', 'ملعب الكود', 'اكتب جافاسكريبت أو HTML وشوف النتيجة فوراً', 't7'],
  ['ex', 'quiz', 'تمارين بتتصحح لوحدها', 'حل مسألة والتطبيق يقولك صح ولا غلط', 't1'],
  ['err', 'term', 'افهم الخطأ', 'الصق رسالة الخطأ ونشرحهالك', 't3'],
  ['sheet', 'sheet', 'ملخصات برمجة', 'جافاسكريبت وبايثون وHTML وSQL وGit', 't6'],
];
function viewCode() {
  page(hero('مساعد الكود', 'اتعلم وجرّب من موبايلك', true),
    `<div class="grid">${CARDS.map(([k, i, t, d, c]) => `<a class="tile ${c}" href="#/code/${k}"><span class="ic">${ic(i)}</span><span><b>${t}</b><small>${d}</small></span></a>`).join('')}</div>
    <div class="card" style="margin-top:14px"><b>ملحوظة</b><p class="muted">الكود بيتشغل على موبايلك جوه المتصفح، ومبيتبعتش لأي مكان. ده مساعد تعلّم مش ذكاء اصطناعي، فهو بيشرح الأخطاء الشائعة ويصحح التمارين بالاختبارات.</p></div>`, '');
}

/* ---------- الملعب ---------- */
const SNIPS = {
  js: [['أهلاً', `console.log("أهلاً يا رفيق!");\nconst x = 5, y = 7;\nconsole.log("المجموع:", x + y);`],
       ['لوب', `for (let i = 1; i <= 5; i++) {\n  console.log("رقم", i, "تربيعه", i * i);\n}`],
       ['مصفوفة', `const nums = [4, 8, 15, 16, 23, 42];\nconst even = nums.filter(n => n % 2 === 0);\nconsole.log(even);\nconsole.log(nums.map(n => n * 2));\nconsole.log(nums.reduce((a, b) => a + b, 0));`]],
  html: [['صفحة بسيطة', `<h1 style="color:#6d28d9">أهلاً بيك</h1>\n<p>ده أول موقع ليك.</p>\n<button onclick="this.textContent='اتضغطت!'">اضغط</button>`],
         ['كروت', `<style>\n .box{display:flex;gap:10px}\n .c{flex:1;padding:14px;border-radius:14px;background:#ede9fe;text-align:center}\n</style>\n<div class="box"><div class="c">١</div><div class="c">٢</div><div class="c">٣</div></div>`]]
};
let pg = { lang: lget('lang', 'js'), out: null, busy: false };
function viewPlay() {
  const code = lget('code.' + pg.lang, SNIPS[pg.lang][0][1]);
  page(hero('ملعب الكود', '', true),
    `<div class="tabs"><button class="${pg.lang === 'js' ? 'on' : ''}" data-c="lang" data-v="js">جافاسكريبت</button><button class="${pg.lang === 'html' ? 'on' : ''}" data-c="lang" data-v="html">HTML و CSS</button></div>
    <textarea id="ed" class="ed" spellcheck="false" autocapitalize="off" autocomplete="off" dir="ltr">${esc(code)}</textarea>
    <div class="row2" style="margin:8px 0"><button class="btn" data-c="run">▶ شغّل</button><button class="btn alt" data-c="reset">كود جديد</button></div>
    <div class="muted" style="margin-bottom:6px">أمثلة: ${SNIPS[pg.lang].map(([n], i) => `<button class="chip" style="border:0;cursor:pointer" data-c="snip" data-i="${i}">${n}</button>`).join('')}</div>
    <div id="res">${pg.lang === 'js' ? '<div class="console" id="con">النتيجة هتظهر هنا...</div>' : '<iframe id="pv" class="pv" sandbox="allow-scripts"></iframe>'}</div>`, '');
  const ed = document.getElementById('ed');
  ed.addEventListener('input', () => lset('code.' + pg.lang, ed.value));
  ed.addEventListener('keydown', e => { if (e.key === 'Tab') { e.preventDefault(); const s = ed.selectionStart; ed.setRangeText('  ', s, ed.selectionEnd, 'end'); } });
  if (pg.lang === 'html') document.getElementById('pv').srcdoc = ed.value;
}
async function doRun() {
  const ed = document.getElementById('ed'); if (!ed) return; lset('code.' + pg.lang, ed.value); mark();
  if (pg.lang === 'html') { document.getElementById('pv').srcdoc = ed.value; return; }
  const con = document.getElementById('con'); con.textContent = 'بيشتغل...';
  const r = await runJS(ed.value);
  con.innerHTML = (r.out.map(o => `<div class="ln ${o.t}">${esc(o.s)}</div>`).join('') || '') + (r.err ? `<div class="ln err">⚠ ${esc(r.err)}<br><a href="#/code/err" data-c="explain" data-v="${esc(r.err)}">اشرحلي الخطأ ده</a></div>` : '') || '<span class="muted">مفيش مخرجات. جرّب console.log</span>';
}

/* ---------- التمارين ---------- */
const EX = [
  { id: 'sum', t: 'جمع رقمين', d: 'اكتب دالة sum بتاخد رقمين وترجّع مجموعهم.', fn: 'sum', st: 'function sum(a, b) {\n  // اكتب هنا\n}', tests: [[[2, 3], 5], [[-1, 1], 0], [[10, 25], 35]], hint: 'استخدم return a + b' },
  { id: 'even', t: 'زوجي ولا فردي', d: 'دالة isEven ترجّع true لو الرقم زوجي و false لو فردي.', fn: 'isEven', st: 'function isEven(n) {\n  \n}', tests: [[[4], true], [[7], false], [[0], true]], hint: 'الباقي من القسمة على 2: n % 2' },
  { id: 'rev', t: 'اقلب الكلمة', d: 'دالة reverse بتاخد نص وترجّعه معكوس. reverse("abc") ترجّع "cba".', fn: 'reverse', st: 'function reverse(s) {\n  \n}', tests: [[['abc'], 'cba'], [['رفيق'], 'قيفر'], [[''], '']], hint: 'split("") ثم reverse() ثم join("")' },
  { id: 'max', t: 'أكبر رقم', d: 'دالة biggest بتاخد مصفوفة أرقام وترجّع أكبر رقم فيها (من غير Math.max لو تقدر).', fn: 'biggest', st: 'function biggest(arr) {\n  \n}', tests: [[[[3, 9, 2]], 9], [[[-5, -2, -9]], -2], [[[7]], 7]], hint: 'ابدأ بأول عنصر وقارن بالباقي في لوب' },
  { id: 'vow', t: 'عدّ الحروف المتحركة', d: 'دالة countVowels بتعدّ حروف a e i o u في نص إنجليزي.', fn: 'countVowels', st: 'function countVowels(s) {\n  \n}', tests: [[['hello'], 2], [['sky'], 0], [['AEIOU'], 5]], hint: 'حوّل النص لـ toLowerCase وفلتر الحروف' },
  { id: 'fact', t: 'المضروب', d: 'دالة factorial: factorial(5) = 5×4×3×2×1 = 120، و factorial(0) = 1.', fn: 'factorial', st: 'function factorial(n) {\n  \n}', tests: [[[5], 120], [[0], 1], [[3], 6]], hint: 'لوب بتضرب فيه النتيجة في i' },
  { id: 'fizz', t: 'فيز باز', d: 'دالة fizz(n): لو n بتتقسم على 3 ترجّع "Fizz"، على 5 ترجّع "Buzz"، على الاتنين "FizzBuzz"، غير كده ترجّع الرقم نفسه.', fn: 'fizz', st: 'function fizz(n) {\n  \n}', tests: [[[3], 'Fizz'], [[10], 'Buzz'], [[15], 'FizzBuzz'], [[7], 7]], hint: 'اختبر الـ 15 الأول' },
  { id: 'uniq', t: 'شيل المكرر', d: 'دالة unique بتاخد مصفوفة وترجّعها من غير عناصر مكررة وبنفس الترتيب.', fn: 'unique', st: 'function unique(arr) {\n  \n}', tests: [[[[1, 2, 2, 3, 1]], [1, 2, 3]], [[['a', 'a']], ['a']], [[[]], []]], hint: 'new Set(arr) و [...set]' },
];
function viewEx(id) {
  if (!id) {
    const done = JSON.parse(lget('done', '[]'));
    return page(hero('تمارين الكود', `${done.length.toLocaleString('ar-EG')} من ${EX.length.toLocaleString('ar-EG')} اتحلوا`, true),
      EX.map(e => `<a class="item" href="#/code/ex/${e.id}"><span class="ic">${done.includes(e.id) ? ic('quiz') : ic('code')}</span><span class="tx"><b>${e.t}</b><small>${done.includes(e.id) ? 'اتحل' : 'جافاسكريبت'}</small></span><span class="chev">‹</span></a>`).join(''), '');
  }
  const e = EX.find(x => x.id === id); if (!e) return R.go('#/code/ex');
  page(hero(e.t, '', true),
    `<div class="card"><p>${esc(e.d)}</p></div>
    <textarea id="ed" class="ed" spellcheck="false" autocapitalize="off" dir="ltr">${esc(lget('ex.' + id, e.st))}</textarea>
    <div class="row2" style="margin:8px 0"><button class="btn" data-c="check" data-id="${id}">اتأكد من الحل</button><button class="btn alt" data-c="hint" data-id="${id}">تلميح</button></div>
    <div id="res"></div>`, '');
  const ed = document.getElementById('ed');
  ed.addEventListener('input', () => lset('ex.' + id, ed.value));
  ed.addEventListener('keydown', ev => { if (ev.key === 'Tab') { ev.preventDefault(); ed.setRangeText('  ', ed.selectionStart, ed.selectionEnd, 'end'); } });
}
async function doCheck(id) {
  const e = EX.find(x => x.id === id); const ed = document.getElementById('ed'); const box = document.getElementById('res');
  lset('ex.' + id, ed.value); box.innerHTML = '<div class="card">بيتصحح...</div>'; mark();
  const r = await runJS(ed.value, { fn: e.fn, list: e.tests });
  if (r.err) return box.innerHTML = `<div class="card bad"><b>في خطأ في الكود</b><div class="console"><div class="ln err">${esc(r.err)}</div></div><a href="#/code/err" data-c="explain" data-v="${esc(r.err)}">اشرحلي الخطأ ده</a></div>`;
  const ok = r.results.filter(x => x.ok).length, all = r.results.length;
  if (ok === all) { const d = JSON.parse(lget('done', '[]')); if (!d.includes(id)) { d.push(id); lset('done', JSON.stringify(d)); } }
  const next = EX[EX.findIndex(x => x.id === id) + 1];
  box.innerHTML = `<div class="card ${ok === all ? 'good' : 'bad'}"><h3>${ok === all ? 'برافو! الحل صح' : `نجح ${ok.toLocaleString('ar-EG')} من ${all.toLocaleString('ar-EG')}`}</h3>
    ${r.results.map(x => `<div class="tc ${x.ok ? 'ok' : 'no'}" dir="ltr">${x.ok ? '✓' : '✗'} ${esc(e.fn)}(${esc(x.args.map(a => JSON.stringify(a)).join(', '))}) ${x.ok ? '' : `→ got ${esc(x.got)}, expected ${esc(x.exp)}`}</div>`).join('')}
    ${ok === all && next ? `<a class="btn block" style="margin-top:10px;text-align:center;text-decoration:none;display:block" href="#/code/ex/${next.id}">التمرين اللي بعده</a>` : ''}</div>`;
}

/* ---------- شرح الأخطاء ---------- */
const ERRS = [
  [/(\w+) is not defined/i, m => ['المتغير أو الدالة "' + m[1] + '" مش معرّفة', 'الكود بيستخدم اسم "' + m[1] + '" بس ملقاهوش. غالباً اتكتب غلط (حروف كبيرة وصغيرة بتفرق) أو نسيت تعرّفه بـ let أو const قبل ما تستخدمه، أو هو خارج النطاق اللي انت فيه.', 'راجع الإملاء وعرّفه فوق: let ' + m[1] + ' = ...']],
  [/Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '([^']+)'\))?/i, m => ['بتحاول تقرا حاجة من قيمة فاضية (' + m[1] + ')', 'الكود شغال على متغير قيمته ' + m[1] + (m[2] ? ' وبتحاول توصل لـ "' + m[2] + '" فيه' : '') + '. يعني الحاجة اللي مستنيها مش موجودة لسه أو اسمها غلط.', 'اطبع المتغير بـ console.log قبل السطر ده، وتأكد إنه object أو array. ممكن تستخدم ?. زي: obj?.name']],
  [/(\S+) is not a function/i, m => ['"' + m[1] + '" مش دالة', 'بتنادي على "' + m[1] + '" كأنها دالة بس هي نوع تاني (رقم، نص، أو undefined) أو اسمها مكتوب غلط.', 'راجع اسم الدالة وإنك مش مسميها نفس اسم متغير. جرّب console.log(typeof ' + m[1].replace(/\(.*/, '') + ')']],
  [/Assignment to constant variable/i, () => ['بتغيّر قيمة const', 'المتغير اتعرّف بـ const يعني ثابت ومينفعش تديله قيمة جديدة.', 'لو هتغيّره استخدم let بدل const. (القوائم والـ objects ينفع تغيّر جواها بس مش تستبدلها)']],
  [/Unexpected end of input|missing \) after argument list|Unexpected token '?\}'?/i, () => ['قوس أو أقواس ناقصة أو زيادة', 'غالباً فيه قوس ( أو { أو [ اتفتح ومتقفلش، أو اتقفل زيادة.', 'عدّ الأقواس واتأكد كل فتحة ليها قفلة. المحررات بتساعد بتلوين الأقواس.']],
  [/Unexpected token|Invalid or unexpected token|Unexpected identifier|Unexpected string/i, () => ['حرف أو كلمة في مكان غلط (SyntaxError)', 'الكود مش مكتوب بالشكل اللي اللغة بتفهمه: ممكن فاصلة أو علامة = ناقصة، أو علامة تنصيص مش اتقفلت، أو كلمة في غير مكانها.', 'بُص على السطر المذكور والسطر اللي قبله. دوّر على فاصلة ناقصة أو علامات تنصيص مش متساوية.']],
  [/Maximum call stack size exceeded/i, () => ['دالة بتنادي نفسها من غير نهاية', 'الدالة بتعمل recursion ومفيش شرط بيوقفها.', 'ضيف شرط وقف (base case) في أول الدالة بيرجّع قيمة من غير ما ينادي نفسه.']],
  [/(\S+) is not iterable/i, m => ['القيمة دي مينفعش تتلف عليها', 'حاولت تعمل for...of أو spread على حاجة مش قائمة (ممكن undefined أو رقم أو object).', 'اتأكد إن "' + m[1] + '" مصفوفة أو نص.']],
  [/Identifier '(\w+)' has already been declared/i, m => ['الاسم "' + m[1] + '" اتعرّف مرتين', 'عرّفت نفس المتغير بـ let أو const أكتر من مرة في نفس المكان.', 'امسح التعريف التاني أو غيّر الاسم.']],
  [/IndentationError/i, () => ['مسافات بادئة غلط (بايثون)', 'بايثون بتعتمد على المسافات في بداية السطر. السطر اللي جوه if أو for أو def لازم يكون مزاح لجوه بنفس العدد.', 'استخدم 4 مسافات ثابتة ومتخلطش بين Tab ومسافات.']],
  [/NameError: name '(\w+)' is not defined/i, m => ['الاسم "' + m[1] + '" مش معرّف (بايثون)', 'استخدمت متغير أو دالة قبل ما تعرّفها أو كتبتها غلط.', 'اتأكد من الإملاء (حروف كبيرة وصغيرة) وإنك عرّفته فوق.']],
  [/SyntaxError: (?:invalid syntax|expected ':')|expected ':'/i, () => ['خطأ في صياغة الكود (بايثون)', 'ممكن ناسي النقطتين : في آخر سطر if أو for أو def أو while، أو قوس مش مقفول.', 'راجع آخر السطر اللي قبل السطر المذكور.']],
  [/IndexError: list index out of range/i, () => ['بتطلب عنصر مش موجود في القائمة', 'الرقم اللي استخدمته أكبر من عدد العناصر. العد بيبدأ من 0.', 'اتأكد من len(القائمة) وإن آخر رقم مسموح هو len - 1.']],
  [/KeyError: ?'?([^'\n]+)'?/i, m => ['المفتاح "' + m[1] + '" مش موجود في الـ dictionary', 'بتدوّر على مفتاح مفيش.', 'استخدم d.get("' + m[1] + '") عشان ترجّع None بدل الخطأ، أو اتأكد من الإملاء.']],
  [/ModuleNotFoundError: No module named '([^']+)'/i, m => ['المكتبة "' + m[1] + '" مش متسطبة', 'بايثون ملقتش المكتبة دي على الجهاز.', 'نزّلها بـ pip install ' + m[1] + ' أو اتأكد من اسمها.']],
  [/ZeroDivisionError|Division by zero/i, () => ['قسمة على صفر', 'مينفعش تقسم على 0.', 'اتأكد إن المقسوم عليه مش صفر قبل القسمة بـ if.']],
  [/ValueError: invalid literal for int\(\)/i, () => ['مينفعش تحوّل النص ده لرقم', 'النص فيه حروف أو مسافات أو فاضي.', 'اتأكد إن اللي جاي من input رقم فعلاً قبل int()، أو استخدم try/except.']],
  [/TypeError: unsupported operand type|can only concatenate str/i, () => ['بتجمع أنواع مختلفة', 'مثلاً نص مع رقم.', 'حوّل النوع الأول: str(5) أو int("5")، أو استخدم f"{x}".']],
  [/AttributeError: .*'(\w+)'/i, m => ['الشيء ده معندوش "' + m[1] + '"', 'بتنادي خاصية أو دالة مش موجودة على النوع ده.', 'اتأكد من نوع المتغير بـ type(x) واسم الخاصية.']],
  [/no such table|no such column|syntax error.*near/i, () => ['مشكلة في SQL', 'اسم جدول أو عمود غلط، أو جملة SQL ناقصة جزء.', 'راجع أسماء الجداول والأعمدة والترتيب: SELECT ... FROM ... WHERE ...']],
  [/CORS|blocked by CORS/i, () => ['المتصفح منع الطلب (CORS)', 'الموقع اللي بتكلمه مش مسموح لموقعك يطلب منه من المتصفح.', 'استخدم API بيسمح بـ CORS أو سيرفر وسيط.']],
  [/404|Not Found/i, () => ['الصفحة أو الملف مش موجود (404)', 'الرابط أو اسم الملف غلط.', 'راجع المسار وحروفه الكبيرة والصغيرة.']],
];
function explain(txt) {
  for (const [re, f] of ERRS) { const m = txt.match(re); if (m) { const [t, why, fix] = f(m); return { t, why, fix }; } }
  return null;
}
let errTxt = '';
function viewErr() {
  const r = errTxt.trim() ? explain(errTxt) : null;
  page(hero('افهم الخطأ', 'الصق رسالة الخطأ', true),
    `<div class="card"><label>رسالة الخطأ</label><textarea id="et" class="ed sm" dir="ltr" placeholder="TypeError: Cannot read properties of undefined (reading 'name')">${esc(errTxt)}</textarea><button class="btn block" data-c="explainBtn">اشرحلي</button></div>
    ${errTxt.trim() ? (r ? `<div class="card good"><h3>${esc(r.t)}</h3><p>${esc(r.why)}</p><div class="pt"><b>الحل:</b> ${esc(r.fix)}</div></div>` : `<div class="card"><h3>مش متأكد من الخطأ ده</h3><p class="muted">أنا بشرح الأخطاء الشائعة في جافاسكريبت وبايثون وSQL. جرّب تقرا آخر سطر في الرسالة، وفيه غالباً اسم الخطأ ورقم السطر. ابحث عن النص ده في جوجل بين علامتي تنصيص.</p></div>`) : ''}`, '');
}

/* ---------- الملخصات ---------- */
const SHEETS = {
  'جافاسكريبت': [['متغير', 'let age = 20;\nconst name = "Remoon";', 'let بيتغير و const ثابت'], ['دالة', 'function add(a, b) {\n  return a + b;\n}\nconst sq = x => x * x;', 'الدالة بتاخد مدخلات وترجّع ناتج'], ['شرط', 'if (age >= 18) { ... }\nelse if (...) { ... }\nelse { ... }', 'نفّذ حسب الشرط'], ['لوب', 'for (let i = 0; i < 5; i++) {}\nfor (const x of arr) {}\nwhile (cond) {}', 'كرر الكود'], ['مصفوفة', 'const a = [1, 2, 3];\na.push(4);\na.map(x => x * 2);\na.filter(x => x > 1);\na.reduce((s, x) => s + x, 0);', 'قائمة عناصر'], ['Object', 'const u = { name: "Ali", age: 20 };\nu.name;\nObject.keys(u);', 'مفاتيح وقيم'], ['نصوص', '"abc".toUpperCase();\n"a,b".split(",");\n`مرحبا ${name}`;', 'تعامل مع النص'], ['Async', 'const r = await fetch(url);\nconst data = await r.json();', 'طلبات الإنترنت']],
  'بايثون': [['طباعة وإدخال', 'name = input("اسمك؟")\nprint("أهلاً", name)', ''], ['قائمة', 'a = [1, 2, 3]\na.append(4)\nlen(a)\na[0]', 'العد بيبدأ من 0'], ['Dictionary', 'd = {"name": "Ali"}\nd["age"] = 20\nd.get("x")', 'مفتاح وقيمة'], ['لوب', 'for i in range(5):\n    print(i)\nfor x in a:\n    print(x)', 'المسافات مهمة'], ['شرط', 'if x > 5:\n    print("كبير")\nelif x == 5:\n    print("خمسة")\nelse:\n    print("صغير")', ''], ['دالة', 'def add(a, b):\n    return a + b', ''], ['ملفات', 'with open("f.txt") as f:\n    text = f.read()', ''], ['List comprehension', '[x * 2 for x in a if x > 1]', 'اختصار للوب']],
  'HTML و CSS': [['هيكل الصفحة', '<!doctype html>\n<html lang="ar" dir="rtl">\n<head><title>موقعي</title></head>\n<body>...</body>\n</html>', ''], ['عناصر أساسية', '<h1>عنوان</h1>\n<p>فقرة</p>\n<a href="x.html">رابط</a>\n<img src="a.png" alt="وصف">', ''], ['قوائم', '<ul><li>واحد</li></ul>\n<ol><li>أول</li></ol>', ''], ['Selectors', 'p { color: navy; }\n.card { padding: 10px; }\n#main { margin: 0; }', ''], ['Flexbox', '.row {\n  display: flex;\n  gap: 10px;\n  justify-content: space-between;\n  align-items: center;\n}', 'ترتيب العناصر في صف'], ['Grid', '.g {\n  display: grid;\n  grid-template-columns: 1fr 1fr;\n  gap: 12px;\n}', 'شبكة'], ['موبايل', '@media (max-width: 600px) {\n  .card { width: 100%; }\n}', 'تصميم متجاوب']],
  'SQL': [['اختيار', 'SELECT name, age\nFROM students\nWHERE age > 18\nORDER BY age DESC;', ''], ['إضافة', "INSERT INTO students (name, age)\nVALUES ('Ali', 20);", ''], ['تعديل وحذف', "UPDATE students SET age = 21 WHERE name = 'Ali';\nDELETE FROM students WHERE id = 3;", 'لا تنسى WHERE'], ['تجميع', 'SELECT city, COUNT(*)\nFROM students\nGROUP BY city;', ''], ['ربط جداول', 'SELECT s.name, c.title\nFROM students s\nJOIN courses c ON c.id = s.course_id;', '']],
  'Git': [['ابدأ', 'git init\ngit add .\ngit commit -m "أول نسخة"', ''], ['فروع', 'git branch feature\ngit switch feature\ngit merge feature', ''], ['رفع', 'git remote add origin URL\ngit push -u origin main', ''], ['سحب', 'git pull\ngit status\ngit log --oneline', '']],
};
let sh = { lang: 'جافاسكريبت', q: '' };
function viewSheet() {
  const q = sh.q.trim().toLowerCase();
  const items = SHEETS[sh.lang].filter(([t, c, d]) => !q || (t + c + d).toLowerCase().includes(q));
  page(hero('ملخصات برمجة', '', true),
    `<div class="tabs">${Object.keys(SHEETS).map(l => `<button class="${sh.lang === l ? 'on' : ''}" data-c="shl" data-v="${l}">${l}</button>`).join('')}</div>
    <input type="text" id="shq" placeholder="دوّر..." value="${esc(sh.q)}">
    ${items.map(([t, c, d]) => `<div class="card"><h3>${t}</h3><pre class="cb" dir="ltr">${esc(c)}</pre>${d ? `<p class="muted">${d}</p>` : ''}<button class="btn alt sm" data-c="cp" data-v="${esc(c)}">انسخ</button></div>`).join('') || '<div class="empty">مفيش نتيجة</div>'}`, '');
  const i = document.getElementById('shq'); i.addEventListener('input', () => { sh.q = i.value; const p = i.selectionStart; viewSheet(); const n = document.getElementById('shq'); n.focus(); n.setSelectionRange(p, p); });
}

/* ---------- الأحداث والتوجيه ---------- */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-c]'); if (!el) return;
  const c = el.dataset.c, v = el.dataset.v, id = el.dataset.id;
  if (c === 'lang') { pg.lang = v; lset('lang', v); viewPlay(); }
  else if (c === 'run') doRun();
  else if (c === 'reset') { document.getElementById('ed').value = ''; lset('code.' + pg.lang, ''); }
  else if (c === 'snip') { const ed = document.getElementById('ed'); ed.value = SNIPS[pg.lang][+el.dataset.i][1]; lset('code.' + pg.lang, ed.value); if (pg.lang === 'html') doRun(); }
  else if (c === 'check') doCheck(id);
  else if (c === 'hint') { const x = EX.find(q => q.id === id); toast(x.hint); }
  else if (c === 'explain') { errTxt = v; }
  else if (c === 'explainBtn') { errTxt = document.getElementById('et').value; mark(); viewErr(); }
  else if (c === 'shl') { sh.lang = v; viewSheet(); }
  else if (c === 'cp') { navigator.clipboard && navigator.clipboard.writeText(v).then(() => toast('اتنسخ')); }
});
R.routes.code = p => {
  switch (p[1]) {
    case 'play': return viewPlay();
    case 'ex': return viewEx(p[2]);
    case 'err': return viewErr();
    case 'sheet': return viewSheet();
    default: return viewCode();
  }
};
})();
