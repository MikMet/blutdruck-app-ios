'use strict';

const STORAGE_KEY = 'blutdruck-eintraege-v1';
const APP_VERSION = '1.2.0';
const PRESETS = ['Ruhe', 'Normale Arbeit', 'Schwere Arbeit', 'Stress', 'Sport'];

const form = document.getElementById('bp-form');
const entriesEl = document.getElementById('entries');
const emptyEl = document.getElementById('empty');
const statsEl = document.getElementById('stats');
const errorEl = document.getElementById('form-error');
const filterEl = document.getElementById('filter');
const timefilterEl = document.getElementById('timefilter');
const befindenFilterEl = document.getElementById('befinden-filter');

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function setNow() {
  const d = new Date();
  d.setSeconds(0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  document.getElementById('ts').value =
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function category(sys, dia) {
  if (sys < 120 && dia < 80) return ['Optimal', 'opt'];
  if (sys < 130 && dia < 85) return ['Normal', 'norm'];
  if (sys < 140 && dia < 90) return ['Hochnormal', 'hoch'];
  if (sys < 160 && dia < 100) return ['Hypertonie Grad 1', 'hyper1'];
  if (sys < 180 && dia < 110) return ['Hypertonie Grad 2', 'hyper2'];
  return ['Hypertonie Grad 3', 'hyper3'];
}

function fmtDate(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`;
}

function fmtDateShort(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function timeOfDay(ts) {
  const h = new Date(ts).getHours();
  if (h >= 5 && h < 11) return 'früh';
  if (h >= 11 && h < 14) return 'Mittag';
  if (h >= 14 && h < 22) return 'abend';
  return 'Nacht';
}

function filteredEntries() {
  const f = filterEl.value;
  const t = timefilterEl.value;
  const b = befindenFilterEl.value;
  return loadEntries()
    .sort((a, b) => b.ts - a.ts)
    .filter((e) => {
      if (f === '__sonstiges__' && !(e.situation && !PRESETS.includes(e.situation))) return false;
      if (f !== 'alle' && f !== '__sonstiges__' && e.situation !== f) return false;
      if (t !== 'alle' && timeOfDay(e.ts) !== t) return false;
      if (b !== 'alle' && e.befinden !== b) return false;
      return true;
    });
}

function makeDeleteButton(id) {
  const del = document.createElement('button');
  del.className = 'delete-btn';
  del.type = 'button';
  del.textContent = '🗑️';
  del.title = 'Eintrag löschen';
  del.addEventListener('click', () => {
    if (confirm('Diesen Eintrag löschen?')) {
      saveEntries(loadEntries().filter((x) => x.id !== id));
      render();
    }
  });
  return del;
}

function renderList(entries) {
  entriesEl.innerHTML = '';
  for (const e of entries) {
    const li = document.createElement('li');
    const main = document.createElement('div');
    main.className = 'entry-main';
    const [catLabel, catClass] = category(e.sys, e.dia);
    const values = document.createElement('span');
    values.className = 'entry-values';
    values.textContent = `${e.sys}/${e.dia}` + (e.pulse ? ` · ${e.pulse} Puls` : '');
    const badge = document.createElement('span');
    badge.className = `badge ${catClass}`;
    badge.textContent = catLabel;
    const meta = document.createElement('div');
    meta.className = 'entry-meta';
    meta.textContent = fmtDate(e.ts) + (e.situation ? ` · ${e.situation}` : '') + (e.befinden ? ` · Befinden: ${e.befinden}` : '');
    main.appendChild(values);
    main.appendChild(badge);
    main.appendChild(meta);
    if (e.note) {
      const note = document.createElement('div');
      note.className = 'entry-note';
      note.textContent = e.note;
      main.appendChild(note);
    }
    li.appendChild(main);
    li.appendChild(makeDeleteButton(e.id));
    entriesEl.appendChild(li);
  }
}

function render() {
  const entries = filteredEntries();
  emptyEl.hidden = entries.length > 0;
  renderList(entries);
  renderStats(loadEntries());
}

function renderStats(all) {
  if (!all.length) {
    statsEl.innerHTML = '';
    return;
  }
  const last7 = all.filter((e) => e.ts > Date.now() - 7 * 24 * 3600 * 1000);
  const avg = (arr, k) => Math.round(arr.reduce((s, e) => s + e[k], 0) / arr.length);
  statsEl.innerHTML = `
    <div class="stat"><div class="value">${avg(last7, 'sys')}</div><div class="label">Ø systolisch (7 Tage)</div></div>
    <div class="stat"><div class="value">${avg(last7, 'dia')}</div><div class="label">Ø diastolisch (7 Tage)</div></div>
    <div class="stat"><div class="value">${all.length}</div><div class="label">Einträge gesamt</div></div>`;
}

form.addEventListener('submit', (ev) => {
  ev.preventDefault();
  errorEl.hidden = true;
  const sys = parseInt(document.getElementById('sys').value, 10);
  const dia = parseInt(document.getElementById('dia').value, 10);
  const pulseVal = document.getElementById('pulse').value;
  const pulse = pulseVal ? parseInt(pulseVal, 10) : null;
  const tsVal = document.getElementById('ts').value;
  const situation = document.getElementById('situation').value.trim();
  const befinden = document.getElementById('befinden').value;
  const note = document.getElementById('note').value.trim();

  if (!(sys >= 50 && sys <= 300) || !(dia >= 30 && dia <= 200)) {
    errorEl.textContent = 'Bitte gültige Blutdruckwerte eingeben.';
    errorEl.hidden = false;
    return;
  }
  if (sys <= dia) {
    errorEl.textContent = 'Der systolische Wert muss höher sein als der diastolische.';
    errorEl.hidden = false;
    return;
  }
  if (!tsVal) {
    errorEl.textContent = 'Bitte einen Zeitpunkt angeben.';
    errorEl.hidden = false;
    return;
  }

  const entries = loadEntries();
  entries.push({ id: Date.now(), ts: new Date(tsVal).getTime(), sys, dia, pulse, situation, befinden, note });
  saveEntries(entries);
  form.reset();
  setNow();
  render();
});

filterEl.addEventListener('change', render);
timefilterEl.addEventListener('change', render);
befindenFilterEl.addEventListener('change', render);

document.getElementById('export-print').addEventListener('click', () => {
  window.print();
});

const burgerBtn = document.getElementById('burger');
const menuPanel = document.getElementById('menu-panel');
burgerBtn.addEventListener('click', () => {
  const willOpen = menuPanel.hidden;
  menuPanel.hidden = !willOpen;
  burgerBtn.setAttribute('aria-expanded', String(willOpen));
  burgerBtn.setAttribute('aria-label', willOpen ? 'Menü schließen' : 'Menü öffnen');
});
document.querySelectorAll('#menu-panel button').forEach((btn) => {
  btn.addEventListener('click', () => {
    menuPanel.hidden = true;
    burgerBtn.setAttribute('aria-expanded', 'false');
  });
});
document.getElementById('app-version').textContent = APP_VERSION;

document.getElementById('clear-all').addEventListener('click', () => {
  if (confirm('Wirklich ALLE gespeicherten Blutdruckwerte löschen? Das kann nicht rückgängig gemacht werden.')) {
    localStorage.removeItem(STORAGE_KEY);
    render();
  }
});

document.getElementById('export-csv').addEventListener('click', () => {
  const entries = loadEntries().sort((a, b) => a.ts - b.ts);
  if (!entries.length) { alert('Keine Daten zum Exportieren.'); return; }
  const rows = [['Datum', 'Systolisch', 'Diastolisch', 'Puls', 'Situation', 'Befinden', 'Notiz']];
  for (const e of entries) {
    rows.push([fmtDate(e.ts), e.sys, e.dia, e.pulse ?? '', e.situation || '', e.befinden || '', `"${(e.note || '').replace(/"/g, '""')}"`]);
  }
  const csv = rows.map((r) => r.join(';')).join('\n');
  downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }), 'blutdruck-export.csv');
});

document.getElementById('export-pdf').addEventListener('click', () => {
  const entries = loadEntries().sort((a, b) => a.ts - b.ts);
  if (!entries.length) { alert('Keine Daten zum Exportieren.'); return; }
  const pdfBytes = buildPdf(entries);
  downloadBlob(new Blob([pdfBytes], { type: 'application/pdf' }), 'blutdruck-export.pdf');
});

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/* --- Minimaler PDF-Generator (WinAnsi, nur Latin-1 + deutsche Umlaute) --- */

const WINANSI = { 'ä': 0xE4, 'ö': 0xF6, 'ü': 0xFC, 'Ä': 0xC4, 'Ö': 0xD6, 'Ü': 0xDC, 'ß': 0xDF, '°': 0xB0, '–': 0x96, '—': 0x97, '·': 0xB7, 'Ø': 0xD8, '≈': 0xBB };

function toWinAnsi(s) {
  let out = '';
  for (const ch of String(s)) {
    if (WINANSI[ch] !== undefined) out += String.fromCharCode(WINANSI[ch]);
    else if (ch.charCodeAt(0) < 256) out += ch;
    else out += '?';
  }
  return out;
}

function pdfEscape(s) {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function buildPdf(entries) {
  const ROWS_PER_PAGE = 42;
  const pagesContent = [];
  for (let i = 0; i < entries.length; i += ROWS_PER_PAGE) {
    pagesContent.push(buildPageContent(entries.slice(i, i + ROWS_PER_PAGE), Math.floor(i / ROWS_PER_PAGE) + 1, Math.ceil(entries.length / ROWS_PER_PAGE)));
  }

  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  const kids = pagesContent.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
  objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pagesContent.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  pagesContent.forEach((content, i) => {
    objects[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
    objects[6 + i * 2] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = pdf.length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let i = 1; i < objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xFF;
  return bytes;
}

function textLine(x, y, size, bold, text) {
  return `BT /F${bold ? 2 : 1} ${size} Tf 1 0 0 1 ${x} ${y} Tm (${pdfEscape(toWinAnsi(text))}) Tj ET\n`;
}

function buildPageContent(rows, pageNum, totalPages) {
  let c = '';
  c += textLine(40, 800, 18, true, 'Blutdruck-Tagebuch');
  c += textLine(40, 782, 10, false, `Exportiert am ${fmtDate(Date.now())} · Seite ${pageNum}/${totalPages}`);
  c += '0.75 w 40 770 m 555 770 l S\n';

  let y = 750;
  c += textLine(40, y, 11, true, 'Datum');
  c += textLine(170, y, 11, true, 'Wert');
  c += textLine(240, y, 11, true, 'Puls');
  c += textLine(290, y, 11, true, 'Kategorie');
  c += textLine(400, y, 11, true, 'Situation');
  c += textLine(490, y, 11, true, 'Befinden');
  y -= 8;
  c += '0.5 w 40 ' + y + ' m 555 ' + y + ' l S\n';
  y -= 14;

  for (const e of rows) {
    const [catLabel] = category(e.sys, e.dia);
    c += textLine(40, y, 10, false, fmtDateShort(e.ts));
    c += textLine(170, y, 10, false, `${e.sys}/${e.dia}`);
    c += textLine(240, y, 10, false, e.pulse ? String(e.pulse) : '-');
    c += textLine(290, y, 10, false, catLabel);
    c += textLine(400, y, 10, false, (e.situation || '-').slice(0, 14));
    c += textLine(490, y, 10, false, e.befinden || '-');
    y -= 16;
  }
  return c;
}

/* --- Grafische Ausgabe (Canvas-Liniendiagramm) --- */

const chartCard = document.getElementById('chart-card');
const chartCanvas = document.getElementById('chart-canvas');
const chartPeriod = document.getElementById('chart-period');
const chartEmpty = document.getElementById('chart-empty');

document.getElementById('menu-chart').addEventListener('click', () => {
  chartCard.hidden = false;
  chartCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  drawChart();
});
document.getElementById('chart-close').addEventListener('click', () => {
  chartCard.hidden = true;
});
chartPeriod.addEventListener('change', drawChart);
window.addEventListener('resize', () => { if (!chartCard.hidden) drawChart(); });

function drawChart() {
  const days = chartPeriod.value;
  let entries = loadEntries().sort((a, b) => a.ts - b.ts);
  if (days !== 'alle') {
    const cutoff = Date.now() - parseInt(days, 10) * 86400000;
    entries = entries.filter((e) => e.ts >= cutoff);
  }
  chartEmpty.hidden = entries.length > 0;
  chartCanvas.style.display = entries.length ? 'block' : 'none';
  if (!entries.length) return;

  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(chartCanvas.clientWidth || 280, 240);
  const cssH = 260;
  chartCanvas.width = cssW * dpr;
  chartCanvas.height = cssH * dpr;
  chartCanvas.style.height = cssH + 'px';
  const ctx = chartCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  const L = 36, R = 8, T = 8, B = 22;
  const plotW = cssW - L - R, plotH = cssH - T - B;

  const hasPulse = entries.some((e) => e.pulse);
  const vals = [];
  for (const e of entries) { vals.push(e.sys, e.dia); if (e.pulse) vals.push(e.pulse); }
  let yMin = Math.min(...vals), yMax = Math.max(...vals);
  const pad = Math.max((yMax - yMin) * 0.15, 5);
  yMin -= pad; yMax += pad;

  let t0 = entries[0].ts, t1 = entries[entries.length - 1].ts;
  if (t1 - t0 < 86400000) { t0 -= 43200000; t1 += 43200000; }

  const x = (ts) => L + ((ts - t0) / (t1 - t0)) * plotW;
  const y = (v) => T + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  ctx.font = '10px -apple-system, sans-serif';
  ctx.strokeStyle = '#e0e0e0';
  ctx.fillStyle = '#888';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const v = yMin + ((yMax - yMin) * i) / 4;
    const yy = y(v);
    ctx.beginPath(); ctx.moveTo(L, yy); ctx.lineTo(L + plotW, yy); ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText(String(Math.round(v)), L - 5, yy + 3);
  }

  const xTicks = 5;
  ctx.textAlign = 'center';
  for (let i = 0; i <= xTicks; i++) {
    const ts = t0 + ((t1 - t0) * i) / xTicks;
    const xx = x(ts);
    ctx.fillText(fmtDateShort(ts).slice(0, 10), xx, cssH - 6);
  }

  ctx.strokeStyle = '#bbb';
  ctx.beginPath(); ctx.moveTo(L, T); ctx.lineTo(L, T + plotH); ctx.stroke();

  const series = [
    { key: 'sys', color: '#c0392b' },
    { key: 'dia', color: '#2980b9' },
    ...(hasPulse ? [{ key: 'pulse', color: '#27ae60' }] : []),
  ];
  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let started = false;
    for (const e of entries) {
      if (!e[s.key]) continue;
      const px = x(e.ts), py = y(e[s.key]);
      if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = s.color;
    for (const e of entries) {
      if (!e[s.key]) continue;
      ctx.beginPath();
      ctx.arc(x(e.ts), y(e[s.key]), 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* --- Service Worker registrieren (Offline-Funktion) --- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

setNow();
render();
