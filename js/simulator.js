/* 銀行金利ナビ シミュレーター
   預金：税引後利息（税率20.315% / 税引後係数0.79685、単利）
   借入：利息額（金額×金利×日数/365、無利息日数の控除対応） */
(function () {
  "use strict";
  var TAX_KEEP = 0.79685; // 1 - 0.20315

  function yen(n) {
    return Math.round(n).toLocaleString("ja-JP") + "円";
  }
  function num(id, fallback) {
    var v = parseFloat(document.getElementById(id).value);
    return isNaN(v) || v < 0 ? fallback : v;
  }

  /* ---------- 預金プリセット（2026-11-27時点の公式確認金利） ---------- */
  // tiers: [上限額, 金利%] の段階金利。最後の上限は Infinity
  var PRESETS = [
    { id: "custom", name: "手入力（金利を自分で入れる）", rate: "" },
    { id: "sbj-kihon", name: "SBJ銀行〈きほんくん〉定期1年 年2.20%", rate: 2.20 },
    { id: "smtb-welcome", name: "ドコモSMTB ウェルカム円定期1年 年2.00%", rate: 2.00 },
    { id: "smtb-normal", name: "ドコモSMTB 通常円定期1年 年1.85%", rate: 1.85 },
    { id: "orix-yuuguu", name: "オリックス銀行 優遇プログラム1年 年1.75%", rate: 1.75 },
    { id: "orix-normal", name: "オリックス銀行 通常定期1年 年1.50%", rate: 1.50 },
    { id: "aozora-teiki", name: "あおぞら銀行 BANK The 定期1年 年1.40%", rate: 1.40 },
    { id: "ui-teiki", name: "UI銀行 スーパー定期1年 年1.25%", rate: 1.25 },
    { id: "aozora-futsu", name: "あおぞら銀行 BANK普通預金（100万円まで年1.20%／超過分 年0.75%）", rate: 1.20,
      tiers: [[1000000, 1.20], [Infinity, 0.75]] },
    { id: "rakuten-mb", name: "楽天銀行 マネーブリッジ（1,000万円まで年0.58%／超過分 年0.52%）", rate: 0.58,
      tiers: [[10000000, 0.58], [Infinity, 0.52]] },
    { id: "standard", name: "普通預金の標準水準 年0.50%", rate: 0.50 }
  ];

  function grossInterest(amount, preset, rateInput, years) {
    if (preset && preset.tiers) {
      var gross = 0, rest = amount;
      for (var i = 0; i < preset.tiers.length && rest > 0; i++) {
        var part = Math.min(rest, preset.tiers[i][0]);
        gross += part * preset.tiers[i][1] / 100 * years;
        rest -= part;
      }
      return gross;
    }
    return amount * rateInput / 100 * years;
  }

  /* ---------- 預金：比較行の生成 ---------- */
  var depRows = document.getElementById("dep-rows");
  var rowCount = 0;
  var MAX_ROWS = 4;

  function addRow(presetId) {
    if (rowCount >= MAX_ROWS) return;
    rowCount++;
    var n = rowCount;
    var block = document.createElement("div");
    block.className = "sim-block";
    block.id = "dep-block-" + n;
    var options = PRESETS.map(function (p) {
      return '<option value="' + p.id + '"' + (p.id === presetId ? " selected" : "") + ">" + p.name + "</option>";
    }).join("");
    block.innerHTML =
      '<label for="dep-preset-' + n + '">商品 ' + n + '</label>' +
      '<select id="dep-preset-' + n + '">' + options + "</select>" +
      '<div class="row3">' +
      '<div><label for="dep-amount-' + n + '">金額（円）</label>' +
      '<input type="number" id="dep-amount-' + n + '" value="1000000" min="0" step="10000"></div>' +
      '<div><label for="dep-rate-' + n + '">金利（年率・%）</label>' +
      '<input type="number" id="dep-rate-' + n + '" value="" min="0" step="0.01"></div>' +
      '<div><label for="dep-years-' + n + '">期間（年）</label>' +
      '<input type="number" id="dep-years-' + n + '" value="1" min="0" step="0.25"></div>' +
      "</div>";
    depRows.appendChild(block);
    var sel = document.getElementById("dep-preset-" + n);
    applyPreset(n);
    sel.addEventListener("change", function () { applyPreset(n); });
    if (rowCount >= MAX_ROWS) {
      document.getElementById("dep-add").style.display = "none";
    }
  }

  function applyPreset(n) {
    var sel = document.getElementById("dep-preset-" + n);
    var rateInput = document.getElementById("dep-rate-" + n);
    var p = PRESETS.filter(function (x) { return x.id === sel.value; })[0];
    if (p && p.rate !== "") {
      rateInput.value = p.rate;
      rateInput.disabled = !!p.tiers; // 段階金利は自動計算
    } else {
      rateInput.disabled = false;
      if (p && p.id === "custom" && rateInput.value === "") rateInput.value = 1.0;
    }
  }

  addRow("sbj-kihon");
  addRow("smtb-normal");
  document.getElementById("dep-add").addEventListener("click", function () { addRow("custom"); });

  document.getElementById("dep-calc").addEventListener("click", function () {
    var html = '<table class="result"><thead><tr><th>商品</th><th>税引前の利息</th><th>税金（20.315%）</th><th>税引後の利息（手取り）</th><th>受取合計</th></tr></thead><tbody>';
    for (var n = 1; n <= rowCount; n++) {
      if (!document.getElementById("dep-block-" + n)) continue;
      var sel = document.getElementById("dep-preset-" + n);
      var p = PRESETS.filter(function (x) { return x.id === sel.value; })[0];
      var amount = num("dep-amount-" + n, 0);
      var rate = num("dep-rate-" + n, 0);
      var years = num("dep-years-" + n, 0);
      var gross = grossInterest(amount, p, rate, years);
      var after = gross * TAX_KEEP;
      html += "<tr><td>" + sel.options[sel.selectedIndex].text + "<br><span class='small'>" +
        amount.toLocaleString("ja-JP") + "円 × " + years + "年</span></td>" +
        '<td class="money">' + yen(gross) + "</td>" +
        '<td class="money">' + yen(gross - after) + "</td>" +
        '<td class="money">' + yen(after) + "</td>" +
        '<td class="money">' + yen(amount + after) + "</td></tr>";
    }
    html += "</tbody></table><p class='kome'>※単利・概算。段階金利の商品（あおぞら銀行BANK普通預金、楽天銀行マネーブリッジ）は残高の段階ごとに分けて計算しています。</p>";
    document.getElementById("dep-result").innerHTML = html;
  });

  /* ---------- 借入 ---------- */
  var loanPreset = document.getElementById("loan-preset");
  loanPreset.addEventListener("change", function () {
    if (loanPreset.value !== "") {
      document.getElementById("loan-rate").value = loanPreset.value;
    }
  });

  document.getElementById("loan-calc").addEventListener("click", function () {
    var amount = num("loan-amount", 0);
    var rate = num("loan-rate", 0);
    var days = num("loan-days", 0);
    var free = Math.min(num("loan-free", 0), days);
    var chargedDays = days - free;
    var interest = amount * rate / 100 * chargedDays / 365;
    var fullInterest = amount * rate / 100 * days / 365;
    var html = '<table class="result"><tbody>' +
      "<tr><th>利息額</th><td class='money'><span class='result-num'>" + yen(interest) + "</span></td></tr>" +
      "<tr><th>返済する合計（元金＋利息）</th><td class='money'>" + yen(amount + interest) + "</td></tr>";
    if (free > 0) {
      html += "<tr><th>無利息で浮いた分</th><td class='money'>" + yen(fullInterest - interest) +
        "（無利息 " + free + "日分）</td></tr>";
    }
    html += "</tbody></table>" +
      "<p class='kome'>計算式： " + amount.toLocaleString("ja-JP") + "円 × " + rate + "% × " +
      chargedDays + "日 ÷ 365日" + (free > 0 ? "（利用 " + days + "日 − 無利息 " + free + "日）" : "") +
      "。概算です。</p>";
    document.getElementById("loan-result").innerHTML = html;
  });
})();
