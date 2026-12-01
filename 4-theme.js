/* يحدد الشكل (نهاري/ليلي) قبل أول رسم عشان مفيش وميض */
(function () {
  try {
    var t = null;
    try { var d = JSON.parse(localStorage.getItem('rafeeq.v1') || 'null'); if (d && d.theme) t = d.theme; } catch (e) {}
    if (t !== 'dark' && t !== 'light') {
      t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    document.documentElement.setAttribute('data-theme', t);
  } catch (e) {}
})();
