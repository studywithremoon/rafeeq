/* محرك التلخيص والتحليل — شغال كله على جهازك، من غير إنترنت ومن غير أي خدمة خارجية */
(function (root) {
  'use strict';

  const AR_STOP = new Set(`في من على الى إلى عن مع هذا هذه ذلك تلك هو هي هم هن انا أنا نحن انت أنت كان كانت يكون تكون ان أن إن إنه انه انها إنها التي الذي الذين اللي ده دي دول كل بعض او أو ثم لكن لا لم لن قد ما ماذا لماذا كيف حيث اذا إذا اي أي عند عندما بين بعد قبل خلال حتى منذ هناك هنا ايضا أيضا فقط جدا كما لقد وقد وهو وهي وان وأن بأن لأن لان به بها بهم له لها لهم منه منها فيه فيها عليه عليها اليه اليها ضد غير سوى مثل بل ليس ليست يمكن يجب هل كذلك أيضا أيضاً بينما حين بينما والتي والذي وهذه وذلك فإن وإن وقد وكان`.split(/\s+/));
  const EN_STOP = new Set(`the a an and or but if of to in on at by for with from as is are was were be been being this that these those it its they them their we our you your he she his her i not no do does did can could should would will may might must have has had than then so such which who whom what when where why how also into over under about between after before during per each any all some more most other both same very just only own too via etc`.split(/\s+/));

  /* ---- تطبيع عربي: نشيل التشكيل والتطويل ونوحّد الحروف للمقارنة بس ---- */
  const strip = s => String(s || '').replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '');
  const norm = s => strip(s).toLowerCase()
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[ؤئ]/g, 'ء').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  const stem = w => {
    let n = norm(w);
    n = n.replace(/^(وال|بال|كال|فال|لل|ال)(?=.{3,})/, '');
    if (n.length > 4 && /^و/.test(n)) n = n.slice(1);
    if (n.length > 5 && /(ها|هم|هن|كم|نا)$/.test(n)) n = n.slice(0, -2);
    return n;
  };
  const isStop = w => { const n = norm(w); return AR_STOP.has(w) || AR_STOP.has(n) || EN_STOP.has(n) || n.length < 3; };

  const WORD = /[\p{L}\p{N}_]+/gu;
  const AR_CH = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const DIGIT = /[0-9\u0660-\u0669\u06F0-\u06F9]/;
  const words = s => (strip(s).match(WORD) || []);
  const isArabic = s => (String(s).match(/[\u0600-\u06FF]/g) || []).length > (String(s).match(/[A-Za-z]/g) || []).length;
  const contentWords = s => words(s).filter(w => !isStop(w));

  /* ---- تقسيم جمل ---- */
  function splitSentences(block) {
    const t = String(block).replace(/\r/g, '').replace(/[ \t]+/g, ' ');
    const out = [];
    t.split(/\n+/).forEach(line => {
      line = line.trim(); if (!line) return;
      // نقطة/استفهام/تعجب في آخر الجملة، مع مراعاة الاختصارات والأرقام العشرية
      line.split(/(?<=[.!?؟۔…])\s+(?=[^\s])/).forEach(p => {
        p = p.trim();
        if (p.length > 3) out.push(p);
      });
    });
    return out;
  }
  const sentences = text => splitSentences(text);

  /* ---- عناوين وأقسام ---- */
  const HEAD_HINT = /^(?:الفصل|الباب|الوحدة|الدرس|المقدمة|مقدمة|الخاتمة|الخلاصة|الملخص|ملخص|أولا|أولاً|اولا|ثانيا|ثانياً|ثالثا|ثالثاً|رابعا|رابعاً|خامسا|خامساً|سادسا|سابعا|ثامنا|تاسعا|عاشرا|ملاحظة|تعريف|قاعدة|قواعد|شروط|خطوات|أنواع|انواع|أعراض|اعراض|أسباب|اسباب|علاج|تشخيص|تمرين|تمارين|أسئلة|اسئلة|المراجع|المصادر|Chapter|Section|Unit|Lesson|Introduction|Summary|Conclusion|Definition|Types|Causes|Symptoms|Treatment|Diagnosis)(?=[\s:：\-–]|$)/i;

  function isHeading(line, nextLine) {
    const t = String(line || '').trim();
    if (!t || t.length > 80) return false;
    if (/[.!?؟]$/.test(t) && !/[:：]$/.test(t)) return false;
    const w = words(t).length;
    if (!w || w > 14) return false;
    if (HEAD_HINT.test(t)) return true;
    if (/^[\(\[]?(?:[0-9\u0660-\u0669]{1,2}|[IVXLC]{1,5})[\.\)\-–:]\s*\S/.test(t)) return true;
    if (/[:：]$/.test(t) && w <= 8) return true;
    if (w <= 6 && nextLine && words(nextLine).length >= 10) return true;
    return false;
  }

  /**
   * يقطّع النص لأقسام: كل قسم عنوان + جمله.
   * القسم الأول عنوانه "بداية النص" لو مفيش عنوان قبل أول كلام.
   */
  function sections(text) {
    const rawLines = String(text).replace(/\r/g, '').split(/\n+/);
    const lines = rawLines.slice();
    const out = [];
    let docTitle = '';
    // أول سطر قصير وبعده عنوان مباشرة = عنوان المذكرة نفسها
    const firstIdx = lines.findIndex(l => l.trim());
    if (firstIdx >= 0) {
      const first = lines[firstIdx].trim();
      const second = (lines.slice(firstIdx + 1).find(l => l.trim()) || '').trim();
      if (words(first).length <= 10 && first.length <= 70 && !/[.!?؟]$/.test(first) && isHeading(second, '')) {
        docTitle = first.replace(/[:：]\s*$/, '');
        lines.splice(firstIdx, 1);
      }
    }
    let cur = { title: 'بداية النص', lines: [] };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const next = (lines.slice(i + 1).find(l => l.trim()) || '').trim();
      if (isHeading(line, next)) {
        if (cur.lines.length) out.push(cur);
        else if (!docTitle && !out.length) docTitle = line.replace(/[:：]\s*$/, '');
        cur = { title: line.replace(/[:：]\s*$/, ''), lines: [] };
      } else {
        cur.lines.push(line);
      }
    }
    if (cur.lines.length) out.push(cur);
    const secs = out.map((s, i) => {
      const sents = splitSentences(s.lines.join('\n'));
      return { title: s.title, index: i, sentences: sents };
    }).filter(s => s.sentences.length);
    secs.docTitle = docTitle;
    // لو النص كله اتقسم لعناوين بس ومفيش جمل، نرجّع قسم واحد
    if (!secs.length) { const one = [{ title: 'النص', index: 0, sentences: splitSentences(text) }]; one.docTitle = docTitle; return one; }
    return secs;
  }

  /* ---- تكرار الكلمات ---- */
  function freq(text) {
    const f = new Map(); const surface = new Map();
    words(text).forEach(w => {
      if (isStop(w)) return;
      const s = stem(w);
      f.set(s, (f.get(s) || 0) + 1);
      if (!surface.has(s)) surface.set(s, new Map());
      const m = surface.get(s); m.set(w, (m.get(w) || 0) + 1);
    });
    return { f, surface };
  }
  const bestSurface = (surface, s) => {
    let b = '', c = 0;
    (surface.get(s) || new Map()).forEach((n, w) => { if (n > c) { b = w; c = n; } });
    return b || s;
  };

  function keywords(text, n = 12) {
    const { f, surface } = freq(text);
    const heads = new Set(sections(text).map(s => s.title).join(' ').split(/\s+/).filter(Boolean).map(stem));
    return [...f.entries()]
      .map(([s, c]) => ({ stem: s, count: c, boost: heads.has(s) ? 1.5 : 1 }))
      .sort((a, b) => (b.count * b.boost) - (a.count * a.boost))
      .slice(0, n)
      .map(x => ({ stem: x.stem, word: bestSurface(surface, x.stem), count: x.count }));
  }

  /* ---- أدوات التقييم ---- */
  const CUE = /(أهم|اهم|يجب|لازم|قاعدة|قواعد|نتيجة|نتيجه|لذلك|لان|لأن|يؤدي|يؤدى|يعتمد|تعريف|يعرف|يقصد|ملاحظة|مثال|خطوات|شروط|مراحل|ينقسم|يتكون|يتكون|يشمل|يعتبر|تعتبر|الفرق|مقارنة|زيادة|نقص|ارتفاع|انخفاض|سبب|أسباب|اعراض|أعراض|علاج|تشخيص|وقاية|importance|important|must|should|therefore|because|results|defined|causes|symptoms|treatment|steps|types|function)/i;
  const DEF_PAT = /(هو|هي|هم|هن|يعني|تعني|يعرف بأنه|تعرف بأنها|يقصد به|يقصد بها|عبارة عن|يسمى|تسمى|is defined as|refers to|means|is a|are a|is an|are an|:)/i;
  const UNIT = /(%|٪|مل|مللي|لتر|كجم|كيلو|جرام|جم|متر|سم|مم|ساعة|دقيقة|ثانية|سنة|شهر|يوم|درجة|مئوية|mmHg|mg|ml|kg|cm|mm)/i;

  function scoreSentence(text, s, ctx) {
    const ws = contentWords(s);
    if (!ws.length) return -1;
    const wc = words(s).length;
    let sc = 0;
    ws.forEach(w => {
      const c = ctx.f.get(stem(w)) || 0;
      sc += (c / ctx.max) * (1 + Math.log(1 + c) * 0.35);
    });
    sc = sc / Math.sqrt(Math.max(4, ws.length));
    if (DIGIT.test(s)) sc += 0.32;                 // جملة فيها أرقام
    if (UNIT.test(s)) sc += 0.12;                  // فيها وحدة قياس
    if (DEF_PAT.test(s) && ws.length >= 3) sc += 0.26; // تعريف
    if (CUE.test(s)) sc += 0.16;                   // كلمة دالة
    const titleHits = ws.filter(w => ctx.titleStems.has(stem(w))).length;
    if (titleHits >= 2) sc += 0.18;
    else if (titleHits === 1) sc += 0.07;
    if (text === s) sc += 0.2;                     // العنوان نفسه لو جملة
    if (wc < 4) sc -= 0.45;
    if (wc > 55) sc -= 0.25;
    if (/\?$/.test(s)) sc -= 0.1;                  // أسئلة مش ملخص
    return sc;
  }

  const jaccard = (a, b) => {
    if (!a.size || !b.size) return 0;
    let inter = 0;
    a.forEach(x => { if (b.has(x)) inter++; });
    return inter / (a.size + b.size - inter);
  };

  /**
   * تلخيص استخلاصي بيغطي كل قسم.
   * بيرجّع { points, info } — info فيه تغطية الأقسام عشان الواجهة تقول للمستخدم
   * لو الملخص غطى جزء من المستند بس.
   */
  function summarizeDetailed(text, count) {
    const secs = sections(text);
    const allSents = [];
    secs.forEach(sec => sec.sentences.forEach((s, i) => {
      allSents.push({ s, sec: sec.index, pos: allSents.length, first: i === 0, secTitle: sec.title });
    }));

    if (!allSents.length) return { points: [], info: { total: 0, selected: 0, sections: [], dropped: [], partial: false } };
    if (allSents.length <= 3) {
      return {
        points: allSents.map(x => x.s),
        info: { total: allSents.length, selected: allSents.length, sections: secs.map(s => ({ title: s.title, total: s.sentences.length, used: s.sentences.length })), dropped: [], partial: false }
      };
    }

    const { f } = freq(text);
    const max = Math.max(1, ...f.values());
    const titleStems = new Set(contentWords(secs.map(s => s.title).join(' ') + ' ' + (secs.docTitle || '')).map(stem));
    const ctx = { f, max, titleStems };

    // تقييم كل جملة
    const scored = allSents.map((x, i) => ({
      ...x,
      i,
      score: scoreSentence(text, x.s, ctx),
      terms: new Set(contentWords(x.s).map(stem))
    })).filter(x => x.score >= 0);

    // ميزانية الجمل
    const k = Math.max(2, Math.min(allSents.length, count || Math.max(4, Math.min(14, Math.round(allSents.length * 0.22)))));

    // توزيع الميزانية على الأقسام: كل قسم له جملة واحدة على الأقل لو الميزانية تسمح
    const bySec = new Map();
    scored.forEach(x => { if (!bySec.has(x.sec)) bySec.set(x.sec, []); bySec.get(x.sec).push(x); });
    const activeSecs = [...bySec.keys()].sort((a, b) => a - b);
    const quota = new Map();
    activeSecs.forEach(sec => quota.set(sec, 0));

    let remaining = k;
    if (k >= activeSecs.length) {
      activeSecs.forEach(sec => { quota.set(sec, 1); remaining--; });
    }
    // الباقي بنسبة حجم كل قسم
    while (remaining > 0) {
      let best = null, bestVal = -1;
      activeSecs.forEach(sec => {
        const pool = bySec.get(sec);
        const used = quota.get(sec);
        if (used >= pool.length) return;
        const val = pool.length / (used + 1);
        if (val > bestVal) { bestVal = val; best = sec; }
      });
      if (best === null) break;
      quota.set(best, quota.get(best) + 1);
      remaining--;
    }

    // اختيار الجمل داخل كل قسم مع منع التكرار (MMR)
    const picked = [];
    const pickedTerms = [];
    activeSecs.forEach(sec => {
      const pool = bySec.get(sec).slice().sort((a, b) => b.score - a.score);
      const want = quota.get(sec);
      let used = 0;
      for (const cand of pool) {
        if (used >= want) break;
        const sim = Math.max(0, ...pickedTerms.map(t => jaccard(cand.terms, t)));
        if (sim > 0.62) continue; // جملة شبه مكررة
        const adjusted = cand.score - sim * 0.8;
        if (adjusted <= 0) continue;
        picked.push(cand); pickedTerms.push(cand.terms); used++;
      }
    });

    picked.sort((a, b) => a.i - b.i);
    const points = picked.map(x => x.s);

    const secInfo = secs.map(s => {
      const total = s.sentences.length;
      const used = picked.filter(p => p.sec === s.index).length;
      return { title: s.title, total, used };
    });
    const dropped = secInfo.filter(x => x.total > 0 && x.used === 0).map(x => x.title);
    const droppedSents = scored.filter(x => !picked.includes(x)).length;

    return {
      points,
      info: {
        total: allSents.length,
        selected: points.length,
        sections: secInfo,
        sectionsTotal: secInfo.filter(x => x.total > 0).length,
        sectionsUsed: secInfo.filter(x => x.total > 0 && x.used > 0).length,
        dropped,
        leftOut: droppedSents,
        partial: dropped.length > 0 || points.length < allSents.length
      }
    };
  }

  function summarize(text, count) { return summarizeDetailed(text, count).points; }

  /* ---- تعريفات ---- */
  function definitions(text) {
    const out = []; const seen = new Set();
    const add = (term, def) => {
      term = String(term).replace(/^[\-•*\d.)\s]+/, '').replace(/[«»"“”:]/g, '').trim();
      def = String(def).trim();
      if (!term || words(term).length > 5 || words(def).length < 3) return;
      if (isStop(term) && words(term).length === 1) return;
      const k = norm(term); if (seen.has(k)) return;
      seen.add(k); out.push({ term, def });
    };
    splitSentences(text).forEach(s => {
      let m;
      if ((m = s.match(/^(?:تعريف|مفهوم)\s+(.{2,40}?)\s*[:：]\s*(.{10,})$/))) return add(m[1], m[2]);
      if ((m = s.match(/^(.{2,45}?)\s+(?:هو|هي|هم|يعتبر|تعتبر|يعرف بأنه|تعرف بأنها|يقصد به|يقصد بها|تعني|يعني|عبارة عن|معناه|معناها)\s+(.{12,})$/))) return add(m[1], m[2]);
      if ((m = s.match(/^(.{2,40}?)\s+(?:is|are|refers to|means|is defined as|can be defined as)\s+(.{12,})$/i))) return add(m[1], m[2]);
      if ((m = s.match(/^(.{2,35}?)\s*[:：]\s+(.{12,})$/))) return add(m[1], m[2]);
    });
    return out;
  }

  /* ---- أسئلة وكروت ---- */
  const rnd = n => Math.floor(Math.random() * n);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const freqOf = (kws, st) => (kws.find(k => k.stem === st) || { count: 0 }).count;

  function tokensOf(s) {
    const re = new RegExp(WORD.source, 'gu'); const toks = []; let m;
    while ((m = re.exec(s))) toks.push({ w: m[0], i: m.index });
    return toks;
  }

  function questions(text, n = 10) {
    const kws = keywords(text, 40);
    if (kws.length < 4) return [];
    const kwStems = new Set(kws.map(k => k.stem));
    const sents = splitSentences(text).filter(s => { const l = words(s).length; return l >= 6 && l <= 45; });
    const qs = [];
    for (const s of shuffle(sents)) {
      if (qs.length >= n) break;
      const cands = tokensOf(s).filter(t => kwStems.has(stem(t.w)) && !isStop(t.w));
      if (!cands.length) continue;
      cands.sort((a, b) => freqOf(kws, stem(b.w)) - freqOf(kws, stem(a.w)));
      const t = cands[0]; const ans = t.w; const ar = /^ال/.test(ans);
      let dis = shuffle(kws.filter(k => k.stem !== stem(ans)).map(k => k.word)).filter(w => !s.includes(w));
      const same = dis.filter(w => /^ال/.test(w) === ar);
      dis = (same.length >= 3 ? same : dis).slice(0, 3);
      if (dis.length < 3) continue;
      if (qs.length % 3 === 2) {
        const truth = Math.random() < 0.5;
        const shown = truth ? s : s.slice(0, t.i) + dis[0] + s.slice(t.i + t.w.length);
        qs.push({ type: 'tf', q: shown, a: truth, why: s });
      } else {
        qs.push({ type: 'mcq', q: s.slice(0, t.i) + '＿＿＿＿' + s.slice(t.i + t.w.length), options: shuffle([ans, ...dis]), a: ans, why: s });
      }
    }
    return qs;
  }

  function cards(text, max = 30) {
    const defs = definitions(text).slice(0, max).map(d => ({ front: d.term, back: d.def, kind: 'def' }));
    if (defs.length >= max) return defs;
    const kwStems = new Set(keywords(text, 40).map(k => k.stem));
    const extra = [];
    summarize(text, Math.min(20, max)).forEach(s => {
      if (extra.length + defs.length >= max || words(s).length > 40) return;
      const c = tokensOf(s).filter(t => kwStems.has(stem(t.w)) && !isStop(t.w));
      if (!c.length) return;
      const t = c[0];
      extra.push({ front: s.slice(0, t.i) + '＿＿＿＿' + s.slice(t.i + t.w.length), back: t.w, kind: 'cloze' });
    });
    return defs.concat(extra).slice(0, max);
  }

  /* ---- نص مختصر للتلخيص السريع في الواجهة ---- */
  function coverageText(info) {
    if (!info || !info.total) return '';
    const parts = [];
    if (info.sectionsTotal > 1) parts.push(`بيغطي ${info.sectionsUsed} من ${info.sectionsTotal} أقسام`);
    parts.push(`${info.selected} جملة من ${info.total}`);
    return parts.join(' · ');
  }

  const api = {
    sentences, splitSentences, sections, keywords, summarize, summarizeDetailed, coverageText,
    definitions, questions, cards, isArabic, shuffle, norm, stem, words, contentWords, isStop
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.NLP = api;
})(typeof window !== 'undefined' ? window : globalThis);
/* قراءة الملفات في رفيق: PDF بنص حقيقي، و OCR بس للصفحات اللي مفيهاش نص.
   كله على الجهاز — مفيش أي طلب شبكة برّه الموقع. */
(function () {
  'use strict';

  const BASE = new URL('./', location.href).href;
  const MAX_PAGES = 60;
  const loaded = {};

  const loadScript = src => new Promise((resolve, reject) => {
    if (loaded[src]) return loaded[src].then(resolve, reject);
    loaded[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => rej(new Error('مش قادرين نحمّل ' + src));
      document.head.appendChild(s);
    });
    loaded[src].then(resolve, reject);
  });

  async function getPdfjs() {
    if (!window.pdfjsLib) await loadScript(BASE + 'pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = BASE + 'pdf.worker.min.js';
    return window.pdfjsLib;
  }

  let workerPromise = null;
  function getOcr(onProgress) {
    if (workerPromise) return workerPromise;
    workerPromise = (async () => {
      await loadScript(BASE + 'tess.min.js');
      return window.Tesseract.createWorker(['ara', 'eng'], 1, {
        workerPath: BASE + 'tess-worker.min.js',
        corePath: BASE + 'tess-core.wasm.js',
        langPath: BASE,
        gzip: true,
        logger: m => { if (m.status === 'recognizing text' && onProgress) onProgress(m.progress); }
      });
    })();
    return workerPromise;
  }

  /* ---------- تجميع النص من طبقة نص PDF ---------- */
  const AR = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  const AR_G = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
  const RTL_STRONG = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  const countAr = s => (String(s).match(AR_G) || []).length;

  const isRTLText = s => {
    const ar = countAr(s);
    const la = (String(s).match(/[A-Za-z]/g) || []).length;
    return ar > 0 && ar >= (ar + la) * 0.3;
  };

  // نجمع عناصر الصفحة في سطور أفقية
  function groupLines(items) {
    const its = (items || []).filter(it => it && typeof it.str === 'string' && it.str.length && it.transform);
    const norm = its.map(it => {
      const h = Math.abs(it.transform[3]) || it.height || 10;
      return {
        str: it.str,
        x: it.transform[4],
        y: it.transform[5],
        w: typeof it.width === 'number' ? it.width : 0,
        h,
        dir: it.dir || (RTL_STRONG.test(it.str) ? 'rtl' : 'ltr')
      };
    }).sort((a, b) => (b.y - a.y) || (a.x - b.x));

    const lines = [];
    for (const it of norm) {
      const last = lines[lines.length - 1];
      const tol = Math.max(1.6, it.h * 0.3);
      if (last && Math.abs(last.y - it.y) <= tol) {
        last.items.push(it);
        last.size = Math.max(last.size, it.h);
      } else {
        lines.push({ y: it.y, size: it.h, items: [it] });
      }
    }
    lines.forEach(l => l.items.sort((a, b) => a.x - b.x));
    return lines;
  }

  const NO_SPACE_BEFORE = /^[.,;:!?%)\]}>»\u2019\u201d،؛؟٪…]/;
  const NO_SPACE_AFTER = /[(\[{<«\u2018\u201c]$/;

  function lineText(items) {
    if (!items.length) return '';
    const its = items.slice().sort((a, b) => a.x - b.x);
    const size = its.reduce((m, it) => Math.max(m, it.h || 0), 0) || 10;
    const spaceGap = Math.max(0.9, size * 0.18);
    const AR_END = /[\u0600-\u06FF]$/, AR_START = /^[\u0600-\u06FF]/;
    const rtl = isRTLText(its.map(it => it.str).join(''));
    const seq = rtl ? its.slice().reverse() : its;
    const runs = [];
    let prevX = null, prevW = 0, pending = false;
    for (const it of seq) {
      const s = it.str;
      if (!s) continue;
      if (!s.trim()) { pending = true; prevX = it.x; prevW = it.w || 0; continue; }
      let gap = 0;
      if (prevX !== null) gap = rtl ? (prevX - (it.x + (it.w || 0))) : (it.x - (prevX + prevW));
      const last = runs.length ? runs[runs.length - 1] : null;
      const thresh = (last && !pending && AR_END.test(last.parts[last.parts.length - 1]) && AR_START.test(s)) ? Math.max(spaceGap, size * 0.45) : spaceGap;
      const space = pending || (prevX !== null && gap > thresh);
      if (prevX !== null && !space && last) last.parts.push(s);
      else runs.push({ parts: [s], space });
      pending = false;
      prevX = it.x;
      prevW = it.w || 0;
    }
    if (!runs.length) return '';
    // علامة ترقيم جاية قبل كلمة لاتينية في سطر عربي: مكانها آخر الكلمة
    const ARX = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
    for (let i = 0; i < runs.length - 1; i++) {
      const r = runs[i];
      if (r.dead || !/^[.,;:!?]+$/.test(r.parts.join(''))) continue;
      let j = i + 1;
      if (ARX.test(runs[j].parts.join(''))) continue;
      while (j + 1 < runs.length && !ARX.test(runs[j + 1].parts.join(''))) j++;
      runs[j].parts.push(r.parts.join(''));
      r.dead = true;
    }
    for (const r of runs) {
      if (r.parts.length > 1 && !/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(r.parts.join(''))) r.parts.reverse();
      r.s = r.parts.join('');
    }
    const live = runs.filter(r => !r.dead);
    runs.length = 0; runs.push(...live);
    let out = runs[0].s;
    for (let i = 1; i < runs.length; i++) out += (runs[i].space ? ' ' : '') + runs[i].s;
    out = out.replace(/(^|\s)\.([A-Za-z][A-Za-z0-9\-]*)/g, '$1$2.');
    out = out.replace(/\)([^()]{1,60})\(/g, '($1)');
    out = out.replace(/\.\(([^()]{1,60})\)/g, ' ($1).');
    out = out.replace(/(^|[^0-9\u0660-\u0669])%([0-9\u0660-\u0669][0-9\u0660-\u0669.,]*)/g, '$1$2%');
    out = out.replace(/([A-Za-z][A-Za-z\-]*) ?\(\s*\) ?([A-Za-z][A-Za-z\-]*)/g, '($2 $1)');
    out = out.replace(/(^|\s)\.([0-9\u0660-\u0669][0-9\u0660-\u0669.,]*)/g, '$1$2.');
    return out.replace(/[ \t]{2,}/g, ' ').trim();
  }

  function reconstruct(items) {
    const lines = groupLines(items)
      .map(l => ({ text: lineText(l.items), y: l.y, size: l.size }))
      .filter(l => l.text.length);

    // وصل الكلمات المقطوعة بشرطة في آخر السطر
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const cur = lines[i];
      const nxt = lines[i + 1];
      if (nxt && /[A-Za-z\u0600-\u06FF][-\u2010]$/.test(cur.text) && /^[A-Za-z\u0600-\u06FF]/.test(nxt.text)) {
        // Anti-B / CD-4: الشرطة جزء من الاسم فنسيبها. كلمة مقطوعة عادية: نشيلها.
        const head = nxt.text.split(/[^A-Za-z0-9]+/)[0];
        const keep = head.length >= 1 && head.length <= 3;
        out.push({ text: (keep ? cur.text : cur.text.slice(0, -1)) + nxt.text, y: cur.y, size: cur.size });
        i++;
      } else {
        out.push({ text: cur.text, y: cur.y, size: cur.size });
      }
    }
    return mergeWrapped(out).join('\n');
  }

  const HEAD_START = /^(?:الفصل|الباب|الوحدة|الدرس|المقدمة|مقدمة|الخاتمة|الخلاصة|الملخص|ملخص|المراجع|المصادر|Chapter|Section|Unit|Lesson)\b/i;
  const looksHeading = l => {
    const w = (l.match(/[^\s]+/g) || []).length;
    return (w <= 7 && l.length <= 60) || HEAD_START.test(l);
  };
  const startsNewLine = t => /^[:：،.\u2022\-*\u2013\u2014]|^[\(\[]?(?:[0-9\u0660-\u0669]{1,2})[.)\-]/.test(t);

  // السطر اللي مش مكمّل جملته بيكمّل في السطر اللي بعده (لو مفيش فاصل كبير بينهم)
  function mergeWrapped(lines) {
    const out = [];
    for (const ln of lines) {
      const prev = out[out.length - 1];
      let merge = false;
      if (prev) {
        const gap = prev.y - ln.y;
        const lh = Math.max(prev.size || 10, ln.size || 10);
        merge = !/[.!?\u061F\u06D4\u2026:]$/.test(prev.text)
          && !looksHeading(prev.text)
          && !startsNewLine(ln.text)
          && gap > -lh * 0.5;
      }
      if (merge) out[out.length - 1] = { text: prev.text + ' ' + ln.text, y: prev.y, size: prev.size };
      else out.push({ text: ln.text, y: ln.y, size: ln.size });
    }
    return out.map(l => l.text);
  }

  /* ---------- هل النص ده كلام حقيقي ولا رموز بايظة؟ ---------- */
  function assess(raw) {
    const text = String(raw || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    const chars = [...text.replace(/\s/g, '')];
    if (chars.length < 12) return { ok: false, reason: 'empty', chars: chars.length };
    let letters = 0, punct = 0, bad = 0, pua = 0, repl = 0;
    const seen = new Map();
    for (const ch of chars) {
      const cp = ch.codePointAt(0);
      seen.set(ch, (seen.get(ch) || 0) + 1);
      if (cp === 0xFFFD) { repl++; bad++; continue; }
      if ((cp >= 0xE000 && cp <= 0xF8FF) || cp >= 0xF0000) { pua++; bad++; continue; }
      if (cp < 0x20) { bad++; continue; }
      if (/[\p{L}\p{N}]/u.test(ch)) { letters++; continue; }
      if (/[.,;:!?%()\[\]\-–—\/'"«»،؛؟…+=*&@#_~^<>|٠-٩0-9]/.test(ch)) { punct++; continue; }
      bad++;
    }
    const n = chars.length;
    const letterRatio = letters / n;
    const badRatio = bad / n;
    const topShare = Math.max(...seen.values()) / n;
    const arabic = countAr(text);
    const latin = (text.match(/[A-Za-z]/g) || []).length;
    const digits = (text.match(/[0-9\u0660-\u0669\u06F0-\u06F9]/g) || []).length;
    const hasWords = (text.match(/[\p{L}]{2,}/gu) || []).length >= 2;
    let ok = true, reason = '';
    if (pua + repl > Math.max(2, n * 0.02)) { ok = false; reason = 'cmap'; }
    else if (badRatio > 0.28) { ok = false; reason = 'symbols'; }
    else if (letterRatio < 0.42) { ok = false; reason = 'symbols'; }
    else if (!hasWords) { ok = false; reason = 'words'; }
    else if (topShare > 0.45 && n > 40) { ok = false; reason = 'repeat'; }
    return { ok, reason, chars: n, letters, arabic, latin, digits, letterRatio: +letterRatio.toFixed(2), badRatio: +badRatio.toFixed(2), hasWords };
  }

  function clean(text) {
    return String(text || '')
      .replace(/\u00ad/g, '')
      .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .normalize('NFKC')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/ل\s+ا(?=[\s\u060C.:!؟…]|$)/g, 'لا')
      .replace(/\u0627([\u0627\u0623\u0625\u0622])\u0644/g, (m, g) => 'ا' + 'ل' + g)
      .replace(/^[:：]\s*(?=(?:الفصل|الباب|الوحدة|الدرس)\s)/gm, '')
      .trim();
  }

  /* ---------- OCR لصفحة ---------- */
  async function renderPage(page, scale) {
    const viewport = page.getViewport({ scale: scale || 2 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas;
  }

  function isBlankCanvas(canvas) {
    try {
      const w = 48, h = 48;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.drawImage(canvas, 0, 0, w, h);
      const d = g.getImageData(0, 0, w, h).data;
      let ink = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] < 235 || d[i + 1] < 235 || d[i + 2] < 235) ink++;
      }
      return ink / (w * h) < 0.004;
    } catch (e) { return false; }
  }

  async function ocrCanvas(canvas, onProgress) {
    const worker = await getOcr(onProgress);
    const res = await worker.recognize(canvas);
    return (res && res.data && res.data.text) || '';
  }

  async function ocrImage(file, onProgress) {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('الصورة مش بتفتح'));
      el.src = URL.createObjectURL(file);
    });
    const max = 2400;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return ocrCanvas(canvas, onProgress);
  }

  /* ---------- قراءة PDF ---------- */
  async function readPdf(file, opts = {}) {
    const onProgress = opts.onProgress || (() => {});
    const pdfjs = await getPdfjs();
    const data = await file.arrayBuffer();
    const doc = await pdfjs.getDocument({ data }).promise;
    const total = Math.min(doc.numPages, MAX_PAGES);
    const pages = [];
    const unreadable = [];
    let ocrPages = 0;

    for (let p = 1; p <= total; p++) {
      onProgress(`بنقرا صفحة ${p} من ${total}`, (p - 1) / total);
      const page = await doc.getPage(p);
      let text = '';
      let q = { ok: false };
      try {
        const content = await page.getTextContent();
        text = reconstruct(content.items);
        q = assess(text);
      } catch (e) { q = { ok: false, reason: 'read' }; }

      if (!q.ok) {
        // مفيش طبقة نص مقروءة (سكانر أو خط من غير خريطة حروف) → نقراها بالصورة
        try {
          onProgress(`صفحة ${p} من ${total}: بنقراها بالصورة`, (p - 0.5) / total);
          const canvas = await renderPage(page, 2);
          if (isBlankCanvas(canvas)) { pages.push(''); continue; }
          const ocr = clean(await ocrCanvas(canvas, pr => {
            onProgress(`صفحة ${p} من ${total}: بنقرا بالصورة ${Math.round((pr || 0) * 100)}%`, (p - 0.5 + (pr || 0) * 0.5) / total);
          }));
          const q2 = assess(ocr);
          if (q2.ok) { text = ocr; ocrPages++; }
          else { unreadable.push(p); text = ''; }
        } catch (e) {
          unreadable.push(p);
          text = '';
        }
      } else {
        text = clean(text);
      }
      pages.push(text);
    }

    const joined = pages.filter(Boolean).join('\n\n');
    return {
      text: joined,
      meta: {
        pages: doc.numPages,
        readPages: total,
        truncated: doc.numPages > total,
        ocrPages,
        unreadable,
        chars: joined.length,
        source: 'pdf'
      }
    };
  }

  async function readImage(file, opts = {}) {
    const onProgress = opts.onProgress || (() => {});
    onProgress('بنقرا الصورة...', 0.2);
    const text = clean(await ocrImage(file, pr => onProgress(`بنقرا الصورة ${Math.round((pr || 0) * 100)}%`, 0.2 + (pr || 0) * 0.8)));
    const q = assess(text);
    if (!q.ok || text.length < 10) {
      return { text: '', meta: { source: 'image', unreadable: [1], ocrPages: 1, chars: 0, pages: 1, readPages: 1, truncated: false } };
    }
    return { text, meta: { source: 'image', ocrPages: 1, unreadable: [], chars: text.length, pages: 1, readPages: 1, truncated: false } };
  }

  /* ---------- Word و PowerPoint (فك zip + XML على الجهاز) ---------- */
  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('المتصفح ده مش بيفك ضغط الملفات');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  async function unzip(file) {
    const buf = await file.arrayBuffer();
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('الملف مش صالح');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const entries = {};
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const nlen = dv.getUint16(off + 28, true), elen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true);
      const csize = dv.getUint32(off + 20, true), lho = dv.getUint32(off + 42, true);
      const name = new TextDecoder().decode(u8.subarray(off + 46, off + 46 + nlen));
      const lmethod = dv.getUint16(lho + 8, true);
      const lnlen = dv.getUint16(lho + 26, true), lelen = dv.getUint16(lho + 28, true);
      entries[name] = { method: lmethod, start: lho + 30 + lnlen + lelen, csize };
      off += 46 + nlen + elen + clen;
    }
    return { u8, entries };
  }
  async function zipText(zip, name) {
    const e = zip.entries[name]; if (!e) return '';
    const raw = zip.u8.subarray(e.start, e.start + e.csize);
    const bytes = e.method === 0 ? raw : await inflateRaw(raw);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function xmlToText(xml) {
    return String(xml || '')
      .replace(/<w:p[ >]/g, '\n<w:p ').replace(/<a:p[ >]/g, '\n<a:p ').replace(/<a:br\s*\/>/g, '\n')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
      .replace(/[ \t]{2,}/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();
  }
  async function readOffice(file, opts = {}) {
    const onProgress = opts.onProgress || (() => {});
    onProgress('بنفتح الملف...', 0.35);
    const zip = await unzip(file);
    const names = Object.keys(zip.entries);
    const isDoc = /\.docx$/i.test(file.name || '') || names.includes('word/document.xml');
    let text = '';
    if (isDoc) {
      text = xmlToText(await zipText(zip, 'word/document.xml'));
    } else {
      const slides = names.filter(n => /^ppt\/slides\/slide\d+\.xml$/.test(n))
        .sort((a, b) => (+a.match(/(\d+)/)[1]) - (+b.match(/(\d+)/)[1]));
      const parts = [];
      for (const n of slides) {
        const t = xmlToText(await zipText(zip, n));
        if (t) parts.push(`شريحة ${parts.length + 1}\n${t}`);
      }
      text = parts.join('\n\n');
    }
    const q = assess(text);
    return { text, meta: { source: isDoc ? 'docx' : 'pptx', pages: 0, readPages: 0, truncated: false, ocrPages: 0, unreadable: q.ok && text.length > 40 ? [] : [1], chars: text.length } };
  }

  async function readFile(file, opts = {}) {
    const name = (file.name || '').toLowerCase();
    const isPdf = file.type === 'application/pdf' || /\.pdf$/.test(name);
    if (isPdf) return readPdf(file, opts);
    if (/\.(docx|pptx)$/.test(name)) return readOffice(file, opts);
    return readImage(file, opts);
  }

  window.RafeeqImport = { readFile, readPdf, readImage, reconstruct, assess, clean, MAX_PAGES };
})();
/* رفيق — تطبيق مذاكرة مجاني. إعداد Remoon Esam. كل البيانات على جهازك بس. */
(() => {
  'use strict';
  const $app = document.getElementById('app');
  const KEY = 'rafeeq.v1';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const DAY = 864e5;
  const ar = n => Number(n || 0).toLocaleString('ar-EG');
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

  /* ---------- الحالة ---------- */
  let db = load();
  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.materials)) {
        d.materials.forEach(m => { m.cards = Array.isArray(m.cards) ? m.cards : []; if (!m.sumLen) m.sumLen = 'med'; });
        d.days = Array.isArray(d.days) ? d.days : [];
        return d;
      }
    } catch (e) {}
    return { materials: [], plan: null, days: [], v: 2 };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { toast('المساحة على الجهاز مليانة، اعمل نسخة احتياطية وامسح حاجات قديمة'); }
  }
  function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms || 8); } catch (e) {} }
  function toast(t) {
    const el = document.getElementById('toast'); if (!el) return;
    el.textContent = t; el.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600);
  }
  function mark() { const t = today(); if (!db.days.includes(t)) { db.days.push(t); save(); } }
  function streak() {
    let n = 0, t = today(); const s = new Set(db.days);
    if (!s.has(t)) t -= DAY;
    while (s.has(t)) { n++; t -= DAY; }
    return n;
  }
  const mat = id => db.materials.find(m => m.id === id);

  /* ---------- أيقونات ---------- */
  const P = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    home: '<path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    lib: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M9 7h6"/>',
    game: '<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M8 10v5M5.5 12.5h5"/><circle cx="15.5" cy="11.5" r=".8"/><circle cx="18" cy="14" r=".8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sum: '<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    term: '<circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/>',
    cards: '<rect x="3" y="6" width="14" height="14" rx="3"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>',
    plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    sheet: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    party: '<path d="M4 20l5-13 8 8z"/><path d="M14 4v2M19 9h2M18 4l-1 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 16h10v5H7z"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 16V4M8 8l4-4 4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    download: '<path d="M12 4v11M8 11l4 4 4-4"/><path d="M5 20h14"/>',
    chev: '<path d="M15 5l-7 7 7 7"/>'
  };
  const ic = (n, sz = 24) => `<svg class="svg" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

  const SUP = (window.RAFEEQ_CONFIG && window.RAFEEQ_CONFIG.support) || {};
  const hasSupport = () => !!SUP.number;
  const supportCard = () => '';

  /* ---------- التخطيط ---------- */
  const TABS = [['', 'home', 'الرئيسية'], ['lib', 'lib', 'مكتبتي'], ['reviews', 'heart', 'الآراء'], ['games', 'game', 'ألعاب'], ['me', 'user', 'حسابي']];
  const nav = cur => `<nav class="nav" aria-label="التنقل">${TABS.map(([r, i, t]) => `<a href="#/${r}" class="${cur === r ? 'on' : ''}"><i>${ic(i, 22)}</i><span>${t}</span></a>`).join('')}</nav>`;
  const hero = (title, sub, back) => `<header class="hero"><div class="wrap"><div class="row">${back ? `<button class="back" data-a="back" aria-label="رجوع">${ic('chev', 20)}</button>` : `<div class="logo" aria-hidden="true">ر</div>`}<div class="htx"><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div></div></div></header>`;
  const page = (h, body, cur) => { $app.innerHTML = h + `<main class="wrap">${body}</main>` + nav(cur); window.scrollTo(0, 0); };

  const TOOLS = [
    ['summary', 'sum', 'لخّص لي', 'ملخص مرتب من مادتك', 't2'],
    ['terms', 'term', 'مصطلحات وتعريفات', 'الكلمات المهمة ومعناها', 't1'],
    ['cards', 'cards', 'كروت المراجعة', 'بتتكرر على حسب حفظك', 't4'],
    ['quiz', 'quiz', 'اختبر نفسك', 'أسئلة من المادة نفسها', 't3'],
    ['plan', 'plan', 'خطة المذاكرة', 'جدول يومي لحد الامتحان', 't6'],
    ['sheet', 'sheet', 'ورقة مراجعة', 'صفحة واحدة تتطبع', 't5']
  ];

  const empty = (icon, title, hint, cta) => `<div class="empty"><div class="big">${ic(icon, 40)}</div><b>${esc(title)}</b>${hint ? `<p>${esc(hint)}</p>` : ''}${cta || ''}</div>`;

  /* ---------- الرئيسية ---------- */
  function viewHome() {
    const n = db.materials.length;
    const due = db.materials.reduce((a, m) => a + dueCards(m).length, 0);
    const st = streak();
    page(hero('رفيق', 'ذاكر بذكاء، وكله على جهازك'),
      `<div class="quick">
        <div class="qhead"><b>ذاكرلي بسرعة</b><small>الصق أي كلام وهنطلعلك الملخص والكروت والأسئلة</small></div>
        <textarea id="qtext" placeholder="الصق درسك هنا..."></textarea>
        <button class="btn block" style="margin-top:10px" data-a="quick">يلا نذاكر</button>
      </div>
      <div class="stats">
        <div class="stat"><b>${ar(n)}</b><small>مادة</small></div>
        <div class="stat"><b>${ar(db.materials.reduce((a, m) => a + m.cards.length, 0))}</b><small>كارت</small></div>
        <div class="stat ${st ? 'hot' : ''}"><b>${ar(st)}</b><small>يوم متتالي</small></div>
      </div>
      <div class="vchip" data-rv-visits hidden></div>
      <a class="rvpromo" href="#/reviews"><span class="pico">💬</span><span class="ptx"><b>رأيك في الموقع</b><small>إيه اللي عجبك وإيه اللي محتاج تعديل</small></span><span class="pavg" id="rvPromoAvg"></span></a>
      ${due ? `<div class="card due"><div class="duetx"><b>${ar(due)} كارت مستني مراجعتك النهاردة</b><small>خد ٥ دقايق وراجعهم</small></div><button class="btn sm" data-go="#/review">راجع</button></div>` : ''}
      <h2 class="sec">أدواتك</h2>
      <div class="grid">${TOOLS.map(([k, icn, t, d, c]) => `<a class="tile ${c}" href="#/tool/${k}"><span class="ic">${ic(icn, 22)}</span><span class="tt"><b>${t}</b><small>${d}</small></span></a>`).join('')}</div>
      <a class="tile t3" href="#/rec" style="margin-top:12px"><span class="ic">${ic('mic', 22)}</span><span class="tt"><b>مسجّل المحاضرات</b><small>سجّل أو حوّل ملف صوت وحمّله</small></span></a>
      <div class="sechead"><h2 class="sec">مواديك</h2>${n > 3 ? `<a class="link" href="#/lib">كل المواد</a>` : ''}</div>
      ${n ? db.materials.slice().reverse().slice(0, 3).map(itemM).join('') : empty('book', 'لسه مفيش مواد', 'ضيف أول مادة وابدأ تلخص وتذاكر', `<button class="btn" data-go="#/add">+ ضيف مادة</button>`)}
      <button class="btn block ghost" data-go="#/add">+ ضيف مادة جديدة</button>
      ${supportCard()}
      <div class="credit">إعداد ✨ Remoon Esam ✨</div>`, '');
  }

  function itemM(m) {
    const meta = [ar(m.text.length) + ' حرف', ar(m.cards.length) + ' كارت'];
    if (m.meta && m.meta.pages) meta.push(ar(m.meta.pages) + ' صفحة');
    return `<a class="item" href="#/m/${m.id}"><span class="ic">${ic('book', 20)}</span><span class="tx"><b>${esc(m.title)}</b><small>${meta.join(' · ')}</small></span><span class="chev">${ic('chev', 18)}</span></a>`;
  }

  function viewLib(q, sort) {
    q = q || ''; sort = sort || 'new';
    let list = db.materials.slice();
    if (q.trim()) {
      const t = q.trim().toLowerCase();
      list = list.filter(m => (m.title + ' ' + m.text.slice(0, 2000)).toLowerCase().includes(t));
    }
    list = sort === 'name' ? list.sort((a, b) => a.title.localeCompare(b.title, 'ar')) : list.sort((a, b) => (b.created || 0) - (a.created || 0));
    const body = db.materials.length
      ? `<div class="searchbar"><span class="sic">${ic('search', 18)}</span><input id="libq" type="search" value="${esc(q)}" placeholder="دوّر في موادك..." aria-label="بحث في المكتبة"><button class="chipbtn ${sort === 'name' ? 'on' : ''}" data-a="sortLib">${sort === 'name' ? 'أبجدي' : 'الأحدث'}</button></div>
        ${list.length ? list.map(itemM).join('') : empty('search', 'مفيش نتايج', 'جرّب كلمة تانية')}
        <button class="btn block ghost" data-go="#/add">+ ضيف مادة جديدة</button>`
      : empty('lib', 'مكتبتك فاضية', 'ضيف مادتك الأولى — نص أو PDF أو صورة', `<button class="btn" data-go="#/add">+ ضيف مادة</button>`);
    page(hero('مكتبتي', `${ar(db.materials.length)} مادة على جهازك`), body, 'lib');
  }
  /* ---------- إضافة مادة ---------- */
  let impState = null; // {busy, text, meta, msg, pct}
  function viewAdd(prefill) {
    const st = impState;
    page(hero('مادة جديدة', 'الصق أو اكتب أو ارفع ملف', true),
      `<div class="card form">
        <label for="mt">اسم المادة</label>
        <input type="text" id="mt" placeholder="مثلاً: أحياء — فصائل الدم" value="">
        <label for="mx">المحتوى</label>
        <textarea class="in" id="mx" placeholder="الصق الدرس هنا...">${esc(prefill || (st && st.text) || '')}</textarea>
        <div class="drop">
          <label class="filerow"><span class="ic">${ic('sheet', 20)}</span><span class="tx"><b>ملف نصي</b><small>txt أو md</small></span><input type="file" id="mf" accept=".txt,.md,text/plain" hidden></label>
          <label class="filerow"><span class="ic">${ic('book', 20)}</span><span class="tx"><b>PDF أو صورة أو Word</b><small>بنقرا الكلام من الملف</small></span><input type="file" id="mf2" accept="application/pdf,image/*,.docx,.pptx" hidden></label>
          <label class="filerow"><span class="ic">${ic('spark', 20)}</span><span class="tx"><b>صوّر صفحة</b><small>بالكاميرا</small></span><input type="file" id="mf3" accept="image/*" capture="environment" hidden></label>
        </div>
        <div id="impst" aria-live="polite">${st && st.msg ? `<div class="note ${st.error ? 'bad' : ''}">${esc(st.msg)}</div>` : ''}</div>
        <p class="muted small">الملفات بتفضل على جهازك ومبتتبعتش لأي مكان. قراءة الصور بتحتاج طباعة واضحة، وراجع النص بعد القراءة.</p>
        <button class="btn block" data-a="saveMat">احفظ وابدأ</button>
      </div>`, 'lib');

    const f = document.getElementById('mf');
    f && f.addEventListener('change', () => {
      const file = f.files[0]; if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        document.getElementById('mx').value = r.result;
        const t = document.getElementById('mt');
        if (!t.value) t.value = file.name.replace(/\.[^.]+$/, '');
        impState = { text: r.result, meta: { source: 'text', chars: String(r.result).length } };
      };
      r.readAsText(file);
    });

    ['mf2', 'mf3'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', () => { const file = el.files[0]; if (file) importFile(file); });
    });
  }

  function setImp(html) { const el = document.getElementById('impst'); if (el) el.innerHTML = html; }

  async function importFile(file) {
    if (!window.RafeeqImport) { toast('أداة القراءة لسه بتحمّل، جرّب تاني'); return; }
    const t0 = Date.now();
    setImp(`<div class="note"><div class="rowline"><span>بنفتح الملف...</span><span class="pct" id="imppct">0%</span></div><div class="prog"><i id="impbar" style="width:0%"></i></div></div>`);
    try {
      const res = await window.RafeeqImport.readFile(file, {
        onProgress: (msg, pct) => {
          setImp(`<div class="note"><div class="rowline"><span>${esc(msg)}</span><span class="pct">${Math.round((pct || 0) * 100)}%</span></div><div class="prog"><i style="width:${Math.round((pct || 0) * 100)}%"></i></div></div>`);
        }
      });
      const meta = res.meta || {};
      const text = (res.text || '').trim();
      if (!text || text.length < 10) {
        impState = { error: true, msg: meta.source === 'image'
          ? 'مقدرناش نقرا كلام واضح من الصورة. جرّب صورة أوضح وفي ضوء كويس.'
          : 'الملف ده مفيهوش نص مقروء. لو الصفحات صور، جرّب ترفعها كصور.' };
        setImp(`<div class="note bad">${esc(impState.msg)}</div>`);
        return;
      }
      const mx = document.getElementById('mx'); if (mx) mx.value = (mx.value ? mx.value + '\n\n' : '') + text;
      const mt = document.getElementById('mt');
      if (mt && !mt.value) mt.value = (file.name || '').replace(/\.[^.]+$/, '');
      impState = { text: mx ? mx.value : text, meta };

      const bits = [];
      if (meta.pages) bits.push(`${ar(meta.readPages || meta.pages)} صفحة`);
      if (meta.ocrPages) bits.push(`${ar(meta.ocrPages)} صفحة اتقرت بالصورة`);
      bits.push(`${ar(text.length)} حرف`);
      let warn = '';
      if (meta.unreadable && meta.unreadable.length) warn += `<div class="warn">صفحات مقدرناش نقراها: ${meta.unreadable.slice(0, 8).map(p => ar(p)).join('، ')}${meta.unreadable.length > 8 ? ' وغيرها' : ''}. النص اللي فوق ناقصها.</div>`;
      if (meta.truncated) warn += `<div class="warn">الملف ${ar(meta.pages)} صفحة، وأقصى حد عندنا ${ar(window.RafeeqImport.MAX_PAGES)} صفحة، فقرينا أول ${ar(meta.readPages)} صفحة بس.</div>`;
      if (meta.ocrPages) warn += `<div class="warn">${ar(meta.ocrPages)} صفحة اتقرت بالصورة لأن خطها مش بيسمح بقراءة النص. الحروف الإنجليزية والأرقام في الصفحات دي ممكن تطلع غلط، فراجعها.</div>`;
      setImp(`<div class="note ok"><div class="rowline"><span>تمام، النص اتقرا</span><span class="pct">${Math.round((Date.now() - t0) / 1000)}s</span></div><div class="muted small">${bits.join(' · ')}</div>${warn}<div class="muted small" style="margin-top:6px">راجعه وصحّح أي غلطة قبل ما تحفظ.</div></div>`);
      mark();
    } catch (e) {
      impState = { error: true, msg: 'حصلت مشكلة: ' + (e && e.message ? e.message : e) };
      setImp(`<div class="note bad">${esc(impState.msg)}</div>`);
    }
  }

  function newMaterial(title, text, meta) {
    text = String(text).trim();
    const cards = NLP.cards(text, 40).map(c => ({ id: uid(), ...c, box: 0, due: 0 }));
    const m = { id: uid(), title: title || text.slice(0, 30), text, created: Date.now(), cards, sumLen: 'med', meta: meta || null };
    db.materials.push(m); save(); return m;
  }

  /* ---------- المادة ---------- */
  const MTABS = [['summary', 'الملخص'], ['terms', 'المصطلحات'], ['cards', 'الكروت'], ['quiz', 'اختبار'], ['ask', 'اسأل المادة'], ['exam', 'امتحان'], ['map', 'خريطة ذهنية'], ['sheet', 'ورقة مراجعة'], ['text', 'النص']];
  let quiz = null, fc = null;

  const SUM_LEN = { short: 'قصير', med: 'متوسط', long: 'مفصل' };
  function sumCount(m) {
    const n = NLP.sentences(m.text).length;
    const f = m.sumLen === 'short' ? 0.12 : m.sumLen === 'long' ? 0.42 : 0.22;
    return Math.max(m.sumLen === 'short' ? 3 : 5, Math.min(40, Math.round(n * f)));
  }

  function coverageNote(m, info) {
    if (!info || !info.total) return '';
    const bits = [];
    if (info.sectionsTotal > 1) bits.push(`${ar(info.sectionsUsed)} من ${ar(info.sectionsTotal)} أقسام`);
    bits.push(`${ar(info.selected)} ${info.selected >= 3 && info.selected <= 10 ? 'جمل' : 'جملة'} من ${ar(info.total)}`);
    let extra = '';
    if (info.dropped && info.dropped.length) {
      extra = `<div class="warn">أقسام ملهاش جمل في الملخص: ${info.dropped.slice(0, 4).map(t => esc(t)).join('، ')}${info.dropped.length > 4 ? ' وغيرها' : ''}. جرّب «مفصل» أو افتح النص.</div>`;
    }
    let metaWarn = '';
    if (m.meta && m.meta.ocrPages) {
      metaWarn += `<div class="warn">${ar(m.meta.ocrPages)} صفحة من الملف ده اتقرت بالصورة (خطها مش بيسمح بقراءة النص)، فممكن أرقام أو حروف إنجليزية تكون غلط. راجعها من تبويب «النص».</div>`;
    }
    if (m.meta && m.meta.unreadable && m.meta.unreadable.length) {
      metaWarn = `<div class="warn">الملخص مبني على النص المقروء بس، وفيه ${ar(m.meta.unreadable.length)} صفحة مقدرناش نقراها.</div>`;
    } else if (m.meta && m.meta.truncated) {
      metaWarn = `<div class="warn">الملخص بيغطي أول ${ar(m.meta.readPages)} صفحة من ${ar(m.meta.pages)}.</div>`;
    }
    return `<div class="coverage"><span class="dot"></span><span>الملخص ده ${bits.join(' · ')}</span></div>${extra}${metaWarn}`;
  }

  function summaryText(m) {
    const d = NLP.summarizeDetailed(m.text, sumCount(m));
    return `📘 ${m.title}\n\n` + d.points.map(p => '• ' + p).join('\n') + `\n\n— من تطبيق رفيق: https://studywithremoon.github.io/rafeeq/`;
  }

  const tabsHtml = (id, tab) => `<div class="tabs" role="tablist">${MTABS.map(([k, t]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-go="#/m/${id}/${k}">${t}</button>`).join('')}</div>`;
  function viewMat(id, tab) {
    const m = mat(id); if (!m) return go('#/lib');
    tab = tab || 'summary';
    if (tab === 'ask') return askPage(m, id);
    if (tab === 'exam') return examPage(m, id);
    if (tab === 'map') return mapPage(m, id);
    const tabs = tabsHtml(id, tab);
    let body = '';

    if (tab === 'summary') {
      const d = NLP.summarizeDetailed(m.text, sumCount(m));
      const pts = d.points;
      body = `<div class="card">
          <div class="cardhead"><h3>الملخص</h3><div class="seg" role="group" aria-label="طول الملخص">${Object.keys(SUM_LEN).map(k => `<button class="${m.sumLen === k ? 'on' : ''}" data-a="sumLen" data-v="${k}">${SUM_LEN[k]}</button>`).join('')}</div></div>
          ${pts.length ? pts.map(p => `<div class="pt">${esc(p)}</div>`).join('') : '<p class="muted">النص قصير أوي، ضيف كلام أكتر.</p>'}
          ${coverageNote(m, d.info)}
          <div class="actions">
            <button class="btn alt sm" data-a="print">${ic('print', 16)} اطبع</button>
            <button class="btn alt sm" data-a="copySum">${ic('copy', 16)} انسخ</button>
            <button class="btn alt sm" data-a="dlSum">${ic('download', 16)} نزّل</button>
            <button class="btn alt sm" data-a="share">${ic('share', 16)} شارك</button>
            <button class="btn alt sm" data-a="docSum">${ic('download', 16)} Word</button>
            <button class="btn alt sm" data-a="speak" data-kind="sum">${ic('spark', 16)} اسمع</button>
          </div>
        </div>
        <div class="card"><h3>أهم الكلمات</h3><div class="chips">${NLP.keywords(m.text, 12).map(k => `<span class="chip">${esc(k.word)}</span>`).join('') || '<span class="muted">—</span>'}</div></div>`;
    } else if (tab === 'terms') {
      const d = NLP.definitions(m.text);
      body = `<div class="card"><h3>المصطلحات والتعريفات <span class="count">${ar(d.length)}</span></h3>${d.length ? d.map(x => `<div class="term"><b>${esc(x.term)}</b><span>${esc(x.def)}</span></div>`).join('') : '<p class="muted">مالقيناش تعريفات واضحة. الجمل اللي بتبدأ بـ «X هو...» أو «X: ...» بتبان أحسن.</p>'}</div>`;
    } else if (tab === 'cards') {
      body = viewCardsTab(m);
    } else if (tab === 'quiz') {
      body = viewQuiz(m);
    } else if (tab === 'sheet') {
      const d = NLP.definitions(m.text);
      const sum = NLP.summarizeDetailed(m.text, Math.max(4, Math.min(10, Math.round(NLP.sentences(m.text).length * 0.18))));
      body = `<div class="card sheet">
          <div class="sheethead"><h3>${esc(m.title)}</h3><small>ورقة مراجعة · رفيق</small></div>
          <b class="lbl">الخلاصة</b>${sum.points.map(p => `<div class="pt">${esc(p)}</div>`).join('')}
          <b class="lbl">كلمات مفتاحية</b><div class="chips">${NLP.keywords(m.text, 10).map(k => `<span class="chip">${esc(k.word)}</span>`).join('')}</div>
          ${d.length ? `<b class="lbl">تعريفات</b>` + d.slice(0, 8).map(x => `<div class="term"><b>${esc(x.term)}</b><span>${esc(x.def)}</span></div>`).join('') : ''}
          <div class="credit">إعداد ✨ Remoon Esam ✨ · رفيق</div>
        </div>
        <button class="btn block" data-a="print">${ic('print', 16)} اطبع أو احفظ PDF</button>`;
    } else {
      body = `<div class="card"><div class="cardhead"><h3>النص الأصلي</h3><small class="muted">${ar(m.text.length)} حرف</small></div><div class="rawtext">${esc(m.text)}</div></div>
        <button class="btn danger block" data-a="delMat" data-id="${id}">امسح المادة</button>`;
    }
    const wcount = NLP.words(m.text).length;
    const mins = Math.max(1, Math.round(wcount / 180));
    const bits = [];
    if (m.meta && m.meta.pages) bits.push(`${ar(m.meta.pages)} صفحة`);
    bits.push(`${ar(wcount)} كلمة`);
    bits.push(`~${ar(mins)} دقيقة قراءة`);
    if (m.meta && m.meta.ocrPages) bits.push('قراءة بالصورة');
    const sub = bits.join(' · ');
    page(hero(m.title, sub, true), tabs + body, 'lib');
  }

  function dueCards(m) { const now = Date.now(); return m.cards.filter(c => (c.due || 0) <= now); }

  function viewCardsTab(m) {
    const due = dueCards(m);
    return `<div class="card stat-card"><div class="score">${ar(m.cards.length)}</div><div class="muted">كارت · ${ar(due.length)} مستني المراجعة</div>
      <button class="btn block" style="margin-top:14px" data-a="studyCards" data-id="${m.id}" ${m.cards.length ? '' : 'disabled'}>ابدأ المراجعة</button></div>
      <div class="card"><h3>كل الكروت</h3><p class="muted small">كل كارت ليه مستوى من ١ لـ٥. اللي بتغلط فيه بيرجع أسرع، واللي عارفه بيتباعد.</p>${m.cards.map(c => `<div class="term"><b>${esc(String(c.front).slice(0, 60))}</b><span>${esc(c.back)}</span><i class="lvl">${ar((c.box || 0) + 1)}</i></div>`).join('') || '<p class="muted">مفيش كروت لسه.</p>'}</div>`;
  }

  function viewStudy(id) {
    const m = id === 'all' ? { id: 'all', title: 'كل الكروت', cards: db.materials.flatMap(x => x.cards) } : mat(id);
    if (!m) return go('#/lib');
    if (!fc || fc.id !== id) {
      fc = { id, list: (id === 'all' ? m.cards.filter(c => (c.due || 0) <= Date.now()) : (dueCards(m).length ? dueCards(m) : m.cards)).slice(0, 30), i: 0, flip: false, ok: 0 };
    }
    if (!fc.list.length) return page(hero(m.title, 'مراجعة', true), empty('party', 'مفيش كروت مستنية', 'كل حاجة متحفظة، تعال بكرة', `<button class="btn" data-go="#/m/${id === 'all' ? '' : id}">رجوع</button>`), 'lib');
    const body = fc.i >= fc.list.length
      ? `<div class="card center"><div class="big">${ic('party', 52)}</div><h3>خلصت الجلسة</h3><p class="muted">حفظت ${ar(fc.ok)} من ${ar(fc.list.length)}</p><button class="btn block" data-go="#/m/${id === 'all' ? '' : id}">رجوع</button></div>`
      : (() => {
        const c = fc.list[fc.i];
        return `<div class="muted center">${ar(fc.i + 1)} / ${ar(fc.list.length)}</div><div class="prog"><i style="width:${fc.i / fc.list.length * 100}%"></i></div>
        <button class="btn alt sm" data-a="speak" data-kind="card">${ic('spark', 16)} اسمع الكارت</button>
        <div class="flash" data-a="flip"><div class="face ${fc.flip ? 'back' : ''}">${esc(fc.flip ? c.back : c.front)}</div></div>
        ${fc.flip ? `<div class="row2"><button class="btn danger" data-a="rate0">لسه مش حافظه</button><button class="btn" data-a="rate1">حافظه</button></div>` : `<button class="btn alt block" data-a="flip">اقلب الكارت</button>`}`;
      })();
    page(hero(m.title, 'مراجعة', true), body, 'lib');
  }

  function viewQuiz(m) {
    if (!quiz || quiz.id !== m.id) return `<div class="card center"><div class="big">${ic('quiz', 44)}</div><h3>اختبر نفسك</h3><p class="muted">أسئلة بتتعمل من مادتك، وكل مرة مختلفة.</p><button class="btn block" data-a="startQuiz" data-id="${m.id}">ابدأ اختبار ١٠ أسئلة</button></div>`;
    if (!quiz.qs.length) return `<div class="card center"><p>المادة قصيرة أو مش كفاية لأسئلة. ضيف نص أطول.</p></div>`;
    if (quiz.i >= quiz.qs.length) {
      const pct = quiz.ok / quiz.qs.length;
      return `<div class="card center"><div class="score">${ar(quiz.ok)}/${ar(quiz.qs.length)}</div><p>${pct >= .8 ? 'برافو عليك!' : pct >= .5 ? 'كويس، كمّل مراجعة.' : 'محتاج مراجعة تانية، ولا يهمك.'}</p><button class="btn block" data-a="startQuiz" data-id="${m.id}">اختبار جديد</button></div>`;
    }
    const q = quiz.qs[quiz.i];
    const opts = q.type === 'mcq' ? q.options : [true, false];
    return `<div class="muted center">سؤال ${ar(quiz.i + 1)} من ${ar(quiz.qs.length)}</div><div class="prog"><i style="width:${quiz.i / quiz.qs.length * 100}%"></i></div>
      <div class="card"><b class="lbl">${q.type === 'tf' ? 'صح ولا غلط؟' : 'كمّل الجملة'}</b><p class="qtext">${esc(q.q)}</p>
      ${opts.map((o, k) => { let cls = ''; if (quiz.pick !== null) { if (o === q.a) cls = 'ok'; else if (k === quiz.pick) cls = 'bad'; } return `<button class="opt ${cls}" data-a="pick" data-k="${k}" ${quiz.pick !== null ? 'disabled' : ''}>${q.type === 'tf' ? (o ? 'صح' : 'غلط') : esc(o)}</button>`; }).join('')}
      ${quiz.pick !== null ? `<div class="pt">${q.type === 'tf' && !q.a ? 'الجملة الصح: ' : ''}${esc(q.why)}</div><button class="btn block" style="margin-top:10px" data-a="nextQ">${quiz.i + 1 >= quiz.qs.length ? 'شوف النتيجة' : 'السؤال اللي بعده'}</button>` : ''}</div>`;
  }

  function viewTool(name) {
    if (name === 'plan') return go('#/plan');
    if (name === 'games') return go('#/games');
    const t = TOOLS.find(x => x[0] === name); if (!t) return go('#/');
    page(hero(t[2], 'اختار المادة', true), db.materials.length
      ? db.materials.map(m => `<a class="item" href="#/m/${m.id}/${name}"><span class="ic">${ic(t[1], 20)}</span><span class="tx"><b>${esc(m.title)}</b><small>${t[3]}</small></span><span class="chev">${ic('chev', 18)}</span></a>`).join('')
      : empty('book', 'ضيف مادة الأول', 'بعد ما تضيف مادتك هنشتغل عليها', `<button class="btn" data-go="#/add">+ ضيف مادة</button>`), '');
  }

  function viewReview() { fc = null; viewStudy('all'); }
  /* ---------- الخطة ---------- */
  const BOX_DAYS = [0, 1, 3, 7, 14, 30];
  function rate(card, good) {
    card.box = good ? Math.min(5, (card.box || 0) + 1) : 0;
    card.due = good ? today() + BOX_DAYS[card.box] * DAY : Date.now();
  }

  function viewPlan() {
    const p = db.plan;
    if (!db.materials.length) return page(hero('خطة المذاكرة', '', true), empty('plan', 'ضيف مادة الأول', 'بعدها نعمل لك خطة يومية لحد الامتحان', `<button class="btn" data-go="#/add">+ ضيف مادة</button>`), '');
    const tom = new Date(Date.now() + 7 * DAY).toISOString().slice(0, 10);
    const form = `<div class="card form"><h3>${p ? 'عدّل الخطة' : 'اعمل خطتك'}</h3>
      <label>المواد اللي هتذاكرها</label>
      ${db.materials.map(m => `<label class="check"><input type="checkbox" class="pm" value="${m.id}" ${!p || p.ids.includes(m.id) ? 'checked' : ''}> <span>${esc(m.title)}</span></label>`).join('')}
      <label for="pd" style="margin-top:10px">تاريخ الامتحان</label><input type="date" id="pd" value="${p ? p.exam : tom}" min="${new Date().toISOString().slice(0, 10)}">
      <label for="ph">ساعات المذاكرة في اليوم</label><input type="number" id="ph" min="0.5" max="12" step="0.5" value="${p ? p.hours : 2}">
      <button class="btn block" data-a="makePlan">${p ? 'اعمل الخطة من جديد' : 'اعمل الخطة'}</button></div>`;
    let list = '';
    if (p) {
      const done = p.days.reduce((a, d) => a + d.tasks.filter(t => t.done).length, 0);
      const all = p.days.reduce((a, d) => a + d.tasks.length, 0);
      list = `<div class="card"><div class="cardhead"><h3>خطتك</h3><small class="muted">${ar(done)} من ${ar(all)} خلصت</small></div><div class="prog"><i style="width:${all ? done / all * 100 : 0}%"></i></div>
        ${p.days.map((d, di) => `<div class="dayblock"><b>اليوم ${ar(di + 1)}</b> <span class="muted">${new Date(d.date).toLocaleDateString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
        ${d.tasks.map((t, ti) => `<label class="day ${t.done ? 'dn' : ''}"><input type="checkbox" data-a="tick" data-d="${di}" data-t="${ti}" ${t.done ? 'checked' : ''}><span class="t">${esc(t.text)}</span></label>`).join('')}</div>`).join('')}</div>`;
    }
    page(hero('خطة المذاكرة', 'جدول يومي لحد الامتحان', true), list + form, '');
  }

  function buildPlan(ids, exam, hours) {
    const start = today(), end = new Date(exam + 'T00:00:00').getTime();
    let n = Math.max(1, Math.round((end - start) / DAY));
    n = Math.min(n, 60);
    const study = Math.max(1, Math.round(n * (n > 3 ? 0.75 : 0.5)));
    const chunks = [];
    ids.forEach(id => {
      const m = mat(id); if (!m) return;
      const ss = NLP.sentences(m.text);
      const per = Math.max(8, Math.round(hours * 25));
      for (let i = 0; i < ss.length; i += per) chunks.push({ m, from: i + 1, to: Math.min(ss.length, i + per), total: ss.length });
      if (!ss.length) chunks.push({ m, from: 0, to: 0, total: 0 });
    });
    const days = [];
    for (let d = 0; d < n; d++) {
      const tasks = [];
      if (d < study) {
        const a = Math.floor(chunks.length * d / study), b = Math.floor(chunks.length * (d + 1) / study);
        chunks.slice(a, Math.max(b, a)).forEach(c => tasks.push({ text: `ذاكر «${c.m.title}» (الجمل ${c.from}–${c.to} من ${c.total})`, done: false }));
        if (!tasks.length && chunks.length) { const c = chunks[Math.min(chunks.length - 1, a)]; tasks.push({ text: `كمّل مذاكرة «${c.m.title}»`, done: false }); }
        tasks.push({ text: 'راجع كروت اليوم', done: false });
      } else {
        ids.forEach(id => { const m = mat(id); if (m) tasks.push({ text: `اعمل اختبار في «${m.title}»`, done: false }); });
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
      `<div class="card"><h3>لاقي الزوج</h3><p class="muted">وصّل المصطلح بمعناه، الكروت بتتعمل من مادتك.</p>
      ${db.materials.filter(m => m.cards.some(c => c.kind === 'def')).map(m => `<button class="item" style="width:100%;font:inherit" data-a="startMemo" data-id="${m.id}"><span class="ic">${ic('cards', 20)}</span><span class="tx"><b>${esc(m.title)}</b></span><span class="chev">${ic('chev', 18)}</span></button>`).join('') || '<p class="muted">محتاج مادة فيها تعريفات (جمل زي «X هو ...» أو «X: ...»).</p>'}</div>
      <div class="card center"><h3>تايمر التركيز</h3><div class="timer" id="tmv">25:00</div><div class="row2"><button class="btn" data-a="tStart">ابدأ ٢٥ دقيقة</button><button class="btn alt" data-a="tStop">وقّف</button></div><p class="muted">٢٥ دقيقة تركيز وبعدها ٥ راحة.</p></div>`, 'games');
    tick();
  }
  function tick() {
    const el = document.getElementById('tmv'); if (!el) return;
    const s = tm ? Math.max(0, Math.round((tm - Date.now()) / 1000)) : 1500;
    el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    if (tm && s === 0) {
      tm = null; mark(); toast('خلص الوقت! خد راحة ٥ دقايق');
      try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    } else if (tm) setTimeout(tick, 500);
  }
  function viewMemo() {
    if (!memo) return go('#/games');
    page(hero('لاقي الزوج', `محاولات: ${ar(memo.tries)}`, true),
      `<div class="mem">${memo.cards.map((c, i) => `<button class="${c.done ? 'done' : c.up ? 'up' : ''}" data-a="flipM" data-i="${i}">${c.done || c.up ? esc(c.t) : '؟'}</button>`).join('')}</div>
      ${memo.cards.every(c => c.done) ? `<div class="card center" style="margin-top:12px"><h3>كسبت في ${ar(memo.tries)} محاولة</h3><button class="btn block" data-a="startMemo" data-id="${memo.id}">العب تاني</button></div>` : ''}`, 'games');
  }

  /* ---------- الآراء ---------- */
  function viewReviews() {
    page(hero('رأيك في الموقع', 'إيه اللي عجبك وإيه اللي محتاج تعديل'),
      `<div id="rvApp"><div class="rv-skel"></div></div>`, 'reviews');
    try { window.RAFEEQ_REVIEWS.mount(document.getElementById('rvApp')); } catch (e) {}
  }
  function viewAdmin() {
    page(hero('لوحة الآراء', 'موافقة على آراء الزوار قبل النشر'),
      `<div id="rvAdmin"><div class="rv-skel"></div></div>`, '');
    try { window.RAFEEQ_REVIEWS.mountAdmin(document.getElementById('rvAdmin')); } catch (e) {}
  }

  /* ---------- حسابي ---------- */
  function viewMe() {
    const total = db.materials.length, cards = db.materials.reduce((a, m) => a + m.cards.length, 0);
    const st = db.stats || { q: 0, c: 0 };
    const acc = st.q ? Math.round(st.c / st.q * 100) : 0;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    page(hero('حسابي', 'بياناتك عندك انت بس'),
      `<div class="stats"><div class="stat"><b>${ar(streak())}</b><small>يوم متتالي</small></div><div class="stat"><b>${ar(cards)}</b><small>كارت</small></div><div class="stat"><b>${ar(total)}</b><small>مادة</small></div></div>
      <div class="card"><h3>إحصائياتك</h3><div class="stats"><div class="stat"><b>${ar(db.materials.length)}</b><small>مادة</small></div><div class="stat"><b>${ar(cards)}</b><small>كارت</small></div><div class="stat"><b>${ar(acc)}%</b><small>دقة الاختبارات</small></div><div class="stat"><b>${ar(streak())}</b><small>يوم متتالي</small></div></div><p class="muted small">عدد الأسئلة اللي جاوبتها: ${ar(st.q)} · صح ${ar(st.c)}</p></div>
      <div class="card"><div class="cardhead"><h3>الشكل</h3><button class="chipbtn" data-a="theme">${dark ? 'نهاري' : 'ليلي'}</button></div><p class="muted small">بيفضل زي ما اخترته في كل مرة تفتح التطبيق.</p></div>
      <div class="card"><h3>النسخة الاحتياطية</h3><p class="muted">كل حاجة متخزنة على موبايلك. لو هتغير الموبايل أو تمسح المتصفح، خد نسخة الأول.</p><div class="row2"><button class="btn alt" data-a="export">حفظ نسخة</button><button class="btn alt" data-a="import">استرجاع نسخة</button></div><input type="file" id="imp" accept="application/json" hidden></div>
      <div class="card"><h3>عن رفيق</h3><p>تطبيق مذاكرة مجاني للكل. بيلخص ويعمل كروت وأسئلة وخطة، وكله شغال على جهازك من غير حساب ومن غير ما موادك تتبعت لأي مكان.</p><p class="muted small">التلخيص والأسئلة بتتعمل بطرق تحليل نص على الجهاز، فمفيش حاجة بتتبعت لأي مكان، فالنتيجة بتبقى أحسن مع النصوص الواضحة والمرتبة.</p></div>
      ${supportCard()}
      <button class="btn danger block" data-a="wipe">امسح كل البيانات</button>
      <div class="credit">إعداد ✨ Remoon Esam ✨</div>`, 'me');
    const imp = document.getElementById('imp');
    imp && imp.addEventListener('change', () => {
      const f = imp.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const d = JSON.parse(r.result);
          if (!d.materials) throw 0;
          db = d; db.days = db.days || []; save(); toast('اتسترجعت النسخة'); route();
        } catch (e) { toast('الملف ده مش نسخة من رفيق'); }
      };
      r.readAsText(f);
    });
  }

  function viewSupport() {
    if (!hasSupport()) return go('#/');
    const row = (label, v) => v ? `<div class="pay"><div><small>${label}</small><b dir="ltr">${esc(v)}</b></div><button class="btn alt sm" data-a="copyPay" data-v="${esc(v)}">انسخ</button></div>` : '';
    page(hero('رفيق', 'عن التطبيق', true),
      `<div class="card center"><div class="big" style="color:var(--p2)">${ic('heart', 44)}</div><h3>شكراً إنك هنا</h3>
      <p>رفيق مجاني وهيفضل مجاني لكل الطلبة. مفيش إعلانات ومفيش اشتراكات، وكل حاجة شغالة على موبايلك.</p>
      <p>لو حبيت تساهم في إنه يكمل ويتطور، تقدر تبعت أي مبلغ على قدّك. ولو مش عايز، كمّل مذاكرة وانت مبسوط، ومفيش حاجة هتتغير.</p></div>
      <div class="card"><h3>طرق الدعم</h3>${row(SUP.label || 'إنستاباي وأورنج كاش', SUP.number)}<p class="muted small">التحويل بيتم من تطبيق البنك أو المحفظة اللي عندك مباشرة. رفيق مبيستلمش فلوس ومبيحفظش أي بيانات دفع.</p></div>
      <div class="credit">إعداد ✨ Remoon Esam ✨</div>`, 'me');
  }

  /* ---------- الأحداث ---------- */
  let libSort = 'new', libQuery = '', libTimer = 0;

  function go(h) { if (location.hash === h) route(); else location.hash = h; }

  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]');
    if (g) { e.preventDefault(); return go(g.dataset.go); }
    const el = e.target.closest('[data-a]'); if (!el) return;
    const a = el.dataset.a, id = el.dataset.id;
    const h = location.hash.replace(/^#\//, '').split('/');

    if (a === 'back') { if (history.length > 1) history.back(); else go('#/'); }
    else if (a === 'quick') { const t = document.getElementById('qtext').value.trim(); if (t.length < 40) return toast('الصق كلام أطول شوية'); viewAdd(t); }
    else if (a === 'saveMat') {
      const t = document.getElementById('mx').value;
      if (t.trim().length < 40) return toast('النص قصير، ضيف كلام أكتر');
      const meta = impState && impState.meta ? impState.meta : null;
      const m = newMaterial(document.getElementById('mt').value.trim(), t, meta);
      impState = null; mark(); buzz(12); toast('اتحفظت'); go('#/m/' + m.id);
    }
    else if (a === 'sumLen') {
      const m = mat(h[1]); if (!m) return;
      m.sumLen = el.dataset.v; save(); route();
    }
    else if (a === 'print') window.print();
    else if (a === 'dlMap') { const m = mat(h[1]); if (m) dlMap(m, el.dataset.v); }
    else if (a === 'recStart') recStart();
    else if (a === 'recStop') { if (REC.mr && REC.mr.state === 'recording') REC.mr.stop(); }
    else if (a === 'recDl') recDl(el.dataset.v);
    else if (a === 'recSaveOut') { if (REC.out) dlBlob(REC.out.blob, REC.out.name); }
    else if (a === 'recClear') { if (REC.url) URL.revokeObjectURL(REC.url); REC.blob = null; REC.buf = null; REC.url = ''; REC.out = null; REC.busy = ''; recUI(); }
    else if (a === 'copySum') { const m = mat(h[1]); navigator.clipboard && navigator.clipboard.writeText(NLP.summarize(m.text, sumCount(m)).join('\n')).then(() => toast('اتنسخ'), () => toast('مقدرناش ننسخ')); }
    else if (a === 'dlSum') {
      const m = mat(h[1]);
      const b = new Blob([summaryText(m)], { type: 'text/plain;charset=utf-8' });
      const u = document.createElement('a'); u.href = URL.createObjectURL(b); u.download = (m.title || 'ملخص').replace(/[\\/:*?"<>|]/g, '-') + ' - ملخص.txt'; u.click();
      setTimeout(() => URL.revokeObjectURL(u.href), 4000);
      toast('اتنزّل');
    }
    else if (a === 'share') {
      const m = mat(h[1]);
      const text = summaryText(m);
      if (navigator.share) navigator.share({ title: m.title, text }).catch(() => {});
      else { navigator.clipboard && navigator.clipboard.writeText(text); toast('اتنسخ، الصقه في أي مكان'); }
    }
    else if (a === 'delMat') { if (confirm('تمسح المادة دي؟')) { db.materials = db.materials.filter(m => m.id !== id); save(); go('#/lib'); } }
    else if (a === 'studyCards') { fc = null; go('#/study/' + id); }
    else if (a === 'flip') { fc.flip = !fc.flip; route(); }
    else if (a === 'rate0' || a === 'rate1') { const c = fc.list[fc.i]; rate(c, a === 'rate1'); if (a === 'rate1') fc.ok++; fc.i++; fc.flip = false; mark(); save(); route(); }
    else if (a === 'askGo') { const box = document.getElementById('askq'); askState = { id: h[1], q: box ? box.value : '' }; mark(); route(); }
    else if (a === 'speak') { const m = mat(h[1]); speak(el.dataset.kind === 'card' ? (fc && fc.list && fc.list[fc.i] ? (fc.flip ? fc.list[fc.i].back : fc.list[fc.i].front) : '') : (m ? summaryText(m) : '')); }
    else if (a === 'speakStop') { try { speechSynthesis.cancel(); } catch (e) {} toast('اتوقف'); }
    else if (a === 'docSum') { const m = mat(h[1]); if (m) exportWord(m); }
    else if (a === 'examStart') {
      const m = mat(h[1]); if (!m) return;
      const n = Math.max(3, Math.min(30, +(document.getElementById('exn') || {}).value || 10));
      const mins = Math.max(1, Math.min(120, +(document.getElementById('exm') || {}).value || 10));
      const qs = NLP.questions(m.text, n);
      if (!qs.length) return toast('المادة قصيرة، محتاجة نص أطول');
      exam = { id: h[1], qs, i: 0, ok: 0, pick: null, wrong: [], endAt: Date.now() + mins * 60000, mins };
      startExamClock(); mark(); route();
    }
    else if (a === 'examPick') {
      if (!exam || exam.pick !== null) return;
      const q = exam.qs[exam.i]; const opts = q.type === 'mcq' ? q.options : [true, false];
      exam.pick = +el.dataset.k;
      const right = opts[exam.pick] === q.a;
      if (right) exam.ok++; else exam.wrong.push({ q: q.q, a: q.type === 'tf' ? (q.a ? 'صح' : 'غلط') : q.a, why: q.why });
      db.stats = db.stats || { q: 0, c: 0 }; db.stats.q++; if (right) db.stats.c++; save();
      route();
    }
    else if (a === 'examNext') { if (exam) { exam.i++; exam.pick = null; } route(); }
    else if (a === 'startQuiz') { const m = mat(id); quiz = { id, qs: NLP.questions(m.text, 10), i: 0, ok: 0, pick: null }; mark(); route(); }
    else if (a === 'pick') { const q = quiz.qs[quiz.i]; const opts = q.type === 'mcq' ? q.options : [true, false]; quiz.pick = +el.dataset.k; const right = opts[quiz.pick] === q.a; if (right) quiz.ok++; db.stats = db.stats || { q: 0, c: 0 }; db.stats.q++; if (right) db.stats.c++; save(); route(); }
    else if (a === 'nextQ') { quiz.i++; quiz.pick = null; route(); }
    else if (a === 'makePlan') {
      const ids = [...document.querySelectorAll('.pm:checked')].map(x => x.value);
      const exam = document.getElementById('pd').value;
      const hrs = +document.getElementById('ph').value || 2;
      if (!ids.length || !exam) return toast('اختار مادة وتاريخ');
      db.plan = buildPlan(ids, exam, hrs); save(); mark(); route();
    }
    else if (a === 'startMemo') {
      const m = mat(id); const defs = NLP.shuffle(m.cards.filter(c => c.kind === 'def')).slice(0, 6);
      if (defs.length < 3) return toast('محتاج ٣ تعريفات على الأقل');
      const short = s => s.length > 42 ? s.slice(0, 40) + '…' : s;
      memo = { id, tries: 0, sel: [], cards: NLP.shuffle(defs.flatMap((c, k) => [{ k, t: c.front }, { k, t: short(c.back) }])).map(x => ({ ...x, up: false, done: false })) };
      go('#/memo'); route();
    }
    else if (a === 'flipM') {
      const c = memo.cards[+el.dataset.i];
      if (c.up || c.done || memo.sel.length >= 2) return;
      c.up = true; memo.sel.push(+el.dataset.i);
      if (memo.sel.length === 2) {
        memo.tries++;
        const [x, y] = memo.sel.map(i => memo.cards[i]);
        if (x.k === y.k) { x.done = y.done = true; x.up = y.up = false; memo.sel = []; mark(); }
        else setTimeout(() => { x.up = y.up = false; memo.sel = []; route(); }, 900);
      }
      route();
    }
    else if (a === 'tStart') { tm = Date.now() + 25 * 60 * 1000; tick(); }
    else if (a === 'tStop') { tm = null; tick(); }
    else if (a === 'tick') { const d = db.plan.days[+el.dataset.d].tasks[+el.dataset.t]; d.done = el.checked; save(); mark(); route(); }
    else if (a === 'export') {
      const b = new Blob([JSON.stringify(db)], { type: 'application/json' });
      const u = document.createElement('a'); u.href = URL.createObjectURL(b); u.download = 'rafeeq-backup.json'; u.click();
    }
    else if (a === 'copyPay') { navigator.clipboard && navigator.clipboard.writeText(el.dataset.v).then(() => toast('اتنسخ')); }
    else if (a === 'import') document.getElementById('imp').click();
    else if (a === 'theme') {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark';
      const next = dark ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      db.theme = next; save(); route();
    }
    else if (a === 'sortLib') { libSort = libSort === 'new' ? 'name' : 'new'; viewLib(libQuery, libSort); }
    else if (a === 'wipe') { if (confirm('هتمسح كل حاجة من على الجهاز. متأكد؟')) { db = { materials: [], plan: null, days: [], v: 2 }; save(); toast('اتمسح'); route(); } }
  });

  document.addEventListener('input', e => {
    if (e.target && e.target.id === 'libq') {
      libQuery = e.target.value;
      clearTimeout(libTimer);
      libTimer = setTimeout(() => { const v = libQuery; viewLib(v, libSort); const inp = document.getElementById('libq'); if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); } }, 220);
    }
  });

  /* ---------- خريطة ذهنية ---------- */
  function mapData(m) {
    const secs = NLP.sections(m.text);
    const title = (secs.docTitle || m.title || 'المادة').slice(0, 40);
    const branches = secs.slice(0, 12).map(s => ({
      t: String(s.title).slice(0, 34),
      k: NLP.keywords(s.sentences.join(' '), 3).map(x => x.word).filter(Boolean)
    }));
    return { title, branches };
  }
  function mapSvg(d, plain) {
    const rowH = 58, gapY = 12;
    const rows = d.branches.map((b, i) => ({ b, y: 14 + i * (rowH + gapY) }));
    const H = Math.max(120, 14 + rows.length * (rowH + gapY)), rootY = H / 2;
    const C = plain ? { root: '#6d28d9', br: '#8b5cf6', ktxt: '#ede9fe', txt: '#ffffff', ln: '#a78bfa', bg: '#ffffff' }
      : { root: 'var(--p2)', br: 'var(--p3)', ktxt: '#ede9fe', txt: '#ffffff', ln: 'var(--p4)', bg: 'none' };
    const bx = 8, bw = 230, rx = bx + bw + 70, rw = 120, VW = rx + rw / 2 + 8;
    const cut = (t, n) => t.length > n ? t.slice(0, n - 1) + '…' : t;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VW} ${H}" width="100%" direction="rtl" font-family="system-ui,Tahoma,sans-serif" role="img" aria-label="خريطة ذهنية: ${esc(d.title)}">`;
    if (plain) s += `<rect width="100%" height="100%" fill="${C.bg}"/>`;
    s += `<rect x="${rx - rw / 2}" y="${rootY - 28}" width="${rw}" height="56" rx="14" fill="${C.root}"/><text x="${rx}" y="${rootY + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${C.txt}">${esc(cut(d.title, 14))}</text>`;
    rows.forEach(r => {
      const cy = r.y + rowH / 2;
      s += `<path d="M${rx - rw / 2} ${rootY} C ${rx - rw / 2 - 30} ${rootY}, ${bx + bw + 40} ${cy}, ${bx + bw} ${cy}" stroke="${C.ln}" stroke-width="2" fill="none"/>`;
      s += `<rect x="${bx}" y="${r.y}" width="${bw}" height="${rowH}" rx="12" fill="${C.br}"/><text x="${bx + bw / 2}" y="${r.y + 23}" text-anchor="middle" font-size="14" font-weight="700" fill="${C.txt}">${esc(cut(r.b.t, 24))}</text>`;
      if (r.b.k.length) s += `<text x="${bx + bw / 2}" y="${r.y + 44}" text-anchor="middle" font-size="12" fill="${C.ktxt}">${esc(cut(r.b.k.join(' · '), 32))}</text>`;
    });
    return s + '</svg>';
  }
  function mapPage(m, id) {
    const d = mapData(m);
    const body = d.branches.length < 2
      ? `<div class="card"><h3>خريطة ذهنية</h3><p class="muted">المادة مفيهاش عناوين كفاية تتقسم لفروع. اكتب عناوين أقسام في سطور لوحدها وجرّب تاني.</p></div>`
      : `<div class="card"><div class="cardhead"><h3>خريطة ذهنية</h3></div>
          <p class="muted small">الفروع هي عناوين المادة، والكلمات تحتها أكتر الكلمات تكراراً في كل قسم. بتتعمل على جهازك من النص نفسه.</p>
          <div class="mapbox" style="overflow-x:auto;margin:10px 0">${mapSvg(d, false)}</div>
          <div class="actions"><button class="btn alt sm" data-a="dlMap" data-v="svg">${ic('download', 16)} نزّل SVG</button><button class="btn alt sm" data-a="dlMap" data-v="png">${ic('download', 16)} نزّل صورة PNG</button><button class="btn alt sm" data-a="print">${ic('print', 16)} اطبع</button></div></div>`;
    page(hero(m.title, 'خريطة ذهنية', true), tabsHtml(id, 'map') + body, 'lib');
  }
  function dlBlob(b, name) { const u = document.createElement('a'); u.href = URL.createObjectURL(b); u.download = name; u.click(); setTimeout(() => URL.revokeObjectURL(u.href), 4000); }
  function dlMap(m, kind) {
    const svg = mapSvg(mapData(m), true), name = (m.title || 'خريطة').replace(/[\\/:*?"<>|]/g, '-') + ' - خريطة ذهنية';
    if (kind === 'svg') return dlBlob(new Blob([svg], { type: 'image/svg+xml' }), name + '.svg');
    const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/), w = +vb[1] * 2, h = +vb[2] * 2;
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); c.toBlob(b => b ? dlBlob(b, name + '.png') : toast('تعذر تجهيز الصورة'), 'image/png'); };
    img.onerror = () => toast('تعذر تجهيز الصورة، نزّل SVG');
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('width="100%"', `width="${w}" height="${h}"`));
  }

  /* ---------- مسجّل المحاضرات ---------- */
  const REC = { mr: null, stream: null, chunks: [], blob: null, buf: null, url: '', t0: 0, tm: 0, busy: '', out: null };
  const recMime = () => ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
  const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' م.ب' : Math.max(1, Math.round(n / 1024)) + ' ك.ب';
  const fmtT = s => ar(Math.floor(s / 60)) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function encodeWav(buf) {
    const ch = buf.numberOfChannels, n = buf.length, rate = buf.sampleRate, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); ws(36, 'data'); out.setUint32(40, n * ch * 2, true);
    const data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
    return new Blob([out], { type: 'audio/wav' });
  }
  async function resample(buf, rate) {
    const len = Math.max(1, Math.ceil(buf.duration * rate)), oc = new OfflineAudioContext(1, len, rate), s = oc.createBufferSource();
    s.buffer = buf; s.connect(oc.destination); s.start(); return oc.startRendering();
  }
  async function decodeBlob(b) {
    const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
    try { return await ctx.decodeAudioData(await b.arrayBuffer()); } finally { ctx.close && ctx.close(); }
  }
  function recUI() {
    const el = document.getElementById('recbox'); if (!el) return;
    const recording = REC.mr && REC.mr.state === 'recording';
    let h = '';
    if (recording) h += `<div class="center"><div class="big" style="color:#dc2626">${ic('fire', 40)}</div><b id="rect">${fmtT((Date.now() - REC.t0) / 1000)}</b><p class="muted small">بيسجّل دلوقتي</p><button class="btn block" data-a="recStop">وقّف التسجيل</button></div>`;
    else {
      h += `<div class="actions"><button class="btn" data-a="recStart" ${!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder) ? 'disabled' : ''}>ابدأ تسجيل بالميكروفون</button><label class="btn alt" style="cursor:pointer">أو اختار ملف صوت<input type="file" id="recfile" accept="audio/*" hidden></label></div>`;
      if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder)) h += `<p class="muted small">متصفحك مش بيدعم التسجيل. تقدر تختار ملف صوت وتحوّله.</p>`;
    }
    if (REC.busy) h += `<p class="muted" role="status">${esc(REC.busy)}</p>`;
    if (REC.blob && !recording) {
      h += `<div class="card" style="margin-top:12px"><h3>التسجيل جاهز</h3><audio controls src="${REC.url}" style="width:100%"></audio>
        <p class="muted small">الحجم: ${fmtSize(REC.blob.size)}${REC.buf ? ' · المدة: <bdi>' + fmtT(REC.buf.duration) + '</bdi>' : ''}</p>
        <div class="actions"><button class="btn alt sm" data-a="recDl" data-v="orig">${ic('download', 16)} نزّل زي ما هو</button>
        <button class="btn alt sm" data-a="recDl" data-v="wav" ${REC.buf ? '' : 'disabled'}>${ic('download', 16)} حوّل لـ WAV</button>
        <button class="btn alt sm" data-a="recDl" data-v="wav16" ${REC.buf ? '' : 'disabled'}>${ic('download', 16)} WAV صغير (مونو ١٦ ك.هرتز)</button>
        <button class="btn alt sm" data-a="recDl" data-v="c24" ${REC.buf && recMime() ? '' : 'disabled'}>${ic('download', 16)} ضغط (٢٤ كيلوبت)</button>
        <button class="btn alt sm" data-a="recDl" data-v="c12" ${REC.buf && recMime() ? '' : 'disabled'}>${ic('download', 16)} ضغط أعلى (١٢ كيلوبت)</button>
        <button class="btn alt sm" data-a="recClear">${ic('trash', 16)} امسح</button></div>
        <p class="muted small">الضغط بيسجّل الصوت تاني بجودة أقل، فبياخد نفس مدة التسجيل. الحجم النهائي بيظهر قبل التنزيل. صيغة الضغط بتتحدد حسب متصفحك (${esc((recMime().split(';')[0] || '').replace('audio/', '') || 'غير متاح')}). مفيش MP3 هنا.</p>
        ${REC.out ? `<div class="card" style="margin-top:10px"><b>الناتج: ${esc(REC.out.name)}</b> · ${fmtSize(REC.out.blob.size)}<div class="actions" style="margin-top:8px"><button class="btn sm" data-a="recSaveOut">نزّل الناتج</button></div></div>` : ''}</div>`;
    }
    el.innerHTML = h;
    const f = document.getElementById('recfile'); if (f) f.onchange = () => f.files[0] && recSet(f.files[0]);
  }
  async function recSet(b) {
    if (REC.url) URL.revokeObjectURL(REC.url);
    REC.blob = b; REC.url = URL.createObjectURL(b); REC.buf = null; REC.out = null; REC.busy = 'بنجهّز الصوت...'; recUI();
    try { REC.buf = await decodeBlob(b); REC.busy = ''; } catch (e) { REC.busy = 'المتصفح مقدرش يقرا الملف ده، هتقدر تنزله زي ما هو بس.'; }
    recUI();
  }
  async function recStart() {
    try {
      REC.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) { toast('محتاج تسمح بالميكروفون'); return; }
    const mt = recMime(); REC.chunks = [];
    REC.mr = mt ? new MediaRecorder(REC.stream, { mimeType: mt }) : new MediaRecorder(REC.stream);
    REC.mr.ondataavailable = ev => ev.data && ev.data.size && REC.chunks.push(ev.data);
    REC.mr.onstop = () => { REC.stream.getTracks().forEach(t => t.stop()); clearInterval(REC.tm); recSet(new Blob(REC.chunks, { type: REC.mr.mimeType || mt || 'audio/webm' })); };
    REC.mr.start(1000); REC.t0 = Date.now(); REC.busy = '';
    REC.tm = setInterval(() => { const e = document.getElementById('rect'); if (e) e.textContent = fmtT((Date.now() - REC.t0) / 1000); else clearInterval(REC.tm); }, 500);
    recUI();
  }
  function ext(mime) { return /ogg/.test(mime) ? 'ogg' : /mp4/.test(mime) ? 'm4a' : 'webm'; }
  async function recCompress(bps) {
    const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC(), src = ctx.createBufferSource(), dest = ctx.createMediaStreamDestination(), mt = recMime();
    src.buffer = REC.buf; src.connect(dest);
    const mr = new MediaRecorder(dest.stream, { mimeType: mt, audioBitsPerSecond: bps }), chunks = [];
    mr.ondataavailable = ev => ev.data && ev.data.size && chunks.push(ev.data);
    const done = new Promise(r => { mr.onstop = r; });
    mr.start(); src.start(); src.onended = () => setTimeout(() => mr.state !== 'inactive' && mr.stop(), 300);
    await done; ctx.close && ctx.close();
    return new Blob(chunks, { type: mt });
  }
  async function recDl(kind) {
    if (!REC.blob) return;
    if (kind === 'orig') return dlBlob(REC.blob, 'تسجيل.' + ext(REC.blob.type));
    if (!REC.buf) return toast('الملف ده مينفعش يتحوّل');
    try {
      if (kind === 'wav') { REC.out = { blob: encodeWav(REC.buf), name: 'تسجيل.wav' }; }
      else if (kind === 'wav16') { REC.busy = 'بنحوّل...'; recUI(); REC.out = { blob: encodeWav(await resample(REC.buf, 16000)), name: 'تسجيل-صغير.wav' }; }
      else { REC.busy = 'بنضغط، هياخد ' + fmtT(REC.buf.duration) + '...'; recUI(); const b = await recCompress(kind === 'c12' ? 12000 : 24000); REC.out = { blob: b, name: 'تسجيل-مضغوط.' + ext(b.type) }; }
    } catch (e) { REC.busy = 'حصلت مشكلة في التحويل. جرّب «نزّل زي ما هو».'; recUI(); return; }
    REC.busy = ''; recUI();
  }
  function viewRec() {
    page(hero('مسجّل المحاضرات', 'سجّل أو اختار ملف صوت وحمّله بصيغة تانية', true),
      `<div class="card"><p class="muted small">التسجيل والتحويل والضغط كلهم بيحصلوا على جهازك، والصوت مبيتبعتش لأي مكان. مفيش تفريغ للنص من الصوت هنا.</p><div id="recbox"></div></div>`, '');
    recUI();
  }

  /* ---------- الراوتر ---------- */
  function route() {
    const p = location.hash.replace(/^#\/?/, '').split('/');
    switch (p[0]) {
      case '': return viewHome();
      case 'lib': return viewLib(libQuery, libSort);
      case 'add': return viewAdd();
      case 'm': return viewMat(p[1], p[2]);
      case 'tool': return viewTool(p[1]);
      case 'study': return viewStudy(p[1]);
      case 'review': return viewReview();
      case 'plan': return viewPlan();
      case 'games': return viewGames();
      case 'rec': return viewRec();
      case 'memo': return viewMemo();
      case 'reviews': return viewReviews();
      case 'admin': return viewAdmin();
      case 'me': return viewMe();
      case 'support': return viewSupport();
      default: return viewHome();
    }
  }

  // الشكل: نهاري/ليلي محفوظ
  try {
    const t = db.theme;
    if (t === 'dark' || t === 'light') document.documentElement.setAttribute('data-theme', t);
    else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.setAttribute('data-theme', 'dark');
  } catch (e) {}

  /* ---------- اسأل المادة (بحث محلي) ---------- */
  let askState = null;
  const ASK_STOP = new Set(['من','في','على','عن','الى','إلى','هو','هي','ما','اي','أي','كيف','ليه','لماذا','امتى','متى','ايه','إيه','و','او','أو','ان','أن','كان','كانت','ده','دي','اللي','التي','الذي','هل','the','of','and','is','are','what','how','why','when','with']);
  function normAr(v) {
    return String(v || '').toLowerCase()
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  function sectionIndex(text, sents) {
    const lines = String(text).split(/\n+/).map(l => l.trim()).filter(Boolean);
    const HEAD = /^(?:الفصل|الباب|الوحدة|الدرس|المقدمة|مقدمة|الخاتمة|الخلاصة|الملخص|ملخص|المراجع|المصادر|Chapter|Section|Unit|Lesson|[0-9\u0660-\u0669]{1,2}[.)\-])/i;
    const heads = []; let pos = 0;
    for (const l of lines) {
      const w = l.split(/\s+/).length;
      if (HEAD.test(l) || (w <= 8 && l.length <= 60 && !/[.!?]$/.test(l))) heads.push({ pos, title: l.slice(0, 60) });
      pos += l.length + 1;
    }
    return sents.map(sn => { const at = text.indexOf(sn); let cur = ''; for (const h of heads) { if (h.pos <= at) cur = h.title; else break; } return cur; });
  }
  function askMaterial(m, q) {
    const terms = normAr(q).split(' ').filter(w => w.length > 1 && !ASK_STOP.has(w));
    const sents = NLP.splitSentences(m.text).filter(x => x.trim().length > 15);
    if (!terms.length || !sents.length) return [];
    const secs = sectionIndex(m.text, sents);
    const N = sents.length, df = new Map();
    const docs = sents.map(x => {
      const ws = normAr(x).split(' ').filter(w => w.length > 1 && !ASK_STOP.has(w));
      const tf = new Map(); ws.forEach(w => tf.set(w, (tf.get(w) || 0) + 1));
      [...new Set(ws)].forEach(w => df.set(w, (df.get(w) || 0) + 1));
      return { x, tf, len: ws.length, n: normAr(x) };
    });
    const avg = docs.reduce((a, d) => a + d.len, 0) / N || 1;
    const k1 = 1.4, b = 0.75;
    return docs.map((d, i) => {
      let score = 0;
      for (const t of terms) {
        const f = d.tf.get(t) || 0;
        if (!f) continue;
        const idf = Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
        score += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avg));
      }
      if (!score) for (const t of terms) if (t.length > 3 && d.n.includes(t)) score += 0.35;
      return { i, score, s: d.x, sec: secs[i] || '' };
    }).filter(r => r.score > 0).sort((a, b2) => b2.score - a.score).slice(0, 3);
  }
  function askPage(m, id) {
    const q = askState && askState.id === m.id ? askState.q : '';
    const res = q ? askMaterial(m, q) : [];
    const body = `<div class="card"><h3>اسأل المادة</h3><p class="muted small">اكتب سؤالك وهنطلعلك أقرب ٣ جمل من مادتك. البحث على جهازك بس، مفيش أي إرسال.</p>
      <input id="askq" type="search" class="askinput" value="${esc(q)}" placeholder="مثال: إيه هي فصائل الدم؟" aria-label="سؤالك">
      <button class="btn block" data-a="askGo" style="margin-top:10px">دوّر في المادة</button></div>
      ${q ? (res.length ? res.map((r, k) => `<div class="card"><div class="muted small">جملة ${ar(k + 1)}${r.sec ? ' · من: ' + esc(r.sec) : ''}</div><p class="pt">${esc(r.s)}</p></div>`).join('') : '<div class="note bad">مالقيناش حاجة قريبة من سؤالك. جرّب كلمات من المادة نفسها.</div>') : ''}`;
    page(hero(m.title, 'اسأل المادة', true), tabsHtml(id, 'ask') + body, 'lib');
  }

  /* ---------- امتحان محاكاة ---------- */
  let exam = null, exTimer = null;
  function startExamClock() {
    if (exTimer) clearInterval(exTimer);
    exTimer = setInterval(() => {
      const el2 = document.getElementById('exclock');
      if (!exam) { clearInterval(exTimer); return; }
      const left = Math.max(0, exam.endAt - Date.now());
      const s2 = Math.ceil(left / 1000);
      if (el2) el2.textContent = `${ar(Math.floor(s2 / 60))}:${String(s2 % 60).padStart(2, '0')}`;
      if (left <= 0) { clearInterval(exTimer); exTimer = null; exam.timeUp = true; exam.i = exam.qs.length; exam.pick = null; route(); }
    }, 1000);
  }
  function examPage(m, id) {
    if (!exam || exam.id !== m.id) {
      return page(hero(m.title, 'امتحان محاكاة', true), tabsHtml(id, 'exam') + `<div class="card"><h3>امتحان محاكاة</h3><p class="muted small">اختار عدد الأسئلة والوقت، وهنعد لك النتيجة في الآخر.</p>
        <div class="row2"><label class="muted small">عدد الأسئلة<input id="exn" type="number" min="3" max="30" value="10" inputmode="numeric"></label><label class="muted small">الوقت بالدقايق<input id="exm" type="number" min="1" max="120" value="10" inputmode="numeric"></label></div>
        <button class="btn block" data-a="examStart" style="margin-top:12px">ابدأ الامتحان</button></div>`, 'lib');
    }
    if (exam.i >= exam.qs.length) {
      if (exTimer) { clearInterval(exTimer); exTimer = null; }
      const pct = Math.round(exam.ok / exam.qs.length * 100);
      return page(hero(m.title, 'نتيجة الامتحان', true), tabsHtml(id, 'exam') + `<div class="card center"><div class="score">${ar(exam.ok)}/${ar(exam.qs.length)}</div><p>${pct >= 80 ? 'ممتاز!' : pct >= 50 ? 'كويس، كمّل مراجعة.' : 'محتاج مراجعة تانية.'}</p><p class="muted small">النسبة: ${ar(pct)}%${exam.timeUp ? ' · خلص الوقت' : ''}</p><button class="btn block" data-a="examStart" style="margin-top:12px">امتحان جديد</button></div>
        ${exam.wrong.length ? `<div class="card"><h3>راجع غلطك <span class="count">${ar(exam.wrong.length)}</span></h3>${exam.wrong.map(w => `<div class="term"><b>${esc(w.q)}</b><span>الإجابة الصح: ${esc(w.a)}</span></div>`).join('')}</div>` : '<div class="card"><p class="muted">مفيش غلط. تمام.</p></div>'}`, 'lib');
    }
    const q = exam.qs[exam.i];
    const opts = q.type === 'mcq' ? q.options : [true, false];
    const body = `<div class="card"><div class="rowline"><span class="muted">سؤال ${ar(exam.i + 1)} من ${ar(exam.qs.length)}</span><b id="exclock">—</b></div><div class="prog"><i style="width:${exam.i / exam.qs.length * 100}%"></i></div>
      <b class="lbl">${q.type === 'tf' ? 'صح ولا غلط؟' : 'كمّل الجملة'}</b><p class="qtext">${esc(q.q)}</p>
      ${opts.map((o, k) => { let cls = ''; if (exam.pick !== null) { if (o === q.a) cls = 'ok'; else if (k === exam.pick) cls = 'bad'; } return `<button class="opt ${cls}" data-a="examPick" data-k="${k}" ${exam.pick !== null ? 'disabled' : ''}>${q.type === 'tf' ? (o ? 'صح' : 'غلط') : esc(o)}</button>`; }).join('')}
      ${exam.pick !== null ? `<div class="pt">${esc(q.why)}</div><button class="btn block" style="margin-top:10px" data-a="examNext">${exam.i + 1 >= exam.qs.length ? 'شوف النتيجة' : 'السؤال اللي بعده'}</button>` : ''}</div>`;
    page(hero(m.title, 'امتحان محاكاة', true), tabsHtml(id, 'exam') + body, 'lib');
    if (!exTimer) startExamClock();
  }

  /* ---------- صوت ---------- */
  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return toast('المتصفح ده مش بيدعم القراءة الصوتية');
      const t = String(text || '').trim();
      if (!t) return toast('مفيش كلام يتقرا');
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t.slice(0, 4000));
      const vs = speechSynthesis.getVoices() || [];
      const arv = vs.find(v => /^ar/i.test(v.lang)) || vs.find(v => /arabic/i.test(v.name));
      if (arv) u.voice = arv;
      u.lang = arv ? arv.lang : 'ar-EG'; u.rate = 0.95;
      speechSynthesis.speak(u);
      toast('بيقرا... اضغط تاني عشان توقف');
    } catch (e) { toast('مش قادرين نشغل الصوت'); }
  }

  /* ---------- تصدير Word ---------- */
  function exportWord(m) {
    const lines = summaryText(m).split('\n').map(l => `<p>${esc(l)}</p>`).join('');
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(m.title)}</title></head><body dir="rtl" style="font-family:Arial,serif;direction:rtl">${lines}</body></html>`;
    const b = new Blob(['\ufeff' + html], { type: 'application/msword' });
    const u = document.createElement('a'); u.href = URL.createObjectURL(b);
    u.download = (m.title || 'ملخص').replace(/[\\/:*?"<>|]/g, '-') + ' - ملخص.doc';
    u.click(); setTimeout(() => URL.revokeObjectURL(u.href), 4000); toast('اتنزّل');
  }

  window.RAF = { esc, ic, page, hero, toast, mark, go, route };
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
