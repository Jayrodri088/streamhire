/* StreamHire prototype B: shared helpers. Fake data only. */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function fmtNum(cents) {
    return (cents / 100).toFixed(2);
  }

  function fmt(cents) {
    return fmtNum(cents) + "\u00a0CKB";
  }

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function clock(totalSeconds) {
    var s = Math.max(0, Math.floor(totalSeconds));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return h > 0 ? h + ":" + pad(m) + ":" + pad(sec) : pad(m) + ":" + pad(sec);
  }

  function timeOfDay(date) {
    return pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":" + pad(date.getSeconds());
  }

  function fakeId() {
    var hex = "0123456789abcdef";
    var out = "";
    for (var i = 0; i < 8; i++) out += hex[Math.floor(Math.random() * 16)];
    return out.slice(0, 4) + "\u2026" + out.slice(4);
  }

  var CHECK_SVG =
    '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* Amount display: only the digits that changed roll up, right to left. */
  function Roller(root) {
    this.root = root;
    this.num = root.querySelector(".amount-num");
    this.sig = root.querySelector(".amount-sig");
    this.value = null;
  }

  Roller.prototype.cellHtml = function (ch) {
    return '<span class="cell"><span class="g g-in">' + ch + "</span></span>";
  };

  Roller.prototype.set = function (cents, animate) {
    var next = fmtNum(cents);
    var prev = this.value;
    this.value = next;
    this.root.setAttribute("aria-label", fmt(cents));
    this.root.setAttribute("data-len", String(next.length));

    var quiet = !animate || prev === null || document.hidden;
    if (quiet) {
      this.num.innerHTML = next.split("").map(this.cellHtml).join("");
      return;
    }

    var offset = next.length - prev.length;
    var html = "";
    var changed = [];
    for (var i = 0; i < next.length; i++) {
      var j = i - offset;
      var oldCh = j >= 0 ? prev[j] : null;
      var ch = next[i];
      if (oldCh === ch) {
        html += this.cellHtml(ch);
      } else {
        changed.push(i);
        html +=
          '<span class="cell" data-i="' + i + '">' +
          (oldCh !== null ? '<span class="g g-out">' + oldCh + "</span>" : "") +
          '<span class="g g-in" data-new="' + (oldCh === null ? "1" : "0") + '">' + ch + "</span></span>";
      }
    }
    this.num.innerHTML = html;

    var reduced = reduceMotion.matches;
    var cells = this.num.querySelectorAll(".cell[data-i]");
    var count = cells.length;
    cells.forEach(function (cell, idx) {
      var step = Math.min(count - 1 - idx, 3);
      var delay = step * 40;
      var out = cell.querySelector(".g-out");
      var inn = cell.querySelector(".g-in");
      var brandNew = inn.getAttribute("data-new") === "1";
      if (reduced || brandNew) {
        if (out) out.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 140 : 560, fill: "forwards" });
        inn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: reduced ? 140 : 560, fill: "both" });
        return;
      }
      var opts = { duration: 560, delay: delay, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "both" };
      if (out) out.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-100%)", opacity: 0 }], opts);
      inn.animate([{ transform: "translateY(100%)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }], opts);
    });

    this.drawSignature(reduced);
  };

  Roller.prototype.drawSignature = function (reduced) {
    var sig = this.sig;
    if (!sig) return;
    sig.getAnimations().forEach(function (a) { a.cancel(); });
    if (reduced) {
      sig.animate(
        [
          { opacity: 0, transform: "scaleX(1)" },
          { opacity: 1, transform: "scaleX(1)", offset: 0.12 },
          { opacity: 1, transform: "scaleX(1)", offset: 0.75 },
          { opacity: 0, transform: "scaleX(1)" }
        ],
        { duration: 1220, fill: "none" }
      );
      return;
    }
    sig.animate(
      [
        { opacity: 1, transform: "scaleX(0)" },
        { opacity: 1, transform: "scaleX(1)", offset: 0.2 },
        { opacity: 1, transform: "scaleX(1)", offset: 0.8 },
        { opacity: 0, transform: "scaleX(1)" }
      ],
      { duration: 1400, delay: 120, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "none" }
    );
  };

  function receiptRow(minute, cents, date, isNew) {
    var li = document.createElement("li");
    li.className = "receipt-row" + (isNew ? " row-new" : "");
    li.innerHTML =
      '<div class="r-main">' +
      '<div class="r-title"><span class="check">' + CHECK_SVG + "</span>Minute " + minute + " paid</div>" +
      '<div class="r-meta"><span class="num">' + timeOfDay(date) + '</span> · ID <span class="pid">' + fakeId() + "</span></div>" +
      "</div>" +
      '<div class="r-amt">' + fmt(cents) + "</div>";
    return li;
  }

  window.SH = {
    fmt: fmt,
    fmtNum: fmtNum,
    clock: clock,
    timeOfDay: timeOfDay,
    Roller: Roller,
    receiptRow: receiptRow,
    CHECK_SVG: CHECK_SVG
  };
})();
