/* Landing: live call card preview and the setup form. */
(function () {
  "use strict";
  var SH = window.SH;

  /* ---------- Live call card ---------- */

  var card = {
    tally: new SH.Tally(document.querySelector("[data-card-tally]")),
    clock: document.querySelector("[data-card-clock]"),
    caption: document.querySelector("[data-card-caption]"),
    receipt: document.querySelector("[data-card-receipt]"),
    pill: document.querySelector("[data-card-pill]"),
    pillLabel: document.querySelector("[data-card-pill] [data-pill-label]")
  };

  function rowEl(row, isNew) {
    var li = document.createElement("li");
    li.className = "rrow" + (isNew ? " is-new" : "");
    li.innerHTML =
      '<div class="rrow-main">' +
        '<div class="rrow-1"><span>Minute ' + row.n + '</span><span class="amt">' + SH.ckb(row.amount) + '</span></div>' +
        '<div class="rrow-2">Paid ' + row.time + ' · <span class="mono">' + row.shortId + '</span></div>' +
      '</div>';
    return li;
  }

  function renderCardReceipt(rows) {
    card.receipt.textContent = "";
    rows.slice(-3).forEach(function (r) { card.receipt.appendChild(rowEl(r, false)); });
  }

  function setPill(state, label) {
    card.pill.setAttribute("data-state", state);
    card.pillLabel.textContent = label;
  }

  function startCard() {
    var call = new SH.FakeCall({
      rate: 100,
      limit: 12,
      minute: 3,
      offsetSeconds: 20,
      on: {
        tick: function (t) { card.clock.textContent = SH.clock(t); },
        paying: function (n) {
          setPill("paying", "Paying");
          SH.swapText(card.caption, "Paying for minute " + n + "\u2026");
        },
        paid: function (n, row, total) {
          card.tally.set(total, true);
          setPill("live", "Live");
          setTimeout(function () {
            SH.swapText(card.caption, "Minute " + n + " paid · " + SH.ckb(row.amount));
            card.receipt.appendChild(rowEl(row, true));
            while (card.receipt.children.length > 3) card.receipt.removeChild(card.receipt.firstChild);
          }, 200);
        },
        ended: function (reason, total, minutes) {
          setPill("ended", "Ended");
          SH.swapText(card.caption, "Limit reached. You paid " + SH.ckb(total) + " for " + minutes + " minutes.");
          setTimeout(startCard, 3000);
        }
      }
    });
    card.tally.set(call.paid(), false);
    setPill("live", "Live");
    card.caption.textContent = "Minute " + call.minute + " paid · " + SH.ckb(call.rate);
    renderCardReceipt(call.rows);
    call.start();
  }

  startCard();

  /* ---------- Setup form ---------- */

  var form = document.getElementById("setup-form");
  var inputs = {
    you: document.getElementById("you"),
    expert: document.getElementById("expert"),
    rate: document.getElementById("rate"),
    limit: document.getElementById("limit")
  };
  var out = {
    rate: form.querySelector("[data-sum-rate]"),
    limit: form.querySelector("[data-sum-limit]"),
    risk: form.querySelector("[data-sum-risk]"),
    total: form.querySelector("[data-sum-total]"),
    help: form.querySelector("[data-limit-help]"),
    fund: form.querySelector("[data-fund]")
  };

  // Returns hundredths of a CKB, or an error message.
  function parseRate(raw) {
    var s = String(raw).replace(/ckb/gi, "").replace(/\s+/g, "").replace(",", ".");
    if (s === "" || !/^\d*\.?\d*$/.test(s) || s === ".") return { error: "Enter a price of at least 0.01\u00A0CKB per minute." };
    var parts = s.split(".");
    if (parts[1] && parts[1].length > 2) return { error: "Use up to 2 decimal places." };
    var h = parseInt(parts[0] || "0", 10) * 100 + parseInt(((parts[1] || "") + "00").slice(0, 2), 10);
    if (h < 1) return { error: "Enter a price of at least 0.01\u00A0CKB per minute." };
    if (h > 100000) return { error: "Keep the price at 1,000.00\u00A0CKB per minute or less." };
    return { value: h };
  }

  function parseLimit(raw) {
    var s = String(raw).replace(/minutes?/gi, "").replace(/\s+/g, "");
    if (!/^\d+$/.test(s)) return { error: "Enter a whole number of minutes, from 1 to 240." };
    var n = parseInt(s, 10);
    if (n < 1 || n > 240) return { error: "Enter a whole number of minutes, from 1 to 240." };
    return { value: n };
  }

  function parseName(raw, who) {
    var s = String(raw).trim();
    if (!s) return { error: who === "you" ? "Enter your name." : "Enter your expert's name." };
    return { value: s };
  }

  function showError(key, message) {
    var field = form.querySelector('[data-field="' + key + '"]');
    var input = inputs[key];
    if (message) {
      field.classList.add("is-invalid");
      field.querySelector(".field-error span").textContent = message;
      input.setAttribute("aria-invalid", "true");
    } else {
      field.classList.remove("is-invalid");
      input.removeAttribute("aria-invalid");
    }
  }

  function validate(key) {
    var r;
    if (key === "rate") r = parseRate(inputs.rate.value);
    else if (key === "limit") r = parseLimit(inputs.limit.value);
    else r = parseName(inputs[key].value, key);
    showError(key, r.error);
    return r;
  }

  function updateSummary() {
    var rate = parseRate(inputs.rate.value);
    var limit = parseLimit(inputs.limit.value);
    if (rate.value !== undefined) {
      out.rate.textContent = SH.ckb(rate.value);
      out.risk.textContent = SH.ckb(rate.value);
    }
    if (limit.value !== undefined) {
      out.limit.textContent = limit.value + (limit.value === 1 ? " minute" : " minutes");
    }
    if (rate.value !== undefined && limit.value !== undefined) {
      var total = rate.value * limit.value;
      out.total.textContent = SH.ckb(total);
      out.help.textContent = "That's " + SH.ckb(total) + " at most.";
      out.fund.textContent = "Fund session · " + SH.ckb(total);
    } else {
      out.fund.textContent = "Fund session";
    }
  }

  Object.keys(inputs).forEach(function (key) {
    inputs[key].addEventListener("input", function () {
      if (key === "rate" || key === "limit") updateSummary();
      if (inputs[key].getAttribute("aria-invalid")) validate(key);
    });
    inputs[key].addEventListener("blur", function () { validate(key); });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var results = {};
    var firstBad = null;
    ["you", "expert", "rate", "limit"].forEach(function (key) {
      results[key] = validate(key);
      if (results[key].error && !firstBad) firstBad = inputs[key];
    });
    if (firstBad) { firstBad.focus(); return; }

    var label = out.fund.textContent;
    out.fund.setAttribute("aria-busy", "true");
    out.fund.style.minWidth = out.fund.offsetWidth + "px";
    out.fund.textContent = "Funding session\u2026";
    var params = new URLSearchParams({
      expert: results.expert.value,
      rate: String(results.rate.value),
      limit: String(results.limit.value)
    });
    setTimeout(function () {
      window.location.href = "live.html?" + params.toString();
      out.fund.textContent = label;
      out.fund.removeAttribute("aria-busy");
    }, 700);
  });

  updateSummary();
})();
