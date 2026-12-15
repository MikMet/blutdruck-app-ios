'use strict';

const STORAGE_KEY = 'blutdruck-eintraege-v1';
const APP_VERSION = '1.2.0';
const PRESETS = ['Ruhe', 'Normale Arbeit', 'Schwere Arbeit', 'Stress', 'Sport'];

const form = document.getElementById('bp-form');
const entriesEl = document.getElementById('entries');
const tbodyEl = document.getElementById('entries-tbody');
const tableEl = document.getElementById('entries-table');
const emptyEl = document.getElementById('empty');
const statsEl = document.getElementById('stats');
const errorEl = document.getElementById('form-error');
const filterEl = document.getElementById('filter');
const timefilterEl = document.getElementById('timefilter');
const viewListBtn = document.getElementById('view-list');
const viewTableBtn = document.getElementById('view-table');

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
  return loadEntries()
    .sort((a, b) => b.ts - a.ts)
    .filter((e) => {
      if (f === '__sonstiges__' && !(e.situation && !PRESETS.includes(e.situation))) return false;
      if (f !== 'alle' && f !== '__sonstiges__' && e.situation !== f) return false;
      if (t !== 'alle' && timeOfDay(e.ts) !== t) return false;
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
    meta.textContent = fmtDate(e.ts) + (e.situation ? ` · ${e.situation}` : '');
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

function renderTable(entries) {
  tbodyEl.innerHTML = '';
  for (const e of entries) {
    const tr = document.createElement('tr');
    const [catLabel, catClass] = category(e.sys, e.dia);
    const cells = [
      fmtDate(e.ts),
      `${e.sys}/${e.dia}`,
      e.pulse ? String(e.pulse) : '–',
      null,
      e.situation || '–',
      e.note || '',
    ];
    cells.forEach((text, i) => {
      const td = document.createElement('td');
      if (i === 3) {
        const badge = document.createElement('span');
        badge.className = `badge ${catClass}`;
        badge.textContent = catLabel;
        td.appendChild(badge);
      } else {
        td.textContent = text;
      }
      tr.appendChild(td);
    });
    const tdDel = document.createElement('td');
    tdDel.appendChild(makeDeleteButton(e.id));
    tr.appendChild(tdDel);
    tbodyEl.appendChild(tr);
  }
}

function render() {
  const entries = filteredEntries();
  const isTable = !tableEl.hidden;
  emptyEl.hidden = entries.length > 0;
  renderList(entries);
  renderTable(entries);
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
  entries.push({ id: Date.now(), ts: new Date(tsVal).getTime(), sys, dia, pulse, situation, note });
  saveEntries(entries);
  form.reset();
  setNow();
  render();
});

filterEl.addEventListener('change', render);
timefilterEl.addEventListener('change', render);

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

viewListBtn.addEventListener('click', () => {
  tableEl.hidden = true;
  entriesEl.hidden = false;
  viewListBtn.classList.add('active');
  viewTableBtn.classList.remove('active');
});
viewTableBtn.addEventListener('click', () => {
  tableEl.hidden = false;
  entriesEl.hidden = true;
  viewTableBtn.classList.add('active');
  viewListBtn.classList.remove('active');
});

document.getElementById('clear-all').addEventListener('click', () => {
  if (confirm('Wirklich ALLE gespeicherten Blutdruckwerte löschen? Das kann nicht rückgängig gemacht werden.')) {
    localStorage.removeItem(STORAGE_KEY);
    render();
  }
});

document.getElementById('export-csv').addEventListener('click', () => {
  const entries = loadEntries().sort((a, b) => a.ts - b.ts);
  if (!entries.length) { alert('Keine Daten zum Exportieren.'); return; }
  const rows = [['Datum', 'Systolisch', 'Diastolisch', 'Puls', 'Situation', 'Notiz']];
  for (const e of entries) {
    rows.push([fmtDate(e.ts), e.sys, e.dia, e.pulse ?? '', e.situation || '', `"${(e.note || '').replace(/"/g, '""')}"`]);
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
  c += textLine(420, y, 11, true, 'Situation');
  y -= 8;
  c += '0.5 w 40 ' + y + ' m 555 ' + y + ' l S\n';
  y -= 14;

  for (const e of rows) {
    const [catLabel] = category(e.sys, e.dia);
    c += textLine(40, y, 10, false, fmtDateShort(e.ts));
    c += textLine(170, y, 10, false, `${e.sys}/${e.dia}`);
    c += textLine(240, y, 10, false, e.pulse ? String(e.pulse) : '-');
    c += textLine(290, y, 10, false, catLabel);
    c += textLine(420, y, 10, false, (e.situation || '-').slice(0, 20));
    y -= 16;
  }
  return c;
}

/* --- Service Worker registrieren (Offline-Funktion) --- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

setNow();
render();
