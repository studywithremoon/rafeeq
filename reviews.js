/* رفيق — قسم الآراء. إعداد Remoon Esam
   الآراء بتتخزن في قاعدة بيانات محمية: الزائر بيبعت رأيه، وبيظهر بس بعد موافقة صاحب الموقع.
   مفيش أي مفتاح سري هنا — المفتاح المستخدم عام ومحمي بصلاحيات على مستوى قاعدة البيانات. */
(function () {
  'use strict';
  if (window.RAFEEQ_REVIEWS) return;

  var CFG = (window.RAFEEQ_CONFIG && window.RAFEEQ_CONFIG.reviews) || {};
  var API = (CFG.url || '').replace(/\/+$/, '');
  var KEY = CFG.key || '';
  var GC = (CFG.counter || 'https://studywithremoon.goatcounter.com').replace(/\/+$/, '');
  var SITE = CFG.site || 'rafeeq';

  function ar(n) { try { return Number(n || 0).toLocaleString('ar-EG'); } catch (e) { return String(n || 0); } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function starRow(n, cls) {
    var out = '';
    for (var i = 1; i <= 5; i++) out += '<span class="rv-star' + (i <= n ? ' on' : '') + '">★</span>';
    return '<div class="rv-stars ' + (cls || '') + '" aria-label="' + ar(n) + ' من ٥">' + out + '</div>';
  }
  function day(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' });
    } catch (e) { return ''; }
  }
  function rpc(name, body) {
    if (!API || !KEY) return Promise.reject(new Error('no-config'));
    return fetch(API + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      if (!r.ok) throw new Error('http-' + r.status);
      return r.json();
    });
  }

  /* ---------- عدّاد الزوار ---------- */
  var visitsCache = null;
  function gcGet(path) {
    return fetch(GC + '/counter/' + path + '.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { return j ? parseInt(j.count, 10) || 0 : null; })
      .catch(function () { return null; });
  }
  function d2(n) { return (n < 10 ? '0' : '') + n; }
  function getVisits() {
    if (visitsCache) return Promise.resolve(visitsCache);
    var now = new Date();
    var today = now.getFullYear() + '-' + d2(now.getMonth() + 1) + '-' + d2(now.getDate());
    return Promise.all([gcGet(SITE), gcGet(SITE + '/d/' + today)]).then(function (v) {
      visitsCache = { total: v[0], today: v[1] };
      return visitsCache;
    });
  }
  function visitsText(v) {
    if (!v || v.total == null) return '';
    var t = ar(v.total) + ' زيارة';
    if (v.today != null) t += ' · ' + ar(v.today) + ' النهاردة';
    return t;
  }
  function paintVisits() {
    getVisits().then(function (v) {
      var txt = visitsText(v);
      if (!txt) return;
      var nodes = document.querySelectorAll('[data-rv-visits]');
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].textContent = txt;
        nodes[i].hidden = false;
      }
    }).catch(function () {});
  }

  /* ---------- عرض الآراء ---------- */
  function reviewCard(r) {
    var initials = String(r.name || '؟').trim().charAt(0);
    return '<article class="rv-card">' +
      '<div class="rv-top"><span class="rv-av" aria-hidden="true">' + esc(initials) + '</span>' +
      '<span class="rv-who"><b>' + esc(r.name) + '</b><small>' + esc(day(r.created_at)) + '</small></span>' +
      starRow(r.rating || 0, 'sm') + '</div>' +
      '<p class="rv-body">' + esc(r.body) + '</p></article>';
  }

  function summaryBox(st) {
    var avg = Number(st && st.avg) || 0;
    var total = Number(st && st.total) || 0;
    if (!total) {
      return '<div class="rv-sum empty"><b>لسه مفيش آراء منشورة</b><small>كن أول واحد يقول رأيه في رفيق</small></div>';
    }
    return '<div class="rv-sum"><div class="rv-avg"><b>' + (avg ? avg.toFixed(1).replace('.0', '') : '—') + '</b><small>من ٥</small></div>' +
      '<div class="rv-sumtx">' + starRow(Math.round(avg)) +
      '<small>' + ar(total) + ' رأي منشور</small></div></div>';
  }

  function shareRow() {
    var url = location.origin + location.pathname;
    var text = 'رفيق — تطبيق مذاكرة مجاني بيلخص وبيعمل كروت وأسئلة';
    var wa = 'https://wa.me/?text=' + encodeURIComponent(text + '\n' + url);
    var fb = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
    return '<div class="rv-share"><span class="rv-share-l">شارك رفيق مع أصحابك</span>' +
      '<a class="rv-sbtn wa" href="' + wa + '" target="_blank" rel="noopener">واتساب</a>' +
      '<a class="rv-sbtn fb" href="' + fb + '" target="_blank" rel="noopener">فيسبوك</a></div>';
  }

  function mount(host) {
    if (!host) return;
    var started = Date.now();
    host.innerHTML =
      '<div class="rv-rate" id="rvRate">' +
        '<b class="rv-rateh">قيّم رفيق بضغطة</b>' +
        '<div class="rv-ratepick" id="rvRatePick" role="group" aria-label="قيّم من ٥">' +
          '<button type="button" class="rv-rp" data-v="1" aria-label="نجمة">★</button>' +
          '<button type="button" class="rv-rp" data-v="2" aria-label="نجمتان">★</button>' +
          '<button type="button" class="rv-rp" data-v="3" aria-label="٣ نجوم">★</button>' +
          '<button type="button" class="rv-rp" data-v="4" aria-label="٤ نجوم">★</button>' +
          '<button type="button" class="rv-rp" data-v="5" aria-label="٥ نجوم">★</button>' +
        '</div>' +
        '<div class="rv-ratestat" id="rvRateStat">بيتحمّل…</div>' +
      '</div>' +
      '<div id="rvSum">' + '<div class="rv-skel"></div></div>' +
      '<form class="rv-form" id="rvForm" novalidate>' +
        '<h3 class="rv-h">رأيك في الموقع</h3>' +
        '<p class="rv-sub">قولنا رأيك في الموقع: إيه اللي عجبك وإيه اللي محتاج تعديل.</p>' +
        '<label class="rv-lbl" for="rvName">اسمك</label>' +
        '<input id="rvName" class="rv-in" type="text" maxlength="40" autocomplete="name" placeholder="مثلاً: محمد ع." required>' +
        '<span class="rv-lbl">تقييمك للموقع</span>' +
        '<div class="rv-pick" id="rvPick" role="group" aria-label="اختر تقييمك من ٥">' +
          '<button type="button" class="rv-p" data-v="1" aria-label="نجمة">★</button>' +
          '<button type="button" class="rv-p" data-v="2" aria-label="نجمتان">★</button>' +
          '<button type="button" class="rv-p" data-v="3" aria-label="٣ نجوم">★</button>' +
          '<button type="button" class="rv-p" data-v="4" aria-label="٤ نجوم">★</button>' +
          '<button type="button" class="rv-p" data-v="5" aria-label="٥ نجوم">★</button>' +
        '</div>' +
        '<label class="rv-lbl" for="rvBody">رأيك في الموقع</label>' +
        '<textarea id="rvBody" class="rv-in rv-ta" maxlength="600" placeholder="إيه اللي عجبك في الموقع؟ وإيه اللي محتاج تعديل؟" required></textarea>' +
        '<div class="rv-count"><span id="rvCount">٠</span>/٦٠٠</div>' +
        '<label class="rv-lbl" for="rvMiss">إيه اللي ناقص؟ <span class="rv-opt">(اختياري)</span></label>' +
        '<input id="rvMiss" class="rv-in" type="text" maxlength="120" placeholder="ميزة نفسك تشوفها في الموقع">' +
        '<label class="rv-lbl" for="rvFix">إيه اللي محتاج تعديل؟ <span class="rv-opt">(اختياري)</span></label>' +
        '<input id="rvFix" class="rv-in" type="text" maxlength="120" placeholder="حاجة مش واضحة أو محتاجة تتحسن">' +
        '<div class="rv-hp" aria-hidden="true"><label for="rvSite">الموقع</label><input id="rvSite" type="text" tabindex="-1" autocomplete="off"></div>' +
        '<button class="rv-send" type="submit" id="rvSend">ابعت رأيك</button>' +
        '<p class="rv-msg" id="rvMsg" role="status" aria-live="polite"></p>' +
        '<p class="rv-note">الرأي بيظهر على الموقع بعد مراجعة سريعة من صاحب الموقع.</p>' +
      '</form>' +
      '<div class="rv-listhead"><h3 class="rv-h">آراء الزوار</h3><span class="rv-visits" data-rv-visits hidden></span></div>' +
      '<div id="rvList" class="rv-list"><div class="rv-skel"></div><div class="rv-skel"></div></div>' +
      shareRow();

    var rating = 0;
    var pick = host.querySelector('#rvPick');
    pick.addEventListener('click', function (e) {
      var b = e.target.closest('.rv-p');
      if (!b) return;
      rating = +b.getAttribute('data-v');
      var all = pick.querySelectorAll('.rv-p');
      for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', +all[i].getAttribute('data-v') <= rating);
    });
    var ratePick = host.querySelector('#rvRatePick');
    var rateStat = host.querySelector('#rvRateStat');
    function paintRate(st, mine2) {
      if (!st) { rateStat.textContent = ''; return; }
      var n = Number(st.count) || 0, a = Number(st.avg) || 0;
      rateStat.textContent = n ? ('متوسط ' + a.toFixed(1).replace('.0', '') + ' من ٥ · ' + ar(n) + ' مقيّم') : 'لسه مفيش تقييمات — كن أول واحد';
      var all = ratePick.querySelectorAll('.rv-rp');
      for (var i = 0; i < all.length; i++) all[i].classList.toggle('on', mine2 ? +all[i].getAttribute('data-v') <= mine2 : false);
    }
    var mine = 0;
    try { mine = parseInt(localStorage.getItem('rvMyRate') || '0', 10) || 0; } catch (e0) {}
    rpc('rv_rating_stats', { p_site: SITE }).then(function (st) { paintRate(st, mine); }).catch(function () { rateStat.textContent = ''; });
    ratePick.addEventListener('click', function (e) {
      var b = e.target.closest('.rv-rp');
      if (!b) return;
      var v = +b.getAttribute('data-v');
      ratePick.querySelectorAll('.rv-rp').forEach(function (x) { x.classList.toggle('on', +x.getAttribute('data-v') <= v); });
      rpc('rv_rate', { p_rating: v, p_site: SITE, p_hp: '' }).then(function (res) {
        if (res && res.ok) {
          try { localStorage.setItem('rvMyRate', String(v)); } catch (e1) {}
          paintRate({ count: res.count, avg: res.avg }, v);
        } else if (res && res.err === 'slow') {
          rateStat.textContent = 'شكرًا! تقييمك محفوظ — جرّب تعدّله بعد شوية.';
        }
      }).catch(function () { rateStat.textContent = 'مش قادرين نسجّل التقييم دلوقتي.'; });
    });

    var body = host.querySelector('#rvBody');
    var count = host.querySelector('#rvCount');
    body.addEventListener('input', function () { count.textContent = ar(body.value.length); });

    var msg = host.querySelector('#rvMsg');
    function say(t, bad) { msg.textContent = t; msg.className = 'rv-msg' + (bad ? ' bad' : ' ok'); }

    host.querySelector('#rvForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = host.querySelector('#rvName').value.trim();
      var text = body.value.trim();
      var hp = host.querySelector('#rvSite').value;
      var miss = (host.querySelector('#rvMiss').value || '').trim();
      var fix = (host.querySelector('#rvFix').value || '').trim();
      if (miss) text += '\nناقص: ' + miss;
      if (fix) text += '\nمحتاج تعديل: ' + fix;
      var btn = host.querySelector('#rvSend');
      if (Date.now() - started < 2500) { say('استنى ثانية وحاول تاني.', true); return; }
      if (name.length < 2) { say('اكتب اسمك الأول.', true); host.querySelector('#rvName').focus(); return; }
      if (!rating) { say('اختار تقييم من ٥ نجوم.', true); return; }
      if (text.length < 10) { say('اكتب رأيك في سطرين على الأقل.', true); body.focus(); return; }
      btn.disabled = true;
      say('بيبعت…');
      rpc('rv_submit', { p_name: name, p_body: text, p_rating: rating, p_hp: hp, p_site: SITE })
        .then(function (res) {
          if (res && res.ok) {
            try { localStorage.setItem('rvSent', String(Date.now())); } catch (e0) {}
            host.querySelector('#rvForm').reset();
            rating = 0;
            count.textContent = '٠';
            var all = pick.querySelectorAll('.rv-p');
            for (var i = 0; i < all.length; i++) all[i].classList.remove('on');
            say('وصل! شكرًا على رأيك — هيظهر بعد المراجعة.');
            loadList();
          } else {
            var code = (res && res.err) || 'err';
            var map = {
              name: 'الاسم قصير أو طويل أوي.',
              body: 'الرأي لازم يبقى بين ١٠ و٦٠٠ حرف.',
              rating: 'اختار تقييم من ٥ نجوم.',
              links: 'ممنوع تحط لينكات في الرأي.',
              slow: 'بعّتت آراء كتير في وقت قصير. جرّب بعد شوية.',
              dupe: 'الرأي ده اتبعت قبل كده.',
              spam: 'مش قادرين نقبل الطلب ده.'
            };
            say(map[code] || 'حصلت مشكلة، جرّب تاني.', true);
          }
        })
        .catch(function () { say('مفيش اتصال بالإنترنت أو الخدمة مش متاحة. جرّب تاني.', true); })
        .then(function () { btn.disabled = false; });
    });

    loadSummary();
    loadList();
    paintVisits();
  }

  function loadSummary() {
    var box = document.getElementById('rvSum');
    if (!box) return;
    rpc('rv_public', { p_limit: 1, p_site: SITE }).then(function (st) {
      box.innerHTML = summaryBox(st);
    }).catch(function () { box.innerHTML = summaryBox(null); });
  }

  function loadList() {
    var list = document.getElementById('rvList');
    if (!list) return;
    rpc('rv_public', { p_limit: 60, p_site: SITE }).then(function (st) {
      var items = (st && st.items) || [];
      if (!items.length) {
        list.innerHTML = '<div class="rv-empty">لسه مفيش آراء منشورة. رأيك ممكن يبقى أول واحد.</div>';
        return;
      }
      list.innerHTML = items.map(reviewCard).join('');
    }).catch(function () {
      list.innerHTML = '<div class="rv-empty">مش قادرين نجيب الآراء دلوقتي. جرّب تحدّث الصفحة.</div>';
    });
  }

  /* ---------- لوحة الموافقة ---------- */
  /* ---------- لوحة الموافقة (دخول بإيميل المالك) ---------- */
  var SKEY = 'rs_panel_session';
  function getSession() { try { return JSON.parse(localStorage.getItem(SKEY) || localStorage.getItem('lamsa_session') || 'null'); } catch (e) { return null; } }
  function saveSession(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) {} }
  function clearSession() { try { localStorage.removeItem(SKEY); localStorage.removeItem('lamsa_session'); } catch (e) {} }
  function authBase() { return API.replace(/\/rest\/v1\/?$/, ''); }
  function storeFromHash() {
    var h = location.hash || '';
    if (h.indexOf('access_token=') < 0) return false;
    try {
      var p = new URLSearchParams(h.slice(1));
      var at = p.get('access_token');
      if (!at) return false;
      saveSession({ access_token: at, refresh_token: p.get('refresh_token'), expires_at: Date.now() + (parseInt(p.get('expires_in') || '3600', 10) * 1000) });
      history.replaceState(null, '', location.pathname);
      return true;
    } catch (e) { return false; }
  }
  function refreshSession() {
    var s = getSession();
    if (!s || !s.refresh_token) return Promise.resolve(null);
    return fetch(authBase() + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY },
      body: JSON.stringify({ refresh_token: s.refresh_token })
    }).then(function (r) { if (!r.ok) { clearSession(); return null; } return r.json(); })
      .then(function (d) {
        if (!d || !d.access_token) return null;
        saveSession({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000 });
        return d.access_token;
      })
      .catch(function () { return null; });
  }
  function rpcAs(name, body, retried) {
    var s = getSession();
    var tok = (s && s.access_token) || KEY;
    return fetch(API + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + tok },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      if (r.status === 401 && !retried) {
        return refreshSession().then(function (t) { if (!t) throw new Error('auth'); return rpcAs(name, body, true); });
      }
      if (!r.ok) throw new Error('http-' + r.status);
      return r.json();
    });
  }

  function mountAdmin(host) {
    if (!host || host.getAttribute('data-mounted')) return;
    host.setAttribute('data-mounted', '1');
    storeFromHash();
    if (!getSession()) return loginScreen(host);
    rpcAs('lm_is_owner', {}).then(function (ok) {
      if (ok === true) return panel(host, 'pending');
      clearSession(); loginScreen(host, 'الإيميل ده مش إيميل المالك.');
    }).catch(function () { loginScreen(host); });
  }

  function loginScreen(host, msg) {
    host.innerHTML =
      '<div class="card rv-adm"><h3>لوحة الآراء</h3>' +
      '<p class="muted">اكتب إيميل المالك، هنبعتلك لينك دخول عليه. مفيش كلمة سر.</p>' +
      '<input id="adc" class="rv-in" type="email" placeholder="name@example.com" autocomplete="email" dir="ltr">' +
      '<button class="btn block" id="adcGo" type="button">ابعتلي لينك الدخول</button>' +
      '<p class="rv-msg' + (msg ? ' bad' : '') + '" id="adcMsg" role="status">' + (msg ? esc(msg) : '') + '</p></div>';
    host.querySelector('#adcGo').addEventListener('click', function () {
      var em = host.querySelector('#adc').value.trim();
      var m = host.querySelector('#adcMsg');
      if (!em) { m.textContent = 'اكتب الإيميل الأول.'; m.className = 'rv-msg bad'; return; }
      m.className = 'rv-msg'; m.textContent = 'بنراجع الإيميل...';
      rpc('lm_can_request', { p_email: em }).then(function (ok) {
        if (ok !== true) { m.textContent = 'الإيميل ده مش إيميل المالك.'; m.className = 'rv-msg bad'; return; }
        try { localStorage.setItem('auth_next', location.pathname); } catch (e) {}
        m.textContent = 'بنبعت...';
        return fetch(authBase() + '/auth/v1/otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: KEY },
          body: JSON.stringify({ email: em, create_user: false, gotrue_meta_security: {}, redirect_to: location.origin + location.pathname })
        }).then(function (r) {
          if (!r.ok) throw new Error('send');
          m.className = 'rv-msg';
          m.textContent = 'اتبعت اللينك على الإيميل. افتحه من نفس الجهاز وهتدخل تلقائي.';
        });
      }).catch(function () { m.textContent = 'مش قادر أبعت اللينك، جرّب تاني.'; m.className = 'rv-msg bad'; });
    });
  }

  function panel(host, tab) {
    host.innerHTML = '<div class="rv-admbar"><span class="rv-tabs">' +
      ['pending', 'approved', 'rejected'].map(function (k) {
        var t = { pending: 'بانتظار الموافقة', approved: 'منشور', rejected: 'مرفوض' }[k];
        return '<button type="button" class="rv-tab' + (k === tab ? ' on' : '') + '" data-tab="' + k + '">' + t + '</button>';
      }).join('') + '</span><button type="button" class="rv-out" id="adOut">خروج</button></div>' +
      '<div id="rvAdmList"><div class="rv-skel"></div></div>';

    host.querySelectorAll('[data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { panel(host, b.getAttribute('data-tab')); });
    });
    host.querySelector('#adOut').addEventListener('click', function () { clearSession(); loginScreen(host); });

    rpcAs('rv_owner_list', { p_status: tab, p_site: null }).then(function (res) {
      var box = host.querySelector('#rvAdmList');
      if (!res || !res.ok) { clearSession(); return loginScreen(host, 'الجلسة انتهت، ابعت اللينك تاني.'); }
      var items = res.items || [];
      box.innerHTML = '<div class="rv-admcount">بانتظار الموافقة: <b>' + ar(res.pending) + '</b> · منشور: <b>' + ar(res.approved) + '</b> · مرفوض: <b>' + ar(res.rejected) + '</b></div>' +
        (items.length ? items.map(function (r) {
          return '<div class="rv-admcard"><div class="rv-top"><span class="rv-av">' + esc(String(r.name).charAt(0)) + '</span>' +
            '<span class="rv-who"><b>' + esc(r.name) + '</b><small>' + esc(day(r.created_at)) + (r.site ? ' · ' + esc(r.site) : '') + '</small></span>' + starRow(r.rating || 0, 'sm') + '</div>' +
            '<p class="rv-body">' + esc(r.body) + '</p>' +
            '<div class="rv-acts">' +
            (r.status !== 'approved' ? '<button class="rv-a ok" data-act="approve" data-id="' + r.id + '">موافقة ونشر</button>' : '') +
            (r.status !== 'rejected' ? '<button class="rv-a no" data-act="reject" data-id="' + r.id + '">رفض</button>' : '') +
            '<button class="rv-a del" data-act="delete" data-id="' + r.id + '">حذف</button></div></div>';
        }).join('') : '<div class="rv-empty">مفيش حاجة هنا.</div>');

      box.querySelectorAll('[data-act]').forEach(function (b) {
        b.addEventListener('click', function () {
          b.disabled = true;
          rpcAs('rv_owner_act', { p_id: +b.getAttribute('data-id'), p_action: b.getAttribute('data-act') })
            .then(function (r2) { if (r2 && r2.ok) panel(host, tab); else b.disabled = false; })
            .catch(function () { b.disabled = false; });
        });
      });
    }).catch(function () {
      host.querySelector('#rvAdmList').innerHTML = '<div class="rv-empty">مش قادرين نوصل للوحة. جرّب تحدّث الصفحة.</div>';
    });
  }

  /* ---------- تحديث أرقام الزوار في أي مكان في الصفحة ---------- */
  var promoCache = null;
  function fillPromo() {
    var n = document.getElementById('rvPromoAvg');
    if (!n) return;
    if (promoCache !== null) { if (promoCache) n.textContent = promoCache; return; }
    rpc('rv_public', { p_limit: 1, p_site: SITE }).then(function (st) {
      var t = Number(st && st.total) || 0, a = Number(st && st.avg) || 0;
      promoCache = t ? (a.toFixed(1).replace('.0', '') + ' ★') : '';
      if (promoCache) n.textContent = promoCache;
    }).catch(function () {});
  }
  function bootVisits() {
    paintVisits();
    fillPromo();
    var app = document.getElementById('app');
    if (app && window.MutationObserver) {
      var t = null;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(function () { paintVisits(); fillPromo(); }, 400);
      }).observe(app, { childList: true, subtree: false });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootVisits);
  else bootVisits();

  window.RAFEEQ_REVIEWS = { mount: mount, mountAdmin: mountAdmin, visits: getVisits };

  /* فتح لينك مباشر على تبويب الآراء لازم يركّب القسم بدل ما يفضل تحميل */
  function rvBootAdmin() {
    var host = document.getElementById('rvAdmin');
    if (!host) return;
    mountAdmin(host);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(rvBootAdmin, 0); });
  else setTimeout(rvBootAdmin, 0);

  function rvBootMount() {
    if (!/^#\/reviews/.test(location.hash)) return;
    var h = document.getElementById('rvApp');
    if (h && !h.querySelector('.rv-rate')) { try { mount(h); } catch (eB) {} }
  }
  rvBootMount();
  window.addEventListener('hashchange', function () { setTimeout(rvBootMount, 60); });
  document.addEventListener('DOMContentLoaded', function () { setTimeout(rvBootMount, 60); });
  window.addEventListener('load', function () { setTimeout(rvBootMount, 60); });
})();
