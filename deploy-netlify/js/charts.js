/* Lightweight SVG charts (no external libraries). */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const registry = new Map();
  let counter = 0;

  function reset() { registry.clear(); counter = 0; }
  function get(id) { return registry.get(id) || null; }

  function niceScale(maxVal) {
    if (!(maxVal > 0)) return { max: 1, ticks: [0, 0.25, 0.5, 0.75, 1], step: 0.25 };
    const target = maxVal * 1.07;
    const rough = target / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / mag;
    const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10) * mag;
    const top = Math.ceil(target / step - 1e-9) * step;
    const ticks = [];
    for (let v = 0; v <= top + step * 1e-6; v += step) ticks.push(U.round(v, 8));
    return { max: top, ticks, step };
  }
  // Axis scale that can extend below zero (e.g. profit lines dipping into loss).
  function niceScaleRange(minVal, maxVal) {
    const hasNeg = minVal < 0;
    const hasPos = maxVal > 0;
    if (!hasNeg) return Object.assign({ min: 0 }, niceScale(maxVal));
    const neg = niceScale(-minVal);
    const pos = hasPos ? niceScale(maxVal) : { max: 0, ticks: [0], step: 0 };
    const ticks = [];
    for (let v = -neg.max; v < -neg.step * 1e-6; v += neg.step) ticks.push(U.round(v, 8));
    ticks.push(0);
    if (hasPos) pos.ticks.forEach((t) => { if (t > 0) ticks.push(t); });
    return { min: -neg.max, max: hasPos ? pos.max : 0, ticks, step: pos.step || neg.step };
  }

  function combo(cfg) {
    const id = 'chart-' + (++counter);
    const W = 680, H = cfg.height || 252;
    const series = cfg.series || [];
    const labels = cfg.labels || [];
    const n = labels.length;
    const refs = cfg.refs || [];
    const hasRight = series.some((s) => s.axis === 'right') || !!cfg.rightFmt;
    const hasLeft = series.some((s) => (s.axis || 'left') === 'left') || refs.length > 0 || !hasRight;
    const m = { top: 16, right: hasRight ? 46 : 18, bottom: 27, left: 49 };
    const plotW = W - m.left - m.right;
    const plotH = H - m.top - m.bottom;
    const stepX = n > 0 ? plotW / n : plotW;
    const cx = (i) => m.left + stepX * (i + 0.5);

    if (!n) {
      return `<div class="chart-wrap"><div class="chart-empty">当前区间暂无数据</div></div>`;
    }

    function rawMin(axis) {
      let min = 0;
      series.filter((s) => s.type === 'line' && (s.axis || 'left') === axis).forEach((s) => {
        for (let i = 0; i < n; i++) {
          const v = s.data[i];
          if (v != null && Number.isFinite(v) && v < min) min = v;
        }
      });
      refs.forEach((r) => { if ((r.axis || 'left') === axis && r.value < min) min = r.value; });
      return min;
    }
    function rawMax(axis) {
      let max = 0;
      if (axis === 'left') {
        const stacks = {};
        series.filter((s) => s.type === 'bar').forEach((s) => {
          const k = s.stack || s.name;
          stacks[k] = stacks[k] || new Array(n).fill(0);
          for (let i = 0; i < n; i++) stacks[k][i] += Math.max(0, Number(s.data[i]) || 0);
        });
        Object.values(stacks).forEach((arr) => arr.forEach((v) => { if (v > max) max = v; }));
      }
      series.filter((s) => s.type === 'line' && (s.axis || 'left') === axis).forEach((s) => {
        for (let i = 0; i < n; i++) {
          const v = s.data[i];
          if (v != null && Number.isFinite(v) && v > max) max = v;
        }
      });
      refs.forEach((r) => { if ((r.axis || 'left') === axis && r.value > max) max = r.value; });
      return max;
    }

    const leftScale = niceScaleRange(rawMin('left'), rawMax('left'));
    const rightScale = niceScaleRange(rawMin('right'), rawMax('right'));
    const leftFmt = cfg.leftFmt || ((v) => U.compactAxis(v));
    const rightFmt = cfg.rightFmt || leftFmt;
    const yL = (v) => m.top + plotH - ((v - leftScale.min) / (leftScale.max - leftScale.min)) * plotH;
    const yR = (v) => m.top + plotH - ((v - rightScale.min) / (rightScale.max - rightScale.min)) * plotH;

    // Legend
    let legend = '';
    if (cfg.legend !== false) {
      const items = [];
      series.forEach((s) => {
        if (s.hiddenLegend) return;
        const isLine = s.type === 'line';
        items.push(`<span class="legend-item"><i class="legend-swatch ${isLine ? 'line' : ''}" style="background:${s.color}"></i>${U.esc(s.name)}</span>`);
      });
      refs.forEach((r) => {
        items.push(`<span class="legend-item"><i class="legend-swatch ref" style="color:${r.color || '#9aa5a5'}"></i>${U.esc(r.label)}</span>`);
      });
      legend = `<div class="chart-legend">${items.join('')}</div>`;
    }

    const parts = [];

    // Grid & axes
    leftScale.ticks.forEach((t) => {
      const y = yL(t);
      const isBase = Math.abs(t) < 1e-9;
      parts.push(`<line x1="${m.left}" x2="${W - m.right}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${isBase ? '#d6cfc2' : '#ece7dd'}" stroke-width="1"/>`);
      parts.push(`<text x="${m.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" font-size="10.5" fill="#8c989a" font-family="Bahnschrift, Segoe UI, sans-serif">${U.esc(leftFmt(t))}</text>`);
    });
    if (hasRight) {
      rightScale.ticks.forEach((t) => {
        const y = yR(t);
        parts.push(`<text x="${W - m.right + 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="start" font-size="10.5" fill="#8c989a" font-family="Bahnschrift, Segoe UI, sans-serif">${U.esc(rightFmt(t))}</text>`);
      });
    }

    // Reference lines (left axis by default, right axis when r.axis === 'right')
    refs.forEach((r) => {
      if (!(r.value > 0)) return;
      const y = (r.axis === 'right' ? yR : yL)(r.value);
      parts.push(`<line x1="${m.left}" x2="${W - m.right}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${r.color || '#9aa5a5'}" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.85"/>`);
      parts.push(`<text x="${W - m.right - 4}" y="${(y - 5).toFixed(1)}" text-anchor="end" font-size="10" font-weight="600" fill="${r.color || '#8c989a'}" stroke="#fffdf9" stroke-width="3" paint-order="stroke" font-family="Segoe UI, PingFang SC, sans-serif">${U.esc(r.label)}</text>`);
    });

    // Bars (stacked by s.stack || s.name, left axis; distinct stacks sit side by side)
    const barSeries = series.filter((s) => s.type === 'bar');
    if (barSeries.length) {
      const stackKeys = [];
      barSeries.forEach((s) => { const k = s.stack || s.name; if (!stackKeys.includes(k)) stackKeys.push(k); });
      const multi = stackKeys.length > 1;
      const groupW = multi ? Math.min(stepX * 0.86, 54) : Math.min(stepX * 0.58, 34);
      const gap = multi ? Math.min(2, groupW * 0.06) : 0;
      const subW = multi ? Math.max(1.2, (groupW - gap * (stackKeys.length - 1)) / stackKeys.length) : groupW;
      stackKeys.forEach((k, kIdx) => {
        const members = barSeries.filter((s) => (s.stack || s.name) === k);
        for (let i = 0; i < n; i++) {
          let acc = 0;
          const bx = cx(i) - groupW / 2 + kIdx * (subW + gap);
          members.forEach((s) => {
            const val = Math.max(0, Number(s.data[i]) || 0);
            if (val <= 0) return;
            const y0 = yL(acc);
            const y1 = yL(acc + val);
            const h = Math.max(0.5, y0 - y1);
            parts.push(`<rect x="${bx.toFixed(2)}" y="${y1.toFixed(2)}" width="${subW.toFixed(2)}" height="${h.toFixed(2)}" rx="${Math.min(3, subW / 2).toFixed(2)}" fill="${s.color}" opacity="${s.opacity == null ? 0.95 : s.opacity}"/>`);
            acc += val;
          });
        }
      });
    }

    // Lines
    const lineSeries = series.filter((s) => s.type === 'line');
    lineSeries.forEach((s, si) => {
      const axis = s.axis || 'left';
      const yFn = axis === 'right' ? yR : yL;
      const pts = s.data.map((v, i) => (v != null && Number.isFinite(v)) ? { x: cx(i), y: yFn(v), v } : null);
      const segments = [];
      let cur = [];
      pts.forEach((p) => {
        if (p) cur.push(p);
        else if (cur.length) { segments.push(cur); cur = []; }
      });
      if (cur.length) segments.push(cur);
      const sIdx = series.indexOf(s);
      if (s.area) {
        const sc = axis === 'right' ? rightScale : leftScale;
        segments.forEach((seg) => {
          if (seg.length < 2) return;
          const base = yFn(U.clamp(0, sc.min, sc.max));
          const d = `M ${seg[0].x.toFixed(2)} ${base} ` + seg.map((p) => `L ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ') + ` L ${seg[seg.length - 1].x.toFixed(2)} ${base} Z`;
          parts.push(`<path d="${d}" fill="${s.color}" opacity="0.10"/>`);
        });
      }
      segments.forEach((seg) => {
        if (seg.length === 1) {
          parts.push(`<circle cx="${seg[0].x.toFixed(2)}" cy="${seg[0].y.toFixed(2)}" r="3" fill="${s.color}"/>`);
          return;
        }
        const d = seg.map((p, j) => `${j === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
        parts.push(`<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.4}" stroke-linecap="round" stroke-linejoin="round" ${s.dashed ? 'stroke-dasharray="5 4"' : ''}/>`);
      });
      pts.forEach((p, i) => {
        if (!p) return;
        parts.push(`<circle class="chart-hover-dot" data-series="${sIdx}" data-index="${i}" cx="${p.x.toFixed(2)}" cy="${p.y.toFixed(2)}" r="4.2" fill="#fffdf9" stroke="${s.color}" stroke-width="2.3" opacity="0" pointer-events="none"/>`);
      });
    });

    // X labels
    const labelIdx = [];
    if (n <= 7) { for (let i = 0; i < n; i++) labelIdx.push(i); }
    else {
      const stepL = Math.ceil(n / 6);
      for (let i = 0; i < n; i += stepL) labelIdx.push(i);
      if (labelIdx[labelIdx.length - 1] !== n - 1) {
        if (labelIdx.length > 1 && (n - 1 - labelIdx[labelIdx.length - 1]) < stepL * 0.55) labelIdx.pop();
        labelIdx.push(n - 1);
      }
    }
    labelIdx.forEach((i) => {
      parts.push(`<text x="${cx(i).toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="10.5" fill="#8c989a" font-family="Bahnschrift, Segoe UI, sans-serif">${U.esc(labels[i])}</text>`);
    });

    // Crosshair
    parts.push(`<line class="chart-crosshair" x1="0" x2="0" y1="${m.top}" y2="${m.top + plotH}" stroke="#4d6068" stroke-width="1" stroke-dasharray="3 3" opacity="0"/>`);

    // Tooltip rows
    const tipRows = labels.map((lab, i) => {
      if (cfg.tooltip) return cfg.tooltip(i);
      const rows = series.filter((s) => !s.hideTip).map((s) => {
        const v = s.data[i];
        const txt = v == null || !Number.isFinite(v) ? '—' : (s.fmt ? s.fmt(v) : String(v));
        return `<div class="chart-tip-row"><i class="chart-tip-dot" style="background:${s.color}"></i><span class="chart-tip-name">${U.esc(s.name)}</span><span class="chart-tip-val">${U.esc(txt)}</span></div>`;
      }).join('');
      return `<div class="chart-tip-title">${U.esc((cfg.fullLabels && cfg.fullLabels[i]) || lab)}</div>${rows}`;
    });

    registry.set(id, { width: W, height: H, margin: m, stepX, n, tipRows });

    return `<div class="chart-wrap" data-chart-id="${id}">
      ${legend}
      <div class="chart-canvas">
        <svg class="chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${U.esc(cfg.ariaLabel || '趋势图')}" preserveAspectRatio="xMidYMid meet">${parts.join('')}</svg>
        <div class="chart-tip" hidden></div>
      </div>
    </div>`;
  }

  function sparkline(values, color, opts) {
    color = color || '#bd6f25';
    opts = opts || {};
    const W = opts.width || 104, H = opts.height || 34, pad = 3;
    const clean = (values || []).map((v) => (v != null && Number.isFinite(v)) ? v : null);
    const valid = clean.filter((v) => v != null);
    if (!valid.length) return '';
    let min = Math.min(...valid), max = Math.max(...valid);
    if (max === min) { max = min + 1; min = min - 1; }
    const n = clean.length;
    const x = (i) => pad + (n <= 1 ? 0 : i / (n - 1) * (W - pad * 2));
    const y = (v) => pad + (1 - (v - min) / (max - min)) * (H - pad * 2);
    const segs = [];
    let cur = [];
    clean.forEach((v, i) => { if (v == null) { if (cur.length) { segs.push(cur); cur = []; } } else cur.push({ x: x(i), y: y(v) }); });
    if (cur.length) segs.push(cur);
    const parts = [];
    segs.forEach((seg) => {
      if (seg.length < 2) return;
      const base = H - pad;
      const area = `M ${seg[0].x.toFixed(1)} ${base} ` + seg.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ` L ${seg[seg.length - 1].x.toFixed(1)} ${base} Z`;
      parts.push(`<path d="${area}" fill="${color}" opacity="0.10"/>`);
      const line = seg.map((p, j) => `${j === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
      parts.push(`<path d="${line}" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`);
    });
    const last = segs.length ? segs[segs.length - 1][segs[segs.length - 1].length - 1] : null;
    if (last) parts.push(`<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="2.4" fill="${color}"/>`);
    return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${parts.join('')}</svg>`;
  }

  NG.charts = { reset, get, combo, sparkline };
})();
