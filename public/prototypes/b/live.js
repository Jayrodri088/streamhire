/* Live call, client view. Prototype only: fake payments, one minute every 4 seconds. */
(function () {
  "use strict";
  var SH = window.SH;

  /* ---------- Session terms from the setup form ---------- */

  var params = new URLSearchParams(location.search);
  var expert = (params.get("expert") || "").trim() || "Maya Reyes";
  var rate = (function () {
    var s = (params.get("rate") || "").replace(",", ".");
    var c = /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : 0;
    return c >= 1 ? c : 100;
  })();
  var limit = (function () {
    var n = parseInt(params.get("minutes") || "", 10);
    return n >= 1 && n <= 240 ? n : 30;
  })();

  var initials = expert.split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join("").toUpperCase();
  var firstName = expert.split(/\s+/)[0];

  var $ = function (id) { return document.getElementById(id); };
  $("expert-name").textContent = expert;
  $("expert-first").textContent = firstName;
  $("initials").textContent = initials || "?";
  $("rate-text").textContent = SH.fmt(rate);
  $("limit-text").textContent = limit;
  $("limit-used").textContent = limit;

  /* ---------- State ---------- */

  var SIM_PER_TICK = 3; // 200 ms tick, 4 s per simulated minute
  var PAY_DELAY = 900;

  var roller = new SH.Roller($("amount"));
  var statusEl = $("status");
  var statusIcon = statusEl.querySelector(".status-icon");
  var list = $("receipt");

  var paid = Math.min(3, limit);
  var sim = (paid - 1) * 60 + 20;
  var startedAt = Date.now() - sim * 1000;
  var state = "live"; // live | paused | ended
  var paying = false;
  var payTimer = null;

  var PAUSE_HTML = '<span class="pause-glyph" aria-hidden="true"></span><span>Pause</span>';
  var RESUME_HTML = '<span class="play-glyph" aria-hidden="true"></span><span>Resume paid call</span>';

  function setStatus(kind, text, srExtra) {
    statusEl.setAttribute("data-kind", kind);
    statusIcon.innerHTML = kind === "paid" ? SH.CHECK_SVG : "";
    $("status-text").textContent = text;
    $("status-sr").textContent = srExtra ? " " + srExtra : "";
  }

  function setPill(s, text) {
    $("pill").setAttribute("data-state", s);
    $("pill-text").textContent = text;
  }

  function renderTotals() {
    var total = SH.fmt(paid * rate);
    $("total").textContent = total;
    $("receipt-count").textContent = paid;
    $("used").textContent = paid;
    $("left").textContent = Math.max(0, limit - paid);
    $("usage-fill").style.width = Math.min(100, (paid / limit) * 100) + "%";
    $("receipt-empty").hidden = paid > 0;
    if (state !== "ended") {
      $("reassure").innerHTML = "You've paid <span class=\"num\">" + total + "</span>. Nothing more is sent after you stop.";
    }
  }

  function addRow(minute, animate) {
    var when = new Date(startedAt + (minute - 1) * 60000);
    list.prepend(SH.receiptRow(minute, rate, when, animate));
  }

  /* ---------- Initial render: static, never counts up from zero ---------- */

  for (var m = 1; m <= paid; m++) addRow(m, false);
  roller.set(paid * rate, false);
  setStatus("paid", "Minute " + paid + " paid");
  $("clock").textContent = SH.clock(sim);
  renderTotals();

  /* ---------- Clock and payments ---------- */

  function payNext() {
    paying = true;
    var next = paid + 1;
    setStatus("paying", "Paying for minute " + next + "\u2026");
    payTimer = setTimeout(function () {
      payTimer = null;
      paying = false;
      paid = next;
      roller.set(paid * rate, true);
      addRow(paid, true);
      renderTotals();
      if (state === "paused") {
        setStatus("paused", "Paused. Minute " + paid + " is paid. Nothing more is sent while paused.");
      } else {
        setStatus("paid", "Minute " + paid + " paid", SH.fmt(paid * rate) + " paid so far.");
      }
    }, PAY_DELAY);
  }

  function tick() {
    if (state !== "live" || paying) return;
    sim += SIM_PER_TICK;
    if (sim >= paid * 60) {
      if (paid >= limit) {
        sim = paid * 60;
        $("clock").textContent = SH.clock(sim);
        end("limit");
        return;
      }
      sim = paid * 60;
      $("clock").textContent = SH.clock(sim);
      payNext();
      return;
    }
    $("clock").textContent = SH.clock(sim);
  }

  var timer = setInterval(tick, 200);

  /* ---------- Buttons ---------- */

  var pauseBtn = $("pause-btn");
  var stopBtn = $("stop-btn");

  function pause() {
    state = "paused";
    setPill("paused", "Paused");
    pauseBtn.innerHTML = RESUME_HTML;
    pauseBtn.className = "btn btn-primary";
    stopBtn.className = "btn btn-secondary";
    if (!paying) setStatus("paused", "Paused. Nothing is sent while paused.");
  }

  function resume() {
    state = "live";
    setPill("live", "Live");
    pauseBtn.innerHTML = PAUSE_HTML;
    pauseBtn.className = "btn btn-secondary";
    stopBtn.className = "btn btn-primary";
    if (!paying) setStatus("paid", "Call resumed. Minute " + paid + " is paid.");
  }

  function end(reason) {
    state = "ended";
    clearInterval(timer);
    if (payTimer) { clearTimeout(payTimer); payTimer = null; paying = false; }
    document.body.setAttribute("data-state", "ended");
    setPill("ended", "Ended");

    var total = SH.fmt(paid * rate);
    var mins = paid === 1 ? "1 minute" : paid + " minutes";
    setStatus(
      "ended",
      reason === "limit" ? "You reached your " + limit + " minute limit" : "Session stopped"
    );
    $("reassure").innerHTML =
      "You paid <span class=\"num\">" + total + "</span> for " + mins + ". Nothing more will be sent.";

    var row = $("action-row");
    row.innerHTML = '<a class="btn btn-primary btn-block" href="index.html#setup">Set up another call</a>';
    renderTotals();
    row.querySelector("a").focus();
  }

  pauseBtn.addEventListener("click", function () {
    if (state === "live") pause();
    else if (state === "paused") resume();
  });

  stopBtn.addEventListener("click", function () {
    if (state !== "ended") end("stopped");
  });
})();
