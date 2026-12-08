/* Shared prototype helpers: amount format, rolling tally, and a fake call that pays one minute every 4 seconds. */
(function () {
  "use strict";

  var NBSP = "\u00A0";
  var nf = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  var reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Money is integer hundredths of a CKB in this prototype.
  function fmt(h) { return nf.format(h / 100); }
  function ckb(h) { return fmt(h) + NBSP + "CKB"; }

  function pad2(n) { return n < 10 ? "0" + n : String(n); }
  function clock(totalSeconds) {
    var s = Math.max(0, Math.floor(totalSeconds));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    return h > 0 ? h + ":" + pad2(m) + ":" + pad2(sec) : pad2(m) + ":" + pad2(sec);
  }
  function timeOfDay(secondsOfDay) {
    var s = Math.floor(secondsOfDay) % 86400;
    return pad2(Math.floor(s / 3600)) + ":" + pad2(Math.floor((s % 3600) / 60)) + ":" + pad2(s % 60);
  }
  function hex(n) {
    var out = "";
    for (var i = 0; i < n; i++) out += "0123456789abcdef"[Math.floor(Math.random() * 16)];
    return out;
  }

  var EASE_SETTLE = "cubic-bezier(0.16, 1, 0.3, 1)";
  var EASE_SWAP = "cubic-bezier(0.65, 0, 0.35, 1)";

  /* ---------- Rolling tally ---------- */

  function Tally(root) {
    this.root = root;
    this.digits = root.querySelector(".digits");
    this.rule = root.querySelector(".settle-rule");
    this.sr = root.querySelector("[data-tally-sr]");
    this.cells = [];
    this.text = "";
    this.anims = [];
  }

  Tally.prototype.makeCell = function (ch) {
    var cell = document.createElement("span");
    cell.className = "cell";
    var g = document.createElement("span");
    g.className = "g";
    g.textContent = ch;
    cell.appendChild(g);
    return cell;
  };

  Tally.prototype.render = function (text) {
    this.finish();
    this.digits.textContent = "";
    this.cells = [];
    for (var i = 0; i < text.length; i++) {
      var c = this.makeCell(text[i]);
      this.digits.appendChild(c);
      this.cells.push(c);
    }
    this.text = text;
  };

  Tally.prototype.finish = function () {
    this.anims.forEach(function (a) { try { a.finish(); } catch (e) {} });
    this.anims = [];
    var outs = this.digits.querySelectorAll(".g.out");
    for (var i = 0; i < outs.length; i++) outs[i].remove();
    var gs = this.digits.querySelectorAll(".g");
    for (var j = 0; j < gs.length; j++) gs[j].style.willChange = "";
  };

  Tally.prototype.set = function (hundredths, animate) {
    var next = fmt(hundredths);
    if (this.sr) this.sr.textContent = ckb(hundredths);
    var canAnimate = animate && this.text && document.visibilityState !== "hidden" && typeof Element.prototype.animate === "function";
    if (!canAnimate) { this.render(next); return; }
    if (next === this.text) return;

    this.finish();
    var prev = this.text;
    var reduce = reduceQuery.matches;
    var grow = next.length - prev.length;

    if (grow < 0) { this.render(next); return; }
    for (var p = 0; p < grow; p++) {
      var nc = this.makeCell("");
      this.digits.insertBefore(nc, this.digits.firstChild);
      this.cells.unshift(nc);
    }

    var step = 0;
    for (var i = next.length - 1; i >= 0; i--) {
      var oldCh = prev[i - grow];
      var newCh = next[i];
      if (oldCh === newCh) continue;
      var cell = this.cells[i];
      var delay = Math.min(step, 3) * 40;
      step++;

      var incoming = document.createElement("span");
      incoming.className = "g";
      incoming.textContent = newCh;

      if (oldCh === undefined) {
        cell.textContent = "";
        cell.appendChild(incoming);
        this.anims.push(incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: reduce ? 140 : 560, easing: EASE_SETTLE, fill: "backwards"
        }));
        continue;
      }

      var outgoing = cell.querySelector(".g");
      outgoing.classList.add("out");
      cell.appendChild(incoming);

      var outFrames = reduce
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-100%)", opacity: 0 }];
      var inFrames = reduce
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ transform: "translateY(100%)", opacity: 0 }, { transform: "translateY(0)", opacity: 1 }];
      var opts = { duration: reduce ? 140 : 560, delay: reduce ? 0 : delay, easing: EASE_SETTLE, fill: "both" };

      if (!reduce) { outgoing.style.willChange = "transform, opacity"; incoming.style.willChange = "transform, opacity"; }
      var aOut = outgoing.animate(outFrames, opts);
      var aIn = incoming.animate(inFrames, opts);
      (function (o, inc, a1) {
        a1.onfinish = function () { o.remove(); inc.style.willChange = ""; };
      })(outgoing, incoming, aOut);
      this.anims.push(aOut, aIn);
    }

    this.text = next;
    this.drawRule(reduce);
  };

  Tally.prototype.drawRule = function (reduce) {
    if (!this.rule) return;
    if (reduce) {
      this.rule.animate([
        { transform: "scaleX(1)", opacity: 0, offset: 0 },
        { transform: "scaleX(1)", opacity: 1, offset: 140 / 1220, easing: EASE_SWAP },
        { transform: "scaleX(1)", opacity: 1, offset: 940 / 1220, easing: EASE_SWAP },
        { transform: "scaleX(1)", opacity: 0, offset: 1 }
      ], { duration: 1220 });
      return;
    }
    this.rule.animate([
      { transform: "scaleX(0)", opacity: 1, offset: 0 },
      { transform: "scaleX(0)", opacity: 1, offset: 120 / 1480, easing: EASE_SETTLE },
      { transform: "scaleX(1)", opacity: 1, offset: 400 / 1480 },
      { transform: "scaleX(1)", opacity: 1, offset: 1200 / 1480, easing: EASE_SWAP },
      { transform: "scaleX(1)", opacity: 0, offset: 1 }
    ], { duration: 1480 });
  };

  /* ---------- Caption crossfade ---------- */

  function swapText(el, text) {
    if (!el || el.textContent === text) return;
    if (reduceQuery.matches || document.visibilityState === "hidden") { el.textContent = text; return; }
    el.classList.add("is-swapping");
    clearTimeout(el._swapTimer);
    el._swapTimer = setTimeout(function () {
      el.textContent = text;
      el.classList.remove("is-swapping");
    }, 140);
  }

  /* ---------- Fake call ---------- */
  // Each minute is paid as it begins. The call clock holds at the minute mark until that minute is paid.

  var CALL_START = 14 * 3600 + 20 * 60 + 5; // 14:20:05

  function FakeCall(opts) {
    this.rate = opts.rate;
    this.limit = opts.limit;
    this.minute = opts.minute;
    this.msPerMinute = opts.msPerMinute || 4000;
    this.payMs = opts.payMs || 1000;
    this.t = (this.minute - 1) * 60 + (opts.offsetSeconds || 20);
    this.state = "idle";
    this.pauseAfterPay = false;
    this.on = opts.on || {};
    this.rows = [];
    for (var n = 1; n <= this.minute; n++) this.rows.push(this.makeRow(n));
  }

  FakeCall.prototype.makeRow = function (n) {
    var full = hex(64);
    return {
      n: n,
      amount: this.rate,
      time: timeOfDay(CALL_START + (n - 1) * 60 + 2),
      id: full,
      shortId: full.slice(0, 4) + "\u2026" + full.slice(-4)
    };
  };

  FakeCall.prototype.emit = function (name) {
    var fn = this.on[name];
    if (fn) fn.apply(null, Array.prototype.slice.call(arguments, 1));
  };

  FakeCall.prototype.paid = function () { return this.minute * this.rate; };

  FakeCall.prototype.start = function () {
    var self = this;
    this.state = "live";
    var stepMs = 100;
    var perStep = 60 * stepMs / this.msPerMinute;
    this.timer = setInterval(function () {
      if (self.state !== "live") return;
      self.t += perStep;
      if (self.t >= self.minute * 60) {
        self.t = self.minute * 60;
        self.emit("tick", self.t);
        if (self.minute >= self.limit) { self.end("limit"); return; }
        self.pay();
        return;
      }
      self.emit("tick", self.t);
    }, stepMs);
    this.emit("tick", this.t);
  };

  FakeCall.prototype.pay = function () {
    var self = this;
    var n = this.minute + 1;
    this.state = "paying";
    this.emit("paying", n);
    this.payTimer = setTimeout(function () {
      self.minute = n;
      var row = self.makeRow(n);
      self.rows.push(row);
      self.emit("paid", n, row, self.paid());
      if (self.pauseAfterPay) {
        self.pauseAfterPay = false;
        self.state = "paused";
        self.emit("paused");
      } else {
        self.state = "live";
      }
    }, this.payMs);
  };

  FakeCall.prototype.pause = function () {
    if (this.state === "live") { this.state = "paused"; this.emit("paused"); }
    else if (this.state === "paying") { this.pauseAfterPay = true; this.emit("pauseRequested"); }
  };

  FakeCall.prototype.resume = function () {
    if (this.state === "paused") { this.state = "live"; this.emit("resumed"); }
    else if (this.state === "paying" && this.pauseAfterPay) { this.pauseAfterPay = false; this.emit("resumed"); }
  };

  FakeCall.prototype.end = function (reason) {
    clearInterval(this.timer);
    clearTimeout(this.payTimer);
    this.state = "ended";
    this.emit("ended", reason, this.paid(), this.minute);
  };

  window.SH = {
    NBSP: NBSP,
    fmt: fmt,
    ckb: ckb,
    clock: clock,
    swapText: swapText,
    Tally: Tally,
    FakeCall: FakeCall
  };
})();
