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
  var YEARS = ['MY27', 'MY26', 'MY25'];
  var yearLabel = { MY27: 'MY27 (2027년형)', MY26: 'MY26 (2026년형)', MY25: 'MY25 (2025년형)' };
  var yearShort = { MY27: 'MY27', MY26: 'MY26', MY25: 'MY25' };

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
  var state = { cat: 'all', q: '', latestOnly: false };

  function familyMatches(f) {
    if (state.latestOnly && !f.trims.some(function (t) { return t.y === 'MY27'; })) return false;
    if (state.cat !== 'all' && f.cats.indexOf(state.cat) === -1) return false;
    if (state.q) {
      var q = state.q.toLowerCase().replace(/\s+/g, '');
      var hay = (f.name + ' ' + f.ko + ' ' + f.tag).toLowerCase().replace(/\s+/g, '');
      var inTrim = f.trims.some(function (t) { return t.n.toLowerCase().replace(/\s+/g, '').indexOf(q) > -1; });
      if (hay.indexOf(q) === -1 && !inTrim) return false;
    }
    return true;
  }

  function renderGrid() {
    var grid = $('#modelGrid');
    if (!grid) return;
    var list = FAM.filter(familyMatches);
    var html = list.map(function (f) {
      var ep = entryPrice(f);
      var tags = [];
      var allEv = f.trims.every(function (t) { return fuelOf(t.n) === '전기'; });
      var allAmg = f.trims.every(function (t) { return /^Mercedes-AMG/.test(t.n); });
      if (allEv) tags.push('<span class="tagx ev">ELECTRIC</span>');
      if (f.cats.indexOf('maybach') > -1) tags.push('<span class="tagx">MAYBACH</span>');
      else if (allAmg) tags.push('<span class="tagx amg">AMG</span>');
      var total = f.trims.length;
      return '<button class="mcard" type="button" data-fam="' + f.id + '" aria-label="' + esc(f.ko) + ' 상담자료 열기">' +
        '<span class="mcard-top">' +
        '<span class="mcard-letter">' + esc(f.letter) + '</span>' +
        (tags.length ? '<span class="mcard-tags">' + tags.join('') + '</span>' : '') +
        '<span class="mcard-name">' + esc(f.ko) + '<small>' + esc(f.name) + '</small></span>' +
        '</span>' +
        '<span class="mcard-body">' +
        '<span class="mcard-tag">' + esc(f.tag) + '</span>' +
        '<span class="mcard-meta">' +
        '<span class="mcard-price">' + (ep ? man(ep.price) + '<small>' + ep.year + ' 기준 최저 트림</small>' : '-') + '</span>' +
        '<span class="mcard-count">트림 ' + total + '개</span>' +
        '</span>' +
        '</span></button>';
    }).join('');
    grid.innerHTML = html;
    $('#gridEmpty').hidden = list.length > 0;

    var stat = $('#lineupStat');
    if (stat) stat.textContent = '차종 ' + FAM.length + '종 · 트림 ' + FAM.reduce(function (a, f) { return a + f.trims.length; }, 0) + '개 정리';
  }

  /* ---------------- model modal ---------------- */
  var modal = $('#modelModal');
  var lastFocus = null;
  var curFamily = null;
  var curYear = null;

  function openModel(id) {
    var f = findFamily(id);
    if (!f || !modal) return;
    curFamily = f;
    curYear = latestTrims(f).year;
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

  function renderModelModal() {
    var f = curFamily;
    var body = $('#modalBody');
    if (!f || !body) return;
    var years = YEARS.filter(function (y) { return f.trims.some(function (t) { return t.y === y; }); });
    var trims = f.trims.filter(function (t) { return t.y === curYear; });

    var yearHtml = years.map(function (y) {
      var c = f.trims.filter(function (t) { return t.y === y; }).length;
      return '<button class="ybtn' + (y === curYear ? ' is-on' : '') + '" type="button" data-year="' + y + '">' +
        yearShort[y] + ' · ' + c + '</button>';
    }).join('');

    var specHtml = '';
    if (f.spec) {
      specHtml = '<div class="spec-box"><h4>주요 제원 · ' + esc(f.spec.base) + '</h4><dl class="spec-rows">' +
        f.spec.rows.map(function (r) {
          return '<div class="spec-row"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>';
        }).join('') +
        '</dl><p class="spec-src">출처: ' + esc(f.spec.src) + ' · 트림·옵션·연식에 따라 달라질 수 있습니다.</p></div>';
    } else {
      specHtml = '<div class="spec-box"><h4>주요 제원</h4><p class="spec-src" style="margin:0;font-size:12px;color:var(--ink-2);line-height:1.7">' +
        '이 차종의 상세 제원표는 상담 시 연식·트림에 맞춰 그대로 보내 드립니다. 아래 트림에서 <b style="color:var(--gold-2)">문자</b>를 누르면 제원 요청까지 함께 접수됩니다.</p></div>';
    }

    var rows = trims.map(function (t) {
      var price = man(t.p) + '<small>' + won(t.p) + '원 · 부가세 포함</small>';
      if (t.p35) price += '<small>개별소비세 3.5% 기준 ' + man(t.p35) + '</small>';
      var label = t.n.replace('Mercedes-AMG ', 'AMG ').replace('Mercedes-Maybach ', 'Maybach ');
      var bits = [t.y, fuelOf(t.n)];
      if (/4MATIC/.test(t.n)) bits.push('4MATIC');
      return '<tr>' +
        '<td><div class="trim-name">' + esc(label) + '<small>' + esc(bits.join(' · ')) + ' · ' + esc(t.nst) + '</small></div></td>' +
        '<td><div class="trim-price">' + price + '</div></td>' +
        '<td><div class="mini-row">' +
        '<button class="mini" type="button" data-add-trim="' + esc(t.nst) + '">담기</button>' +
        '<button class="mini" type="button" data-trim-sms="' + esc(t.nst) + '">문자</button>' +
        '</div></td></tr>';
    }).join('');

    body.innerHTML =
      '<div class="mm-head">' +
      '<div class="mm-title"><p class="mm-kicker">' + esc(kickerOf(f)) + '</p><h2>' + esc(f.ko) + '</h2><p>' + esc(f.tag) + '</p></div>' +
      '</div>' +
      '<div class="mm-years">' + yearHtml + '</div>' +
      '<p class="mm-note">' + esc(yearLabel[curYear] || '') + ' · ' + trims.length + '개 트림 · 권장 소비자가격(부가세 포함)</p>' +
      specHtml +
      '<table class="trim-table"><thead><tr><th>트림</th><th>권장 소비자가격</th><th>문의</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="mm-foot">' +
      '<button class="btn btn-gold" type="button" data-mm-drive>이 차종 시승 신청</button>' +
      '<button class="btn btn-line" type="button" data-mm-quote>견적 상담으로</button>' +
      '<button class="btn btn-line" type="button" data-mm-note>상담노트에 담기</button>' +
      '</div>' +
      '<p class="fine">이달의 금융·트레이드인·재구매 조건은 공식 가격표에 없는 변동 항목이라 표시하지 않았습니다. 1:1 상담에서 그날 기준으로 바로 확인해 드립니다.</p>';
  }

  /* ---------------- quote calculator ---------------- */
  var payMode = 'cash';

  function calcState() {
    var priceMan = parseFloat(($('#qPrice') || {}).value) || 0;
    var disc = parseFloat(($('#qDisc') || {}).value) || 0;
    var rate = parseFloat(($('#qRate') || {}).value) || 0;
    var term = parseInt(($('#qTerm') || {}).value, 10) || 48;
    var dep = parseFloat(($('#qDep') || {}).value) || 0;
    var res = parseFloat(($('#qRes') || {}).value) || 0;
    var base = priceMan * 10000;
    var applied = base * (1 - disc / 100);
    var tax = applied * 0.07;
    var total = applied + tax;
    return { base: base, applied: applied, tax: tax, total: total, disc: disc, rate: rate, term: term, dep: dep, res: res };
  }

  function renderCalc() {
    var box = $('#calcBox');
    if (!box) return;
    var s = calcState();
    var rows = '';
    rows += '<div class="calc-row"><span>차량가 (부가세 포함)</span><span>' + man(s.applied) + '</span></div>';
    if (s.disc > 0) rows += '<div class="calc-row"><span>할인 ' + s.disc + '% 적용</span><span>-' + man(s.base * s.disc / 100) + '</span></div>';
    rows += '<div class="calc-row"><span>취득세 (7% 참고)</span><span>' + man(s.tax) + '</span></div>';
    rows += '<div class="calc-row big"><span>예상 인수 금액</span><span>' + man(s.total) + '</span></div>';

    var extra = '';
    if (payMode === 'install') {
      var P = s.total, r = (s.rate / 100) / 12, n = s.term;
      var m = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
      extra = '<div class="calc-row"><span>월 납입 (원리금균등 ' + n + '개월 · 연 ' + s.rate + '%)</span><span>약 ' + man(m) + '</span></div>' +
        '<p class="calc-note">선수금·잔가 없이 계산한 참고 금액입니다. 실제 금리·선수금·심사 결과에 따라 달라집니다.</p>';
    } else if (payMode === 'lease' || payMode === 'rent') {
      var r2 = (s.rate / 100) / 12, n2 = s.term;
      var deposit = s.applied * s.dep / 100;
      var residual = s.applied * s.res / 100;
      var financed = s.applied - deposit;
      var principal = Math.max(financed - residual, 0);
      var monthly = principal / n2 + financed * r2;
      extra = '<div class="calc-row"><span>보증금 ' + s.dep + '%</span><span>' + man(deposit) + '</span></div>' +
        '<div class="calc-row"><span>잔존가치 ' + s.res + '%</span><span>' + man(residual) + '</span></div>' +
        '<div class="calc-row"><span>월 납입 참고 (' + n2 + '개월)</span><span>약 ' + man(monthly) + '</span></div>' +
        '<p class="calc-note">' + (payMode === 'lease' ? '리스' : '장기렌트') + '는 보증금·잔존가치·약정 주행거리·보험 포함 여부로 금액이 크게 달라집니다. 위 숫자는 구조를 이해하기 위한 단순 참고치이며, 실제 조건은 상담으로 확정해 드립니다.</p>';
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
      '· 예상 인수 금액 : ' + man(s.total)
    ];
    if (payMode === 'install') {
      var P = s.total, r = (s.rate / 100) / 12, n = s.term;
      var m = r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
      lines.push('· 할부 참고 : ' + n + '개월 / 연 ' + s.rate + '% → 월 약 ' + man(m));
    }
    if (payMode === 'lease' || payMode === 'rent') {
      lines.push('· ' + payTxt + ' 희망 : ' + s.term + '개월 / 보증금 ' + s.dep + '% / 잔존가치 ' + s.res + '%');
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
      var ep = entryPrice(f);
      return '<option value="' + f.id + '" data-price="' + (ep ? Math.round(ep.price / 10000) : '') + '">' +
        esc(f.ko) + (ep ? ' · ' + man(ep.price) + '부터' : '') + '</option>';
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
    renderCalc();
  }

  /* ---------------- events ---------------- */
  function bind() {
    // header scroll
    var head = $('#siteHead');
    var onScroll = function () {
      if (head) head.classList.toggle('scrolled', window.scrollY > 20);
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

    // menu
    var menuBtn = $('#menuBtn'), nav = $('#nav');
    if (menuBtn && nav) {
      menuBtn.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      nav.addEventListener('click', function (e) {
        if (e.target.tagName === 'A') { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', 'false'); }
      });
    }

    // tabs
    $$('.tab').forEach(function (t) {
      t.addEventListener('click', function () {
        $$('.tab').forEach(function (x) { x.classList.remove('is-on'); x.setAttribute('aria-selected', 'false'); });
        t.classList.add('is-on');
        t.setAttribute('aria-selected', 'true');
        state.cat = t.dataset.cat;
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

    // latest only
    var only = $('#onlyMy27');
    if (only) only.addEventListener('change', function () { state.latestOnly = only.checked; renderGrid(); });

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
        var yb = e.target.closest('[data-year]');
        if (yb) { curYear = yb.dataset.year; renderModelModal(); }
        var add = e.target.closest('[data-add-trim]');
        if (add) {
          var tr = findTrim(add.dataset.addTrim);
          if (tr) {
            addNote('차종', tr.label + ' (' + tr.year + ') · ' + man(tr.price));
            add.textContent = '담김';
            add.classList.add('on');
          }
        }
        var sms = e.target.closest('[data-trim-sms]');
        if (sms) {
          var tr2 = findTrim(sms.dataset.trimSms);
          if (tr2) {
            window.location.href = smsHref('[한성자동차 서초 김태훈 부장]\n' + tr2.label + ' (' + tr2.year + ') 시승·견적·제원 문의드립니다.\n\n· 연락처 : ');
          }
        }
        if (e.target.closest('[data-mm-drive]')) {
          closeModel();
          var dsel = $('#dModel');
          if (dsel && curFamily) dsel.value = curFamily.id;
          var dsec = $('#testdrive');
          if (dsec) dsec.scrollIntoView({ behavior: 'smooth' });
          refreshPreviews();
        }
        if (e.target.closest('[data-mm-quote]')) {
          closeModel();
          var qsel = $('#qModel');
          if (qsel && curFamily) { qsel.value = curFamily.id; syncQuotePrice(); }
          var qsec = $('#quote');
          if (qsec) qsec.scrollIntoView({ behavior: 'smooth' });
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
        if (e.key === 'Escape' && noteModal && !noteModal.hidden) closeNote();
      });
    }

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

    ['#qPrice', '#qDisc', '#qRate', '#qTerm', '#qDep', '#qRes', '#qModel'].forEach(function (s) {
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
            year: t.y, price: t.p, family: FAM[i]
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

  /* ---------------- init ---------------- */
  function init() {
    renderGrid();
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
