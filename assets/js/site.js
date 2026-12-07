/* 김태훈 부장 · 벤츠 한성자동차 서초 — 모델 고르기 · 구성 · 견적 · 요청
   데이터: assets/js/data.js(공식 가격) + assets/data/monthly.csv(이달 할인·재고) + assets/js/links.js(연락처) */
(function () {
  'use strict';
  var D = window.KTH_DATA || { families: [] };
  var L = window.KTH_LINKS || {};
  var TEL = (L.tel || '01091971740').replace(/\D/g, '');

  /* ---------- 도구 ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function eok(n) {
    if (n == null || isNaN(n)) return '-';
    var m = Math.round(n / 10000);
    if (m < 10000) return m.toLocaleString('ko-KR') + '만원';
    var e = Math.floor(m / 10000), r = m % 10000;
    return e + '억' + (r ? ' ' + r.toLocaleString('ko-KR') + '만원' : '원');
  }
  function won(n) { return Math.round(n).toLocaleString('ko-KR') + '원'; }
  function cashOf(t) { return t.d ? Math.round(t.p * (1 - t.d / 100) / 10000) * 10000 : t.p; }
  function yearKo(y) { return '20' + String(y).replace(/\D/g, '') + '년식'; }
  function fuelOf(name) {
    var n = String(name).toLowerCase();
    if (n.indexOf('electric') > -1 || n.indexOf('eq technology') > -1 || /^eq[abqs]/.test(n) || n.indexOf('maybach eqs') > -1) return '전기';
    if (/\b\d{3} d\b/.test(name) || /\d{3}\s*d$/.test(name)) return '디젤';
    if (/\b\d{3} e 4matic/.test(n)) return 'PHEV';
    return '가솔린';
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\s\-·]/g, ''); }

  /* ---------- 판매 연식: 최신 2개 연식만 ---------- */
  var ys = {};
  D.families.forEach(function (f) { f.trims.forEach(function (t) { ys[t.y] = 1; }); });
  var YEARS = Object.keys(ys).sort().reverse().slice(0, 2);
  var FAM = D.families.map(function (f) {
    var g = Object.assign({}, f);
    g.trims = f.trims.filter(function (t) { return YEARS.indexOf(t.y) > -1; });
    return g;
  }).filter(function (f) { return f.trims.length; });
  function fam(id) { for (var i = 0; i < FAM.length; i++) if (FAM[i].id === id) return FAM[i]; return null; }

  /* ---------- 필터 ---------- */
  var FAMILY_IDS = ['glb', 'gls', 'eqb', 'v-class', 'maybach-gls'];
  var NEED = {
    family: function (t, f) { return FAMILY_IDS.indexOf(f.id) > -1; },
    ev: function (t) { return fuelOf(t.n) === '전기'; },
    awd: function (t) { return /4MATIC/i.test(t.n); },
    open: function (t, f) { return f.id === 'sl' || /cabriolet|roadster/i.test(t.n); },
    amg: function (t) { return /^Mercedes-AMG/.test(t.n); },
    stock: function (t) { return t.s === 'in'; },
    promo: function (t) { return t.d > 0; }
  };
  var state = { cat: 'all', budget: '', need: '', q: '' };

  function catOk(f) {
    var c = state.cat;
    if (c === 'all') return true;
    if (c === 'suv') return f.cats.indexOf('suv') > -1 || f.cats.indexOf('mpv') > -1;
    return f.cats.indexOf(c) > -1;
  }
  function trimOk(t, f) {
    if (state.budget) {
      var b = state.budget.split('-'), m = cashOf(t) / 10000;
      if (m < +b[0] || m > +b[1]) return false;
    }
    if (state.need && !NEED[state.need](t, f)) return false;
    if (state.q) {
      var q = norm(state.q);
      if (norm(f.name + f.ko + t.n).indexOf(q) < 0 && norm(t.n).indexOf(q) < 0) return false;
    }
    return true;
  }
  function matches() {
    var out = [];
    FAM.forEach(function (f) {
      if (!catOk(f)) return;
      var ts = f.trims.filter(function (t) { return trimOk(t, f); });
      if (ts.length) out.push({ f: f, ts: ts });
    });
    return out;
  }

  /* ---------- 카드 목록 ---------- */
  var FB = { sedan: 'assets/cars/_sedan.svg', suv: 'assets/cars/_suv.svg', ev: 'assets/cars/_suv.svg', coupe: 'assets/cars/_coupe.svg' };
  function kicker(f) {
    if (f.cats.indexOf('maybach') > -1) return 'MERCEDES-MAYBACH';
    if (f.id === 'gt') return 'MERCEDES-AMG';
    if (f.cats.indexOf('ev') > -1) return '전기차';
    return ({ sedan: '세단', suv: 'SUV', coupe: '쿠페·카브리올레' })[f.grp] || '';
  }
  function renderGrid() {
    var list = matches(), grid = $('#grid');
    grid.innerHTML = list.map(function (m) {
      var f = m.f, ts = m.ts;
      var from = Math.min.apply(null, ts.map(cashOf));
      var anyD = ts.some(function (t) { return t.d > 0; });
      var maxD = Math.max.apply(null, ts.map(function (t) { return t.d || 0; }));
      var stock = ts.filter(function (t) { return t.s === 'in'; }).length;
      var tags = '';
      if (maxD > 0) tags += '<span class="tag promo">이달 최대 ' + maxD + '%</span>';
      if (stock) tags += '<span class="tag ok">재고 ' + stock + '</span>';
      return '<button type="button" class="card" data-open="' + f.id + '">' +
        '<div class="card-img"><img src="' + esc(f.img) + '" data-fb="' + (FB[f.grp] || FB.sedan) + '" alt="" loading="lazy" width="1200" height="750" />' +
        (tags ? '<div class="card-tags">' + tags + '</div>' : '') + '</div>' +
        '<div class="card-body"><span class="card-k">' + esc(kicker(f)) + '</span>' +
        '<span class="card-name">' + esc(f.name) + '</span>' +
        '<span class="card-price"><b>' + eok(from) + '</b>' + (anyD ? ' 현금가' : '') + '부터</span>' +
        '<span class="card-more">구성하고 견적 보기 ›</span></div></button>';
    }).join('');
    $$('img[data-fb]', grid).forEach(fallbackImg);
    var filtered = state.cat !== 'all' || state.budget || state.need || state.q;
    $('#count').textContent = list.length + '개 모델' + (filtered ? ' · 조건에 맞는 트림 ' + list.reduce(function (a, m) { return a + m.ts.length; }, 0) + '개' : '');
    $('#resetFilters').hidden = !(state.budget || state.need || state.q);
    $('#empty').hidden = list.length > 0;
  }
  function fallbackImg(img) {
    img.addEventListener('error', function () {
      if (img.dataset.fb && img.src.indexOf(img.dataset.fb) < 0) img.src = img.dataset.fb;
    }, { once: true });
  }

  function setSeg(cat) {
    state.cat = cat;
    $$('#catSeg button').forEach(function (b) {
      var on = b.dataset.cat === cat;
      b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderGrid();
  }
  function setChip(group, v) {
    state[group] = v;
    $$('#filters [data-group="' + group + '"] .chip').forEach(function (c) { c.classList.toggle('is-on', c.dataset.v === v); });
    renderGrid();
  }
  function resetAll() {
    state.q = ''; $('#q').value = '';
    setChip('budget', ''); setChip('need', ''); setSeg('all');
  }

  /* ---------- 상세 · 구성 · 견적 ---------- */
  var P = null; // { f, year, nst, pay, down, term, rate, color }
  function trimsOf(year) { return P.f.trims.filter(function (t) { return t.y === year; }); }
  function curTrim() {
    var ts = trimsOf(P.year);
    for (var i = 0; i < ts.length; i++) if (ts[i].nst === P.nst) return ts[i];
    return ts[0];
  }
  function openPdp(id, opts) {
    var f = fam(id); if (!f) return;
    opts = opts || {};
    var years = YEARS.filter(function (y) { return f.trims.some(function (t) { return t.y === y; }); });
    // 조건에 맞는 첫 트림(없으면 최신 연식 첫 트림)을 기본 선택
    var pick = f.trims.filter(function (t) { return trimOk(t, f); })[0] || f.trims.filter(function (t) { return t.y === years[0]; })[0];
    P = { f: f, years: years, year: pick.y, nst: pick.nst, pay: 'cash', down: 0.3, term: 60, rate: 5.9,
      color: Math.min(f.colorDefault || 0, Math.max(0, (f.colors || []).length - 1)), showAll: false };
    renderPdp();
    openSheet('#pdp');
    if (!opts.noHash) try { history.replaceState(null, '', '#model=' + id); } catch (e) { }
  }

  function quote() {
    var t = curTrim(), cash = cashOf(t);
    var tax = Math.round((t.pe || t.p / 1.1) * (cash / t.p) * 0.07 / 10) * 10;
    var q = { t: t, cash: cash, disc: t.p - cash, tax: tax, total: cash + tax };
    if (P.pay === 'inst') {
      var principal = cash * (1 - P.down), r = P.rate / 100 / 12, n = P.term;
      q.downAmt = cash * P.down; q.principal = principal;
      q.monthly = r ? principal * r / (1 - Math.pow(1 + r, -n)) : principal / n;
    }
    return q;
  }
  var PAY = { cash: '현금', inst: '할부', lease: '리스', rent: '장기렌트' };

  function quoteText() {
    var q = quote(), t = q.t, c = (P.f.colors || [])[P.color];
    var s = '[견적 요청] ' + P.f.name + '\n' +
      '· 트림: ' + t.n + ' (' + yearKo(t.y) + ')\n' +
      (c ? '· 색상: ' + c.n + (c.paid ? ' (유료)' : '') + '\n' : '') +
      '· 정가: ' + eok(t.p) + (t.d ? ' → 이달 현금가 ' + eok(q.cash) + ' (' + t.d + '%)' : '') + '\n' +
      '· 결제: ' + PAY[P.pay];
    if (P.pay === 'inst') s += ' / 선수금 ' + Math.round(P.down * 100) + '% · ' + P.term + '개월 · 금리 ' + P.rate + '% 가정 → 월 약 ' + eok(q.monthly);
    s += '\n정확한 견적 부탁드립니다.';
    return s;
  }

  function stockBadge(t) {
    if (t.s === 'in') return '<span class="bdg ok">재고 있음</span>';
    if (t.s === 'soon') return '<span class="bdg soon">입고 예정</span>';
    if (t.s === 'out') return '<span class="bdg out">재고 문의</span>';
    return '';
  }

  function renderPdp() {
    var f = P.f, q = quote(), t = q.t, colors = f.colors || [], c = colors[P.color];
    var ts = trimsOf(P.year);
    var LIMIT = 6, many = ts.length > LIMIT && !P.showAll;
    var selIdx = ts.indexOf(t);
    var shown = many ? ts.slice(0, LIMIT) : ts;
    if (many && selIdx >= LIMIT) shown = shown.concat([t]);
    var from = Math.min.apply(null, f.trims.map(cashOf));
    var maxD = Math.max.apply(null, f.trims.map(function (x) { return x.d || 0; }));
    var mayb = f.cats.indexOf('maybach') > -1;

    var h = '';
    /* 왼쪽: 사진 · 색상 · 카탈로그 */
    h += '<div class="pdp-media">';
    h += '<div class="pdp-photo"><img id="pdpImg" src="' + esc(c ? c.img : f.img) + '" data-fb="' + esc(f.img) + '" alt="' + esc(f.name + (c ? ' ' + c.n : '')) + '" width="1000" height="625" /></div>';
    if (colors.length) {
      h += '<div class="pdp-color"><p class="pdp-color-name" id="pdpColorName"><b>' + esc(c.n) + '</b>' + (c.paid ? '<small>유료 옵션</small>' : '') + '</p>';
      if (colors.length > 1) {
        h += '<div class="swatches" role="radiogroup" aria-label="외장 색상">' + colors.map(function (k, i) {
          return '<button type="button" class="sw' + (i === P.color ? ' is-on' : '') + '" role="radio" aria-checked="' + (i === P.color) + '" aria-label="' + esc(k.n) + '" title="' + esc(k.n) + '" data-color="' + i + '" style="background:' + esc(k.d) + '"></button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    }
    if (f.catalogs && f.catalogs.length && D.catalogBase) {
      h += '<div class="pdp-docs"><p class="pdp-docs-k">공식 카탈로그 (PDF)</p>' + f.catalogs.map(function (k) {
        return '<a class="doc" href="' + esc(D.catalogBase + encodeURIComponent(k[1])) + '" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>' + esc(k[0]) + '</a>';
      }).join('') + '</div>';
    }
    h += '</div>';

    /* 오른쪽: 구성 */
    h += '<div class="pdp-cfg">';
    h += '<p class="pdp-k' + (maxD ? '' : ' plain') + '">' + (maxD ? '이달 최대 ' + maxD + '% 할인' : esc(mayb ? 'MERCEDES-MAYBACH' : kicker(f))) + '</p>';
    h += '<h2 class="pdp-name" id="pdpName">' + esc(f.name) + '</h2>';
    h += '<p class="pdp-tag">' + esc(f.tag || '') + '</p>';
    h += '<p class="pdp-from">' + eok(from) + '부터 · 트림 ' + f.trims.length + '개</p>';

    if (P.years.length > 1) {
      h += '<div class="step"><h3 class="step-h">연식</h3><div class="seg2 two">' + P.years.map(function (y) {
        return '<button type="button" data-year="' + y + '" class="' + (y === P.year ? 'is-on' : '') + '">' + yearKo(y) + '</button>';
      }).join('') + '</div></div>';
    }

    h += '<div class="step"><h3 class="step-h">트림 <small>' + ts.length + '개 · 정가 부가세 포함</small></h3><div class="opt-list" role="radiogroup" aria-label="트림">';
    h += shown.map(function (x) {
      var on = x === t, cx = cashOf(x);
      var b = stockBadge(x) + (x.d ? '<span class="bdg promo">이달 ' + x.d + '%</span>' : '') + '<span class="bdg">' + fuelOf(x.n) + '</span>';
      return '<button type="button" class="opt' + (on ? ' is-on' : '') + '" role="radio" aria-checked="' + on + '" data-trim="' + esc(x.nst) + '">' +
        '<span class="opt-l"><span class="opt-name">' + esc(x.n) + '</span><span class="opt-badges">' + b + '</span></span>' +
        '<span class="opt-r"><span class="opt-price">' + eok(cx) + '</span>' + (x.d ? '<span class="opt-sub"><s>' + eok(x.p) + '</s></span>' : '<span class="opt-sub">정가</span>') + '</span></button>';
    }).join('');
    h += '</div>';
    if (many) h += '<div class="opt-more"><button type="button" class="link-btn" data-showall>트림 ' + (ts.length - shown.length) + '개 더 보기</button></div>';
    h += '</div>';

    h += '<div class="step"><h3 class="step-h">구매 방법</h3><div class="seg2">' + Object.keys(PAY).map(function (k) {
      return '<button type="button" data-pay="' + k + '" class="' + (k === P.pay ? 'is-on' : '') + '">' + PAY[k] + '</button>';
    }).join('') + '</div>';
    if (P.pay === 'inst') {
      h += '<div class="fin">' +
        '<div class="fin-row"><span>선수금</span><span class="mini-seg">' + [0, 0.1, 0.2, 0.3, 0.5].map(function (v) { return '<button type="button" data-down="' + v + '" class="' + (v === P.down ? 'is-on' : '') + '">' + (v * 100) + '%</button>'; }).join('') + '</span></div>' +
        '<div class="fin-row"><span>기간</span><span class="mini-seg">' + [36, 48, 60].map(function (v) { return '<button type="button" data-term="' + v + '" class="' + (v === P.term ? 'is-on' : '') + '">' + v + '개월</button>'; }).join('') + '</span></div>' +
        '<div class="fin-row"><span>금리(가정)</span><span class="rate"><input type="number" id="pdpRate" min="0" max="20" step="0.1" value="' + P.rate + '" inputmode="decimal" aria-label="연 금리" />%</span></div></div>';
    } else if (P.pay !== 'cash') {
      h += '<p class="fine">' + PAY[P.pay] + ' 월 납입은 금융사 심사·잔존가치·보증금 조건에 따라 달라집니다. 이 견적을 보내 주시면 같은 차량으로 비교 견적을 드립니다.</p>';
    }
    h += '</div>';

    /* 요약 */
    h += '<div class="sum" aria-live="polite"><p class="sum-h">내 구성</p>' +
      '<p class="sum-car">' + esc(t.n) + '<br /><span style="font-weight:500;color:var(--mute);font-size:14px">' + yearKo(t.y) + (c ? ' · ' + esc(c.n) : '') + '</span></p>' +
      '<div class="sum-row"><span>정가</span><span>' + won(t.p) + '</span></div>' +
      (t.d ? '<div class="sum-row minus"><span>이달 할인 (' + t.d + '%)</span><span>−' + won(q.disc) + '</span></div>' : '') +
      '<div class="sum-row"><span>차량 가격</span><span>' + won(q.cash) + '</span></div>' +
      '<div class="sum-row"><span>취득세 (참고, 7%)</span><span>' + won(q.tax) + '</span></div>';
    if (P.pay === 'inst') {
      h += '<div class="sum-row"><span>선수금 ' + Math.round(P.down * 100) + '%</span><span>' + won(q.downAmt) + '</span></div>' +
        '<div class="sum-total"><span>월 납입 (' + P.term + '개월)</span><span><b>' + eok(q.monthly) + '</b><small>금리 ' + P.rate + '% 가정</small></span></div>';
    } else if (P.pay === 'cash') {
      h += '<div class="sum-total"><span>예상 총액</span><span><b>' + eok(q.total) + '</b><small>차량 가격 + 취득세</small></span></div>';
    } else {
      h += '<div class="sum-total"><span>월 납입</span><span><b style="font-size:20px">상담으로 안내</b></span></div>';
    }
    h += '<p class="sum-note">공채·탁송·번호판 등 등록 비용과 개인별 추가 혜택은 상담에서 확정됩니다.' + (fuelOf(t.n) === '전기' ? ' 전기차는 취득세 감면이 적용될 수 있어요.' : '') + '</p></div>';

    h += '<div class="cta-stack"><a class="btn btn-kakao btn-block" href="' + esc(L.kakao || ('sms:' + TEL)) + '" target="_blank" rel="noopener" data-copy="quote">카톡으로 이 견적 받기</a>' +
      '<div class="cta-row"><a class="btn btn-ghost" href="sms:' + TEL + '?body=' + encodeURIComponent(quoteText()) + '">문자로 보내기</a>' +
      '<a class="btn btn-ghost" href="tel:' + TEL + '">전화 상담</a></div></div>';

    /* 더 알아보기 */
    h += '<div class="more">';
    if (f.spec) {
      h += '<details><summary>주요 제원</summary><div class="more-in"><dl class="spec">' + f.spec.rows.map(function (r) {
        return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
      }).join('') + '</dl><p class="fine">기준: ' + esc(f.spec.base) + ' · ' + esc(f.spec.src) + '</p></div></details>';
    }
    h += '<details><summary>이 차 시승해 보기</summary><div class="more-in">원하는 날짜를 고르면 요청 문구를 만들어 드려요.<br /><button type="button" class="link-btn" data-req="drive" data-model="' + f.id + '">시승 신청 ›</button></div></details>';
    h += '<details><summary>원하는 사양이 재고에 없다면</summary><div class="more-in">트림·색상을 알려 주시면 입고되는 대로 먼저 연락드립니다.<br /><button type="button" class="link-btn" data-req="stock" data-model="' + f.id + '">재고·입고 알림 신청 ›</button></div></details>';
    h += '<details><summary>타던 차가 있다면</summary><div class="more-in">현재 차량 시세를 함께 확인해 대차 조건으로 견적을 드립니다.<br /><button type="button" class="link-btn" data-req="trade" data-model="' + f.id + '">내 차 시세 문의 ›</button></div></details>';
    h += '</div>';
    h += '</div>';

    var body = $('#pdpBody'), keep = body.closest('.sheet-panel').scrollTop;
    body.innerHTML = h;
    body.closest('.sheet-panel').scrollTop = keep;
    var img = $('#pdpImg'); if (img) fallbackImg(img);
  }

  $('#pdpBody').addEventListener('click', function (e) {
    var b = e.target.closest('button,a'); if (!b || !P) return;
    var d = b.dataset;
    if (d.color != null) {
      P.color = +d.color;
      var c = P.f.colors[P.color], img = $('#pdpImg');
      img.style.opacity = .35;
      var pre = new Image(); pre.onload = pre.onerror = function () { img.src = c.img; img.alt = P.f.name + ' ' + c.n; img.style.opacity = 1; };
      pre.src = c.img;
      $('#pdpColorName').innerHTML = '<b>' + esc(c.n) + '</b>' + (c.paid ? '<small>유료 옵션</small>' : '');
      $$('.sw', this).forEach(function (s, i) { s.classList.toggle('is-on', i === P.color); s.setAttribute('aria-checked', i === P.color); });
      updateQuoteOnly();
      return;
    }
    if (d.year) { P.year = d.year; var ts = trimsOf(P.year), cur = curTrim(); if (ts.indexOf(cur) < 0) P.nst = ts[0].nst; renderPdp(); return; }
    if (d.trim) { P.nst = d.trim; renderPdp(); return; }
    if (d.showall != null) { P.showAll = true; renderPdp(); return; }
    if (d.pay) { P.pay = d.pay; renderPdp(); return; }
    if (d.down) { P.down = +d.down; renderPdp(); return; }
    if (d.term) { P.term = +d.term; renderPdp(); return; }
    if (d.copy === 'quote') { copyThenNotify(quoteText(), !L.kakao); return; }
  });
  $('#pdpBody').addEventListener('change', function (e) {
    if (e.target.id === 'pdpRate') {
      var v = parseFloat(e.target.value);
      P.rate = isNaN(v) ? 5.9 : Math.max(0, Math.min(20, v)); renderPdp();
    }
  });
  function updateQuoteOnly() { renderPdp(); }

  /* ---------- 요청 시트 (시승·대차·재고·서비스) ---------- */
  var REQ = {
    drive: { t: '시승 신청', s: '모델과 날짜만 고르면 요청 문구가 만들어져요.' },
    trade: { t: '내 차 시세·대차', s: '타던 차 정보를 알려 주시면 시세를 확인해 드려요.' },
    stock: { t: '재고·입고 알림', s: '원하는 사양이 들어오면 가장 먼저 연락드립니다.' },
    service: { t: '서비스·점검', s: '증상을 알려 주시면 서비스센터 예약까지 연결해 드려요.' }
  };
  var R = { type: 'drive', v: {} };
  function modelOptions(sel) {
    return '<option value="">선택해 주세요</option>' + FAM.map(function (f) {
      return '<option value="' + f.id + '"' + (f.id === sel ? ' selected' : '') + '>' + esc(f.name) + '</option>';
    }).join('');
  }
  function openReq(type, model) {
    R.type = type || 'drive';
    if (model) R.v.model = model;
    renderReq();
    openSheet('#req');
  }
  function reqField(k, label, html) { return '<div class="field"><label for="r_' + k + '">' + label + '</label>' + html + '</div>'; }
  function inp(k, ph, type) { return '<input class="input" id="r_' + k + '" data-k="' + k + '" type="' + (type || 'text') + '" placeholder="' + esc(ph || '') + '" value="' + esc(R.v[k] || '') + '" />'; }
  function renderReq() {
    var x = REQ[R.type], v = R.v, h = '';
    h += '<h2 class="req-title" id="reqTitle">' + x.t + '</h2><p class="req-sub">' + x.s + '</p>';
    h += '<div class="req-tabs">' + Object.keys(REQ).map(function (k) {
      return '<button type="button" class="chip' + (k === R.type ? ' is-on' : '') + '" data-rtype="' + k + '">' + REQ[k].t + '</button>';
    }).join('') + '</div>';
    var sel = '<select class="input" id="r_model" data-k="model">' + modelOptions(v.model) + '</select>';
    if (R.type === 'drive') {
      h += reqField('model', '시승할 모델', sel);
      h += '<div class="grid2">' + reqField('date', '희망 날짜', inp('date', '', 'date')) +
        '<div class="field"><span class="lab">시간대</span><div class="mini-seg" style="display:flex;gap:6px;flex-wrap:wrap">' + ['오전', '오후', '저녁'].map(function (s) {
          return '<button type="button" data-time="' + s + '" class="' + (v.time === s ? 'is-on' : '') + '">' + s + '</button>';
        }).join('') + '</div></div></div>';
    } else if (R.type === 'trade') {
      h += '<div class="grid2">' + reqField('mycar', '타는 차', inp('mycar', '예: 그랜저 / BMW 520i')) + reqField('myyear', '연식', inp('myyear', '예: 2021년')) + '</div>';
      h += '<div class="grid2">' + reqField('km', '주행거리', inp('km', '예: 4만km')) + reqField('model', '관심 모델', sel) + '</div>';
    } else if (R.type === 'stock') {
      h += reqField('model', '모델', sel);
      h += reqField('spec', '원하는 트림·색상·옵션', '<textarea class="input" id="r_spec" data-k="spec" placeholder="예: E 300 4MATIC, 흰색 외장 / 베이지 시트">' + esc(v.spec || '') + '</textarea>');
    } else {
      h += '<div class="grid2">' + reqField('svcar', '차량', inp('svcar', '예: E 300 2023년')) + reqField('plate', '차량 번호 (선택)', inp('plate', '예: 12가 3456')) + '</div>';
      h += reqField('symptom', '점검 내용·증상', '<textarea class="input" id="r_symptom" data-k="symptom" placeholder="예: 정기점검 / 경고등 / 타이어 교체">' + esc(v.symptom || '') + '</textarea>');
      h += reqField('date', '희망 날짜', inp('date', '', 'date'));
    }
    h += reqField('name', '성함 (선택)', inp('name', '예: 홍길동'));
    h += '<div class="field"><span class="lab">보낼 내용 미리보기</span><p class="preview" id="reqPreview">' + esc(reqText()) + '</p></div>';
    h += '<div class="cta-stack"><a class="btn btn-kakao btn-block" href="' + esc(L.kakao || ('sms:' + TEL)) + '" target="_blank" rel="noopener" data-rcopy>카톡으로 보내기</a>' +
      '<div class="cta-row"><a class="btn btn-ghost" id="reqSms" href="sms:' + TEL + '?body=' + encodeURIComponent(reqText()) + '">문자로 보내기</a>' +
      '<button type="button" class="btn btn-ghost" data-rcopyonly>내용 복사</button></div></div>';
    $('#reqBody').innerHTML = h;
  }
  function reqText() {
    var v = R.v, f = fam(v.model), m = f ? f.name : '(미정)', s = '[' + REQ[R.type].t + ']\n';
    if (R.type === 'drive') s += '· 모델: ' + m + '\n· 희망: ' + (v.date || '날짜 미정') + (v.time ? ' ' + v.time : '') + '\n';
    else if (R.type === 'trade') s += '· 타는 차: ' + (v.mycar || '-') + ' / ' + (v.myyear || '-') + ' / ' + (v.km || '-') + '\n· 관심 모델: ' + m + '\n';
    else if (R.type === 'stock') s += '· 모델: ' + m + '\n· 원하는 사양: ' + (v.spec || '-') + '\n';
    else s += '· 차량: ' + (v.svcar || '-') + (v.plate ? ' (' + v.plate + ')' : '') + '\n· 내용: ' + (v.symptom || '-') + '\n· 희망: ' + (v.date || '날짜 미정') + '\n';
    if (v.name) s += '· 성함: ' + v.name + '\n';
    return s + '확인 부탁드립니다.';
  }
  function refreshReqPreview() {
    var t = reqText();
    $('#reqPreview').textContent = t;
    $('#reqSms').href = 'sms:' + TEL + '?body=' + encodeURIComponent(t);
  }
  $('#reqBody').addEventListener('input', function (e) {
    var k = e.target.dataset.k; if (!k) return;
    R.v[k] = e.target.value; refreshReqPreview();
  });
  $('#reqBody').addEventListener('change', function (e) {
    var k = e.target.dataset.k; if (!k) return;
    R.v[k] = e.target.value; refreshReqPreview();
  });
  $('#reqBody').addEventListener('click', function (e) {
    var b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.rtype) { R.type = b.dataset.rtype; renderReq(); return; }
    if (b.dataset.time) { R.v.time = R.v.time === b.dataset.time ? '' : b.dataset.time; renderReq(); return; }
    if (b.hasAttribute('data-rcopy')) { copyThenNotify(reqText(), !L.kakao); return; }
    if (b.hasAttribute('data-rcopyonly')) { copy(reqText()).then(function () { toast('내용을 복사했어요.'); }); }
  });

  /* ---------- 시트 열고 닫기 ---------- */
  var lastFocus = null, openStack = [];
  function openSheet(sel) {
    var s = $(sel);
    if (!s.hidden) return;
    lastFocus = document.activeElement;
    s.hidden = false; openStack.push(s);
    document.body.classList.add('lock');
    $('.sheet-panel', s).scrollTop = 0;
    setTimeout(function () { var x = $('.sheet-x', s); if (x) x.focus({ preventScroll: true }); }, 30);
  }
  function closeSheet(s) {
    s = s || openStack[openStack.length - 1]; if (!s) return;
    s.hidden = true;
    openStack = openStack.filter(function (x) { return x !== s; });
    if (!openStack.length) document.body.classList.remove('lock');
    if (s.id === 'pdp') try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $$('.sheet').forEach(function (s) {
    s.addEventListener('click', function (e) { if (e.target.closest('[data-close]')) closeSheet(s); });
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openStack.length) closeSheet(); });

  /* ---------- 복사 · 토스트 ---------- */
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).catch(legacy);
    return Promise.resolve(legacy());
    function legacy() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta);
    }
  }
  function copyThenNotify(text, isSms) {
    copy(text).then(function () {
      toast(isSms ? '내용을 복사했어요. 문자에 붙여넣기 해 주세요.' : '견적 내용이 복사됐어요. 채팅방에 붙여넣기 해 주세요.');
    });
  }
  var toastT;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 3600);
  }

  /* ---------- 이달 조건 · 재고 (monthly.csv) ---------- */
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
  function basisText() {
    var b = (D.priceBasis || '').match(/\d{4}\.\d{1,2}\.\d{1,2}/);
    var s = (b ? b[0] : '') + ' 공식 가격표 · 부가세 포함';
    if (MONTHLY.month) s += ' · 이달 조건 ' + MONTHLY.month.replace('-', '.');
    if (MONTHLY.stockAsOf) s += ' · 재고 ' + MONTHLY.stockAsOf + ' 기준';
    return s;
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
        renderGrid(); renderStats();
        if (P && !$('#pdp').hidden) renderPdp();
      })
      .catch(function () { });
  }
  function renderStats() {
    var n = 0; FAM.forEach(function (f) { n += f.trims.length; });
    var set = function (k, v) { var el = $('[data-stat="' + k + '"]'); if (el) el.textContent = v; };
    set('models', FAM.length); set('trims', n);
    var mm = (MONTHLY.month.match(/-(\d{1,2})/) || [])[1];
    set('month', (mm ? +mm : new Date().getMonth() + 1) + '월');
    $('#basisNote').textContent = basisText();
  }

  /* ---------- 연결 ---------- */
  function applyLinks() {
    $$('[data-kakao]').forEach(function (a) {
      if (L.kakao) { a.href = L.kakao; a.target = '_blank'; a.rel = 'noopener'; }
      else a.href = 'sms:' + TEL;
    });
    $$('[data-litly]').forEach(function (a) { if (L.litly) { a.href = L.litly; a.hidden = false; } });
  }

  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-open]');
    if (o) { openPdp(o.dataset.open); return; }
    var r = e.target.closest('[data-req]');
    if (r) { openReq(r.dataset.req, r.dataset.model); return; }
    if (e.target.closest('[data-reset]') || e.target.closest('#resetFilters')) { resetAll(); return; }
    var sb = e.target.closest('#catSeg button');
    if (sb) { setSeg(sb.dataset.cat); return; }
    var ch = e.target.closest('#filters .chip');
    if (ch) { var g = ch.closest('[data-group]').dataset.group; setChip(g, state[g] === ch.dataset.v && ch.dataset.v ? '' : ch.dataset.v); }
  });
  var qT;
  $('#q').addEventListener('input', function (e) {
    clearTimeout(qT); qT = setTimeout(function () { state.q = e.target.value.trim(); renderGrid(); }, 120);
  });

  var gh = $('#gh');
  function onScroll() { gh.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  applyLinks();
  renderStats();
  renderGrid();
  loadMonthly();
  var hm = location.hash.match(/^#model=([\w-]+)/);
  if (hm && fam(hm[1])) openPdp(hm[1], { noHash: true });
})();
