/* Landing: product preview loop and setup form. Prototype only, fake data. */
(function () {
  "use strict";
  var SH = window.SH;

  /* ---------- Preview card ---------- */

  var RATE = 100; // 1.00 CKB in hundredths
  var START_MIN = 4;
  var LOOP_AT = 12;
  var SIM_PER_TICK = 3; // 200 ms tick, 4 s per simulated minute
  var PAY_DELAY = 900;

  var roller = new SH.Roller(document.getElementById("demo-amount"));
  var clockEl = document.getElementById("demo-clock");
  var statusEl = document.getElementById("demo-status");
  var statusText = statusEl.querySelector(".status-text");
  var statusIcon = statusEl.querySelector(".status-icon");
  var list = document.getElementById("demo-receipt");

  var paid, sim, paying, startedAt;

  function setStatus(kind, text) {
    statusEl.setAttribute("data-kind", kind);
    statusIcon.innerHTML = kind === "paid" ? SH.CHECK_SVG : "";
    statusText.textContent = text;
  }

  function addRow(minute, animate) {
    var when = new Date(startedAt + (minute - 1) * 60000);
    list.prepend(SH.receiptRow(minute, RATE, when, animate));
    while (list.children.length > 3) list.lastElementChild.remove();
  }

  function reset() {
    paid = START_MIN;
    sim = (START_MIN - 1) * 60 + 20;
    paying = false;
    startedAt = Date.now() - sim * 1000;
    list.innerHTML = "";
    for (var m = 1; m <= paid; m++) addRow(m, false);
    roller.set(paid * RATE, false);
    setStatus("paid", "Minute " + paid + " paid");
    clockEl.textContent = SH.clock(sim);
  }

  function tick() {
    if (paying) return;
    sim += SIM_PER_TICK;
    clockEl.textContent = SH.clock(sim);
    if (sim >= paid * 60) {
      if (paid >= LOOP_AT) { reset(); return; }
      paying = true;
      var next = paid + 1;
      setStatus("paying", "Paying for minute " + next + "\u2026");
      setTimeout(function () {
        paid = next;
        roller.set(paid * RATE, true);
        addRow(paid, true);
        setStatus("paid", "Minute " + paid + " paid");
        paying = false;
      }, PAY_DELAY);
    }
  }

  reset();
  setInterval(tick, 200);

  /* ---------- Setup form ---------- */

  var form = document.getElementById("setup-form");
  var rate = document.getElementById("rate");
  var minutes = document.getElementById("minutes");
  var MIN_MINUTES = 1;
  var MAX_MINUTES = 240;

  function parseRate(raw) {
    var s = String(raw).replace(/ckb/i, "").replace(/\s+/g, "").replace(",", ".");
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    var cents = Math.round(parseFloat(s) * 100);
    return cents >= 1 ? cents : null;
  }

  function parseMinutes(raw) {
    var n = parseInt(String(raw).replace(/\D/g, ""), 10);
    if (isNaN(n)) return null;
    return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, n));
  }

  function update() {
    var r = parseRate(rate.value);
    var m = parseMinutes(minutes.value);
    if (r === null || m === null) return;
    var total = SH.fmt(r * m);
    form.querySelectorAll('[data-out="total"]').forEach(function (el) { el.textContent = total; });
    form.querySelectorAll('[data-out="minutes"]').forEach(function (el) { el.textContent = m; });
    form.querySelectorAll('[data-out="rate"]').forEach(function (el) { el.textContent = SH.fmt(r); });
  }

  function showError(input, show) {
    var err = document.getElementById(input.id + "-err");
    input.setAttribute("aria-invalid", show ? "true" : "false");
    if (err) err.hidden = !show;
  }

  rate.addEventListener("input", update);
  minutes.addEventListener("input", update);

  rate.addEventListener("blur", function () {
    var r = parseRate(rate.value);
    showError(rate, r === null);
    if (r !== null) { rate.value = SH.fmtNum(r); update(); }
  });

  minutes.addEventListener("blur", function () {
    var m = parseMinutes(minutes.value);
    minutes.value = m === null ? 30 : m;
    update();
  });

  form.querySelectorAll("[data-step]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var m = parseMinutes(minutes.value) || 30;
      var step = parseInt(btn.getAttribute("data-step"), 10);
      minutes.value = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, m + step));
      update();
    });
  });

  form.addEventListener("submit", function (e) {
    var you = document.getElementById("you");
    var expert = document.getElementById("expert");
    var bad = [];
    showError(you, !you.value.trim());
    if (!you.value.trim()) bad.push(you);
    showError(expert, !expert.value.trim());
    if (!expert.value.trim()) bad.push(expert);
    var r = parseRate(rate.value);
    showError(rate, r === null);
    if (r === null) bad.push(rate);
    if (bad.length) {
      e.preventDefault();
      bad[0].focus();
    }
  });

  update();
})();
