/* Live call: wires the fake per-minute payments to the tally, receipt and buttons. */
(function () {
  "use strict";
  var SH = window.SH;
  var params = new URLSearchParams(window.location.search);

  var expert = (params.get("expert") || "Maya Okafor").trim() || "Maya Okafor";
  var rate = parseInt(params.get("rate") || "100", 10);
  var limit = parseInt(params.get("limit") || "30", 10);
  if (!rate || rate < 1) rate = 100;
  if (!limit || limit < 1) limit = 30;

  var q = function (sel) { return document.querySelector(sel); };
  var tally = new SH.Tally(q("[data-tally]"));
  var clock = q("[data-clock]");
  var caption = q("[data-caption]");
  var terms = q("[data-terms]");
  var lastLine = q("[data-last-line]");
  var openBtn = q("[data-open-sheet]");
  var reassure = q("[data-reassure]");
  var pill = q("[data-pill]");
  var pillLabel = q("[data-pill-label]");
  var receipt = q("[data-receipt]");
  var receiptCount = q("[data-receipt-count]");
  var sheet = q("[data-sheet]");
  var sheetList = q("[data-sheet-list]");
  var sheetCount = q("[data-sheet-count]");
  var actions = q("[data-actions]");
  var stopBtn = q("[data-stop]");
  var pauseBtn = q("[data-pause]");
  var pauseLabel = q("[data-pause-label]");
  var iconPause = q("[data-icon-pause]");
  var iconPlay = q("[data-icon-play]");
  var announce = q("[data-announce]");
  var title = q("[data-call-title]");

  title.textContent = "Call with " + expert;

  var COPY_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
  var CHECK_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

  function plural(n) { return n === 1 ? "1 minute" : n + " minutes"; }

  function rowEl(row, isNew) {
    var li = document.createElement("li");
    li.className = "rrow" + (isNew ? " is-new" : "");
    li.innerHTML =
      '<div class="rrow-main">' +
        '<div class="rrow-1"><span>Minute ' + row.n + '</span><span class="amt">' + SH.ckb(row.amount) + '</span></div>' +
        '<div class="rrow-2">Paid ' + row.time + ' · <span class="mono">' + row.shortId + '</span></div>' +
      '</div>' +
      '<button class="copy-btn" type="button" aria-label="Copy payment ID for minute ' + row.n + '">' +
        '<span class="idle">' + COPY_SVG + '</span>' +
        '<span class="done">' + CHECK_SVG + 'Copied</span>' +
      '</button>';
    var btn = li.querySelector(".copy-btn");
    btn.addEventListener("click", function () { copyId(btn, row.id); });
    return li;
  }

  function copyId(btn, id) {
    function done() {
      btn.classList.add("is-copied");
      if (announce) announce.textContent = "Payment ID copied.";
      setTimeout(function () { btn.classList.remove("is-copied"); }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(id).then(done, function () { selectFallback(id); });
    } else {
      selectFallback(id);
    }
  }

  function selectFallback(id) {
    var input = document.createElement("input");
    input.value = id;
    input.setAttribute("readonly", "");
    input.style.position = "fixed";
    input.style.left = "-999px";
    document.body.appendChild(input);
    input.select();
    try { document.execCommand("copy"); } catch (e) {}
    input.remove();
  }

  function appendRow(list, row, isNew) {
    var nearBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 48;
    list.appendChild(rowEl(row, isNew));
    if (nearBottom) list.scrollTop = list.scrollHeight;
  }

  function paintCounts(n) {
    var label = "· " + plural(n);
    receiptCount.textContent = label;
    sheetCount.textContent = label;
    openBtn.textContent = "View receipt (" + n + ")";
  }

  function paintTerms(minutes) {
    terms.textContent =
      minutes + " of " + limit + " minutes paid · " +
      SH.ckb(rate) + " per minute · limit " + SH.ckb(rate * limit);
  }

  function paintReassure(paid) {
    reassure.textContent = "You've paid " + SH.ckb(paid) + ". Nothing more is sent after you stop.";
  }

  function setPill(state, label) {
    pill.setAttribute("data-state", state);
    pillLabel.textContent = label;
  }

  function setPaused(paused) {
    pauseLabel.textContent = paused ? "Resume paid call" : "Pause";
    iconPause.hidden = paused;
    iconPlay.hidden = !paused;
    pauseBtn.classList.toggle("btn-primary", paused);
    pauseBtn.classList.toggle("btn-secondary", !paused);
    stopBtn.classList.toggle("btn-primary", !paused);
    stopBtn.classList.toggle("btn-secondary", paused);
  }

  var call = new SH.FakeCall({
    rate: rate,
    limit: limit,
    minute: Math.min(4, limit),
    offsetSeconds: 20,
    on: {
      tick: function (t) { clock.textContent = SH.clock(t); },
      paying: function (n) {
        setPill("paying", "Paying");
        SH.swapText(caption, "Paying for minute " + n + "\u2026");
      },
      paid: function (n, row, total) {
        tally.set(total, true);
        setPill("live", "Live");
        paintCounts(n);
        paintTerms(n);
        paintReassure(total);
        lastLine.textContent = "Last paid: minute " + n + " · " + SH.ckb(row.amount) + " · " + row.time;
        setTimeout(function () {
          SH.swapText(caption, "Minute " + n + " paid · " + SH.ckb(row.amount));
          appendRow(receipt, row, true);
          appendRow(sheetList, row, true);
          if (announce) announce.textContent = "Minute " + n + " paid. " + SH.ckb(total) + " paid so far.";
        }, 200);
      },
      pauseRequested: function () {
        SH.swapText(caption, "Pausing after this minute is paid.");
      },
      paused: function () {
        setPill("paused", "Paused");
        setPaused(true);
        SH.swapText(caption, "Paused at " + call.minute + " minutes. Nothing is sent while paused.");
      },
      resumed: function () {
        setPill("live", "Live");
        setPaused(false);
        SH.swapText(caption, "Minute " + call.minute + " paid · " + SH.ckb(call.rate));
      },
      ended: function (reason, total, minutes) {
        setPill("ended", "Ended");
        setPaused(false);
        actions.classList.add("is-ended");
        var line = reason === "limit"
          ? "Minute limit reached. You paid " + SH.ckb(total) + " for " + plural(minutes) + "."
          : "You paid " + SH.ckb(total) + " for " + plural(minutes) + ". Nothing more will be sent.";
        SH.swapText(caption, line);
        reassure.textContent = line;
        if (announce) announce.textContent = line;
      }
    }
  });

  tally.set(call.paid(), false);
  paintCounts(call.minute);
  paintTerms(call.minute);
  paintReassure(call.paid());
  var last = call.rows[call.rows.length - 1];
  caption.textContent = "Minute " + last.n + " paid · " + SH.ckb(last.amount);
  lastLine.textContent = "Last paid: minute " + last.n + " · " + SH.ckb(last.amount) + " · " + last.time;
  call.rows.forEach(function (row) {
    receipt.appendChild(rowEl(row, false));
    sheetList.appendChild(rowEl(row, false));
  });
  receipt.scrollTop = receipt.scrollHeight;

  pauseBtn.addEventListener("click", function () {
    if (call.state === "paused" || call.pauseAfterPay) call.resume();
    else call.pause();
  });
  stopBtn.addEventListener("click", function () {
    stopBtn.setAttribute("aria-busy", "true");
    stopBtn.querySelector("span:last-child").textContent = "Stopping session\u2026";
    call.end("stop");
  });

  function closeSheet() {
    if (sheet.open) sheet.close();
    openBtn.focus();
  }
  openBtn.addEventListener("click", function () { sheet.showModal(); });
  q("[data-close-sheet]").addEventListener("click", closeSheet);
  sheet.addEventListener("click", function (event) {
    if (event.target === sheet) closeSheet();
  });
  sheet.addEventListener("close", function () { openBtn.focus(); });

  call.start();
})();
