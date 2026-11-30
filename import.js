/* استيراد من PDF وصور. شغال على الجهاز، والمكتبات بتتحمل مرة واحدة أول ما تستخدمه. */
(() => {
const R = window.RAF; if (!R) return;
const base = new URL('./', location.href).href;
const loaded = {};
const loadScript = src => loaded[src] || (loaded[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('تحميل ' + src + ' فشل')); document.head.appendChild(s); }));
const status = (t, pct) => { const el = document.getElementById('impst'); if (!el) return; el.innerHTML = t ? `<div class="card"><div>${R.esc(t)}</div>${pct != null ? `<div class="prog"><i style="width:${Math.round(pct * 100)}%"></i></div>` : ''}</div>` : ''; };

let ocr = null;
async function getOCR() {
  if (ocr) return ocr;
  status('بنحمّل أداة قراءة الصور لأول مرة (حوالي ٨ ميجا)...');
  await loadScript('tess.min.js');
  ocr = await Tesseract.createWorker(['ara', 'eng'], 1, {
    workerPath: base + 'tess-worker.min.js', corePath: base + 'tess-core.wasm.js', langPath: base, gzip: true,
    logger: m => { if (m.status === 'recognizing text') status('بنقرا النص من الصورة...', m.progress); }
  });
  return ocr;
}
function scaled(src, max = 2200) {
  return new Promise(res => {
    const done = img => { const k = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); res(c); };
    if (src instanceof HTMLCanvasElement) return res(src);
    const img = new Image(); img.onload = () => done(img); img.src = URL.createObjectURL(src);
  });
}
async function ocrImage(src) {
  const w = await getOCR(); const c = await scaled(src);
  const r = await w.recognize(c); return r.data.text;
}
const clean = t => t.replace(/[\u200e\u200f\u202a-\u202e]/g, '').normalize('NFKC').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

async function readPDF(file) {
  status('بنفتح الـ PDF...');
  await loadScript('pdf.min.js');
  pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
  const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  const max = Math.min(pdf.numPages, 20); let out = [];
  for (let i = 1; i <= max; i++) {
    status(`صفحة ${i} من ${max}`, i / max);
    const pg = await pdf.getPage(i); const tc = await pg.getTextContent();
    let lines = [], cur = '', y = null;
    tc.items.forEach(it => { const yy = Math.round(it.transform[5]); if (y !== null && Math.abs(yy - y) > 3) { lines.push(cur); cur = ''; } cur += it.str + (it.hasEOL ? '\n' : ''); y = yy; });
    lines.push(cur);
    let text = lines.join('\n').trim();
    const arLetters = (text.match(/[\u0600-\u06FF\uFB50-\uFEFF]/g) || []).length;
    if (text.replace(/\s/g, '').length < 25 || arLetters > text.replace(/\s/g, '').length * 0.3) {
      status(`صفحة ${i} من ${max}: الصفحة عربي فبنقراها بالصورة عشان تطلع مظبوطة`, i / max);
      const vp = pg.getViewport({ scale: 2 }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
      text = await ocrImage(c);
    }
    out.push(text);
  }
  return out.join('\n\n') + (pdf.numPages > max ? '\n\n(اتقرت أول ' + max + ' صفحة بس)' : '');
}
document.addEventListener('change', async e => {
  const inp = e.target; if (inp.id !== 'mf2' && inp.id !== 'mf3') return;
  const f = inp.files[0]; if (!f) return;
  try {
    let text;
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) text = await readPDF(f); else text = await ocrImage(f);
    text = clean(text);
    const ta = document.getElementById('mx'), t = document.getElementById('mt');
    if (!text || text.length < 10) { status('مقدرناش نقرا نص واضح. جرّب صورة أوضح وفي ضوء كويس.'); return; }
    ta.value = (ta.value ? ta.value + '\n\n' : '') + text; if (!t.value) t.value = f.name.replace(/\.[^.]+$/, '');
    status('تمام، النص اتضاف فوق. راجعه وصحّح أي غلطة قبل ما تحفظ.'); R.mark();
  } catch (err) { status('حصلت مشكلة: ' + (err.message || err)); }
  inp.value = '';
});
})();
