/* ==========================================================================
   김태훈 부장 · 한성자동차 서초 전시장 — app.js
   가격 데이터는 assets/js/data.js (window.KTH_DATA) 에서 읽습니다.
   ========================================================================== */
(function () {
  'use strict';

  var PHONE = '01091971740';
  var PHONE_PRETTY = '010-9197-1740';
  var DATA = window.KTH_DATA || { families: [] };
  var FAM = DATA.families || [];

  /* ---------------- helpers ---------------- */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function won(n) {
    if (n == null || isNaN(n)) return '-';
    return Math.round(n).toLocaleString('ko-KR');
  }
  function man(n) {
    if (n == null || isNaN(n)) return '-';
    return Math.round(n / 10000).toLocaleString('ko-KR') + '만원';
  }
  function eok(n) {
    if (n == null || isNaN(n)) return '-';
    var m = Math.round(n / 10000);
    if (m < 10000) return m.toLocaleString('ko-KR') + '만원';
    var e = Math.floor(m / 10000), r = m % 10000;
    return e + '억' + (r ? ' ' + r.toLocaleString('ko-KR') + '만원' : '원');
  }
  function cashOf(t) { return t.d ? Math.round(t.p * (1 - t.d / 100) / 10000) * 10000 : t.p; }
  function manShort(n) {
    if (n == null || isNaN(n)) return '-';
    return (n / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 0 }) + '만원';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }
  function smsHref(body) {
    var sep = isIOS() ? '&' : '?';
    return 'sms:' + PHONE + sep + 'body=' + encodeURIComponent(body || '');
  }
  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  /* ---------------- data helpers ---------------- */
  // 신차는 직전 연식까지만 판매 → 데이터에 있는 연식 중 최신 2개만 표시
  // (MY28 트림을 추가하면 MY26은 자동으로 사이트에서 빠짐)
  var YEARS = (function () {
    var ys = {};
    FAM.forEach(function (f) { f.trims.forEach(function (t) { ys[t.y] = 1; }); });
    return Object.keys(ys).sort().reverse().slice(0, 2);
  })();
  FAM.forEach(function (f) { f.trims = f.trims.filter(function (t) { return YEARS.indexOf(t.y) > -1; }); });
  FAM = FAM.filter(function (f) { return f.trims.length; });

  function latestTrims(f) {
    for (var i = 0; i < YEARS.length; i++) {
      var t = f.trims.filter(function (x) { return x.y === YEARS[i]; });
      if (t.length) return { year: YEARS[i], trims: t };
    }
    return { year: null, trims: [] };
  }
  function entryPrice(f) {
    var lt = latestTrims(f);
    if (!lt.trims.length) return null;
    var min = lt.trims[0].p;
    lt.trims.forEach(function (t) { if (t.p && t.p < min) min = t.p; });
    return { year: lt.year, price: min, count: lt.trims.length };
  }
  function findFamily(id) {
    for (var i = 0; i < FAM.length; i++) if (FAM[i].id === id) return FAM[i];
    return null;
  }
  function fuelOf(name) {
    var n = String(name).toLowerCase();
    if (n.indexOf('electric') > -1 || n.indexOf('eq technology') > -1 || /^eq[abqs]/.test(n) || n.indexOf('maybach eqs') > -1) return '전기';
    if (/\b\d{3} d\b/.test(name) || /\d{3}\s*d$/.test(name)) return '디젤';
    if (/\b\d{3} e 4matic/.test(n)) return 'PHEV';
    return '가솔린';
  }

  /* ---------------- 상담노트 (basket) ---------------- */
  var NOTE_KEY = 'kth_note_v1';
  var note = [];
  try { note = JSON.parse(localStorage.getItem(NOTE_KEY) || '[]') || []; } catch (e) { note = []; }
  if (!Array.isArray(note)) note = [];

  function saveNote() {
    try { localStorage.setItem(NOTE_KEY, JSON.stringify(note)); } catch (e) { }
    renderNoteCount();
  }
  function renderNoteCount() {
    $$('[data-note-count]').forEach(function (el) { el.textContent = note.length; });
    $$('.fab-note').forEach(function (el) { el.hidden = !note.length; });
  }
  function addNote(kind, value) {
    if (!value) return;
    var exists = note.some(function (n) { return n.k === kind && n.v === value; });
    if (exists) { toast('이미 상담노트에 담겨 있습니다.'); return; }
    note.push({ k: kind, v: value });
    saveNote();
    renderNoteItems();
    if (kind === '차종') {
      var key = value.split(' · ')[0];
      var fam = null;
      FAM.forEach(function (f) {
        f.trims.forEach(function (t) {
          var lab = t.n.replace('Mercedes-AMG ', 'AMG ').replace('Mercedes-Maybach ', 'Maybach ');
          if (lab === key) fam = f;
        });
      });
      if (fam) {
        ['#qModel', '#dModel'].forEach(function (sel) {
          var el = $(sel);
          if (el) el.value = fam.id;
        });
        syncQuotePrice();
      }
    }
    toast('상담노트에 담았습니다 · ' + kind);
  }
  function noteText() {
    if (!note.length) {
      return '[한성자동차 서초 김태훈 부장]\n안녕하세요, 메르세데스-벤츠 상담 문의드립니다.\n\n· 관심 차종 : \n· 상담 희망 : 시승 / 견적 / 대차 (해당 항목 표시)\n· 연락처 : ';
    }
    var lines = note.map(function (n) { return '· ' + n.k + ' : ' + n.v; });
    return '[한성자동차 서초 김태훈 부장]\n상담 요청드립니다.\n\n' + lines.join('\n') + '\n\n· 연락처 : ';
  }
  function renderNoteItems() {
    var box = $('#noteItems');
    if (!box) return;
    if (!note.length) {
      box.innerHTML = '<p class="note-empty">아직 담긴 항목이 없습니다. 차종 카드나 견적·시승 화면에서 <b>상담노트에 담기</b>를 눌러 주세요.</p>';
    } else {
      box.innerHTML = note.map(function (n, i) {
        return '<div class="note-item"><span class="ni-k">' + esc(n.k) + '</span>' +
          '<span class="ni-v">' + esc(n.v) + '</span>' +
          '<button type="button" data-note-del="' + i + '" aria-label="삭제">×</button></div>';
      }).join('');
    }
    var prev = $('#notePreview');
    if (prev) prev.textContent = noteText();
  }

  /* ---------------- model grid ---------------- */
  var state = { cat: 'sedan', q: '' };

  function familyMatches(f) {
    // 검색어가 있으면 탭과 상관없이 전체에서 찾음
    if (state.q) {
      var q = state.q.toLowerCase().replace(/\s+/g, '');
      var hay = (f.name + ' ' + f.ko + ' ' + f.tag).toLowerCase().replace(/\s+/g, '');
      var inTrim = f.trims.some(function (t) { return t.n.toLowerCase().replace(/\s+/g, '').indexOf(q) > -1; });
      return hay.indexOf(q) > -1 || inTrim;
    }
    return (f.grp || 'sedan') === state.cat;
  }

  var FALLBACK = { sedan: 'assets/cars/_sedan.svg', suv: 'assets/cars/_suv.svg', coupe: 'assets/cars/_coupe.svg' };
  function fallbackImg(f) {
    if (f.grp === 'suv' || f.cats.indexOf('suv') > -1) return FALLBACK.suv;
    if (f.grp === 'coupe') return FALLBACK.coupe;
    return FALLBACK.sedan;
  }
  function carImg(f, cls) {
    var fb = fallbackImg(f);
    return '<img class="' + cls + '" src="' + esc(f.img || fb) + '" data-fb="' + fb + '" alt="' + esc(f.ko) + '" loading="lazy" decoding="async" ' +
      'onerror="this.onerror=null;this.src=this.dataset.fb;this.classList.add(\'is-fb\')">';
  }

  function renderGrid() {
    var grid = $('#modelGrid');
    if (!grid) return;
    var list = FAM.filter(familyMatches);
    grid.innerHTML = list.map(function (f) {
      var promo = f.trims.map(function (t) {
        var pr = bestPromo(t);
        return pr ? { t: t, pr: pr } : null;
      }).filter(Boolean).sort(function (a, b) { return applied(a.pr) - applied(b.pr); });
      var low = promo.length ? promo[0] : null;
      var maxRate = familyMaxRate(f);

      var badge = '';
      if (f.cats.indexOf('maybach') > -1) badge = '<span class="tagx">MAYBACH</span>';
      else if (f.trims.every(function (t) { return /^Mercedes-AMG/.test(t.n); })) badge = '<span class="tagx amg">AMG</span>';
      if (maxRate) badge += '<span class="tagx promo">1월 최대 -' + Math.round(maxRate * 100) + '%</span>';

      var inStock = f.trims.filter(function (t) { return t.s === 'in'; }).length;
      var trimN = f.trims.filter(function (t) { return !!t.pr; }).length || f.trims.length;
      var meta = ['트림 ' + trimN + '개'];
      if (inStock) meta.push('<b class="ok">재고 ' + inStock + '</b>');

      var nameCount = {};
      f.trims.forEach(function (t) { nameCount[t.n] = (nameCount[t.n] || 0) + 1; });
      var rows = promo.slice(0, 3).map(function (x) {
        var name = x.t.n.replace('Mercedes-AMG ', 'AMG ').replace('Mercedes-Maybach ', 'Maybach ');
        if (nameCount[x.t.n] > 1) name += " '" + String(x.t.y).replace('MY', '');
        return '<span class="mt-row"><b>' + esc(name) + '</b><i>' + man(applied(x.pr)) + '</i></span>';
      }).join('');

      return '<button class="mcard" type="button" data-fam="' + f.id + '" aria-label="' + esc(f.ko) + ' 트림·가격 보기">' +
        '<span class="mcard-img">' + carImg(f, 'mcard-pic') + badge + '</span>' +
        '<span class="mcard-info">' +
        '<span class="mcard-name">' + esc(f.name) + '</span>' +
        '<span class="mcard-sub">' + meta.join(' · ') + '</span>' +
        (low
          ? '<span class="mcard-from"><small>1월 최저 적용가</small>' + eok(low.pr ? applied(low.pr) : 0) + '</span>' +
            '<span class="mcard-trims">' + rows + '</span>' +
            '<span class="mcard-more">전체 ' + trimN + '개 트림 보기 →</span>'
          : '<span class="mcard-from"><small>권장가</small>' + eok(f.trims[0].p) + '</span>' +
            '<span class="mcard-more">트림·가격 보기 →</span>') +
        '</span></button>';
    }).join('');
    $('#gridEmpty').hidden = list.length > 0;
    $$('.tab').forEach(function (t) { t.classList.toggle('is-dim', !!state.q); });

    var famN = FAM.length;
    var trimN = FAM.reduce(function (a, f) {
      var c = f.trims.length ? f.trims.filter(function (t) { return !!t.pr; }).length : 0;
      return a + (c || f.trims.length);
    }, 0);
    $$('[data-fam-count]').forEach(function (el) { el.textContent = famN; });
    $$('[data-trim-count]').forEach(function (el) { el.textContent = trimN; });
    var stat = $('#lineupStat');
    if (stat) stat.textContent = '차종 ' + famN + '종 · 트림 ' + trimN + '개 · 1월 프로모션 가격 반영';
  }

  /* ---------------- model modal ---------------- */
  var modal = $('#modelModal');
  var lastFocus = null;
  var curFamily = null;
  var curBasis = null;

  /* ---------------- feature sheets (메인 스크롤 밖 기능) ---------------- */
  var featModal = $('#featModal');
  var featStore = $('#featStore');
  var featBody = $('#featBody');
  var featCurrent = null;

  function mountFeature(id, container) {
    var sec = document.getElementById(id);
    if (!sec || !container) return null;
    if (featCurrent && featCurrent !== sec) unmountFeature();
    sec.classList.add('in-modal');
    container.appendChild(sec);
    featCurrent = sec;
    return sec;
  }
  function unmountFeature() {
    if (!featCurrent) return;
    featCurrent.classList.remove('in-modal');
    if (featStore) featStore.appendChild(featCurrent);
    featCurrent = null;
  }
  function prefillFeature(id, fam) {
    if (!fam) return;
    if (id === 'quote') {
      var q = $('#qModel');
      if (q) { q.value = fam.id; syncQuotePrice(); refreshPreviews(); }
    } else if (id === 'testdrive') {
      var d = $('#dModel');
      if (d) d.value = fam.id;
      refreshPreviews();
    } else if (id === 'tradein') {
      var tn = $('#tNext');
      if (tn && !tn.value) tn.value = fam.ko;
      refreshPreviews();
    }
  }
  function openFeature(id, fam) {
    var sec = mountFeature(id, featBody);
    if (!sec) return;
    prefillFeature(id, fam);
    if (featModal) featModal.hidden = false;
    document.body.classList.add('lock');
    var panel = featModal ? featModal.querySelector('.modal-panel') : null;
    if (panel) panel.scrollTop = 0;
    var x = featModal ? featModal.querySelector('.modal-x') : null;
    if (x) x.focus();
  }
  function closeFeature() {
    if (featModal) featModal.hidden = true;
    unmountFeature();
    if (!document.querySelector('.modal:not([hidden])')) document.body.classList.remove('lock');
  }

  function openModel(id) {
    var f = findFamily(id);
    if (!f || !modal) return;
    curFamily = f;
    curBasis = '';
    lastFocus = document.activeElement;
    renderModelModal();
    modal.hidden = false;
    document.body.classList.add('lock');
    var x = $('.modal-x', modal);
    if (x) x.focus();
  }
  function closeModel() {
    if (!modal) return;
    modal.hidden = true;
    unmountFeature();
    document.body.classList.remove('lock');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function kickerOf(f) {
    var labels = { sedan: 'SEDAN', suv: 'SUV', coupe: 'COUPE & ROADSTER', ev: 'ELECTRIC', mpv: 'MPV' };
    var primary = '';
    for (var i = 0; i < f.cats.length; i++) { if (labels[f.cats[i]]) { primary = f.cats[i]; break; } }
    var k = labels[primary] || 'MERCEDES-BENZ';
    if (f.cats.indexOf('maybach') > -1) k = 'MAYBACH · ' + k;
    return k;
  }

  var STOCK = {
    'in':   { t: '재고 있음', c: 'st-in' },
    'soon': { t: '입고 예정', c: 'st-soon' },
    'out':  { t: '재고 없음', c: 'st-out' }
  };
  function yearKo(y) { return '20' + String(y).replace('MY', '') + '년식'; }

  function catalogHtml(f) {
    if (!f.catalogs || !f.catalogs.length) return '';
    var base = (window.KTH_DATA && window.KTH_DATA.catalogBase) || '';
    return '<div class="mm-cats"><h4>공식 카탈로그 <small>PDF · 메르세데스-벤츠 코리아</small></h4><div class="mm-cat-list">' +
      f.catalogs.map(function (c) {
        return '<a class="mm-cat" href="' + esc(base + encodeURIComponent(c[1])) + '" target="_blank" rel="noopener">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5"/><path d="M9 13h6M9 17h6"/></svg>' +
          '<span>' + esc(c[0]) + '</span></a>';
      }).join('') + '</div></div>';
  }

  var BASES = [
    { k: '35', label: 'MY26 · 개별소비세 3.5%', short: 'MY26 3.5%' },
    { k: '5', label: 'MY26 · 개별소비세 5%', short: 'MY26 5%' },
    { k: '27', label: 'MY27', short: 'MY27' }
  ];
  function promoOf(t, b) { return (t.pr && t.pr[b]) || null; }
  function basisLabel(k) {
    for (var i = 0; i < BASES.length; i++) if (BASES[i].k === k) return BASES[i].label;
    return '';
  }
  function famBases(f) {
    return BASES.filter(function (b) {
      return f.trims.some(function (t) { return promoOf(t, b.k); });
    });
  }
  function won(n) {
    if (n == null || isNaN(n)) return '-';
    return Math.round(n).toLocaleString('ko-KR') + '원';
  }
  /* 1월 적용가 = 기본 캠페인(현금 할인) + 코어 캠페인(MBM 특별 할인) */
  function applied(pr) { return pr.mp != null ? pr.mp : pr.fp; }
  function coreRate(pr) { return (pr.rt || 0) + (pr.mr || 0); }
  /* 로열티 캠페인(재구매·트레이드인·타사 고객)은 미적용. Conquest는 재구매·트레이드인과 중복 불가 → 둘 중 큰 쪽 */
  /* 법인 제휴(NFA-Affinity) 특별 할인 — data.js의 promo.aff. 기간이 지나면 자동으로 숨김 */
  var AFF = (DATA.promo && DATA.promo.aff) || null;
  function affActive() {
    if (!AFF) return false;
    var d = new Date(), today = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    return today >= AFF.from && today <= AFF.to;
  }
  function affRate(famId, t) {
    if (!affActive()) return 0;
    return AFF.rules.some(function (r) {
      return r.f === famId && (!r.y || r.y === t.y) && (!r.ex || t.n.indexOf(r.ex) < 0);
    }) ? AFF.rate : 0;
  }
  function affEnd() { return AFF ? (+AFF.to.split('-')[1]) + '/' + (+AFF.to.split('-')[2]) : ''; }
  var LOY = [['cr', '재구매'], ['ti', '트레이드인'], ['tu', 'E 300 트레이드업'], ['cq', '타 브랜드 고객']];
  function loyaltyChips(o, cls) {
    return LOY.filter(function (k) { return o[k[0]]; }).map(function (k) {
      return '<i class="' + cls + '">' + k[1] + ' +' + Math.round(o[k[0]] * 100) + '%</i>';
    }).join('');
  }
  function loyaltyMax(pr) { return Math.max((pr.cr || 0) + (pr.ti || 0) + (pr.tu || 0), pr.cq || 0); }
  function bestPromo(t) {
    var best = null;
    ['35', '5', '27'].forEach(function (b) {
      var pr = promoOf(t, b);
      if (pr && (!best || applied(pr) < applied(best))) best = pr;
    });
    return best;
  }
  function familyLowest(f) {
    var best = null;
    f.trims.forEach(function (t) {
      var pr = bestPromo(t);
      if (pr && (!best || applied(pr) < applied(best))) best = pr;
    });
    return best;
  }
  function familyMaxRate(f) {
    var r = 0;
    f.trims.forEach(function (t) {
      ['35', '5', '27'].forEach(function (b) {
        var pr = promoOf(t, b);
        if (pr && coreRate(pr) > r) r = coreRate(pr);
      });
    });
    return r;
  }

  function renderModelModal() {
    var f = curFamily;
    var body = $('#modalBody');
    if (!f || !body) return;
    var bases = famBases(f);
    if (!curBasis || !bases.some(function (b) { return b.k === curBasis; })) {
      curBasis = bases.length ? bases[0].k : '';
    }
    var basisHtml = bases.length > 1 ? bases.map(function (b) {
      var c = f.trims.filter(function (t) { return promoOf(t, b.k); }).length;
      return '<button class="ybtn' + (b.k === curBasis ? ' is-on' : '') + '" type="button" data-basis="' + b.k + '">' +
        b.label + ' <span>' + c + '</span></button>';
    }).join('') : '';

    var trims = f.trims.filter(function (t) { return curBasis ? promoOf(t, curBasis) : true; })
      .sort(function (a, b) {
        var pa = curBasis ? applied(promoOf(a, curBasis)) : a.p, pb = curBasis ? applied(promoOf(b, curBasis)) : b.p;
        return (pa || 0) - (pb || 0);
      });

    function rowHtml(t) {
      var pr = curBasis ? promoOf(t, curBasis) : null;
      var label = t.n.replace('Mercedes-AMG ', 'AMG ').replace('Mercedes-Maybach ', 'Maybach ');
      var st = STOCK[t.s] || { t: '재고 문의', c: 'st-ask' };
      var extra = [fuelOf(t.n)];
      if (/4MATIC/.test(t.n)) extra.push('4MATIC');
      var priceMain = pr ? applied(pr) : t.p;
      var right = '<p class="trow-price is-cash"><small>' + (pr ? '1월 적용가 · 기본+코어' : '권장 소비자가') + '</small>' + eok(priceMain) + '</p>';
      if (pr) {
        var parts = [];
        if (pr.amt) parts.push('현금 ' + eok(pr.amt));
        else if (pr.rt) parts.push('현금 ' + Math.round(pr.rt * 100) + '%');
        if (pr.mr) parts.push('MBM 특별 ' + Math.round(pr.mr * 100) + '%');
        right += '<p class="trow-p35"><s>' + eok(pr.pr) + '</s> · ' + (parts.length ? parts.join(' + ') + ' (' + eok(pr.pr - priceMain) + ' 할인)' : '할인 없음') + '</p>';
        if (pr.opt) right += '<p class="trow-opt">옵션 추가금액 +' + eok(pr.opt) + ' 포함</p>';
        if (pr.mp != null && pr.mr) right += '<p class="trow-opt">MBM 금융 미이용 시 현금가 ' + eok(pr.fp) + '</p>';
        var perks = [];
        if (pr.ew) perks.push('보증연장');
        if (pr.jc) perks.push('MBM 무이자 할부');
        var ar = affRate(f.id, t);
        if (ar) right += '<p class="trow-aff"><small>' + esc(AFF.groups.replace(/ /g, '')) + ' 임직원·CEO</small><b>+' + Math.round(ar * 100) + '% → 약 ' + eok(applied(pr) - pr.pr * ar) + '</b><em>' + affEnd() + '까지</em></p>';
        if (perks.length) right += '<p class="trow-perks">' + perks.map(function (x) { return '<span>✓ ' + x + '</span>'; }).join('') + '</p>';
        var lm = loyaltyMax(pr);
        if (lm) {
          var maxAmt = (pr.amt || pr.pr * (pr.rt || 0)) + pr.pr * ((pr.mr || 0) + lm);
          var maxPct = Math.round(maxAmt / pr.pr * 100);
          right += '<p class="trow-loy"><small>해당 시 추가 할인</small>' + loyaltyChips(pr, 'loy-chip') + '</p>';
          right += '<p class="trow-mbm"><small>로열티 모두 적용 시</small>최대 -' + maxPct + '% <em>약 ' + eok(pr.pr - maxAmt) + ' · ' + ((pr.cq || 0) > (pr.cr || 0) + (pr.ti || 0) ? '타 브랜드 고객' : ((pr.cr && pr.ti) ? '재구매+트레이드인' : (pr.cr ? '재구매' : '트레이드인'))) + ' 기준</em></p>';
        }
        right += '<p class="trow-won">' + won(priceMain) + (pr.mp != null && pr.mr ? ' · 현금가 ' + won(pr.fp) : '') + '</p>';
      } else {
        right += '<p class="trow-won">' + won(t.p) + '</p>';
      }
      right += '<p class="trow-act">' +
        '<button class="mini mini-on" type="button" data-trim-quote="' + esc(t.nst) + '" data-basis="' + (curBasis || '35') + '">견적 받기</button>' +
        '<button class="mini" type="button" data-trim-sms="' + esc(t.nst) + '">문자 문의</button>' +
        '</p>';
      return '<li class="trow">' +
        '<div class="trow-l">' +
        '<p class="trow-name">' + esc(label) + '</p>' +
        '<p class="trow-badges"><span class="bdg bdg-plain">' + yearKo(t.y) + '</span>' +
        (pr && coreRate(pr) ? '<span class="bdg bdg-promo">' + Math.round(coreRate(pr) * 100) + '% 할인</span>' : (pr && pr.amt ? '<span class="bdg bdg-promo">' + eok(pr.amt) + ' 할인</span>' : (pr ? '' : '<span class="bdg bdg-plain">프로모션표 외</span>'))) +
        '<span class="bdg bdg-plain">' + esc(extra.join(' · ')) + '</span>' +
        '<span class="bdg ' + st.c + '">' + st.t + '</span>' +
        '</p>' +
        '</div>' +
        '<div class="trow-r">' + right + '</div></li>';
    }
    var listHtml = trims.length
      ? '<ul class="trim-list">' + trims.map(rowHtml).join('') + '</ul>'
      : '<p class="mm-note">이 차종은 1월 프로모션 조건표에 없습니다. 1:1 상담으로 정확한 조건을 안내드립니다.</p>';

    var specHtml = '';
    if (f.spec) {
      specHtml = '<details class="spec-box"><summary>주요 제원 보기 · ' + esc(f.spec.base) + '</summary><dl class="spec-rows">' +
        f.spec.rows.map(function (r) {
          return '<div class="spec-row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
        }).join('') +
        '</dl><p class="spec-src">출처: ' + esc(f.spec.src) + ' · 트림·옵션·연식에 따라 달라질 수 있습니다.</p></details>';
    }

    var asOf = (MONTHLY.stockAsOf ? ' · 재고 ' + esc(MONTHLY.stockAsOf) + ' 기준' : '');
    var hasMbm = trims.some(function (t) { var pr = promoOf(t, curBasis); return pr && pr.mp != null; });

    var mmContent =
      '<div class="mm-hero">' + carImg(f, 'mm-pic') + '</div>' +
      '<div class="mm-title"><h2 id="modalTitle">' + esc(f.name) + '</h2>' +
      '<p>' + esc(f.ko) + ' · ' + esc(f.tag) + '</p></div>' +
      (basisHtml ? '<div class="mm-years">' + basisHtml + '</div>' : '') +
      '<p class="mm-note">메르세데스-벤츠 2027년 1월 프로모션 조건표 기준 · 부가세 포함 · 값 낮은 순' + asOf + '</p>' +
      '<div class="trim-groups">' + listHtml +
      '<p class="mm-promo-note"><b>1월 적용가</b> = 기본 캠페인(현금 할인) + 코어 캠페인(MBM 특별 할인, 메르세데스-벤츠 금융 이용 시). ' +
      '<b>로열티 캠페인</b>(벤츠 재구매, 타던 차 트레이드인, 타 브랜드 고객)은 적용하지 않았고, 해당되는 항목마다 표시된 %만큼 추가로 받을 수 있습니다. 타 브랜드 고객 할인은 재구매·트레이드인과 중복되지 않아 큰 쪽으로 계산했습니다. 서류 확인 후 상담 시 확정됩니다.' + (f.trims.some(function (t) { return affRate(f.id, t); }) ? ' <b>' + esc(AFF.title) + '</b>(' + esc(AFF.groups.replace(/ /g, '')) + ' 계열사 임직원·CEO): +' + Math.round(AFF.rate * 100) + '%, 이달 프로모션과 중복 가능. 재직 확인 후 적용, ' + affEnd() + '까지 출고 등록 완료 차량만 해당, 한도 소진 시 조기 종료될 수 있습니다. 표시된 금액은 1월 적용가에서 권장가의 ' + Math.round(AFF.rate * 100) + '%를 뺀 예상가입니다.' : '') + '</p>' +
      '</div>' +
      '<a class="mm-alert" href="#stock" data-close-modal><span><b>찾는 트림이 없으신가요?</b><small>원하는 조건을 남겨 주시면 입고될 때 문자로 바로 알려 드려요</small></span><i aria-hidden="true">›</i></a>' +
      catalogHtml(f) +
      specHtml +
      '<div class="mm-foot">' +
      '<button class="btn btn-gold" type="button" data-mm-drive>이 차 시승 신청</button>' +
      '<button class="btn btn-line" type="button" data-mm-quote>견적 받아보기</button>' +
      '<button class="btn btn-line" type="button" data-mm-note>상담노트에 담기</button>' +
      '</div>' +
      '<p class="fine">표시 금액은 메르세데스-벤츠 1월 프로모션 조건(권장 소비자가·옵션 추가금액·기본 캠페인·코어 캠페인) 기준이며, 등록비용·보험료는 별도입니다.</p>';

    var tabs = [['spec', '트림·가격'], ['quote', '견적·금융'], ['testdrive', '시승 신청'], ['tradein', '대차 상담']]
      .map(function (t) {
        return '<button type="button" class="' + (t[0] === 'spec' ? 'on' : '') + '" data-mmtab="' + t[0] + '">' + t[1] + '</button>';
      }).join('');
    body.classList.add('has-tabs');
    body.innerHTML = '<div class="mm-tabs" role="tablist">' + tabs + '</div>' +
      '<div class="mm-pane" id="mmPane">' + mmContent + '</div>' +
      '<div class="mm-feat" id="mmFeat" hidden></div>';
  }

  function setModelTab(tab) {
    var pane = $('#mmPane'), feat = $('#mmFeat');
    if (!pane || !feat) return;
    $$('[data-mmtab]').forEach(function (b) { b.classList.toggle('on', b.dataset.mmtab === tab); });
    if (tab === 'spec') {
      unmountFeature();
      feat.hidden = true;
      feat.innerHTML = '';
      pane.hidden = false;
      return;
    }
    pane.hidden = true;
    feat.hidden = false;
    mountFeature(tab, feat);
    prefillFeature(tab, curFamily);
    var panel = modal ? modal.querySelector('.modal-panel') : null;
    if (panel) panel.scrollTop = 0;
  }

  /* ---------------- quote calculator ---------------- */
  var payMode = 'cash';

  /* 지역별 공채(비영업용 승용·신규등록) 매입 비율 — 부가세 제외 차량가(취득세 과세표준) 대비.
     null = 조례 확인 필요(상담 시 안내). 2026년 기준 공개 자료 정리, 조례 개정 시 이 표만 고치면 됩니다. */
  var BOND = {
    '서울': { b: '도시철도채권', small: 0, mid: 0.12, large: 0.20, ev: 'seoul' },
    '경기': { b: '지역개발채권', small: 0, mid: 0.08, large: 0.12, ev: null },
    '인천': { b: '지역개발채권', small: 0, mid: 0, large: 0.05, ev: null },
    '부산': { b: '도시철도채권', small: 0, mid: 0, large: 0, ev: 0 },
    '대구': { b: '도시철도채권', small: 0, mid: 0, large: 0.05, ev: null },
    '광주': { b: '지역개발채권', small: 0, mid: 0.04, large: 0.05, ev: null },
    '대전': { b: '지역개발채권', small: 0, mid: 0.12, large: 0.20, ev: null },
    '울산': { b: '지역개발채권', small: 0, mid: 0.08, large: 0.12, ev: null },
    '세종': { b: '지역개발채권', small: 0, mid: 0.08, large: 0.12, ev: null },
    '강원': { b: '지역개발채권', small: 0, mid: 0.08, large: 0.12, ev: null },
    '충북': { b: '지역개발채권', small: 0, mid: 0.06, large: 0.12, ev: null },
    '충남': { b: '지역개발채권', small: 0, mid: 0.04, large: 0.05, ev: null },
    '전북': { b: '지역개발채권', small: 0, mid: 0.04, large: 0.05, ev: null },
    '전남': { b: '지역개발채권', small: 0, mid: 0.06, large: 0.10, ev: null },
    '경북': { b: '지역개발채권', small: 0, mid: 0.04, large: 0.08, ev: null },
    '경남': { b: '지역개발채권', small: 0, mid: null, large: null, ev: null },
    '제주': { b: '지역개발채권', small: 0, mid: null, large: null, ev: null }
  };
  /* 트림 이름으로 배기량 구분 추정 (벤츠 국내 판매 엔진 기준) */
  function ccOf(name) {
    var n = String(name || '');
    if (fuelOf(n) === '전기' || /^EQ[A-Z]\b|\bEQ[A-Z] \d/.test(n)) return 'ev';
    if (/^GLE 350\b/.test(n)) return 'mid'; // 2.0 가솔린
    if (/^(Mercedes-)?AMG /.test(n)) {
      if (/\b(35|43|45)\b/.test(n) || /\b(C|GLC) 63\b/.test(n)) return 'mid';
      return 'large';
    }
    if (/Maybach/.test(n)) return 'large';
    var m = n.match(/\b(\d{3})\b/);
    if (!m) return 'mid';
    var v = +m[1];
    if (v <= 300) return 'mid';
    if ((v === 350 || v === 400) && new RegExp('\\b' + v + ' e\\b').test(n)) return 'mid'; // 2.0 PHEV
    return 'large';
  }
  function setCc(name) { var el = $('#qCc'); if (el && name) el.value = ccOf(name); }
  var CC_TXT = { small: '1,600cc 미만', mid: '1,600~2,000cc', large: '2,000cc 이상', ev: '전기차' };

  function bondOf(region, cc, supply) {
    var r = BOND[region] || BOND['서울'];
    var rate = r[cc], deduct = 0;
    if (cc === 'ev' && rate === 'seoul') { rate = r.large; deduct = 2500000; }
    if (rate == null) return { known: false, bond: r.b };
    var buy = Math.max(0, Math.round(supply * rate / 10000) * 10000 - deduct);
    return { known: true, bond: r.b, rate: rate, buy: buy, deduct: deduct };
  }

  function calcState() {
    var priceMan = parseFloat(($('#qPrice') || {}).value) || 0;
    var disc = parseFloat(($('#qDisc') || {}).value) || 0;
    var term = parseInt(($('#qTerm') || {}).value, 10) || 48;
    var dep = parseFloat(($('#qDep') || {}).value) || 0;
    var region = ($('#qRegion') || {}).value || '서울';
    var cc = ($('#qCc') || {}).value || 'mid';
    var bondRate = parseFloat(($('#qBondRate') || {}).value);
    if (isNaN(bondRate)) bondRate = 6;
    var base = priceMan * 10000;
    var applied = base * (1 - disc / 100);
    var supply = applied / 1.1;               // 부가세 제외 = 취득세·공채 과세표준
    var tax = supply * 0.07;
    var bd = bondOf(region, cc, supply);
    bd.cost = bd.known ? Math.round(bd.buy * bondRate / 100) : 0;
    var total = applied + tax + bd.cost;
    return { base: base, applied: applied, supply: supply, tax: tax, total: total, disc: disc, term: term, dep: dep,
      region: region, cc: cc, bondRate: bondRate, bd: bd };
  }
  function bondLine(s) {
    var bd = s.bd;
    if (!bd.known) return s.region + ' ' + CC_TXT[s.cc] + ' 공채는 지역 조례 확인 후 상담 시 안내';
    if (!bd.buy) return s.region + ' ' + CC_TXT[s.cc] + ' 공채 매입 면제';
    return s.region + ' ' + bd.bond + ' ' + Math.round(bd.rate * 100) + '% 매입 ' + man(bd.buy) + (bd.deduct ? '(전기차 250만원 공제)' : '') + ' → 할인율 ' + s.bondRate + '% 부담 ' + man(bd.cost);
  }

  /* 금리·월 납입은 고객이 직접 조절하지 않고 상담에서 확정합니다. */
  function calcNotice() {
    var lead = payMode === 'install'
      ? '할부 금리와 월 납입은 선수금·심사 결과에 따라 달라집니다.'
      : (payMode === 'lease' ? '리스' : '장기렌트') + ' 월 납입은 잔존가치·약정 주행거리·보험 포함 여부에 따라 달라집니다.';
    return '<div class="calc-notice"><b>상세 금리·금융 조건은 상담 시 개별 안내됩니다.</b><span>' + lead + '</span></div>';
  }

  function renderCalc() {
    var box = $('#calcBox');
    if (!box) return;
    var s = calcState();
    var rows = '';
    rows += '<div class="calc-row"><span>차량가 (부가세 포함)</span><span>' + man(s.applied) + '</span></div>';
    if (s.disc > 0) rows += '<div class="calc-row"><span>할인 ' + s.disc + '% 적용</span><span>-' + man(s.base * s.disc / 100) + '</span></div>';
    rows += '<div class="calc-row"><span>취득세 (7% 참고)</span><span>' + man(s.tax) + '</span></div>';
    if (!s.bd.known) rows += '<div class="calc-row"><span>공채 (' + esc(s.region) + ' · ' + CC_TXT[s.cc] + ')</span><span>상담 시 안내</span></div>';
    else if (!s.bd.buy) rows += '<div class="calc-row"><span>공채 (' + esc(s.region) + ' · ' + CC_TXT[s.cc] + ')</span><span>면제</span></div>';
    else rows += '<div class="calc-row"><span>공채 매입 (' + esc(s.region) + ' ' + Math.round(s.bd.rate * 100) + '%' + (s.bd.deduct ? ', 250만원 공제' : '') + ')</span><span>' + man(s.bd.buy) + '</span></div>' +
      '<div class="calc-row"><span>공채 즉시매도 부담 (할인율 ' + s.bondRate + '%)</span><span>' + man(s.bd.cost) + '</span></div>';
    rows += '<div class="calc-row big"><span>예상 인수 금액</span><span>' + man(s.total) + '</span></div>';

    var extra = '';
    if (payMode === 'install') {
      extra = calcNotice();
    } else if (payMode === 'lease' || payMode === 'rent') {
      var deposit = s.applied * s.dep / 100;
      extra = '<div class="calc-row"><span>보증금 ' + s.dep + '%</span><span>' + man(deposit) + '</span></div>' +
        calcNotice();
    }
    box.innerHTML = '<div class="calc-rows">' + rows + '</div>' + extra;
  }

  function pickedTrims() {
    return note.filter(function (n) { return n.k === '차종'; }).map(function (n) { return n.v.split(' · ')[0]; });
  }
  function quoteText() {
    var s = calcState();
    var name = ($('#qName') || {}).value || '';
    var phone = ($('#qPhone') || {}).value || '';
    var memo = ($('#qMemo') || {}).value || '';
    var fam = $('#qModel');
    var modelName = fam && fam.selectedIndex > -1 ? fam.options[fam.selectedIndex].text : '';
    var payTxt = { cash: '현금', install: '할부', lease: '리스', rent: '장기렌트' }[payMode];
    var lines = [
      '[한성자동차 서초 김태훈 부장]',
      '견적 상담 요청드립니다.',
      '',
      '· 차종 : ' + modelName,
      '· 결제 방식 : ' + payTxt,
      '· 차량가 : ' + man(s.base) + (s.disc > 0 ? ' (할인 ' + s.disc + '% 적용 → ' + man(s.applied) + ')' : ''),
      '· 취득세(7% 참고) : ' + man(s.tax),
      '· 공채 : ' + bondLine(s),
      '· 예상 인수 금액 : ' + man(s.total)
    ];
    if (payMode === 'install') {
      lines.push('· 할부 희망 : ' + s.term + '개월');
    }
    if (payMode === 'lease' || payMode === 'rent') {
      lines.push('· ' + payTxt + ' 희망 : ' + s.term + '개월 / 보증금 ' + s.dep + '%');
    }
    if (memo) lines.push('· 메모 : ' + memo);
    var picked = pickedTrims();
    if (picked.length) lines.push('· 담아둔 트림 : ' + picked.join(' / '));
    lines.push('', '· 성함 : ' + name, '· 연락처 : ' + phone);
    return lines.join('\n');
  }

  /* ---------------- trade-in ---------------- */
  function tradeinText() {
    var v = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
    var lines = [
      '[한성자동차 서초 김태훈 부장]',
      '내 차 시세 · 대차 상담 요청드립니다.',
      '',
      '· 차량번호 : ' + (v('#tNo') || '-'),
      '· 차종 : ' + (v('#tCar') || '-'),
      '· 연식 : ' + (v('#tYear') || '-'),
      '· 주행거리 : ' + (v('#tKm') ? Number(v('#tKm')).toLocaleString('ko-KR') + ' km' : '-'),
      '· 교체 희망 : ' + (v('#tNext') || '-'),
      '· 상태 메모 : ' + (v('#tNote') || '-'),
      '',
      '· 사진 6장(등록증 / 실외 앞·뒤·측면 / 실내 시트 / 계기판) 이어서 보내드리겠습니다.'
    ];
    return lines.join('\n');
  }

  /* ---------------- test drive ---------------- */
  function testdriveText() {
    var v = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
    var sel = $('#dModel');
    var model = sel && sel.selectedIndex > -1 ? sel.options[sel.selectedIndex].text : '';
    var lines = [
      '[한성자동차 서초 김태훈 부장]',
      '시승 신청드립니다.',
      '',
      '· 시승 차종 : ' + model,
      '· 트림 : ' + (v('#dTrim') || pickedTrims()[0] || '-'),
      '· 희망 일시 : ' + (v('#dDate') || '협의') + ' ' + (v('#dTime') || ''),
      '· 요청 사항 : ' + (v('#dNote') || '-'),
      '',
      '· 성함 : ' + (v('#dName') || ''),
      '· 연락처 : ' + (v('#dPhone') || '')
    ];
    return lines.join('\n');
  }

  function driveListText() {
    return [
      '[한성자동차 서초 김태훈 부장]',
      '시승 시 확인할 항목을 정리해 두었습니다.',
      '아래 항목 중 확인하고 싶은 것을 알려 주시면 그에 맞춰 시승차를 준비하겠습니다.',
      '',
      '· 카시트·유모차 장착과 2열/3열 공간',
      '· 차고지 진입 높이·회전 반경',
      '· 컴포트/스포츠 모드 주행감과 소음',
      '· 트렁크 적재(골프백·캐리어)',
      '· EQ 충전 환경(집·회사) 확인',
      '',
      '· 연락처 : '
    ].join('\n');
  }

  /* ---------------- stock alert ---------------- */
  function stockText() {
    var v = function (id) { var el = $(id); return el ? el.value.trim() : ''; };
    var sel = $('#sModel');
    var model = sel && sel.selectedIndex > -1 ? sel.options[sel.selectedIndex].text : '';
    return [
      '[한성자동차 서초 김태훈 부장]',
      '재고 · 입고 알림 신청드립니다.',
      '',
      '· 차종 : ' + model,
      '· 트림 : ' + (v('#sTrim') || '-'),
      '· 외장색 : ' + (v('#sExt') || '-'),
      '· 내장색 : ' + (v('#sInt') || '-'),
      '· 희망 시점 : ' + (v('#sWhen') || '-'),
      '',
      '· 성함 : ' + (v('#sName') || ''),
      '· 연락처 : ' + (v('#sPhone') || '')
    ].join('\n');
  }

  function stockListText() {
    return [
      '[한성자동차 서초 김태훈 부장]',
      '재고 확인 요청드립니다.',
      '',
      '· 찾는 조건 : ',
      '· 희망 출고 시점 : ',
      '',
      '· 연락처 : '
    ].join('\n');
  }

  /* ---------------- common send / copy ---------------- */
  function bodyFor(kind) {
    switch (kind) {
      case 'quote': return quoteText();
      case 'tradein': return tradeinText();
      case 'testdrive': return testdriveText();
      case 'stock': return stockText();
      case 'note': return noteText();
      case 'driveList': return driveListText();
      case 'stockList': return stockListText();
      default: return noteText();
    }
  }
  function previewFor(kind) {
    switch (kind) {
      case 'quote': { var el = $('#quotePreview'); return el; }
      case 'tradein': return $('#tradeinPreview');
      case 'testdrive': return $('#drivePreview');
      case 'stock': return $('#stockPreview');
      default: return null;
    }
  }
  function refreshPreviews() {
    var filled = function (ids) {
      return ids.some(function (id) { var el = $(id); return el && String(el.value || '').trim(); });
    };
    var map = [
      ['quote', quoteText, ['#qName', '#qPhone', '#qMemo']],
      ['tradein', tradeinText, ['#tNo', '#tCar', '#tYear', '#tKm', '#tNext', '#tNote']],
      ['testdrive', testdriveText, ['#dTrim', '#dName', '#dPhone', '#dNote']],
      ['stock', stockText, ['#sTrim', '#sExt', '#sInt', '#sName', '#sPhone']]
    ];
    map.forEach(function (p) {
      var el = previewFor(p[0]);
      if (!el) return;
      el.textContent = filled(p[2]) ? p[1]() : '';
    });
  }

  function send(kind) {
    var text = bodyFor(kind);
    if (kind === 'quote') addNoteIfUseful('quote');
    window.location.href = smsHref(text);
  }
  function addNoteIfUseful(kind) {
    /* 견적은 요약만 노트에 담아 두면 나중에 이어서 상담하기 좋습니다. */
    if (kind === 'quote') {
      var s = calcState();
      var sel = $('#qModel');
      var model = sel && sel.selectedIndex > -1 ? sel.options[sel.selectedIndex].text.split(' · ')[0] : '';
      var payTxt = { cash: '현금', install: '할부', lease: '리스', rent: '장기렌트' }[payMode];
      addNote('견적', model + ' · ' + payTxt + ' · 예상 인수 ' + man(s.total));
    }
  }

  /* ---------------- populate selects ---------------- */
  function fillSelects() {
    var opts = FAM.map(function (f) {
      var best = null;
      f.trims.forEach(function (t) {
        ['35', '5', '27'].forEach(function (b) {
          var pr = (t.pr && t.pr[b]) || null;
          if (pr && (!best || applied(pr) < applied(best))) best = Object.assign({}, pr, { trim: t, basis: b });
        });
      });
      if (!best) {
        var ep0 = entryPrice(f);
        return '<option value="' + f.id + '" data-price="' + (ep0 ? Math.round(ep0.price / 10000) : '') + '" data-rate="0">' +
          esc(f.ko) + (ep0 ? ' · ' + man(ep0.price) + '부터' : '') + '</option>';
      }
      return '<option value="' + f.id + '" data-price="' + Math.round(best.pr / 10000) + '" data-rate="' + Math.round((best.pr - applied(best)) / best.pr * 1000) / 10 + '">' +
        esc(f.ko) + ' · ' + man(applied(best)) + '부터 (1월)' + '</option>';
    }).join('');

    ['#qModel', '#dModel', '#sModel'].forEach(function (sel) {
      var el = $(sel);
      if (!el) return;
      var head = sel === '#dModel' ? '<option value="">선택</option>' : '';
      el.innerHTML = head + opts;
    });

    var dl = $('#modelNames');
    if (dl) {
      var names = [];
      FAM.forEach(function (f) {
        f.trims.forEach(function (t) { names.push(t.n.replace('Mercedes-AMG ', 'AMG ').replace('Mercedes-Maybach ', 'Maybach ')); });
      });
      dl.innerHTML = names.slice(0, 400).map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('');
    }
  }

  function syncQuotePrice() {
    var sel = $('#qModel');
    var price = $('#qPrice');
    if (!sel || !price) return;
    var opt = sel.options[sel.selectedIndex];
    if (opt && opt.dataset.price) price.value = opt.dataset.price;
    var disc = $('#qDisc');
    if (disc && opt && opt.dataset.rate != null && opt.dataset.rate !== '') disc.value = opt.dataset.rate;
    var fq = findFamily(sel.value);
    if (fq && fq.trims.length) {
      var cheap = fq.trims.slice().sort(function (a, b) { return a.p - b.p; })[0];
      setCc(cheap.n);
    }
    renderCalc();
  }

  /* ---------------- events ---------------- */
  function bind() {
    // header scroll
    var head = $('#siteHead');
    var onScroll = function () {
      if (head) head.classList.toggle('scrolled', window.scrollY > 20);
      // 첫 화면(메뉴 줄이 아직 아래에 있을 때)에는 아래 상담 버튼을 숨겨 메뉴 줄과 겹치지 않게
      if (head) document.body.classList.toggle('at-hero', head.getBoundingClientRect().top > 1);
      var y = window.scrollY + 160;
      var cur = '';
      $$('main section[id]').forEach(function (s) {
        if (s.offsetTop <= y) cur = s.id;
      });
      $$('.qn').forEach(function (a) {
        a.classList.toggle('on', a.getAttribute('href') === '#' + cur);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // hamburger menu
    var menuBtn = $('#menuBtn'), siteMenu = $('#siteMenu'), scrim = $('#menuScrim');
    function setMenu(open) {
      if (!menuBtn || !siteMenu) return;
      if (open && head) {
        // 메뉴 줄이 아직 화면 위에 붙기 전이면, 메뉴 줄을 맨 위로 올린 뒤 펼침
        var ht = head.getBoundingClientRect().top;
        if (ht > 0) window.scrollTo({ top: window.scrollY + ht, behavior: 'instant' });
        siteMenu.style.top = Math.max(0, head.getBoundingClientRect().bottom) + 'px';
      }
      siteMenu.classList.toggle('open', open);
      if (scrim) scrim.classList.toggle('open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? '전체 메뉴 닫기' : '전체 메뉴 열기');
      siteMenu.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('menu-open', open);
    }
    if (menuBtn && siteMenu) {
      menuBtn.addEventListener('click', function () { setMenu(!siteMenu.classList.contains('open')); });
      if (scrim) scrim.addEventListener('click', function () { setMenu(false); });
      siteMenu.addEventListener('click', function (e) {
        if (e.target.closest('a, button')) setMenu(false);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && siteMenu.classList.contains('open')) { setMenu(false); menuBtn.focus(); }
      });
    }

    // hero YouTube film (무음 자동반복)
    var yt = $('#heroYt');
    if (yt) {
      var fsBtn = $('#heroFs');
      if (fsBtn) {
        fsBtn.addEventListener('click', function () {
          if (document.fullscreenElement || document.webkitFullscreenElement) {
            (document.exitFullscreen || document.webkitExitFullscreen || function () { }).call(document);
          } else if (yt.requestFullscreen) {
            yt.requestFullscreen().catch(function () { });
          }
        });
      }
    }

    // tabs
    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        $$('.tab').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-selected', 'false'); });
        t.classList.add('is-on');
        t.setAttribute('aria-selected', 'true');
        state.cat = t.dataset.cat;
        var sIn = $('#modelSearch');
        if (sIn && sIn.value) { sIn.value = ''; state.q = ''; var sc = $('#searchClear'); if (sc) sc.hidden = true; }
        renderGrid();
      });
    });

    // search
    var search = $('#modelSearch'), clearBtn = $('#searchClear');
    if (search) {
      var tm;
      search.addEventListener('input', function () {
        state.q = search.value.trim();
        if (clearBtn) clearBtn.hidden = !state.q;
        clearTimeout(tm);
        tm = setTimeout(renderGrid, 120);
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        if (search) search.value = '';
        state.q = '';
        clearBtn.hidden = true;
        renderGrid();
        if (search) search.focus();
      });
    }


    // grid → modal
    var grid = $('#modelGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var card = e.target.closest('[data-fam]');
        if (card) openModel(card.dataset.fam);
      });
    }

    // modal close
    if (modal) {
      modal.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-modal]')) closeModel();
        var mt = e.target.closest('[data-mmtab]');
        if (mt) { setModelTab(mt.dataset.mmtab); return; }
        var yb = e.target.closest('[data-basis]');
        if (yb && yb.classList.contains('ybtn')) { curBasis = yb.dataset.basis; renderModelModal(); }
        var add = e.target.closest('[data-add-trim]');
        if (add) {
          var tr = findTrim(add.dataset.addTrim);
          if (tr) {
            addNote('차종', tr.label + ' (' + tr.year + ') · ' + man(tr.price));
            add.textContent = '담김';
            add.classList.add('on');
          }
        }
        var tq = e.target.closest('[data-trim-quote]');
        if (tq) {
          var tr3 = findTrim(tq.dataset.trimQuote);
          if (tr3) {
            closeModel();
            var qs = $('#qModel'), qp = $('#qPrice'), qd = $('#qDisc'), qm = $('#qMemo');
            var basisKey = tq.dataset.basis || '35';
            var prQ = tr3.pr && tr3.pr[basisKey] ? tr3.pr[basisKey] : null;
            if (qs) qs.value = tr3.family.id;
            if (qp) qp.value = Math.round((prQ ? prQ.pr : tr3.price) / 10000);
            if (qd) qd.value = prQ ? Math.round((prQ.pr - applied(prQ)) / prQ.pr * 1000) / 10 : (tr3.d || 0);
            setCc(tr3.name || tr3.n || tr3.label);
            if (qm) {
              var line = '희망 트림: ' + tr3.label + ' (' + yearKo(tr3.year) + ' · ' + basisLabel(basisKey) + ')';
              if (prQ) line += '\n1월 적용가(기본+코어): ' + won(applied(prQ)) + (prQ.mp != null && prQ.mr ? ' / 현금가 ' + won(prQ.fp) : '') + (loyaltyMax(prQ) ? ' / 로열티 해당 시 최대 +' + Math.round(loyaltyMax(prQ) * 100) + '%' : '');
              qm.value = qm.value.replace(/^희망 트림:[^\n]*\n?((12|1)월 (최종가|적용가)[^\n]*\n?)?/, '');
              qm.value = line + (qm.value ? '\n' + qm.value : '');
            }
            renderCalc();
            refreshPreviews();
            openFeature('quote');
            toast(tr3.label + ' 견적을 준비했어요. 연락처만 남겨 주세요.');
          }
          return;
        }
        var sms = e.target.closest('[data-trim-sms]');
        if (sms) {
          var tr2 = findTrim(sms.dataset.trimSms);
          if (tr2) {
            window.location.href = smsHref('[한성자동차 서초 김태훈 부장]\n' + tr2.label + ' (' + tr2.year + ') 시승·견적·제원 문의드립니다.\n\n· 연락처 : ');
          }
        }
        if (e.target.closest('[data-mm-drive]')) {
          var famD = curFamily;
          closeModel();
          openFeature('testdrive', famD);
          return;
        }
        if (e.target.closest('[data-mm-quote]')) {
          var famQ = curFamily;
          closeModel();
          openFeature('quote', famQ);
          return;
        }
        if (e.target.closest('[data-mm-note]')) {
          var fam = curFamily;
          if (fam) {
            var ep = entryPrice(fam);
            addNote('차종', fam.ko + (ep ? ' · ' + ep.year + ' ' + man(ep.price) + '부터' : ''));
            closeModel();
            openNote();
          }
        }
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !modal.hidden) closeModel();
        if (e.key === 'Escape' && featModal && !featModal.hidden) closeFeature();
        if (e.key === 'Escape' && noteModal && !noteModal.hidden) closeNote();
      });
    }

    // feature sheet
    if (featModal) {
      featModal.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-feat]')) closeFeature();
      });
    }

    // #quote #tradein … 로 향하는 링크는 페이지 이동 대신 모달로 연다
    var FEATURE_IDS = ['quote', 'tradein', 'testdrive', 'stock', 'service', 'delivery'];
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = (a.getAttribute('href') || '').slice(1);
      if (FEATURE_IDS.indexOf(id) < 0) return;
      e.preventDefault();
      if (modal && !modal.hidden) closeModel();
      openFeature(id);
    });

    // payment tabs
    $$('.pay').forEach(function (p) {
      p.addEventListener('click', function () {
        $$('.pay').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-selected', 'false'); });
        p.classList.add('is-on');
        p.setAttribute('aria-selected', 'true');
        payMode = p.dataset.pay;
        $$('[data-pay-only]').forEach(function (row) {
          var modes = row.dataset.payOnly.split(' ');
          row.hidden = modes.indexOf(payMode) === -1;
        });
        renderCalc();
        refreshPreviews();
      });
    });

    ['#qPrice', '#qDisc', '#qTerm', '#qDep', '#qModel', '#qRegion', '#qCc', '#qBondRate'].forEach(function (s) {
      var el = $(s);
      if (!el) return;
      el.addEventListener('input', function () { if (s === '#qModel') syncQuotePrice(); else renderCalc(); refreshPreviews(); });
      el.addEventListener('change', function () { if (s === '#qModel') syncQuotePrice(); else renderCalc(); refreshPreviews(); });
    });
    // 초기 상태
    $$('[data-pay-only]').forEach(function (row) {
      row.hidden = row.dataset.payOnly.indexOf('cash') > -1 || (payMode !== 'install' && payMode !== 'lease' && payMode !== 'rent');
    });

    // inputs → preview refresh
    ['#qName', '#qPhone', '#qMemo', '#tNo', '#tCar', '#tYear', '#tKm', '#tNext', '#tNote',
      '#dTrim', '#dDate', '#dTime', '#dName', '#dPhone', '#dNote',
      '#sTrim', '#sExt', '#sInt', '#sWhen', '#sName', '#sPhone', '#dModel'].forEach(function (s) {
        var el = $(s);
        if (!el) return;
        el.addEventListener('input', refreshPreviews);
        el.addEventListener('change', refreshPreviews);
      });

    // send / copy buttons
    document.addEventListener('click', function (e) {
      var s = e.target.closest('[data-send]');
      if (s) { send(s.dataset.send); return; }
      var c = e.target.closest('[data-copy]');
      if (c) {
        var text = bodyFor(c.dataset.copy);
        copyText(text).then(function (ok) {
          toast(ok ? '상담 내용을 복사했습니다. 문자·카톡에 붙여넣으세요.' : '복사가 차단되었습니다. 내용을 길게 눌러 복사해 주세요.');
        });
        return;
      }
      var an = e.target.closest('[data-add-note]');
      if (an) { addNoteIfUseful(an.dataset.addNote); if (an.dataset.addNote !== 'quote') addNote('상담', '카톡·전화 상담 요청'); return; }
      var openN = e.target.closest('[data-open-note]');
      if (openN) { openNote(); return; }
      var closeN = e.target.closest('[data-close-note]');
      if (closeN) { closeNote(); return; }
      var del = e.target.closest('[data-note-del]');
      if (del) {
        note.splice(parseInt(del.dataset.noteDel, 10), 1);
        saveNote(); renderNoteItems();
        return;
      }
      var smsLink = e.target.closest('[data-sms]');
      if (smsLink) {
        e.preventDefault();
        window.location.href = smsHref(noteText());
      }
    });

    // note clear
    var nc = $('#noteClear');
    if (nc) nc.addEventListener('click', function () {
      note = []; saveNote(); renderNoteItems(); toast('상담노트를 비웠습니다.');
    });

    // note modal
    if (noteModal) {
      noteModal.addEventListener('click', function (e) {
        if (e.target.closest('[data-close-note]')) closeNote();
      });
    }

    // reveal
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
      $$('.step, .phase, .panel, .svc, .sec-head, .sec-lead').forEach(function (el) {
        el.classList.add('rv');
        io.observe(el);
      });
    }
  }

  function findTrim(nst) {
    for (var i = 0; i < FAM.length; i++) {
      for (var j = 0; j < FAM[i].trims.length; j++) {
        var t = FAM[i].trims[j];
        if (t.nst === nst) {
          return {
            label: t.n.replace('Mercedes-AMG ', 'AMG ').replace('Mercedes-Maybach ', 'Maybach '),
            year: t.y, price: t.p, d: t.d || 0, pr: t.pr || null, nst: t.nst, family: FAM[i]
          };
        }
      }
    }
    return null;
  }

  /* ---------------- note modal ---------------- */
  var noteModal = $('#noteModal');
  function openNote() {
    if (!noteModal) return;
    lastFocus = document.activeElement;
    renderNoteItems();
    noteModal.hidden = false;
    document.body.classList.add('lock');
    var x = $('.modal-x', noteModal);
    if (x) x.focus();
  }
  function closeNote() {
    if (!noteModal) return;
    noteModal.hidden = true;
    document.body.classList.remove('lock');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ---------------- 월별 재고·이달 조건 (assets/data/monthly.csv) ---------------- */
  var MONTHLY = { month: '', stockAsOf: '' };

  function parseCSV(text) {
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function stockCode(v) {
    v = String(v || '').trim().toLowerCase();
    if (!v) return null;
    if (/예정|soon|입고/.test(v)) return 'soon';
    if (/없|^x$|^0$|out|품절/.test(v)) return 'out';
    if (/있|^o$|^1$|in|보유/.test(v)) return 'in';
    return null;
  }
  function applyMonthly(text) {
    var byNst = {};
    FAM.forEach(function (f) { f.trims.forEach(function (t) { byNst[t.nst] = t; }); });
    var col = null;
    parseCSV(text.replace(/^﻿/, '')).forEach(function (r) {
      var first = (r[0] || '').trim();
      if (!first && r.length < 2) return;
      if (first.charAt(0) === '#') {
        var m1 = first.match(/기준월\s*[:：]\s*(.+)$/); if (m1) MONTHLY.month = m1[1].trim();
        var m2 = first.match(/재고기준일\s*[:：]\s*(.+)$/); if (m2) MONTHLY.stockAsOf = m2[1].trim();
        return;
      }
      if (!col) {
        col = {};
        r.forEach(function (h, i) {
          h = h.trim();
          if (/NST/i.test(h)) col.nst = i;
          else if (/할인/.test(h)) col.d = i;
          else if (/재고/.test(h)) col.s = i;
        });
        return;
      }
      var t = byNst[(r[col.nst] || '').trim()];
      if (!t) return;
      var d = parseFloat(String(r[col.d] || '').replace(/[^\d.]/g, ''));
      t.d = d > 0 && d < 100 ? d : 0;
      t.s = stockCode(r[col.s]);
    });
  }
  function loadMonthly() {
    if (!window.fetch) return;
    fetch('assets/data/monthly.csv', { cache: 'no-cache' })
      .then(function (res) { if (!res.ok) throw 0; return res.arrayBuffer(); })
      .then(function (buf) {
        var text;
        try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); }
        catch (e) { text = new TextDecoder('euc-kr').decode(buf); } // 엑셀 기본 저장(CP949) 대비
        applyMonthly(text);
        renderGrid();
        if (modal && !modal.hidden) renderModelModal();
        var note = $('#priceBasisNote');
        if (note) note.textContent = '1월 프로모션 조건표 기준' + (MONTHLY.month ? ' · 이달 조건 ' + MONTHLY.month : '') + (MONTHLY.stockAsOf ? ' · 재고 ' + MONTHLY.stockAsOf + ' 확인' : '');
      })
      .catch(function () { });
  }

  /* ---------------- init ---------------- */
  function applyLinks() {
    var L = window.KTH_LINKS || {};
    var k = $('#fabKakao');
    if (k) {
      if (L.kakao) {
        k.href = L.kakao; k.target = '_blank'; k.rel = 'noopener';
        delete k.dataset.sms;
      } else {
        var kt = $('#fabKakaoTxt'); if (kt) kt.textContent = '문자 상담';
        k.classList.add('is-sms');
      }
    }
    $$('[data-litly]').forEach(function (a) {
      if (L.litly) { a.href = L.litly; a.hidden = false; }
    });
  }


  /* ---------------- 1월 차종별 프로모션 보드 (누르지 않아도 보이는 요약) ---------------- */
  function renderPromoBoard() {
    var box = $('#promoBoard');
    if (!box) return;
    var GROUPS = [['sedan', '세단'], ['suv', 'SUV'], ['ev', '전기차'], ['coupe', '쿠페·카브리올레·AMG']];
    var month = ((DATA.promo && DATA.promo.month) || '').split('-')[1];
    $$('[data-promo-month]').forEach(function (el) { if (month) el.textContent = (+month) + '월 프로모션'; });
    var ab = $('#affBanner');
    if (ab) {
      if (affActive()) {
        ab.hidden = false;
        ab.href = 'sms:01091971740?body=' + encodeURIComponent('[임직원 특별 +' + Math.round(AFF.rate * 100) + '% 문의] 소속 그룹: / 관심 차종:');
        ab.innerHTML = '<span class="aff-tag">' + affEnd() + '까지</span><span class="aff-txt"><b>' + esc(AFF.groups.replace(/ /g, '')) + '</b> 임직원·CEO <em>+' + Math.round(AFF.rate * 100) + '%</em> 추가 <small>E · GLC · GLE</small></span><i class="aff-go">대상 확인 ›</i>';
      } else { ab.hidden = true; ab.innerHTML = ''; }
    }
    box.innerHTML = GROUPS.map(function (g) {
      var rows = FAM.filter(function (f) { return (f.grp || 'sedan') === g[0]; }).map(function (f) {
        var best = null, low = null, loy = { cr: [], ti: [], tu: [], cq: [], n: [], y: [] }, jc = false, ew = false;
        f.trims.forEach(function (t) {
          ['35', '5', '27'].forEach(function (b) {
            var pr = promoOf(t, b);
            if (!pr) return;
            var amt = pr.pr - applied(pr);
            var rate = amt / pr.pr;
            if (amt > 0 && (!best || rate > best.rate)) best = { rate: rate, amt: pr.amt && !coreRate(pr) ? pr.amt : 0 };
            if (!low || applied(pr) < low) low = applied(pr);
            loy.cr.push(pr.cr || 0); loy.ti.push(pr.ti || 0); loy.tu.push(pr.tu || 0); loy.cq.push(pr.cq || 0); loy.n.push(t.n); loy.y.push(t.y);
            jc = jc || !!pr.jc; ew = ew || !!pr.ew;
          });
        });
        return { f: f, best: best, low: low, loy: loy, jc: jc, ew: ew };
      }).sort(function (a, b) { return (b.best ? b.best.rate : -1) - (a.best ? a.best.rate : -1); });
      if (!rows.length) return '';
      var EN = { sedan: 'SEDAN', suv: 'SUV', ev: 'ELECTRIC', coupe: 'COUPÉ · CABRIOLET · AMG' };
      return '<div class="pb-group pb-g-' + g[0] + '"><h3 class="pb-gh"><span class="pb-gh-t">' + g[1] + '<small>' + EN[g[0]] + '</small></span><span class="pb-gh-n">' + rows.length + '개 차종</span></h3><ul class="pb-list">' + rows.map(function (r) {
        var f = r.f;
        var disc = r.best
          ? (r.best.amt ? '<b class="pb-rate">' + eok(r.best.amt) + '</b>' : '<b class="pb-rate">최대 ' + Math.round(r.best.rate * 100) + '%</b>')
          : '<b class="pb-rate pb-none">이달 할인 없음</b>';
        var price = r.low ? '<span class="pb-price">' + eok(r.low) + '~</span>' : '<span class="pb-price pb-muted">권장가 ' + eok(Math.min.apply(null, f.trims.map(function (t) { return t.p; }))) + '~</span>';
        var chips = [];
        if (r.jc) chips.push('<i class="pb-chip">무이자 할부</i>');
        if (r.ew) chips.push('<i class="pb-chip">보증연장</i>');
        // 기본(가장 낮은) 값을 앞에, 더 높은 트림은 이름을 붙여 따로 (예: 재구매 +1% · AMG +2%)
        var affOn = f.trims.some(function (t) { return affRate(f.id, t); });
        var lc = LOY.map(function (k) {
          var v = r.loy[k[0]], pc = function (x) { return Math.round(x * 100); };
          var pos = v.filter(function (x) { return x > 0; });
          if (!pos.length) return '';
          var lo = Math.min.apply(null, pos);
          var txt = k[1] + ' +' + pc(lo) + '%';
          var higher = {};
          v.forEach(function (x, i) {
            if (pc(x) <= pc(lo)) return;
            var nm = r.loy.n[i];
            var lab = /AMG/.test(nm) ? 'AMG' : nm.replace(/^Mercedes-(Maybach|AMG) /, '').split(' ').slice(0, 2).join(' ');
            higher[pc(x)] = higher[pc(x)] || [];
            if (higher[pc(x)].indexOf(lab) < 0) higher[pc(x)].push(lab);
          });
          Object.keys(higher).forEach(function (h) { txt += ' · ' + higher[h].join('·') + ' +' + h + '%'; });
          if (pos.length < v.length) {
            var ys = {}; v.forEach(function (x, i) { if (x > 0) ys[r.loy.y[i]] = 1; });
            var yk = Object.keys(ys);
            txt += yk.length === 1 && v.some(function (x, i) { return !x && r.loy.y[i] !== yk[0]; }) ? ' (20' + yk[0].slice(2) + '년식)' : (v.every(function (x, i) { return x > 0 || /electric/.test(r.loy.n[i]); }) ? ' (전기차 제외)' : ' (일부 트림)');
          }
          return '<i class="pb-chip pb-chip-loy">' + txt + '</i>';
        }).join('');
        if (lc) chips.push(lc);
        return '<li><button type="button" class="pb-row" data-fam="' + f.id + '">' +
          '<span class="pb-name">' + esc(f.name) + (affOn ? '<i class="pb-aff">임직원 +' + Math.round(AFF.rate * 100) + '%</i>' : '') + (f.ko && f.ko !== f.name && f.ko.replace(/\s/g, '') !== f.name.replace(/\s/g, '') ? '<small>' + esc(f.ko) + '</small>' : '') + '</span>' +
          '<span class="pb-mid">' + disc + price + '</span>' +
          (chips.length ? '<span class="pb-chips">' + chips.join('') + '</span>' : '') +
          '</button></li>';
      }).join('') + '</ul></div>';
    }).join('');
    box.addEventListener('click', function (e) {
      var row = e.target.closest('[data-fam]');
      if (row) openModel(row.dataset.fam);
    });
  }

  function init() {
    applyLinks();
    renderGrid();
    renderPromoBoard();
    loadMonthly();
    fillSelects();
    renderCalc();
    refreshPreviews();
    renderNoteCount();
    renderNoteItems();
    bind();
    var y = $('#year');
    if (y) y.textContent = new Date().getFullYear();
    var basis = $('#priceBasisNote');
    if (basis && DATA.priceBasis) basis.textContent = DATA.priceBasis + ' · 부가세 포함';
    var d = $('#dDate');
    if (d) {
      var t = new Date();
      t.setDate(t.getDate() + 1);
      d.min = new Date().toISOString().slice(0, 10);
      d.value = t.toISOString().slice(0, 10);
    }
    var q = $('#qModel');
    if (q && q.options.length) {
      q.value = 'glc';
      syncQuotePrice();
    }
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
