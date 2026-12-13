/* FinTaxica income tax calculator: India, new regime, FY 2026-27.
 * Same rules as the app (fintaxica_app/lib/tax_in.dart, FY 2025 onwards; the
 * Finance Act 2026 changed no slab, rate, rebate or standard deduction):
 *   slabs 0-4L 0%, 4-8L 5%, 8-12L 10%, 12-16L 15%, 16-20L 20%, 20-24L 25%, 24L+ 30%
 *   standard deduction Rs 75,000 on salary or pension
 *   rebate up to Rs 60,000 when taxable income is at most Rs 12 lakh,
 *   with marginal relief just above it (tax can't exceed the income above Rs 12 lakh)
 *   4% health and education cess
 * Like the app: slab-rate income only, no surcharge (a note above Rs 50 lakh).
 * compute() is pure so it can be tested without a browser.
 */
(function (root) {
  'use strict';
  var SLABS = [[0, 0], [400000, 0.05], [800000, 0.10], [1200000, 0.15],
               [1600000, 0.20], [2000000, 0.25], [2400000, 0.30]];
  var STD_DEDUCTION = 75000, REBATE_LIMIT = 1200000, REBATE_MAX = 60000;
  var CESS = 0.04, SURCHARGE_FROM = 5000000;

  function compute(salary, other) {
    salary = Math.max(0, Number(salary) || 0);
    other = Math.max(0, Number(other) || 0);
    var std = Math.min(STD_DEDUCTION, salary);
    var taxable = Math.max(0, salary - std + other);
    var rows = [], slabTax = 0;
    for (var i = 0; i < SLABS.length; i++) {
      var lo = SLABS[i][0], rate = SLABS[i][1];
      var hi = i + 1 < SLABS.length ? SLABS[i + 1][0] : Infinity;
      var part = Math.max(0, Math.min(taxable, hi) - lo);
      var tax = part * rate;
      rows.push({ from: lo, to: hi, rate: rate, amount: part, tax: tax });
      slabTax += tax;
    }
    var rebate = 0, relief = 0;
    if (taxable <= REBATE_LIMIT) {
      rebate = Math.min(slabTax, REBATE_MAX);
    } else if (slabTax > taxable - REBATE_LIMIT) {
      relief = slabTax - (taxable - REBATE_LIMIT);
    }
    var beforeCess = Math.max(0, slabTax - rebate - relief);
    var cess = beforeCess * CESS;
    var total = beforeCess + cess;
    var gross = salary + other;
    return {
      gross: gross, std: std, taxable: taxable, rows: rows, slabTax: slabTax,
      rebate: rebate, relief: relief, cess: cess, total: total,
      monthly: total / 12, effective: gross > 0 ? total / gross : 0,
      surchargeNote: taxable > SURCHARGE_FROM
    };
  }

  root.FinTaxicaTax = { compute: compute };
  if (typeof document === 'undefined') return;

  var inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
  function rupees(n) { return '₹' + inr.format(Math.round(n)); }
  function inWords(n) {
    if (n >= 1e7) return '₹' + +(n / 1e7).toFixed(2) + ' crore';
    if (n >= 1e5) return '₹' + +(n / 1e5).toFixed(2) + ' lakh';
    return n > 0 ? rupees(n) : '';
  }
  function readAmount(input) {
    return Number(String(input.value).replace(/[^0-9]/g, '')) || 0;
  }

  function init() {
    var form = document.getElementById('tax-form');
    if (!form) return;
    var salaryIn = document.getElementById('salary');
    var otherIn = document.getElementById('other');
    var $ = function (id) { return document.getElementById(id); };

    function render() {
      var salary = readAmount(salaryIn), other = readAmount(otherIn);
      $('salary-words').textContent = inWords(salary);
      $('other-words').textContent = inWords(other);
      var r = compute(salary, other);
      $('r-total').textContent = rupees(r.total);
      $('r-monthly').textContent = r.total > 0
        ? 'About ' + rupees(r.monthly) + ' a month · ' + (r.effective * 100).toFixed(1) + '% of your income'
        : 'No income tax to pay';
      $('r-gross').textContent = rupees(r.gross);
      $('r-std').textContent = '− ' + rupees(r.std);
      $('r-taxable').textContent = rupees(r.taxable);
      $('r-slab').textContent = rupees(r.slabTax);
      $('r-rebate').textContent = r.rebate > 0 ? '− ' + rupees(r.rebate) : rupees(0);
      $('r-relief-row').hidden = !(r.relief > 0);
      $('r-relief').textContent = '− ' + rupees(r.relief);
      $('r-cess').textContent = rupees(r.cess);
      $('r-total-line').textContent = rupees(r.total);
      $('r-surcharge').hidden = !r.surchargeNote;
      var body = $('r-slabs');
      body.textContent = '';
      r.rows.forEach(function (row) {
        if (row.rate === 0 && row.amount === 0) return;
        var tr = document.createElement('tr');
        var range = row.to === Infinity
          ? 'Above ' + rupees(row.from)
          : rupees(row.from === 0 ? 0 : row.from + 1) + ' – ' + rupees(row.to);
        [range, (row.rate * 100) + '%', rupees(row.amount), rupees(row.tax)].forEach(function (text) {
          var td = document.createElement('td');
          td.textContent = text;
          tr.appendChild(td);
        });
        body.appendChild(tr);
      });
    }

    [salaryIn, otherIn].forEach(function (input) {
      input.addEventListener('input', render);
      input.addEventListener('blur', function () {
        var n = readAmount(input);
        input.value = n > 0 ? inr.format(n) : '';
      });
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); render(); });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof window !== 'undefined' ? window : globalThis);
