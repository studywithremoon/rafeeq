/* محرك التلخيص والأسئلة - شغال كله على جهازك، من غير إنترنت ومن غير ذكاء اصطناعي مدفوع */
const NLP = (() => {
  const AR_STOP = new Set(`في من على الى إلى عن مع هذا هذه ذلك تلك هو هي هم هن انا نحن انت كان كانت يكون تكون ان أن إن إنه انه انها إنها التي الذي الذين اللي ده دي دول كل بعض او أو ثم لكن لا لم لن قد ما ماذا لماذا كيف حيث اذا إذا اي أي عند عندما بين بعد قبل خلال حتى منذ هناك هنا ايضا أيضا فقط جدا كما لقد وقد وهو وهي وان وأن بأن لأن لان به بها بهم له لها لهم منه منها فيه فيها عليه عليها اليه اليها ضد غير سوى مثل بل ليس ليست يمكن يجب هل`.split(/\s+/));
  const EN_STOP = new Set(`the a an and or but if of to in on at by for with from as is are was were be been being this that these those it its they them their we our you your he she his her i not no do does did can could should would will may might must have has had than then so such which who whom what when where why how also into over under about between after before during per each any all some more most other`.split(/\s+/));
  const strip = s => s.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
  const norm = s => strip(s).toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const stem = w => {
    let n = norm(w);
    n = n.replace(/^(وال|بال|كال|فال|لل|ال)(?=.{3,})/, '');
    if (n.length > 4 && /^و/.test(n)) n = n.slice(1);
    return n;
  };
  const isStop = w => { const n = norm(w); return AR_STOP.has(w) || AR_STOP.has(n) || EN_STOP.has(n) || n.length < 3; };
  const WORD = /[\p{L}\p{N}_]+/gu;
  const words = s => (strip(s).match(WORD) || []);
  const isArabic = s => (s.match(/[\u0600-\u06FF]/g) || []).length > (s.match(/[A-Za-z]/g) || []).length;

  function sentences(text) {
    const t = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ');
    const out = [];
    t.split(/\n+/).forEach(line => {
      line = line.trim(); if (!line) return;
      line.split(/(?<=[.!?؟!۔])\s+/).forEach(p => { p = p.trim(); if (p.length > 3) out.push(p); });
    });
    return out;
  }

  function freq(text) {
    const f = new Map(); const surface = new Map();
    words(text).forEach(w => {
      if (isStop(w)) return; const s = stem(w);
      f.set(s, (f.get(s) || 0) + 1);
      if (!surface.has(s)) surface.set(s, new Map());
      surface.get(s).set(w, (surface.get(s).get(w) || 0) + 1);
    });
    return { f, surface };
  }
  const bestSurface = (surface, s) => { let b = '', c = 0; (surface.get(s) || new Map()).forEach((n, w) => { if (n > c) { b = w; c = n; } }); return b || s; };

  function keywords(text, n = 12) {
    const { f, surface } = freq(text);
    return [...f.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([s, c]) => ({ stem: s, word: bestSurface(surface, s), count: c }));
  }

  function summarize(text, count) {
    const sents = sentences(text);
    if (sents.length <= 3) return sents;
    const { f } = freq(text);
    const max = Math.max(1, ...f.values());
    const scored = sents.map((s, i) => {
      const ws = words(s).filter(w => !isStop(w));
      if (ws.length < 3 || words(s).length > 60) return { s, i, sc: 0 };
      let sc = 0; ws.forEach(w => sc += (f.get(stem(w)) || 0) / max);
      sc = sc / Math.sqrt(ws.length);
      if (i < 2) sc *= 1.25;
      if (/[:：]/.test(s) || /(تعريف|يعني|هو|is defined|means)/.test(s)) sc *= 1.15;
      return { s, i, sc };
    });
    const k = count || Math.max(3, Math.min(12, Math.round(sents.length * 0.25)));
    return scored.slice().sort((a, b) => b.sc - a.sc).slice(0, k).sort((a, b) => a.i - b.i).map(x => x.s);
  }

  function definitions(text) {
    const out = []; const seen = new Set();
    const add = (term, def) => {
      term = term.replace(/^[\-•*\d.)\s]+/, '').replace(/[«»"“”:]/g, '').trim();
      def = def.trim();
      if (!term || words(term).length > 5 || words(def).length < 3) return;
      if (isStop(term) && words(term).length === 1) return;
      const k = norm(term); if (seen.has(k)) return; seen.add(k); out.push({ term, def });
    };
    sentences(text).forEach(s => {
      let m;
      if ((m = s.match(/^(?:تعريف|مفهوم)\s+(.{2,40}?)\s*[:：]\s*(.{10,})$/))) return add(m[1], m[2]);
      if ((m = s.match(/^(.{2,45}?)\s+(?:هو|هي|هم|يعتبر|تعتبر|يعرف بأنه|تعرف بأنها|يقصد به|يقصد بها|تعني|يعني|عبارة عن|معناه|معناها)\s+(.{12,})$/))) return add(m[1], m[2]);
      if ((m = s.match(/^(.{2,40}?)\s+(?:is|are|refers to|means|is defined as|can be defined as)\s+(.{12,})$/i))) return add(m[1], m[2]);
      if ((m = s.match(/^(.{2,35}?)\s*[:：]\s+(.{12,})$/))) return add(m[1], m[2]);
    });
    return out;
  }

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
    const sents = sentences(text).filter(s => { const l = words(s).length; return l >= 6 && l <= 45; });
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
    summarize(text, 20).forEach(s => {
      if (extra.length + defs.length >= max || words(s).length > 40) return;
      const c = tokensOf(s).filter(t => kwStems.has(stem(t.w)) && !isStop(t.w));
      if (!c.length) return;
      const t = c[0];
      extra.push({ front: s.slice(0, t.i) + '＿＿＿＿' + s.slice(t.i + t.w.length), back: t.w, kind: 'cloze' });
    });
    return defs.concat(extra).slice(0, max);
  }

  return { sentences, keywords, summarize, definitions, questions, cards, isArabic, shuffle, norm };
})();
if (typeof module !== 'undefined') module.exports = NLP;
