/* Shared UI atoms: inline icons, ring, pager, tags. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;

  const ICONS = {
    overview: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    entry: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    ads: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    sales: '<polyline points="3 17 9 11 13 15 21 7"/><polyline points="15 7 21 7 21 13"/>',
    validation: '<path d="M12 3 5 6v5c0 4.4 2.9 8.3 7 9.7 4.1-1.4 7-5.3 7-9.7V6l-7-3Z"/><polyline points="9 12 11 14 15 10"/>',
    playbook: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    settings: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><polyline points="22 4 12 14.01 9 11.01"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    pencil: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    menu: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
    chevronDown: '<polyline points="6 9 12 15 18 9"/>',
    chevronRight: '<polyline points="9 18 15 12 9 6"/>',
    database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.7-4 3-9 3s-9-1.3-9-3"/><path d="M3 5v14c0 1.7 4 3 9 3s9-1.3 9-3V5"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10"/><path d="M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
    lightbulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
    fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><polyline points="3.3 8 12 13 20.7 8"/><line x1="12" y1="13" x2="12" y2="21"/>',
    cart: '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
    cursor: '<path d="M4 4l7.1 17 2.4-7.5L21 11.1 4 4Z"/>',
    eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12Z"/><circle cx="12" cy="12" r="3"/>',
    dollar: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    percent: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    activity: '<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>',
    layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>',
    barChart: '<line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    filter: '<polygon points="22 3 2 3 10 12.5 10 19 14 21 14 12.5 22 3"/>',
    undo: '<polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    sparkles: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
    tag: '<path d="M20.6 13.4 12 22 2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8Z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    compass: '<circle cx="12" cy="12" r="10"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8"/>',
    truck: '<rect x="1" y="4" width="14" height="12" rx="1.5"/><polygon points="15 8 19.2 8 23 11.6 23 16 15 16 15 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
    receipt: '<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21V3Z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/><line x1="8" y1="16" x2="13" y2="16"/>'
  };

  function icon(name, size) {
    const s = size || 16;
    const body = ICONS[name] || ICONS.info;
    return `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function brandMark() {
    return `<svg class="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
      <defs><linearGradient id="ngBrandGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4a65f"/><stop offset="1" stop-color="#a65b1a"/></linearGradient></defs>
      <rect width="48" height="48" rx="12" fill="url(#ngBrandGrad)"/>
      <path d="M16 10h16v9l-3.2 3h-9.6L16 19z" fill="rgba(19,32,39,.16)" stroke="#132027" stroke-width="2.2" stroke-linejoin="round"/>
      <path d="M20.4 25h7.2l-1.4 8.2h-4.4z" fill="#132027"/>
      <path d="M17 35.5h14" stroke="#132027" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M21 15h6" stroke="#132027" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }

  function ring(val, o) {
    o = o || {};
    const size = o.size || 62;
    const v = U.clamp(Math.round(Number(val) || 0), 0, 100);
    const style = `--size:${size}px;--val:${v};--ring:${o.color || '#d58a3b'};--ring-bg:${o.track || 'rgba(255,255,255,.14)'};--ring-in:${o.inner || '#15262d'}`;
    const label = o.label != null ? o.label : String(v);
    return `<div class="ring${o.light ? ' light' : ''}" style="${style}"><span>${label}</span></div>`;
  }

  function pager(total, page, size, list) {
    if (!(total > size)) return '';
    const pages = Math.max(1, Math.ceil(total / size));
    const cur = U.clamp(page, 1, pages);
    const start = (cur - 1) * size + 1;
    const end = Math.min(total, cur * size);
    const nums = [];
    let from = Math.max(1, cur - 2), to = Math.min(pages, cur + 2);
    if (from > 1) { nums.push(1); if (from > 2) nums.push('…'); }
    for (let i = from; i <= to; i++) nums.push(i);
    if (to < pages) { if (to < pages - 1) nums.push('…'); nums.push(pages); }
    const btn = (p, label, active, disabled) =>
      `<button type="button" class="pager-btn${active ? ' active' : ''}" data-action="page" data-list="${U.esc(list)}" data-page="${p}" ${disabled ? 'disabled' : ''} aria-label="第 ${p} 页">${label}</button>`;
    return `<div class="pager">
      <span class="pager-info">第 ${start}–${end} 条 · 共 ${total} 条</span>
      <div class="pager-btns">
        ${btn(cur - 1, '‹', false, cur <= 1)}
        ${nums.map((n) => (n === '…' ? '<span class="faint">…</span>' : btn(n, String(n), n === cur, false))).join('')}
        ${btn(cur + 1, '›', false, cur >= pages)}
      </div>
    </div>`;
  }

  const TAG_CLASS = { auto: 'tag-auto', exact: 'tag-exact', phrase: 'tag-phrase', broad: 'tag-broad', asin: 'tag-asin' };
  function matchTag(m, extra) {
    return `<span class="tag ${TAG_CLASS[m] || ''}${extra ? ' ' + extra : ''}">${U.esc(NG.util.matchLabel(m))}</span>`;
  }
  function typeTag(t, extra) {
    const cls = t === 'auto' ? 'tag-auto' : t === 'asin' ? 'tag-asin' : t === 'keyword' ? 'tag-green' : '';
    return `<span class="tag ${cls}${extra ? ' ' + extra : ''}">${U.esc(NG.util.targetingLabel(t))}</span>`;
  }

  function scoreMeta(score) {
    if (score == null) return { color: '#95a1a2', label: '暂无数据', desc: '录入或导入数据后自动评分' };
    if (score >= 90) return { color: '#2f8a6e', label: '可放心决策', desc: '数据口径干净，可以直接按动作建议执行。' };
    if (score >= 75) return { color: '#bd6f25', label: '有小问题需留意', desc: '先按下方提示修正警告项，再放大预算。' };
    return { color: '#bd4a3c', label: '先修数据再决策', desc: '存在严重问题，数据失真时不要做广告决策。' };
  }

  function stageInfo(db) {
    const U2 = NG.util;
    const b = NG.analytics.getDataBounds(db);
    const refDate = db.meta.isDemo ? (b.max || U2.todayISO()) : U2.todayISO();
    const ld = db.meta.launchDate || U2.todayISO();
    const diff = U2.diffDays(ld, refDate);
    const day = diff + 1;
    const STAGES = NG.content.STAGES;
    let idx, dayLabel, phaseText, dayNum;
    if (diff < 0) { idx = 0; dayLabel = `T${diff}`; dayNum = diff; phaseText = `距上架还有 ${-diff} 天`; }
    else if (diff <= 6) { idx = 1; dayLabel = `D${day}`; dayNum = day; }
    else if (diff <= 13) { idx = 2; dayLabel = `D${day}`; dayNum = day; }
    else if (diff <= 29) { idx = 3; dayLabel = `D${day}`; dayNum = day; }
    else if (diff <= 59) { idx = 4; dayLabel = `D${day}`; dayNum = day; }
    else { idx = 4; dayLabel = `D${day}`; dayNum = day; }
    return { idx, day, diff, dayLabel, dayNum, refDate, launchDate: ld, steady: diff > 59, stage: STAGES[idx], stages: STAGES, bounds: b };
  }

  NG.ui = { ICONS, icon, brandMark, ring, pager, matchTag, typeTag, scoreMeta, stageInfo };
})();
