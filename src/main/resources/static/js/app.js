/* Kartkownia – logika kreatora (bez frameworków). Stan zapisywany w localStorage, więc cofanie i odświeżenie nie gubią danych. */
(() => {
  'use strict';

  // ---------- Dane stałe ----------
  const FIELDS = [
    { key: 'imie', label: 'Imię', required: true, aliases: ['imie', 'imię', 'first name', 'firstname', 'name'] },
    { key: 'nazwisko', label: 'Nazwisko', required: false, aliases: ['nazwisko', 'last name', 'lastname', 'surname'] },
    { key: 'email', label: 'E-mail', required: true, aliases: ['email', 'e-mail', 'mail', 'adres'] },
    { key: 'rola', label: 'Rola', required: false, aliases: ['rola', 'role', 'stanowisko'] },
    { key: 'plec', label: 'Płeć', required: false, aliases: ['plec', 'płeć', 'gender', 'sex'] }
  ];

  const ROLES = {
    programista: { name: 'Programista', K: 'programistka', M: 'programista', N: 'osoba programująca',
      text: '{zwrot} {imie},\n\nżyczę Ci Świąt bez ani jednego buga na produkcji, Nowego Roku z samymi zielonymi buildami i merge’ów bez konfliktów. Niech Mikołaj przyniesie Ci szybszy komputer i więcej kawy!' },
    tester: { name: 'Tester', K: 'testerka', M: 'tester', N: 'osoba testująca',
      text: '{zwrot} {imie},\n\nniech w te Święta wszystkie testy przechodzą za pierwszym razem, a jedyne zgłoszenie w Nowym Roku brzmi: „Wszystko działa zgodnie z oczekiwaniami”. Wesołych Świąt!' },
    manager: { name: 'Manager', K: 'managerka', M: 'manager', N: 'osoba zarządzająca',
      text: '{zwrot} {imie},\n\nżyczę Ci Świąt bez maili „na wczoraj”, realnych deadline’ów, krótkich spotkań i zespołu, który zawsze dowozi na czas. Spokojnych i radosnych Świąt!' },
    hr: { name: 'HR', K: 'specjalistka HR', M: 'specjalista HR', N: 'osoba z HR',
      text: '{zwrot} {imie},\n\ndziękujemy, że dbasz o nas cały rok. Życzymy Ci ciepłych Świąt, udanych rekrutacji i samych uśmiechniętych ludzi w Nowym Roku!' },
    grafik: { name: 'Grafik', K: 'graficzka', M: 'grafik', N: 'osoba projektująca',
      text: '{zwrot} {imie},\n\nniech Święta będą w idealnej palecie barw, a w Nowym Roku żaden klient nie poprosi, żeby „logo było większe”. Wesołych Świąt!' },
    _ogolna: { name: 'Pozostali / brak roli', K: '', M: '', N: '',
      text: '{zwrot} {imie},\n\nżyczę Ci spokojnych, ciepłych Świąt w gronie bliskich oraz szczęśliwego Nowego Roku pełnego zdrowia i sukcesów.' }
  };
  const GENDERS = [{ k: 'K', label: 'Kobieta' }, { k: 'M', label: 'Mężczyzna' }, { k: 'N', label: 'Neutralna' }];
  const ZWROT = { K: 'Droga', M: 'Drogi', N: 'Witaj' };
  const PLACEHOLDERS = ['imie', 'wolacz', 'nazwisko'];

  const THEMES = {
    klasyczny: { name: 'Klasyczny', desc: 'Złote i czerwone bombki na jodłowej zieleni.' },
    nowoczesny: { name: 'Nowoczesny', desc: 'Geometryczne choinki, jasno i minimalistycznie.' },
    humor: { name: 'Z humorem', desc: 'Wesoły bałwan w czapce Mikołaja.' },
    gwiazda: { name: 'Gwiezdna noc', desc: 'Złota gwiazda na granatowym niebie.' }
  };

  const SAMPLE_CSV = 'imie;nazwisko;email;rola;plec\nAnna;Kowalska;anna.kowalska@example.com;programista;K\nJan;Nowak;jan.nowak@example.com;manager;M\nOla;Wiśniewska;ola.w@example.com;;K\nPiotr;Zieliński;piotr.zielinski@example.com;tester;M\nKasia;Lewandowska;kasia.lew@example.com;grafik;K\nMarek;Wójcik;marek.wojcik@example;hr;M\nAlex;Kamiński;alex.k@example.com;programista;\nJan;Nowak;jan.nowak@example.com;manager;M';

  // ---------- Stan ----------
  const STORE = 'kartkownia.v1';
  const defaults = () => ({ step: 1, headers: [], rows: [], mapping: {}, recipients: [], fileName: '',
    theme: 'klasyczny', custom: {}, subject: 'Wesołych Świąt, {imie}!', rules: {}, selectedRule: 'programista',
    previewIndex: 0, device: 'desktop', results: null, nextId: 1 });
  let state = load();

  function load() {
    try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(STORE)) || {}); }
    catch { return defaults(); }
  }
  function save() { localStorage.setItem(STORE, JSON.stringify(state)); }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, one, few, many) => n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20)) ? few : many;
  const alertHtml = (type, msg, spinner) => `<div class="alert alert--${type}">${spinner ? '<span class="spinner" aria-hidden="true"></span>' : ''}<div>${msg}</div></div>`;

  // ---------- CSV ----------
  function parseCsv(text) {
    text = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n');
    const first = text.split('\n')[0] || '';
    const delim = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cur); cur = ''; }
      else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += c;
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim() !== ''));
  }

  const norm = s => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace('ł', 'l');

  function autoMap(headers) {
    const m = {};
    FIELDS.forEach(f => {
      const idx = headers.findIndex(h => f.aliases.map(norm).includes(norm(h)));
      m[f.key] = idx;
    });
    return m;
  }

  function importText(text, fileName) {
    const rows = parseCsv(text);
    if (rows.length < 2) throw new Error('W pliku nie ma żadnych adresatów. Pierwszy wiersz powinien zawierać nagłówki (np. imie;nazwisko;email), a kolejne – dane osób.');
    state.headers = rows[0].map(h => h.trim());
    state.rows = rows.slice(1);
    state.mapping = autoMap(state.headers);
    state.fileName = fileName;
    buildRecipients();
  }

  function buildRecipients() {
    const get = (r, k) => { const i = state.mapping[k]; return i >= 0 ? (r[i] || '').trim() : ''; };
    state.recipients = state.rows.map((r, i) => ({ id: state.nextId++, line: i + 2,
      imie: get(r, 'imie'), nazwisko: get(r, 'nazwisko'), email: get(r, 'email'), rola: get(r, 'rola'), plec: get(r, 'plec') }));
    state.results = null;
    save();
  }

  // ---------- Walidacja ----------
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function normGender(p) {
    const n = norm(p);
    if (['k', 'kobieta', 'f', 'female', 'z'].includes(n)) return 'K';
    if (['m', 'mezczyzna', 'male'].includes(n)) return 'M';
    return 'N';
  }
  function normRole(r) {
    const n = norm(r);
    if (!n) return '_ogolna';
    for (const [key, v] of Object.entries(ROLES)) {
      if (key === '_ogolna') continue;
      if (n === key || n === norm(v.K) || n === norm(v.M) || n.startsWith(key.slice(0, 5))) return key;
    }
    return '_ogolna';
  }

  function validate() {
    const seen = new Map();
    state.recipients.forEach(r => {
      const errs = {}; const warns = [];
      if (!r.email) errs.email = 'Brakuje adresu e-mail.';
      else if (!EMAIL_RE.test(r.email)) errs.email = 'Ten adres wygląda na niepełny – sprawdź @ i końcówkę, np. .pl lub .com.';
      else {
        const key = r.email.toLowerCase();
        if (seen.has(key)) errs.email = `Ten adres już jest na liście (wiersz ${seen.get(key)}). Usuń duplikat.`;
        else seen.set(key, r.line);
      }
      if (!r.imie) errs.imie = 'Wpisz imię – pojawi się w życzeniach.';
      if (!r.rola) warns.push('brak roli – użyjemy ogólnych życzeń');
      if (r.plec && normGender(r.plec) === 'N') warns.push('nieznana płeć – użyjemy formy neutralnej');
      else if (!r.plec) warns.push('brak płci – forma neutralna');
      r.errors = errs; r.warns = warns; r.valid = Object.keys(errs).length === 0;
    });
  }
  const validRecipients = () => state.recipients.filter(r => r.valid);

  // ---------- Personalizacja ----------
  const DEFAULT_WISHES = 'Życzę Ci spokojnych, ciepłych Świąt w gronie bliskich oraz szczęśliwego Nowego Roku pełnego zdrowia i sukcesów.';
  const wishes = () => state.wishes ?? DEFAULT_WISHES;
  const roleLine = role => role === '_ogolna' ? '' : ROLES[role].text.replace(/^\{zwrot\} \{imie\},\s*/, '');
  function ruleText(role) {
    return ['{zwrot} {wolacz},', roleLine(role), wishes()].filter(x => x.trim()).join('\n\n');
  }
  // ---------- Wołacz (Drogi Piotrze, Droga Anno) ----------
  // VOCATIVE-START
  const VOC_EXCEPTIONS = {
    'paweł': 'Pawle', 'piotr': 'Piotrze', 'kacper': 'Kacprze', 'aleksander': 'Aleksandrze', 'olek': 'Olku', 'ola': 'Olu', 'ala': 'Alu', 'ela': 'Elu', 'ula': 'Ulu',
    'jerzy': 'Jerzy', 'antoni': 'Antoni', 'alex': 'Aleksie', 'max': 'Maksie', 'bóg': 'Boże', 'tomek': 'Tomku', 'franek': 'Franku', 'józef': 'Józefie'
  };
  function vocative(name, g) {
    const raw = String(name || '').trim();
    if (!raw || g === 'N' || raw.includes(' ')) return raw;
    const low = raw.toLowerCase();
    const keepCase = v => raw[0] === raw[0].toUpperCase() ? v[0].toUpperCase() + v.slice(1) : v;
    if (VOC_EXCEPTIONS[low]) return keepCase(VOC_EXCEPTIONS[low]);
    const base = raw.slice(0, -1);
    if (low.endsWith('a')) {
      if (/(si|zi|ci|ni|dzi|l)a$/.test(low) && (low.length <= 5 || /(si|zi|ci|ni)a$/.test(low))) return base + 'u'; // Kasia → Kasiu, Ola → Olu
      return base + 'o';                                                            // Anna → Anno, Maria → Mario, Kuba → Kubo
    }
    if (g === 'K') return raw;                                                      // Nel, Beatrycze
    if (/[oiyuieę]$/.test(low)) return raw;
    if (low.endsWith('ek')) return raw.slice(0, -2) + 'ku';                          // Marek → Marku
    if (/(sz|cz|rz|ż|ch|h|j|k|g|l|ń)$/.test(low)) return raw + 'u';                  // Tomasz → Tomaszu, Maciej → Macieju
    if (low.endsWith('ł')) return base + 'le';                                       // Michał → Michale
    if (low.endsWith('er')) return raw.slice(0, -2) + 'rze';                         // Kacper → Kacprze
    if (low.endsWith('r')) return raw + 'ze';                                        // Wiktor → Wiktorze
    if (low.endsWith('st')) return raw.slice(0, -2) + 'ście';
    if (low.endsWith('t')) return base + 'cie';                                      // Robert → Robercie
    if (low.endsWith('d')) return raw + 'zie';                                       // Dawid → Dawidzie
    if (low.endsWith('x')) return base + 'ksie';
    return raw + 'ie';                                                               // Jan → Janie, Adam → Adamie
  }
  // VOCATIVE-END

  function personalize(r, text) {
    const g = normGender(r.plec); const role = normRole(r.rola);
    const rolaForm = role === '_ogolna' ? (r.rola || '') : ROLES[role][g];
    const vals = { zwrot: ZWROT[g], wolacz: vocative(r.imie, g), imie: r.imie, nazwisko: r.nazwisko, rola: rolaForm };
    return text.replace(/\{(\w+)\}/g, (m, k) => (k in vals ? vals[k] : m));
  }
  function messageFor(r) {
    const g = normGender(r.plec); const role = normRole(r.rola);
    return { role, g, body: personalize(r, ruleText(role)), subject: personalize(r, state.subject) };
  }

  // ---------- Szablony kartek (HTML e-maila, inline CSS) ----------
  const ART = { domyslna: null, bombki: 'Bombki', choinki: 'Choinki', balwan: 'Bałwan', gwiazda: 'Gwiazda', brak: 'Bez obrazka' };
  const artUrl = name => `${location.origin}/cards/${name}.png`;
  const PALETTES = {
    domyslna: null,
    jodla: { name: 'Jodła', bg: '#163d2e', card: '#FFFDF8', accent: '#8a6a1f', text: '#2a2a2a' },
    czerwien: { name: 'Czerwień', bg: '#7d1a1f', card: '#FFF9F2', accent: '#A3262A', text: '#2b1d10' },
    noc: { name: 'Zimowa noc', bg: '#141f40', card: '#F8F9FC', accent: '#2c4a8a', text: '#1c2333' },
    snieg: { name: 'Śnieg', bg: '#dfe7ec', card: '#FFFFFF', accent: '#2E5E7E', text: '#22272B' },
    zloto: { name: 'Złoto', bg: '#2B2118', card: '#FFF9EC', accent: '#8a6a1f', text: '#2b1d10' },
    pastel: { name: 'Pastel', bg: '#efdfe3', card: '#FFFFFF', accent: '#9C3D54', text: '#2b2226' }
  };
  const FONTS = {
    elegancka: { name: 'Elegancka', head: "Georgia, 'Times New Roman', serif", body: "Georgia, 'Times New Roman', serif" },
    nowoczesna: { name: 'Nowoczesna', head: "'Helvetica Neue', Helvetica, Arial, sans-serif", body: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
    odreczna: { name: 'Odręczna', head: "'Segoe Script', 'Brush Script MT', 'Snell Roundhand', cursive", body: 'Georgia, serif' }
  };
  const FRAMES = { brak: { name: 'Bez ramki' }, cienka: { name: 'Cienka' }, podwojna: { name: 'Podwójna' }, przerywana: { name: 'Przerywana' } };
  const SIZES = { S: 15, M: 17, L: 19 };
  const DEFAULT_CUSTOM = { title: '', signature: 'Z najlepszymi życzeniami', palette: 'domyslna', accent: '', font: '', art: 'domyslna', frame: 'brak', size: 'M', align: 'center' };
  const THEME_BASE = {
    klasyczny: { bg: '#163d2e', card: '#FFFDF8', text: '#2a2a2a', accent: '#8a6a1f', font: 'elegancka', title: 'Wesołych Świąt', art: 'bombki', eyebrow: 'Boże Narodzenie' },
    nowoczesny: { bg: '#e9e4da', card: '#FFFFFF', text: '#22272B', accent: '#1F4D3A', font: 'nowoczesna', title: 'Wesołych Świąt', art: 'choinki', eyebrow: 'Sezon świąteczny' },
    humor: { bg: '#24346a', card: '#FFFFFF', text: '#1c2333', accent: '#c8323a', font: 'odreczna', title: 'Ho, ho, ho!', art: 'balwan', eyebrow: 'Uwaga, Święta!' },
    gwiazda: { bg: '#0d1630', card: '#FBF8F1', text: '#22263a', accent: '#8a6a1f', font: 'elegancka', title: 'Magicznych Świąt', art: 'gwiazda', eyebrow: 'Boże Narodzenie' }
  };

  function renderCard(theme, body, customOverride) {
    const c = Object.assign({}, DEFAULT_CUSTOM, customOverride || state.custom || {});
    const base = THEME_BASE[theme] || THEME_BASE.klasyczny;
    const pal = PALETTES[c.palette] || {};
    const t = { bg: pal.bg || base.bg, card: pal.card || base.card, text: pal.text || base.text, accent: c.accent || pal.accent || base.accent };
    const font = FONTS[c.font] || FONTS[base.font];
    const art = c.art === 'domyslna' || !ART[c.art] ? base.art : c.art;
    const border = { brak: 'none', cienka: `2px solid ${t.accent}`, podwojna: `6px double ${t.accent}`, przerywana: `3px dashed ${t.accent}` }[c.frame] || 'none';
    const align = c.align === 'left' ? 'left' : 'center';
    const paras = esc(body).split(/\n{2,}/).map(x => x.replace(/\n/g, '<br>'));
    const greet = paras.shift() || '';
    const p = paras.map(x => `<p style="margin:0 0 16px">${x}</p>`).join('');
    const img = art === 'brak' ? '' : `<tr><td style="padding:0;line-height:0;font-size:0"><img src="${artUrl(art)}" width="600" alt="Świąteczna ilustracja" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:16px 16px 0 0"></td></tr>`;
    const divider = `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:14px auto 22px"><tr>
<td style="width:56px;border-top:1px solid ${t.accent};opacity:.6"></td><td style="padding:0 10px;color:${t.accent};font-size:14px;line-height:1">&#10022;</td><td style="width:56px;border-top:1px solid ${t.accent};opacity:.6"></td></tr></table>`;
    return `<!DOCTYPE html><html lang="pl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kartka świąteczna</title></head>
<body style="margin:0;padding:0;background:${t.bg};-webkit-text-size-adjust:100%">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${t.bg}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${t.card};border-radius:16px;border:${border};box-shadow:0 12px 40px rgba(0,0,0,.25)">
${img}
<tr><td align="center" style="padding:34px 40px 0">
  <div style="font-family:${FONTS.nowoczesna.body};font-size:12px;letter-spacing:3px;text-transform:uppercase;color:${t.accent};opacity:.85">${esc(base.eyebrow)}</div>
  <h1 style="margin:10px 0 0;font-family:${font.head};font-size:40px;line-height:1.15;font-weight:normal;color:${t.accent}">${esc(c.title || base.title)}</h1>
  ${divider}
</td></tr>
<tr><td style="padding:0 48px 8px;font-family:${font.body};font-size:${SIZES[c.size] || 17}px;line-height:1.7;color:${t.text};text-align:${align}">
  <p style="margin:0 0 16px;font-size:${(SIZES[c.size] || 17) + 3}px;font-weight:bold">${greet}</p>${p}
</td></tr>
${c.signature ? `<tr><td align="center" style="padding:10px 40px 36px;font-family:${font.head};font-style:italic;font-size:20px;color:${t.accent}">${esc(c.signature).replace(/\n/g, '<br>')}</td></tr>` : '<tr><td style="padding:16px"></td></tr>'}
<tr><td style="height:8px;background:${t.accent};border-radius:0 0 14px 14px;font-size:0;line-height:0">&nbsp;</td></tr>
</table></td></tr></table></body></html>`;
  }

  // ---------- Edytor wyglądu kartki ----------
  function optionGroup(key, items, current, render) {
    return Object.entries(items).map(([k, v]) => `<button type="button" class="opt" data-set="${key}" data-val="${k}" aria-pressed="${current === k}">${render(k, v)}</button>`).join('');
  }
  function renderCustomizer() {
    const c = Object.assign({}, DEFAULT_CUSTOM, state.custom);
    const base = THEME_BASE[state.theme];
    if (document.activeElement !== $('#cTitle')) { $('#cTitle').value = c.title; }
    $('#cTitle').placeholder = base.title;
    if (document.activeElement !== $('#cSignature')) $('#cSignature').value = c.signature;
    $('#optPalette').innerHTML = optionGroup('palette', PALETTES, c.palette, (k, v) => v
      ? `<span class="swatch" style="background:${v.bg}"><span style="background:${v.card}"></span><span style="background:${v.accent}"></span></span>${v.name}`
      : `<span class="swatch swatch--theme" aria-hidden="true">✦</span>Z motywu`);
    $('#optFont').innerHTML = optionGroup('font', { '': { name: 'Z motywu' }, ...FONTS }, c.font, (k, v) => `<span style="font-family:${v.head || 'inherit'};font-size:1.1rem">${v.name}</span>`);
    $('#optArt').innerHTML = optionGroup('art', ART, c.art, (k, v) => k === 'domyslna' ? 'Z motywu' : k === 'brak' ? v : `<img src="${artUrl(k)}" alt="" class="art-thumb">${v}`);
    $('#optFrame').innerHTML = optionGroup('frame', FRAMES, c.frame, (k, v) => v.name);
    $('#optSize').innerHTML = optionGroup('size', { S: 'Mały', M: 'Średni', L: 'Duży' }, c.size, (k, v) => v);
    $('#optAlign').innerHTML = optionGroup('align', { left: 'Do lewej', center: 'Do środka' }, c.align, (k, v) => v);
    $('#c-accent').value = c.accent || (PALETTES[c.palette] || {}).accent || base.accent;
    updateCustomPreview();
  }
  function updateCustomPreview() {
    const sample = validRecipients()[0] || { imie: 'Anna', nazwisko: 'Kowalska', rola: 'programista', plec: 'K' };
    $('#customFrame').srcdoc = renderCard(state.theme, messageFor(sample).body);
  }
  function setCustom(k, v) { state.custom = Object.assign({}, state.custom, { [k]: v }); save(); }

  // ---------- Krok 1: widok ----------
  function renderImport() {
    const has = state.recipients.length > 0;
    $('#importResult').hidden = !has;
    if (!has) return;
    validate();
    // mapowanie
    const opts = ['<option value="-1">(brak)</option>', ...state.headers.map((h, i) => `<option value="${i}">${esc(h)}</option>`)].join('');
    $('#mappingGrid').innerHTML = FIELDS.map(f => `<div class="field"><label for="map-${f.key}">${f.label}${f.required ? ' <span aria-hidden="true">*</span><span class="visually-hidden">(wymagane)</span>' : ''}</label>
      <select id="map-${f.key}" data-map="${f.key}">${opts}</select></div>`).join('');
    FIELDS.forEach(f => { $(`#map-${f.key}`).value = state.mapping[f.key] ?? -1; });
    $('#mappingBox').open = FIELDS.some(f => f.required && !(state.mapping[f.key] >= 0));

    const ok = state.recipients.filter(r => r.valid).length;
    const bad = state.recipients.length - ok;
    $('#summary').innerHTML = `<span class="badge badge--ok">✓ ${ok} ${plural(ok, 'poprawny', 'poprawni', 'poprawnych')}</span>` +
      (bad ? `<span class="badge badge--err">⚠ ${bad} do poprawy</span>` : '') +
      (state.fileName ? `<span class="hint">Plik: ${esc(state.fileName)}</span>` : '');

    const only = false;
    $('#recipientsTable tbody').innerHTML = state.recipients.filter(r => !only || !r.valid).map(r => {
      const cell = (k, type = 'text') => {
        const err = r.errors[k]; const id = `c-${r.id}-${k}`;
        return `<td><label class="visually-hidden" for="${id}">${FIELDS.find(f => f.key === k).label}, wiersz ${r.line}</label>
          <input type="${type}" id="${id}" data-id="${r.id}" data-k="${k}" value="${esc(r[k])}" ${err ? `aria-invalid="true" aria-describedby="${id}-e"` : ''}>
          ${err ? `<span class="cell-msg" id="${id}-e">${esc(err)}</span>` : ''}</td>`;
      };
      const g = normGender(r.plec);
      return `<tr class="${r.valid ? '' : 'row--err'}">
        <td>${r.line}</td>${cell('imie')}${cell('nazwisko')}${cell('email', 'email')}
        <td><label class="visually-hidden" for="c-${r.id}-rola">Stanowisko, wiersz ${r.line}</label>
          <select id="c-${r.id}-rola" data-id="${r.id}" data-k="rola">
            <option value="">— brak —</option>${Object.entries(ROLES).filter(([k]) => k !== '_ogolna').map(([k, v]) => `<option value="${k}" ${normRole(r.rola) === k && r.rola ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}
            ${r.rola && normRole(r.rola) === '_ogolna' ? `<option value="${esc(r.rola)}" selected>${esc(r.rola)}</option>` : ''}
          </select></td>
        <td><label class="visually-hidden" for="c-${r.id}-plec">Płeć, wiersz ${r.line}</label>
          <select id="c-${r.id}-plec" data-id="${r.id}" data-k="plec">
            <option value="" ${g === 'N' ? 'selected' : ''}>—</option><option value="K" ${g === 'K' ? 'selected' : ''}>K</option><option value="M" ${g === 'M' ? 'selected' : ''}>M</option>
          </select></td>
        <td>${r.valid ? `<span class="status-ok">✓ OK</span>${r.warns.length ? `<span class="hint" style="display:block">${esc(r.warns[0])}</span>` : ''}` : '<span class="status-err">Do poprawy</span>'}</td>
        <td><button type="button" class="btn btn--text" data-del="${r.id}" aria-label="Usuń wiersz ${r.line}">Usuń</button></td>
      </tr>`;
    }).join('') || '<tr><td colspan="8">Brak wierszy z błędami 🎉</td></tr>';
  }

  async function readFile(file) {
    const status = $('#importStatus');
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      status.innerHTML = alertHtml('error', `<strong>Plik „${esc(file.name)}” nie jest plikiem CSV.</strong> W Excelu wybierz <em>Plik → Zapisz jako → CSV UTF-8</em> i wgraj go ponownie.`);
      return;
    }
    if (file.size > 2 * 1024 * 1024) { status.innerHTML = alertHtml('error', 'Plik jest za duży (limit 2 MB). Podziel listę na mniejsze części.'); return; }
    status.innerHTML = alertHtml('info', 'Wczytuję plik…', true);
    try {
      const buf = await file.arrayBuffer();
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('�')) text = new TextDecoder('windows-1250').decode(buf); // pliki z polskiego Excela
      importText(text, file.name);
      validate();
      const bad = state.recipients.filter(r => !r.valid).length;
      status.innerHTML = bad
        ? alertHtml('warn', `Wczytano ${state.recipients.length} ${plural(state.recipients.length, 'osobę', 'osoby', 'osób')}. <strong>${bad} ${plural(bad, 'wiersz wymaga', 'wiersze wymagają', 'wierszy wymaga')} poprawy</strong> – popraw je w tabeli poniżej albo usuń.`)
        : alertHtml('success', `Wczytano ${state.recipients.length} ${plural(state.recipients.length, 'osobę', 'osoby', 'osób')}. Wszystkie dane są poprawne.`);
      renderImport(); updateStepper();
    } catch (e) {
      status.innerHTML = alertHtml('error', esc(e.message || 'Nie udało się odczytać pliku. Spróbuj zapisać go ponownie jako CSV UTF-8.'));
    }
  }

  // ---------- Krok 2 ----------
  function renderThemes() {
    const sample = state.recipients.find(r => r.valid) || { imie: 'Anna', nazwisko: 'Kowalska', rola: 'programista', plec: 'K' };
    $('#themes').innerHTML = Object.entries(THEMES).map(([k, t]) => {
      const sel = state.theme === k;
      return `<button type="button" class="theme" role="radio" aria-checked="${sel}" tabindex="${sel ? 0 : -1}" data-theme="${k}">
        <div class="theme__thumb"><iframe tabindex="-1" aria-hidden="true" title="" srcdoc="${esc(renderCard(k, messageFor(sample).body))}"></iframe></div>
        <span class="theme__name">${t.name}${sel ? '<span aria-hidden="true">✓</span>' : ''}</span>
        <p class="theme__desc">${t.desc}</p></button>`;
    }).join('');
  }
  function selectTheme(k, focus) {
    state.theme = k; save(); renderThemes(); renderCustomizer();
    if (focus) $(`[data-theme="${k}"]`).focus();
  }

  // ---------- Krok 3 ----------
  function renderRules() {
    const ta = $('#ruleText');
    if (document.activeElement !== ta) ta.value = wishes();
    const sample = validRecipients()[0] || { imie: 'Anna', nazwisko: 'Kowalska', rola: 'programista', plec: 'K' };
    $('#wishFrame').srcdoc = renderCard(state.theme, messageFor(sample).body);
    $('#wishWho').textContent = `Podgląd dla: ${sample.imie} ${sample.nazwisko}`.trim();
    checkPlaceholders();
  }
  function checkPlaceholders() {
    const ta = $('#ruleText');
    const unknown = [...ta.value.matchAll(/\{(\w*)\}/g)].map(m => m[1]).filter(k => !PLACEHOLDERS.includes(k));
    const empty = !ta.value.trim();
    const msg = empty ? 'Treść jest pusta – wpisz życzenia albo przywróć domyślną treść.'
      : unknown.length ? `Nie znamy pola {${unknown[0]}}. Dostępne pola: ${PLACEHOLDERS.map(p => `{${p}}`).join(', ')}.` : '';
    $('#ruleError').textContent = msg;
    ta.setAttribute('aria-invalid', msg ? 'true' : 'false');
    return !msg;
  }

  // ---------- Krok 4 ----------
  function renderPreview() {
    const list = validRecipients();
    if (!list.length) return;
    state.previewIndex = Math.max(0, Math.min(state.previewIndex, list.length - 1));
    const r = list[state.previewIndex]; const m = messageFor(r);
    $('#previewWho').textContent = `${r.imie} ${r.nazwisko} (${state.previewIndex + 1} z ${list.length})`;
    $('#previewRule').innerHTML = `Temat: <strong>${esc(m.subject)}</strong> · Życzenia dla: ${esc(ROLES[m.role].name)} (forma: ${GENDERS.find(g => g.k === m.g).label.toLowerCase()})`;
    $('#previewFrame').srcdoc = renderCard(state.theme, m.body);
    $('#prevBtn').disabled = state.previewIndex === 0;
    $('#nextBtn').disabled = state.previewIndex === list.length - 1;
    $('#previewWrap').classList.toggle('is-mobile', state.device === 'mobile');
    $$('[data-device]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.device === state.device)));
  }

  // ---------- Krok 5 ----------
  function renderSend() {
    const list = validRecipients();
    const skipped = state.recipients.length - list.length;
    $('#sendInfo').innerHTML = `Kartki trafią do <strong>${list.length} ${plural(list.length, 'osoby', 'osób', 'osób')}</strong>.` +
      (skipped ? ` ${skipped} ${plural(skipped, 'wiersz z błędem zostanie pominięty', 'wiersze z błędami zostaną pominięte', 'wierszy z błędami zostanie pominiętych')}.` : '');
    renderReport();
  }

  async function sendOne(r, toOverride) {
    const m = messageFor(r);
    try {
      const res = await fetch('/api/wyslij', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: toOverride || r.email, subject: m.subject, html: renderCard(state.theme, m.body) }) });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok && data.ok, message: data.message || 'Serwer nie odpowiedział poprawnie.' };
    } catch {
      return { ok: false, message: 'Brak połączenia z aplikacją. Sprawdź, czy serwer jest uruchomiony.' };
    }
  }

  async function sendBatch(list) {
    const btn = $('#sendAllBtn'); btn.disabled = true;
    $('#progressBox').hidden = false; $('#report').hidden = true;
    $('#sendStatus').innerHTML = '';
    const prog = $('#progress'); prog.max = list.length; prog.value = 0;
    state.results = state.results || {};
    let done = 0;
    const queue = [...list];
    const worker = async () => {
      while (queue.length) {
        const r = queue.shift();
        const res = await sendOne(r);
        state.results[r.id] = res;
        done++; prog.value = done;
        $('#progressLabel').textContent = `Wysłano ${done} z ${list.length}`;
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    save();
    $('#progressBox').hidden = true; btn.disabled = false;
    const failed = validRecipients().filter(r => state.results[r.id] && !state.results[r.id].ok).length;
    $('#sendStatus').innerHTML = failed
      ? alertHtml('warn', `Wysyłka zakończona, ale ${failed} ${plural(failed, 'kartka nie dotarła', 'kartki nie dotarły', 'kartek nie dotarło')}. Szczegóły poniżej.`)
      : alertHtml('success', 'Gotowe! Wszystkie kartki zostały wysłane. 🎄');
    renderReport();
  }

  function renderReport() {
    const rep = $('#report');
    if (!state.results) { rep.hidden = true; return; }
    const list = validRecipients().filter(r => state.results[r.id]);
    const ok = list.filter(r => state.results[r.id].ok); const bad = list.filter(r => !state.results[r.id].ok);
    rep.hidden = false;
    rep.innerHTML = `<h3 class="h2">Raport</h3>
      <div class="summary"><span class="badge badge--ok">✓ Wysłane: ${ok.length}</span><span class="badge ${bad.length ? 'badge--err' : 'badge--ok'}">✗ Błędy: ${bad.length}</span></div>
      ${bad.length ? `<ul class="report-list">${bad.map(r => `<li><strong>${esc(r.imie)} ${esc(r.nazwisko)}</strong> (${esc(r.email)}): ${esc(state.results[r.id].message)}</li>`).join('')}</ul>
      <button type="button" class="btn btn--primary" id="retryBtn">Ponów nieudane (${bad.length})</button>` : ''}`;
    const retry = $('#retryBtn');
    if (retry) retry.addEventListener('click', () => sendBatch(bad));
  }

  // ---------- Modal ----------
  let lastFocus = null;
  function openModal() {
    const n = validRecipients().length;
    $('#confirmText').textContent = `Wyślesz ${n} ${plural(n, 'kartkę', 'kartki', 'kartek')} z motywem „${THEMES[state.theme].name}”. Tej operacji nie da się cofnąć.`;
    lastFocus = document.activeElement;
    $('#confirmModal').hidden = false; $('#confirmCancel').focus();
  }
  function closeModal() { $('#confirmModal').hidden = true; lastFocus && lastFocus.focus(); }

  // ---------- Nawigacja ----------
  const STEP_NAMES = ['Adresaci', 'Szablon', 'Treść', 'Podgląd', 'Wysyłka'];
  function canEnter(step) {
    if (step >= 2 && validRecipients().length === 0) return 'Dodaj co najmniej jednego adresata z poprawnym adresem e-mail.';
    if (step >= 4 && !wishes().trim()) return 'Życzenia są puste. Uzupełnij ją w kroku „Treść”.';
    return '';
  }
  function updateStepper() {
    validate();
    $$('#stepper li').forEach((li, i) => {
      const s = i + 1;
      li.classList.toggle('is-current', s === state.step);
      li.classList.toggle('is-done', s < state.step);
      const b = li.querySelector('button');
      b.disabled = !!canEnter(s);
      if (s === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.setAttribute('aria-label', `Krok ${s}: ${STEP_NAMES[i]}${s < state.step ? ' (ukończony)' : ''}`);
    });
    $('#stepperMobile').textContent = `Krok ${state.step} z 5: ${STEP_NAMES[state.step - 1]}`;
    $('#backBtn').style.visibility = state.step === 1 ? 'hidden' : 'visible';
    $('#nextStepBtn').style.visibility = state.step === 5 ? 'hidden' : 'visible';
  }
  function go(step, focus = true) {
    const err = canEnter(step);
    if (step > state.step && err) { $('#navError').textContent = err; return; }
    $('#navError').textContent = '';
    if (state.step === 3 && !checkPlaceholders() && step > 3) { $('#navError').textContent = 'Popraw treść życzeń, zanim przejdziesz dalej.'; return; }
    state.step = step; save();
    $$('.step').forEach(s => { s.hidden = Number(s.dataset.step) !== step; });
    ({ 1: renderImport, 2: () => { renderThemes(); renderCustomizer(); }, 3: renderRules, 4: renderPreview, 5: renderSend })[step]();
    updateStepper();
    document.title = `${STEP_NAMES[step - 1]} – Kartkownia`;
    if (focus) { const h = $(`.step[data-step="${step}"] h1`); h.setAttribute('tabindex', '-1'); h.focus(); }
  }

  // ---------- Zdarzenia ----------
  const dz = $('#dropzone');
  ['dragenter', 'dragover'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach(e => dz.addEventListener(e, ev => { ev.preventDefault(); dz.classList.remove('is-over'); }));
  dz.addEventListener('drop', ev => { const f = ev.dataTransfer.files[0]; if (f) readFile(f); });
  $('#fileInput').addEventListener('change', ev => { const f = ev.target.files[0]; if (f) readFile(f); ev.target.value = ''; });
  $('#sampleBtn').addEventListener('click', () => {
    importText(SAMPLE_CSV, 'przyklad.csv'); validate();
    $('#importStatus').innerHTML = alertHtml('warn', 'Wczytano przykładowe dane. Dwa wiersze mają celowe błędy – spróbuj je poprawić w tabeli.');
    renderImport(); updateStepper();
  });
  $('#mappingGrid').addEventListener('change', e => {
    const k = e.target.dataset.map; if (!k) return;
    state.mapping[k] = Number(e.target.value); buildRecipients(); renderImport(); updateStepper();
  });
  $('#recipientsTable').addEventListener('change', e => {
    const { id, k } = e.target.dataset; if (!id) return;
    const r = state.recipients.find(x => x.id === Number(id)); r[k] = e.target.value.trim();
    state.results = null; save();
    const focusId = e.target.id;
    renderImport(); updateStepper();
    const el = document.getElementById(focusId); if (el) el.focus();
  });
  $('#recipientsTable').addEventListener('click', e => {
    const id = e.target.dataset.del; if (!id) return;
    state.recipients = state.recipients.filter(r => r.id !== Number(id)); save();
    $('#importStatus').innerHTML = alertHtml('info', 'Usunięto wiersz.');
    renderImport(); updateStepper(); $('#addRowBtn').focus();
  });
  $('#addRowBtn').addEventListener('click', () => {
    const line = Math.max(1, ...state.recipients.map(r => r.line)) + 1;
    const r = { id: state.nextId++, line, imie: '', nazwisko: '', email: '', rola: '', plec: '' };
    state.recipients.push(r); save(); renderImport(); updateStepper();
    document.getElementById(`c-${r.id}-imie`).focus();
  });

  $('#themes').addEventListener('click', e => { const b = e.target.closest('[data-theme]'); if (b) selectTheme(b.dataset.theme, true); });
  $('#themes').addEventListener('keydown', e => {
    const keys = Object.keys(THEMES); let i = keys.indexOf(state.theme);
    if (['ArrowRight', 'ArrowDown'].includes(e.key)) i = (i + 1) % keys.length;
    else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) i = (i - 1 + keys.length) % keys.length;
    else return;
    e.preventDefault(); selectTheme(keys[i], true);
  });

  $('#customizer').addEventListener('input', e => {
    const k = { cTitle: 'title', cSignature: 'signature', 'c-accent': 'accent' }[e.target.id]; if (!k) return;
    setCustom(k, e.target.value); updateCustomPreview();
  });
  $('#customizer').addEventListener('click', e => {
    const b = e.target.closest('[data-set]'); if (!b) return;
    setCustom(b.dataset.set, b.dataset.val);
    if (b.dataset.set === 'palette') setCustom('accent', '');
    renderCustomizer(); $(`[data-set="${b.dataset.set}"][data-val="${b.dataset.val}"]`).focus();
  });
  $('#customReset').addEventListener('click', () => { state.custom = {}; save(); renderCustomizer(); $('#customStatus').textContent = 'Przywrócono wygląd motywu.'; });
  $('#customizer').addEventListener('focusout', e => { if (e.target.id && e.target.id.startsWith('c')) renderThemes(); });

  $('#ruleText').addEventListener('input', e => {
    state.wishes = e.target.value; save(); renderRules();
  });
  $('#resetRuleBtn').addEventListener('click', () => {
    delete state.wishes; save(); $('#ruleText').value = wishes(); renderRules();
  });

  $('#prevBtn').addEventListener('click', () => { state.previewIndex--; save(); renderPreview(); });
  $('#nextBtn').addEventListener('click', () => { state.previewIndex++; save(); renderPreview(); });
  document.addEventListener('keydown', e => {
    if (state.step !== 4 || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (e.key === 'ArrowLeft' && !$('#prevBtn').disabled) $('#prevBtn').click();
    if (e.key === 'ArrowRight' && !$('#nextBtn').disabled) $('#nextBtn').click();
  });
  $$('[data-device]').forEach(b => b.addEventListener('click', () => { state.device = b.dataset.device; save(); renderPreview(); }));

  $('#testForm').addEventListener('submit', async e => {
    e.preventDefault();
    const email = $('#testEmail').value.trim(); const input = $('#testEmail');
    if (!EMAIL_RE.test(email)) {
      input.setAttribute('aria-invalid', 'true');
      $('#testError').textContent = 'Wpisz poprawny adres e-mail, np. ja@firma.pl.'; input.focus(); return;
    }
    input.removeAttribute('aria-invalid'); $('#testError').textContent = '';
    const r = validRecipients()[0];
    const btn = $('#testBtn'); btn.disabled = true;
    $('#testStatus').innerHTML = alertHtml('info', 'Wysyłam kartkę testową…', true);
    const res = await sendOne(r, email);
    btn.disabled = false;
    $('#testStatus').innerHTML = res.ok
      ? alertHtml('success', `Wysłano kartkę testową na ${esc(email)}. Otwórz <a href="${esc(document.body.dataset.mailpit || "http://localhost:8026")}" target="_blank" rel="noopener">skrzynkę Mailpit</a>, żeby ją zobaczyć.`)
      : alertHtml('error', esc(res.message));
  });
  $('#sendAllBtn').addEventListener('click', openModal);
  $('#confirmCancel').addEventListener('click', closeModal);
  $('#confirmOk').addEventListener('click', () => { closeModal(); state.results = null; sendBatch(validRecipients()); });
  $('#confirmModal').addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab') { // pułapka fokusu
      const f = [$('#confirmCancel'), $('#confirmOk')]; const i = f.indexOf(document.activeElement);
      e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  $('#stepper').addEventListener('click', e => { const b = e.target.closest('[data-goto]'); if (b && !b.disabled) go(Number(b.dataset.goto)); });
  $('#backBtn').addEventListener('click', () => go(state.step - 1));
  $('#nextStepBtn').addEventListener('click', () => go(state.step + 1));
  $('#resetBtn').addEventListener('click', () => {
    if (!state.recipients.length || window.confirm('Usunąć wszystkie dane i zacząć od nowa?')) {
      localStorage.removeItem(STORE); state = defaults(); $('#importStatus').innerHTML = ''; go(1);
    }
  });

  // start
  if (state.step > 1 && canEnter(state.step)) state.step = 1;
  go(state.step, false);
})();
