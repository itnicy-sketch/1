/* Playbook (methodology) and settings pages. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;
  const A = NG.analytics;
  const C = NG.content;

  /* ======================================================================
     Playbook
     ====================================================================== */
  function playbook(DB, state) {
    const rules = DB.rules;
    const econ = A.economics(DB);
    const st = UI.stageInfo(DB);
    const tasks = DB.tasks || {};

    const hero = `<section class="pb-hero">
      <div class="pb-hero-main">
        <h1>亚马逊新品 · 从入库到上架广告作战手册</h1>
        <p>从<strong>入库到上架（T-10）</strong>，到<strong>冷启动 → 校准 → 放量 → 盈利（D1–D60）</strong>：每个阶段只做该阶段的事，每一步都有预算、出价、判定阈值与门禁。手册以 3D 打印机喷嘴（如「0.4mm 硬化钢喷嘴 5 只装」）为例；其他型号的喷嘴或其他品类产品，先在「产品库」新增产品并填入采购成本、包装费用、头程费用、包装尺寸与重量，再按同一方法执行，阈值在「参数设置」里统一调整。</p>
        <div class="pb-nav">
          <button type="button" class="pb-nav-chip" data-action="scroll-to" data-target="pb-stages">01 五阶段路线</button>
          <button type="button" class="pb-nav-chip" data-action="scroll-to" data-target="pb-campaigns">02 广告架构模板</button>
          <button type="button" class="pb-nav-chip" data-action="scroll-to" data-target="pb-keywords">03 关键词地图</button>
          <button type="button" class="pb-nav-chip" data-action="scroll-to" data-target="pb-formulas">04 指标公式</button>
          <button type="button" class="pb-nav-chip" data-action="scroll-to" data-target="pb-validation">05 数据校验</button>
          <button type="button" class="pb-nav-chip" data-action="scroll-to" data-target="pb-pitfalls">06 常见误区</button>
        </div>
      </div>
      <div class="pb-hero-side">
        <div class="pb-stat"><span class="l">当前产品</span><span class="v">${U.esc(DB.meta.shortName || DB.meta.productName)}</span></div>
        <div class="pb-stat"><span class="l">当前阶段</span><span class="v">${U.esc(st.stage.name.split('：')[0])} · ${U.esc(st.dayLabel)}</span></div>
        <div class="pb-stat"><span class="l">上架节点</span><span class="v">${U.esc(st.launchDate)}</span></div>
        <div class="pb-stat"><span class="l">目标 ACOS</span><span class="v">${rules.targetAcos}%</span></div>
        <div class="pb-stat"><span class="l">保本 ACOS</span><span class="v">${U.pct(econ.breakEvenAcos)}</span></div>
        <div class="pb-stat"><span class="l">券后保本 ACOS</span><span class="v">${U.pct(econ.effectiveBreakEvenAcos)}</span></div>
      </div>
    </section>`;

    /* ---- 01 stages ---- */
    const stages = C.STAGES.map((s, i) => {
      const done = s.tasks.filter((_, j) => tasks[`${s.id}-${j}`]).length;
      const total = s.tasks.length;
      const pctW = total ? Math.round(done / total * 100) : 0;
      const isCur = i === st.idx;
      const isDone = i < st.idx;
      const cls = `stage-card${isCur ? ' current' : ''}${isDone ? ' done' : ''}`;
      const taskList = s.tasks.map((t, j) => {
        const key = `${s.id}-${j}`;
        const checked = !!tasks[key];
        return `<label class="task-item${checked ? ' checked' : ''}"><input type="checkbox" data-change="toggle-task" data-task="${key}"${checked ? ' checked' : ''}><span>${U.esc(t)}</span></label>`;
      }).join('');
      return `<details class="${cls}" id="stage-${s.id}"${isCur ? ' open' : ''}>
        <summary>
          <span class="stage-badge">${isDone ? '✓' : U.esc(s.badge)}</span>
          <div class="stage-summary-main">
            <div class="stage-summary-top">
              <span class="stage-name">${s.no} · ${U.esc(s.name)}</span>
              <span class="stage-code">${U.esc(s.code)}</span>
              ${isCur ? '<span class="pill pill-amber">当前阶段</span>' : ''}${isDone ? '<span class="pill pill-green">已走过</span>' : ''}
            </div>
            <div class="stage-goal">${U.esc(s.summary)} · ${U.esc(s.range)}</div>
          </div>
          <span class="stage-progress">${done}/${total}<span class="bar"><span style="width:${pctW}%"></span></span></span>
          <span class="stage-chevron">${icon('chevronDown', 16)}</span>
        </summary>
        <div class="stage-body">
          <div class="stage-subhead">${icon('list', 14)}阶段目标</div>
          <p class="stage-goal" style="margin-top:0">${U.esc(s.goal)}</p>
          <div class="stage-subhead">${icon('zap', 14)}执行步骤</div>
          <ol class="steps">${s.steps.map((x) => `<li>${x}</li>`).join('')}</ol>
          <div class="stage-cols" style="margin-top:18px">
            <div>
              <div class="stage-subhead" style="margin-top:0">${icon('checkCircle', 14)}执行清单（勾选自动保存）</div>
              <div class="task-list">${taskList}</div>
            </div>
            <div class="stack">
              <div class="stage-box gate">
                <div class="stage-box-title">${icon('shield', 14)}${U.esc(s.gate.title)}</div>
                <ul>${s.gate.items.map((x) => `<li>${x}</li>`).join('')}</ul>
              </div>
              <div class="stage-box warn-box">
                <div class="stage-box-title">${icon('alert', 14)}${U.esc(s.warn.title)}</div>
                <ul>${s.warn.items.map((x) => `<li>${x}</li>`).join('')}</ul>
              </div>
            </div>
          </div>
        </div>
      </details>`;
    }).join('');

    const stageSection = `<section class="pb-section" id="pb-stages">
      <div class="pb-section-head">
        <h2><span class="idx">01</span>五阶段作战路线：每个阶段只做一件事</h2>
        <p>上架前 10 天搭地基，上架后 60 天分四段推进。当前阶段默认展开，勾选执行清单即可跟踪进度；大纲只给方向，细到每天的预算与阈值见每阶段的“执行步骤”。</p>
      </div>
      <div class="stage-timeline">${stages}</div>
    </section>`;

    /* ---- 02 campaign templates ---- */
    const campSection = `<section class="pb-section" id="pb-campaigns">
      <div class="pb-section-head">
        <h2><span class="idx">02</span>广告架构模板：4 个 SP 活动，按阶段逐步开</h2>
        <p>新品期不要一上来四个全开。顺序是：<strong>D1 自动 + 核心 Exact → D8 ASIN → D15 Phrase</strong>。每个活动只承担一个任务，预算与去留都由规则决定，而不是凭感觉。</p>
      </div>
      <div class="card card-pad">
        <div class="table-wrap">
          <table class="data-table campaign-template">
            <thead><tr><th>活动</th><th>启动</th><th>日预算</th><th>出价策略</th><th>目的</th><th>晋级 / 淘汰规则</th></tr></thead>
            <tbody>${C.CAMPAIGN_TEMPLATES.map((c) => `<tr>
              <td class="strong">${U.esc(c.name)}<span class="sub">${U.esc(c.code)}</span></td>
              <td><span class="pill pill-blue">${U.esc(c.start)}</span></td>
              <td class="strong">${U.esc(c.budget)}</td>
              <td>${U.esc(c.bid)}</td>
              <td>${U.esc(c.goal)}</td>
              <td>${U.esc(c.rule)}</td>
            </tr>`).join('')}</tbody>
          </table>
        </div>
        <div class="callout" style="margin-top:14px">${icon('lightbulb', 15)}<div>冷启动期（D1–D7）日预算合计约 <strong>$46–52</strong>；D8 加 ASIN 后约 $60；D15 加 Phrase 后约 $70。放量期只把预算加给「ACOS ≤ 目标且订单 ≥ ${rules.scaleMinOrders}」的活动，单次加幅 20–30%，48–72 小时后再动下一次。</div></div>
      </div>
    </section>`;

    /* ---- 03 keywords ---- */
    const kwIcons = { core: 'zap', attr: 'layers', model: 'compass', kit: 'box', neg: 'filter', list: 'fileText' };
    const kwSection = `<section class="pb-section" id="pb-keywords">
      <div class="pb-section-head">
        <h2><span class="idx">03</span>关键词地图：以 0.4mm 硬化钢喷嘴为例，新品该投哪些词</h2>
        <p>按“核心大词 / 属性词 / 机型适配 / 套装长尾”四类组织投放词，并提前预置否定词；Listing 埋词与广告投放词保持同一套语言。其他型号喷嘴替换机型与规格词即可，其他品类按同样的四类结构拆词。</p>
      </div>
      <div class="kw-grid">${C.KEYWORD_GROUPS.map((g) => `<div class="kw-card ${U.esc(g.type)}">
        <div class="kw-head"><span class="kw-ico">${icon(kwIcons[g.type] || 'tag', 15)}</span><span class="kw-title">${U.esc(g.title)}</span></div>
        <div class="kw-tags">${g.tags.map((t) => `<span class="kw-tag">${U.esc(t)}</span>`).join('')}</div>
        <div class="kw-note">${U.esc(g.note)}</div>
      </div>`).join('')}</div>
    </section>`;

    /* ---- 04 formulas ---- */
    const formulaSection = `<section class="pb-section" id="pb-formulas">
      <div class="pb-section-head">
        <h2><span class="idx">04</span>指标公式：每个判断背后的算法</h2>
        <p>系统里所有诊断、门禁与预警都由下面这些公式驱动；理解公式，才能知道数字异常时该查哪里。</p>
      </div>
      <div class="formula-grid">${C.FORMULAS.map((f) => `<div class="formula-card">
        <div class="f-label">${U.esc(f.label)}</div>
        <div class="f-main">${U.esc(f.main).replace(/\n/g, '<br>')}</div>
        <div class="f-note">${U.esc(f.note)}</div>
        <div class="f-example">${U.esc(f.example)}</div>
      </div>`).join('')}</div>
    </section>`;

    /* ---- 05 validation ---- */
    const validSection = `<section class="pb-section" id="pb-validation">
      <div class="pb-section-head">
        <h2><span class="idx">05</span>数据校验：先保数据干净，再做决策</h2>
        <p>广告数据用来判断“词好不好”，销售与流量数据用来判断“生意好不好”。三张表对不上时，任何优化动作都可能打偏——所以每天先过校验，再看诊断。</p>
      </div>
      <div class="check-grid">${C.VALIDATION_CARDS.map((c) => `<div class="check-card">
        <div class="c-num">${U.esc(c.no)}</div>
        <h4>${U.esc(c.title)}</h4>
        <ul>${c.items.map((x) => `<li>${x}</li>`).join('')}</ul>
      </div>`).join('')}</div>
      <div class="callout" style="margin-top:14px">${icon('shield', 15)}<div>系统已把这套校验自动化：每天录入或导入后，到 <a class="link-btn" href="#/validation">数据校验中心</a> 查看健康分与修正建议（当前 <strong>${rules.negateClicks}</strong> 点击否定、<strong>${rules.watchClicks}</strong> 点击观察、<strong>${rules.scaleMinOrders}</strong> 单放量等阈值均可在 <a class="link-btn" href="#/settings">参数设置</a> 调整）。</div></div>
    </section>`;

    /* ---- 06 pitfalls ---- */
    const pitfallSection = `<section class="pb-section" id="pb-pitfalls">
      <div class="pb-section-head">
        <h2><span class="idx">06</span>常见误区：新品期最容易踩的 ${C.PITFALLS.length} 个坑</h2>
        <p>这些错误比“出价低了 10%”贵得多。每一条都对应系统里的一条诊断规则或校验规则。</p>
      </div>
      <div class="pitfall-grid">${C.PITFALLS.map((p, i) => `<div class="pitfall-card">
        <span class="pitfall-no">${String(i + 1).padStart(2, '0')}</span>
        <div><div class="pitfall-title">${U.esc(p.title)}</div><div class="pitfall-desc">${U.esc(p.desc)}</div></div>
      </div>`).join('')}</div>
      <div class="callout" style="margin-top:16px">${icon('info', 15)}<div>以上阈值（12 点击否定、5 点击观察、目标 ACOS ${rules.targetAcos}%、冷启动上限 ${rules.launchAcosCap}%、TACOS 门禁 20% 等）是 3D 打印机配件类目的经验起点，不是平台官方规则；请结合你的成本、Review 速度与补货周期在「参数设置」中校准。广告投放请遵守 Amazon 广告与评论政策，不做虚假宣传与刷评。</div></div>
    </section>`;

    return `${hero}${stageSection}${campSection}${kwSection}${formulaSection}${validSection}${pitfallSection}`;
  }

  /* ======================================================================
     Settings
     ====================================================================== */
  function econPreview(db) {
    const e = A.economics(db);
    const rules = db.rules;
    const recent = A.recentMetrics(db, 7);
    const hasAdCvr = recent.agg && recent.agg.adCvr != null && recent.agg.adCvr > 0;
    const adCvr = hasAdCvr ? recent.agg.adCvr : 10;
    const targetCpc = rules.targetAcos / 100 * e.price * adCvr / 100;
    const gap = e.effectiveBreakEvenAcos - rules.targetAcos;
    let targetHint;
    if (gap > 0) targetHint = `低于券后保本 ${gap.toFixed(1)}pp，安全垫充足`;
    else if (gap > -5) targetHint = `距券后保本仅 ${gap.toFixed(1)}pp，几乎没有容错`;
    else targetHint = `高于券后保本 ${(-gap).toFixed(1)}pp：目标本身在亏钱`;

    return `<div class="card card-pad econ-card">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">UNIT ECONOMICS</div>
          <div class="card-title">单件经济模型</div>
          <div class="card-sub">当前产品：${U.esc(db.meta.shortName || db.meta.productName)} · 成本来自「产品库」，修改阈值后立即更新</div>
        </div>
      </div>
      <div class="econ-grid">
        <div class="econ-item"><div class="l">单件贡献（未扣广告）</div><div class="v">${U.money(e.contributionPerUnit)}</div><div class="h">售价 ${U.money(e.price)} − 佣金 ${U.money(e.referralPerUnit)} − FBA ${U.money(e.fbaFee)} − 到仓成本 ${U.money(e.landedCost)}（采购 ${U.money(e.purchaseCost)} + 包装 ${U.money(e.packagingCost)} + 头程 ${U.money(e.firstLegCost)}）− 其他 ${U.money(e.otherCost)}</div></div>
        <div class="econ-item"><div class="l">保本 ACOS</div><div class="v">${U.pct(e.breakEvenAcos)}</div><div class="h">广告花费 ÷ 广告销售额 高于此线即亏损</div></div>
        <div class="econ-item"><div class="l">券后单件贡献</div><div class="v">${U.money(e.effectiveContribution)}</div><div class="h">Coupon ${e.couponPct}% = ${U.money(e.couponPerUnit)}/件</div></div>
        <div class="econ-item highlight"><div class="l">券后保本 ACOS</div><div class="v">${U.pct(e.effectiveBreakEvenAcos)}</div><div class="h">开 Coupon 时用这条线判断广告是否赚钱</div></div>
        <div class="econ-item highlight"><div class="l">目标 ACOS</div><div class="v">${rules.targetAcos}%</div><div class="h">${targetHint}</div></div>
        <div class="econ-item"><div class="l">目标 CPC 上限</div><div class="v">${U.money(targetCpc)}</div><div class="h">${rules.targetAcos}% × 客单价 ${U.money(e.price)} × 广告 CVR ${U.pct(adCvr)}${hasAdCvr ? '（近 7 天）' : '（默认 10%）'}</div></div>
        <div class="econ-item"><div class="l">单件佣金</div><div class="v">${U.money(e.referralPerUnit)}</div><div class="h">售价 × ${e.referralPct}%</div></div>
        <div class="econ-item"><div class="l">Coupon / 件</div><div class="v">${U.money(e.couponPerUnit)}</div><div class="h">售价 × ${e.couponPct}% · 计入券后保本</div></div>
      </div>
      <div class="econ-formula">
        <strong>保本 ACOS</strong> = 单件贡献 ÷ 售价 × 100%；<strong>券后保本 ACOS</strong> = (单件贡献 − 售价 × Coupon%) ÷ 售价 × 100%；<strong>目标 CPC 上限</strong> = 目标 ACOS × 客单价 × 广告 CVR。<br>
        未计入仓储费、长期仓储与税费；贡献利润用于日常经营对比，财务口径请另行核算。
      </div>
    </div>`;
  }

  function numField(id, name, label, value, hint, opt) {
    opt = opt || {};
    return `<div class="field${opt.span ? ' ' + opt.span : ''}">
      <label class="field-label" for="${id}">${label}</label>
      <input class="input num-input" id="${id}" name="${name}" type="text" inputmode="decimal" autocomplete="off" value="${U.esc(value == null ? '' : String(value))}" data-input="${opt.preview || 'econ-preview'}">
      ${hint ? `<div class="field-hint">${hint}</div>` : ''}
    </div>`;
  }

  function settings(DB, state) {
    const scoped = NG.products.viewDB(DB, state.productId);
    const m = scoped.meta;
    const r = DB.rules;
    const e = A.economics(scoped);
    const dim = (v) => (Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '—');
    const head = NG.views.pageHead(
      'SETTINGS & MODEL',
      '参数设置',
      '成本模型决定<b>保本 ACOS</b>，诊断阈值决定<b>每个词的判定</b>与<b>补货节奏</b>。产品与成本在「产品库」按产品维护；这里调全站阈值，并提供 JSON 备份、CSV 模板与清空数据。',
      ''
    );

    /* ---- product & cost (read-only, sourced from product library) ---- */
    const productCard = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">PRODUCT &amp; COSTS</div>
          <div class="card-title">① 当前产品与成本（来自产品库）</div>
          <div class="card-sub">单件经济模型与保本 ACOS 的输入。切换顶部产品下拉可查看其他产品；成本、包装尺寸与重量统一在「产品库」编辑。</div>
        </div>
        <div class="card-actions"><a class="btn btn-primary btn-sm" href="#/products">${icon('pencil', 14)}到产品库编辑 / 管理全部产品</a></div>
      </div>
      <div class="prod-meta">
        <span><strong>${U.esc(m.productName)}</strong></span>
        <span>SKU <strong>${U.esc(m.sku || '—')}</strong></span>
        <span>ASIN <strong>${U.esc(m.asin || '—')}</strong></span>
        <span>上架日期 <strong>${U.esc(m.launchDate || '—')}</strong></span>
      </div>
      <div class="prod-cost-list">
        <div class="prod-cost-row"><span>售价（优惠前）</span><strong>${U.money(e.price)}</strong></div>
        <div class="prod-cost-row"><span>Coupon 折扣</span><strong>${U.pct(e.couponPct)}（${U.money(e.couponPerUnit)}/件）</strong></div>
        <div class="prod-cost-row"><span>平台佣金</span><strong>${U.pct(e.referralPct)}（${U.money(e.referralPerUnit)}/件）</strong></div>
        <div class="prod-cost-row"><span>FBA 配送费</span><strong>${U.money(e.fbaFee)}</strong></div>
        <div class="prod-cost-row"><span>采购成本</span><strong>${U.money(e.purchaseCost)}</strong></div>
        <div class="prod-cost-row"><span>包装费用</span><strong>${U.money(e.packagingCost)}</strong></div>
        <div class="prod-cost-row"><span>头程费用</span><strong>${U.money(e.firstLegCost)}</strong></div>
        <div class="prod-cost-row"><span>到仓成本（采购 + 包装 + 头程）</span><strong>${U.money(e.landedCost)}</strong></div>
        <div class="prod-cost-row"><span>其他单件成本</span><strong>${U.money(e.otherCost)}</strong></div>
        <div class="prod-cost-row"><span>包装尺寸（长 × 宽 × 高）</span><strong>${dim(e.lengthCm)} × ${dim(e.widthCm)} × ${dim(e.heightCm)} cm · ${(e.volumeCm3 / 1e6).toFixed(4)} cbm · 材积重 ${U.num(e.volumetricWeightG)} g</strong></div>
        <div class="prod-cost-row"><span>包装重量</span><strong>${U.num(e.weightG)} g（${(e.weightG / 1000).toFixed(3)} kg）</strong></div>
      </div>
      <div class="callout" style="margin-top:14px">${icon('lightbulb', 15)}<div>当前：单件贡献 <strong>${U.money(e.contributionPerUnit)}</strong> · 保本 ACOS <strong>${U.pct(e.breakEvenAcos)}</strong> · 券后保本 ACOS <strong>${U.pct(e.effectiveBreakEvenAcos)}</strong>。成本变化时请第一时间到 <a class="link-btn" href="#/products">产品库 ${icon('arrowRight', 12)}</a> 更新。</div></div>
    </div>`;

    /* ---- rules ---- */
    const rulesCard = `<form class="card card-pad entry-card" id="rules-form" autocomplete="off" novalidate>
      <div class="import-error-box" id="form-errors" hidden></div>
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">DIAGNOSIS RULES</div>
          <div class="card-title">② 广告诊断与补货阈值</div>
          <div class="card-sub">决定搜索词判定（否定 / 观察 / 放量 / 控流）、门禁与预警线，以及「库存与补货」的补货点、目标水位与最晚下单日。改完立即作用于全站。</div>
        </div>
      </div>
      <div class="form-section-title">${icon('flag', 14)}效率目标</div>
      <div class="form-grid c4">
        ${numField('rf-targetAcos', 'targetAcos', '目标 ACOS % <span class="req">*</span>', r.targetAcos, '放量门槛：ACOS ≤ 此值才放量；应低于券后保本')}
        ${numField('rf-launchAcosCap', 'launchAcosCap', '冷启动 ACOS 上限 % <span class="req">*</span>', r.launchAcosCap, '超限控流线：ACOS 高于此值直接压价 / 暂停')}
        ${numField('rf-minCtr', 'minCtr', '最低 CTR %', r.minCtr, '低于此值检查主图、价格与相关性')}
        ${numField('rf-minCvr', 'minCvr', '目标转化率 %', r.minCvr, '流量承接与广告 CVR 的目标线')}
      </div>
      <div class="form-section-title">${icon('filter', 14)}搜索词判定</div>
      <div class="form-grid c4">
        ${numField('rf-negateClicks', 'negateClicks', '否定点击阈值', r.negateClicks, '点击 ≥ 此值且 0 单 → 否定候选')}
        ${numField('rf-watchClicks', 'watchClicks', '观察点击阈值', r.watchClicks, '点击 ≥ 此值且 0 单 → 先观察')}
        ${numField('rf-scaleMinOrders', 'scaleMinOrders', '放量最少订单', r.scaleMinOrders, '订单 ≥ 此值且 ACOS ≤ 目标 → 可放量')}
        ${numField('rf-anomalyFactor', 'anomalyFactor', '异常波动倍数', r.anomalyFactor, '超过前 7 日中位数的倍数 → 提示')}
      </div>
      <div class="form-section-title">${icon('truck', 14)}库存、补货与 Buy Box</div>
      <div class="form-grid c4">
        ${numField('rf-lowBuyBox', 'lowBuyBox', 'Buy Box 预警 %', r.lowBuyBox, '低于此值 → 警告并暂停放量')}
        ${numField('rf-stockWarnDays', 'stockWarnDays', '库存预警天数', r.stockWarnDays, '可售天数 ≤ 此值 → 警告（默认 22 天）')}
        ${numField('rf-stockCriticalDays', 'stockCriticalDays', '库存严重天数', r.stockCriticalDays, '可售天数 ≤ 此值 → 严重（默认 12 天）')}
        ${numField('rf-stockTargetDays', 'stockTargetDays', '库存目标覆盖天数', r.stockTargetDays, '约 1 个月：建议补货后达到的目标水位（默认 30 天）')}
        ${numField('rf-restockLeadDays', 'restockLeadDays', '补货头程天数', r.restockLeadDays, '下单到 FBA 上架的天数，用于计算最晚下单日')}
        ${numField('rf-restockSafetyDays', 'restockSafetyDays', '补货安全缓冲天数', r.restockSafetyDays, '补货点 = 日均 × (头程 + 安全缓冲)')}
      </div>
      <div class="form-actions">
        <button type="submit" class="btn btn-primary">${icon('check', 15)}保存诊断与补货阈值</button>
        <span class="field-hint" style="margin:0">修改后所有页面的判定、门禁、健康分与补货计划立即重算</span>
      </div>
    </form>`;

    /* ---- data & backup ---- */
    let sizeKb = 0;
    try { sizeKb = new Blob([JSON.stringify(DB)]).size / 1024; } catch (err) { sizeKb = JSON.stringify(DB).length / 1024; }
    const dataCard = `<div class="card card-pad">
      <div class="card-head">
        <div class="card-head-main">
          <div class="card-kicker">DATA & BACKUP</div>
          <div class="card-title">③ 数据与备份</div>
          <div class="card-sub">所有数据只保存在当前浏览器的 localStorage，不会上传到任何服务器。换电脑或清理浏览器前请先导出 JSON 备份，在新电脑打开本站后点「导入 JSON 备份」即可恢复全部数据（数据不会自动跨设备同步）。</div>
        </div>
      </div>
      <div class="data-actions">
        <button type="button" class="btn btn-primary" data-action="export-json">${icon('download', 15)}导出 JSON 备份</button>
        <button type="button" class="btn" data-action="import-json">${icon('upload', 15)}导入 JSON 备份</button>
        <input type="file" id="json-file" accept=".json,application/json" data-change="json-file" hidden>
        <button type="button" class="btn btn-ghost" data-action="load-demo">${icon('refresh', 15)}加载演示数据</button>
      </div>
      <div class="form-section-title">${icon('fileText', 14)}CSV 模板（可填写后到「每日数据」或导入弹窗上传；也支持直接导入 Amazon 后台原始 CSV，无需改用模板）</div>
      <div class="data-actions">
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="business">${icon('download', 14)}业务报告模板（销售 + 流量）</button>
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="ads">${icon('download', 14)}广告数据模板</button>
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="sales">${icon('download', 14)}销售数据模板</button>
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="traffic">${icon('download', 14)}流量数据模板</button>
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="products">${icon('download', 14)}产品资料模板（产品库导入）</button>
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="inbound">${icon('download', 14)}批量入库模板（ASIN + 在途数量）</button>
        <button type="button" class="btn btn-sm" data-action="download-template" data-type="stock">${icon('download', 14)}库存表模板（在库数量）</button>
      </div>
      <div class="form-section-title">${icon('database', 14)}导出当前数据（CSV，可用 Excel 打开 / 发给财务）</div>
      <div class="data-actions">
        <button type="button" class="btn btn-sm" data-action="export-csv" data-type="products">${icon('download', 14)}导出产品库 CSV（含成本）</button>
        <button type="button" class="btn btn-sm" data-action="export-csv" data-type="sales">${icon('download', 14)}导出销售 CSV</button>
        <button type="button" class="btn btn-sm" data-action="export-csv" data-type="ads">${icon('download', 14)}导出广告 CSV</button>
        <button type="button" class="btn btn-sm" data-action="export-csv" data-type="traffic">${icon('download', 14)}导出流量 CSV</button>
        <button type="button" class="btn btn-sm" data-action="export-csv" data-type="business">${icon('download', 14)}导出业务报告 CSV</button>
      </div>
      <div class="backup-note">${icon('shield', 15)}<div><strong>备份建议：</strong>每周导出一次 JSON（含产品库、成本、库存盘点与补货批次）；导入时同键记录（广告：产品 + 日期 + 活动 + 广告组 + 投放类型 + 匹配方式 + 投放词 + 搜索词；销售 / 流量：产品 + 日期 + SKU）会自动覆盖旧值，可放心重复导入修正后的报表。文件编码支持 UTF-8 与 GB18030（Excel 另存为 CSV 常见编码）。</div></div>
      <div class="data-stats">
        <span>产品 <strong>${DB.products.length}</strong></span>
        <span>广告记录 <strong>${DB.ads.length}</strong></span>
        <span>销售记录 <strong>${DB.sales.length}</strong></span>
        <span>流量记录 <strong>${DB.traffic.length}</strong></span>
        <span>补货批次 <strong>${(DB.shipments || []).length}</strong></span>
        <span>已勾选任务 <strong>${Object.keys(DB.tasks || {}).filter((k) => DB.tasks[k]).length}</strong></span>
        <span>数据体积 <strong>${sizeKb.toFixed(1)} KB</strong></span>
        <span>数据模式 <strong>${DB.meta.isDemo ? '演示数据' : '真实数据'}</strong></span>
      </div>
      <div class="danger-zone">
        <div class="danger-zone-title">${icon('alert', 14)}危险操作</div>
        <p class="field-hint" style="margin:0 0 10px">清空全部广告、销售、流量记录、补货批次、手动盘点 / 库存表导入的在库数量与任务勾选，并保留产品库（产品信息、成本、包装尺寸与重量）与诊断 / 补货阈值，然后从空白开始录入真实数据。此操作不可撤销，建议先导出 JSON 备份。</p>
        <button type="button" class="btn btn-danger-ghost btn-sm" data-action="clear-data">${icon('trash', 14)}清空业务数据</button>
      </div>
    </div>`;

    return `${head}<div class="settings-grid">
      <div class="settings-stack">${productCard}${rulesCard}${dataCard}</div>
      <div id="econ-preview">${econPreview(scoped)}</div>
    </div>`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { playbook, settings, econPreview });
})();
