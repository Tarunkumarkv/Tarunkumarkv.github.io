(function () {
  'use strict';

  /* ---------- 1. Reading Progress Ruler ---------- */
  var progressBar = document.getElementById('scroll-progress');
  function updateProgress() {
    if (!progressBar) return;
    var scrollTop = window.scrollY || document.documentElement.scrollTop;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    var pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    progressBar.style.width = pct.toFixed(2) + '%';
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  /* ---------- 2. Paper / Cleanroom Lab Surface Toggle ---------- */
  var themeToggle = document.getElementById('theme-toggle');
  var htmlEl = document.documentElement;
  if (themeToggle) {
    var spans = themeToggle.querySelectorAll('span[data-surface]');
    function applyTheme(mode) {
      htmlEl.setAttribute('data-theme', mode);
      spans.forEach(function (s) {
        s.classList.toggle('is-on', s.getAttribute('data-surface') === mode);
      });
      try { localStorage.setItem('tk_surface_mode', mode); } catch (e) {}
    }

    try {
      var saved = localStorage.getItem('tk_surface_mode');
      if (saved === 'cleanroom' || saved === 'paper') applyTheme(saved);
    } catch (e) {}

    themeToggle.addEventListener('click', function () {
      var next = htmlEl.getAttribute('data-theme') === 'cleanroom' ? 'paper' : 'cleanroom';
      applyTheme(next);
    });
  }

  /* ---------- 3. Interactive Silicon Die Floorplan ---------- */
  var macros = document.querySelectorAll('.die-macro');
  var traces = document.querySelectorAll('.die-trace');
  var inspectorId = document.getElementById('inspector-id');
  var inspectorSpec = document.getElementById('inspector-spec');

  function activateMacro(macroEl) {
    var key = macroEl.getAttribute('data-macro');
    macros.forEach(function (m) { m.classList.toggle('is-active', m === macroEl); });
    traces.forEach(function (t) {
      t.classList.toggle('is-lit', t.getAttribute('data-trace') === key);
    });
    if (inspectorId) inspectorId.textContent = macroEl.getAttribute('data-id') || '';
    if (inspectorSpec) inspectorSpec.textContent = macroEl.getAttribute('data-spec') || '';
  }

  function jumpToMacro(macroEl) {
    var targetId = macroEl.getAttribute('data-target');
    if (!targetId) return;
    // Reset project filter if hidden
    var allBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allBtn && !allBtn.classList.contains('is-active')) allBtn.click();
    var targetEl = document.getElementById(targetId);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetEl.classList.add('is-flash');
      setTimeout(function () { targetEl.classList.remove('is-flash'); }, 1400);
    }
  }

  macros.forEach(function (m) {
    m.addEventListener('mouseenter', function () { activateMacro(m); });
    m.addEventListener('focus', function () { activateMacro(m); });
    m.addEventListener('click', function () {
      activateMacro(m);
      jumpToMacro(m);
    });
    m.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        activateMacro(m);
        jumpToMacro(m);
      }
    });
  });

  /* ---------- 4. Project Domain Filter ---------- */
  var filterBtns = document.querySelectorAll('.filter-btn');
  var projectItems = document.querySelectorAll('.project-item');
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var filter = btn.getAttribute('data-filter');
      filterBtns.forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      projectItems.forEach(function (item) {
        var cat = item.getAttribute('data-category');
        item.classList.toggle('is-hidden', !(filter === 'all' || cat === filter));
      });
    });
  });

  /* ---------- 5. Project 01: ASIC Flow Tabs & Stage Stepper ---------- */
  var asicTabBtns = document.querySelectorAll('[data-asic-tab]');
  var flowPane = document.getElementById('asic-pane-flow');
  var wavePane = document.getElementById('asic-pane-wave');

  asicTabBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var tab = btn.getAttribute('data-asic-tab');
      asicTabBtns.forEach(function (b) {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });
      if (flowPane) flowPane.classList.toggle('is-active', tab === 'flow');
      if (wavePane) wavePane.classList.toggle('is-active', tab === 'wave');
    });
  });

  var stageDescriptions = [
    '<strong>STAGE 01 // RTL:</strong> Modular synchronous Verilog HDL architecture partitioning FSM control, 10-bit trigger pulse generation, 16-bit echo width counting, and combinational distance comparators at 20 MHz.',
    '<strong>STAGE 02 // SIMULATION:</strong> Verified cycle-accurate FSM state transitions, trigger timing, echo pulse-width counting, and alarm thresholds using Icarus Verilog testbenches and GTKWave waveform inspection.',
    '<strong>STAGE 03 // SYNTHESIS:</strong> Translated behavioral Verilog RTL into a gate-level standard-cell netlist using Yosys inside the open-source ASIC flow.',
    '<strong>STAGE 04 // PHYSICAL LAYOUT:</strong> Executed automated RTL-to-GDSII physical implementation via OpenLane 2, inspecting layout geometry and physical verification checks in Magic and KLayout.'
  ];
  var stageBtns = document.querySelectorAll('.stage-btn');
  var stageDetail = document.getElementById('asic-stage-detail');

  stageBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var idx = parseInt(btn.getAttribute('data-stage'), 10);
      stageBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      if (stageDetail && stageDescriptions[idx]) {
        stageDetail.innerHTML = stageDescriptions[idx];
      }
    });
  });

  /* ---------- 6. Project 01: Interactive 20 MHz Timing Waveform Cursor ---------- */
  var waveWrap = document.getElementById('wave-wrap');
  var waveSvg = document.getElementById('wave-svg');
  var waveCursor = document.getElementById('wave-cursor');
  var wState = document.getElementById('w-state');
  var wTrig = document.getElementById('w-trig');
  var wEcho = document.getElementById('w-echo');
  var wAlarm = document.getElementById('w-alarm');

  function updateWaveformAtClientX(clientX) {
    if (!waveSvg || !waveCursor) return;
    var rect = waveSvg.getBoundingClientRect();
    var svgX = ((clientX - rect.left) / rect.width) * 700;
    var clamped = Math.max(124, Math.min(692, svgX));
    waveCursor.setAttribute('x1', clamped.toFixed(1));
    waveCursor.setAttribute('x2', clamped.toFixed(1));

    var state = 'IDLE';
    var trig = '0';
    var echo = '0';
    var alarm = '0';

    if (clamped < 215) {
      state = 'IDLE';
    } else if (clamped < 312) {
      state = 'TRIGGER';
      trig = '1';
    } else if (clamped < 435) {
      state = 'WAIT_ECHO';
    } else if (clamped < 560) {
      state = 'ECHO_COUNT';
      echo = '1';
    } else {
      state = 'COMPARE / ALARM';
      alarm = '1';
    }

    if (wState) wState.textContent = state;
    if (wTrig) wTrig.textContent = trig;
    if (wEcho) wEcho.textContent = echo;
    if (wAlarm) wAlarm.textContent = alarm;
  }

  if (waveWrap) {
    waveWrap.addEventListener('mousemove', function (ev) {
      updateWaveformAtClientX(ev.clientX);
    });
    waveWrap.addEventListener('touchmove', function (ev) {
      if (ev.touches && ev.touches[0]) updateWaveformAtClientX(ev.touches[0].clientX);
    }, { passive: true });
  }

  /* ---------- 7. Project 02: Live Radix-2 Booth's Algorithm Trace ---------- */
  var boothBody = document.getElementById('booth-tbody');
  var boothSummary = document.getElementById('booth-summary');
  var boothBtns = document.querySelectorAll('[data-booth]');

  function toBinSigned(val, bits) {
    var mask = (1 << bits) - 1;
    var s = (val & mask).toString(2);
    while (s.length < bits) s = '0' + s;
    return s;
  }

  function renderBooth(mVal, qVal) {
    if (!boothBody || !boothSummary) return;
    var n = 4;
    var mask = (1 << n) - 1;
    var A = 0;
    var Q = qVal & mask;
    var Qm1 = 0;
    var rows = [];

    rows.push({
      cycle: 'INIT',
      pair: (Q & 1) + '' + Qm1,
      op: 'LOAD M, Q',
      isMath: false,
      a: toBinSigned(A, n),
      q: toBinSigned(Q, n),
      qm1: Qm1
    });

    for (var step = 1; step <= n; step++) {
      var q0 = Q & 1;
      var pair = '' + q0 + Qm1;
      var opLabel = 'NOP + ASR';
      var isMath = false;

      if (pair === '01') {
        A = (A + mVal) & mask;
        opLabel = 'A = A + M, ASR';
        isMath = true;
      } else if (pair === '10') {
        A = (A - mVal) & mask;
        opLabel = 'A = A - M, ASR';
        isMath = true;
      }

      // Sign-extend A for arithmetic right shift across (A, Q, Qm1)
      var newQm1 = Q & 1;
      var aLsb = A & 1;
      var aMsb = (A >> (n - 1)) & 1;
      Q = ((aLsb << (n - 1)) | (Q >> 1)) & mask;
      A = ((aMsb << (n - 1)) | (A >> 1)) & mask;
      Qm1 = newQm1;

      rows.push({
        cycle: 'C' + step,
        pair: pair,
        op: opLabel,
        isMath: isMath,
        a: toBinSigned(A, n),
        q: toBinSigned(Q, n),
        qm1: Qm1
      });
    }

    var product = mVal * qVal;
    var prodBin = toBinSigned(A, n) + toBinSigned(Q, n);
    var fmtSign = function (v) { return v < 0 ? '&minus;' + Math.abs(v) : '' + v; };

    boothSummary.innerHTML =
      'M = ' + fmtSign(mVal) + ' (' + toBinSigned(mVal, n) + ') &middot; ' +
      'Q = ' + fmtSign(qVal) + ' (' + toBinSigned(qVal, n) + ') &rarr; ' +
      'Product = <strong>' + fmtSign(product) + ' (' + prodBin + ')</strong>';

    boothBody.innerHTML = rows.map(function (r) {
      return '<tr>' +
        '<td>' + r.cycle + '</td>' +
        '<td>' + r.pair + '</td>' +
        '<td><span class="op-tag' + (r.isMath ? ' is-math' : '') + '">' + r.op + '</span></td>' +
        '<td>' + r.a + '</td>' +
        '<td>' + r.q + '</td>' +
        '<td>' + r.qm1 + '</td>' +
        '</tr>';
    }).join('');
  }

  boothBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      boothBtns.forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      var parts = btn.getAttribute('data-booth').split(',');
      renderBooth(parseInt(parts[0], 10), parseInt(parts[1], 10));
    });
  });
  renderBooth(-5, 3);

  /* ---------- 8. Copy Email ---------- */
  var copyBtn = document.getElementById('copy-email-btn');
  if (copyBtn && navigator.clipboard) {
    copyBtn.addEventListener('click', function () {
      var email = copyBtn.getAttribute('data-email');
      navigator.clipboard.writeText(email).then(function () {
        var orig = copyBtn.textContent;
        copyBtn.textContent = 'Copied';
        setTimeout(function () { copyBtn.textContent = orig; }, 1800);
      });
    });
  }

  /* ---------- 9. Subtle Section Reveal & Active Nav ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-visible'); });
  }
})();
