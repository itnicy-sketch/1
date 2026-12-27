/* Modal dialogs: Amazon-ready CSV import wizard (ads / business / sales / traffic) and confirm dialog. */
(function () {
  'use strict';
  const NG = (window.NG = window.NG || {});
  const U = NG.util;
  const UI = NG.ui;
  const icon = UI.icon;

  const IMPORT_TYPES = [
    { type: 'ads', label: '广告报表 / 搜索词', icon: 'zap', desc: 'Amazon 搜索词报告、广告活动报表，或系统模板（中英文表头均可）' },
    { type: 'business', label: '业务报告（按子商品）', icon: 'barChart', desc: '一次导入销售 + 流量：Sessions / 页面浏览 / 销量 / 订单 / 销售额 / Buy Box' },
    { type: 'sales', label: '销售数据', icon: 'cart', desc: '日期 / SKU / 订单 / 销量 / 销售额 / 促销折扣 / 退款 / 可售库存' },
    { type: 'traffic', label: '流量数据', icon: 'eye', desc: '日期 / SKU / Sessions / 页面浏览量 / Buy Box 赢得率' },
    { type: 'products', label: '产品资料（产品管理导出）', icon: 'box', desc: 'Amazon 产品管理 / 管理库存 / 费用预览文件：按 SKU 自动采集名称、ASIN、型号、类目、售价、FBA 配送费、包装尺寸、重量' },
    { type: 'inbound', label: '批量入库（在途批次）', icon: 'truck', desc: '只需 ASIN + 在途数量：产品、SKU、下单日期、预计到仓、状态、货值自动代入，可一次登记多个在途批次' },
    { type: 'stock', label: 'Amazon 库存表（在库数量）', icon: 'layers', desc: '上传 Amazon「管理 FBA 库存 / 亚马逊配送库存」报告：自动把可售数量代入各产品在库数量，补货计划立即重算' }
  ];

  const IMPORT_HELP = {
    ads: [
      '<strong>Amazon 下载路径：</strong>卖家平台 → 广告 → 广告活动管理（Campaign Manager）→ 左侧「搜索词」标签（或「广告活动」标签）→ 选择日期范围 → 点击「下载」导出 CSV。英文后台：Advertising → Campaign Manager → Search terms → Download CSV。',
      '已适配列名：Campaign Name、Ad Group Name、Targeting Type、Targeting、Match Type、Customer Search Term、Impressions、Clicks、Spend、7 Day Total Orders (#)、7 Day Total Units (#)、7 Day Total Sales；中文报表（广告活动名称、广告组名称、投放类型、投放词、匹配类型、客户搜索词、展示量、点击量、花费、7天总订单数、7天总销量、7天总销售额）同样支持；$ 金额、千分位、% 会自动清洗。',
      'Amazon 搜索词报告通常<strong>不含日期列</strong>：在导入窗口选择「报表日期」（这份报表统计的那一天 / 区间结束日）即可；报表自带日期列（Date / Start Date）时优先用表格日期。',
      '同一份报表包含多天（按天分段）时，每行按表格日期入库；同一产品同日期同投放同搜索词再次导入会自动覆盖，不会重复累加。'
    ],
    business: [
      '<strong>Amazon 下载路径：</strong>卖家平台 → 数据报告（Reports）→ 业务报告（Business Reports）→ 按子商品详情页销量和访问量（Detail Page Sales and Traffic by Child Item）→ 选「昨天」或单日 → 下载 CSV。英文后台：Reports → Business Reports → Detail Page Sales and Traffic by Child Item → Download。',
      '已适配列名：Sessions – Total、Page Views – Total、Units Ordered、Total Order Items、Ordered Product Sales、Featured Offer (Buy Box) Percentage，以及中文（会话数 – 总计、页面浏览量 – 总计、已订购商品数量、订单商品总数、已订购商品销售额、推荐报价百分比）；「总计 / 合计 / Total」等汇总行自动跳过。',
      '业务报告通常<strong>不含日期列</strong>：请在上面选择「报告日期」。每一行会同时生成 1 条销售记录 + 1 条流量记录；「可售库存」列若没有会自动留空，不影响导入。',
      '用 ASIN 或 SKU 自动匹配产品库（不区分大小写）；匹配不到的 ASIN / SKU 会用报表里的商品标题自动创建新产品，导入后请到「产品库」补全采购、包装、头程、尺寸与重量。'
    ],
    sales: [
      '适合本系统「销售数据模板」或从 ERP / 第三方工具整理的表格；如果是从 Amazon 下载的「业务报告 → 按子商品」，请直接选上面的「业务报告」类型，一次导入销售 + 流量更省事。',
      'SKU 不区分大小写匹配产品库；未知 SKU 会自动创建新产品占位。同一 SKU 同一天再次导入会覆盖旧值。',
      'FBA 库存报告（Manage FBA Inventory）只有库存没有销量，不能替代销售表；想更新在库数量，请到「库存与补货 → 补货计划总表」点「导入库存表」上传 Amazon 库存表，或使用销售表里的「可售库存」列。'
    ],
    traffic: [
      '适合本系统「流量数据模板」或自定义表格。Amazon 的「业务报告 → 按子商品」已经同时包含 Sessions、页面浏览与 Buy Box，直接用「业务报告」类型即可，一般无需单独导入本表。',
      'Buy Box 赢得率可留空（不参与预警）；填写 0–100 的百分数，或 0.995 这类小数（自动换算为 99.5%）。'
    ],
    products: [
      '<strong>Amazon 下载路径（任选其一）：</strong>① 卖家平台 → 库存（Inventory）→ 管理所有库存（Manage All Inventory）→ 右侧「下载 / 生成报告」→ 商品报告 / 库存报告（Inventory Report / Listing report）导出 CSV；② 卖家平台 → 库存 → 管理库存 → 费用预览（Fee Preview / Estimated Fees）→ 下载 CSV，里面直接带每个 SKU 的预计费用、尺寸、重量；③ 库存 → 管理 FBA 库存（Manage FBA Inventory）→ 下载报告。英文后台：Inventory → Manage All Inventory → Download / Generate report，或 Inventory → Fee Preview → Download。',
      '已适配列名（英文 / 中文均可）：seller-sku / SKU、asin1 / ASIN、product-name / 产品名称、model / 型号、product-group / 产品类目、your-price / sales-price / 售价、estimated-fee-total / FBA Fee / 配送费、estimated-referral-fee-per-unit / 平台佣金、longest-side + median-side + shortest-side 或 Package Dimensions / 包装尺寸、Item Package Weight / 重量、unit-of-dimension、unit-of-weight。',
      '自动换算单位：「12 x 8 x 2.5 cm」「4.7 x 3.1 x 1.2 inches」「30 x 20 x 10 厘米」这类尺寸，以及 g / kg / oz / lb 重量；FBA 配送费优先取专门列，只有「费用总计 + 佣金」时按 费用总计 − 佣金 推算。',
      '按 SKU（其次 ASIN）匹配产品库：<strong>已有产品只更新 Listing 资料</strong>（名称、ASIN、型号、类目、售价、平台佣金%、FBA 配送费、包装尺寸、重量），<strong>不会覆盖</strong>采购成本、包装费用、头程费用、其他成本与 Coupon；<strong>新产品自动建档</strong>，导入后到「产品库 → 编辑」把头程费用、采购成本、包装费用填上即可。'
    ],
    inbound: [
      '<strong>只填两列就能导入：ASIN + 在途数量。</strong>系统按 ASIN（其次 SKU，不区分大小写）匹配产品库，自动代入产品名称、SKU、批次状态（默认「在途」）、下单日期（默认今天）、预计到仓日期（默认 今天 + 头程天数）、备注（默认「批量入库」），在途货值按产品库到仓成本自动计算。',
      '可选列：预计到仓日期（表头 ETA / eta-date / 到仓日期，支持 2026-12-30、2026/12/30 等写法）、下单日期（ship-date）、批次状态（在途 / 计划中）、备注（note）。可先下载「批量入库模板」，只保留 ASIN、在途数量两列即可。',
      '重复导入<strong>不会重复累加</strong>：同一 ASIN + 同一预计到仓日期 + 同一状态视为同一批次，再次导入会覆盖原批次的数量 / 日期；<strong>不填预计到仓日期</strong>时，会覆盖该产品最早的一个「批量入库」在途批次并保留原到仓日期。在途数量填 <strong>0</strong> 表示清除该批次；同一产品分多批时，每行填写不同的预计到仓日期即可。',
      '只处理本窗口批量导入的批次（批次列表不区分来源，但手动新增的批次<strong>不会</strong>被覆盖）；已到仓的批次不会被改动；产品库里找不到的 ASIN 会在下方逐行提示并跳过。状态填「已到仓」的行会提示改用「Amazon 库存表」导入在库。'
    ],
    stock: [
      '<strong>Amazon 下载路径：</strong>① 卖家平台 → 库存（Inventory）→ 管理 FBA 库存（Manage FBA Inventory）→ 右上角「下载库存报告 / 下载报告」；② 库存 → 库存报告（Inventory Reports）→ 选择「亚马逊配送库存 / Amazon Fulfilled Inventory」→ 下载 CSV。英文后台：Inventory → Manage FBA Inventory → Download inventory report，或 Inventory → Inventory Reports → Amazon Fulfilled Inventory → Download。',
      '已适配列名（英文 / 中文）：seller-sku / SKU、asin1 / ASIN、afn-fulfillable-quantity（FBA 可售数量）、afn-reserved-quantity（预留数量）、afn-total-quantity（总数量）、afn-unsellable-quantity（不可售数量）、afn-inbound-working / -shipped / -receiving-quantity（入库中三项），以及中文表头「可售数量 / 可售库存 / 在库数量 / 库存数量」等。',
      '<strong>在库数量口径：</strong>优先取「FBA 可售数量 + 预留数量」（可立即发货 + 仓内待调仓）；没有可售列时取「总数量 − 不可售 − 入库中」；只有一列「在库数量 / 库存数量」时直接取该列。<strong>入库中 / 在途不计入在库</strong>——在途请用「批量入库（在途批次）」登记，两者配合可避免重复计算。',
      '按 SKU（其次 ASIN）匹配产品库；匹配不到的行会跳过并提示先到「产品库」新增或导入产品资料。库存日期取报表里的日期列；报表没有日期列（Amazon 库存报告通常没有）时，使用上方选择的「库存日期」（默认今天）。导入后在库来源记为「库存表导入」；系统按日期最新的库存为准，较旧日期的库存表不会覆盖更新日期的盘点或销售库存。同一产品再次导入会覆盖为最新数量。'
    ]
  };

  function importModal(DB, state) {
    const st = state.importState || {};
    const type = NG.csv.CSV_DEFS[st.type] ? st.type : 'ads';
    const res = st.result;
    const def = NG.csv.CSV_DEFS[type];
    const products = DB.products || [];
    const defaultPid = NG.products.resolveId(DB, st.productId || state.productId);
    const leadDays = U.toNum((DB.rules || {}).restockLeadDays, 14);

    const typeCards = IMPORT_TYPES.map((t) => `<button type="button" class="modal-type-card${t.type === type ? ' active' : ''}" data-action="import-type" data-type="${t.type}">
      <div class="modal-type-name">${icon(t.icon, 15)}${t.label}</div>
      <div class="modal-type-desc">${t.desc}</div>
    </button>`).join('');

    let controls = '';
    if (type === 'ads') {
      controls = `<div class="import-controls">
        <div class="field">
          <label class="field-label" for="import-product">默认归属产品</label>
          <select class="select" id="import-product" data-change="import-product">
            ${products.map((p) => `<option value="${U.esc(p.id)}"${p.id === defaultPid ? ' selected' : ''}>${U.esc(p.name)}（${U.esc(p.sku)}）</option>`).join('')}
          </select>
          <div class="field-hint">Amazon 搜索词 / 广告活动报表通常不带 SKU 列，整份归到该产品；若报表或模板含「Advertised SKU / 广告 SKU / 产品SKU」列，则按行匹配 SKU 自动归到对应产品。</div>
        </div>
        <div class="field">
          <label class="field-label" for="import-date">报表日期（表格无日期列时使用）</label>
          <input class="input" id="import-date" type="date" value="${U.esc(st.reportDate || '')}" data-change="import-date">
          <div class="field-hint">Amazon 搜索词报告默认不含日期列：选这份报表统计的那一天（或区间结束日）；表格自带日期列时以表格为准。</div>
        </div>
      </div>`;
    } else if (type === 'business') {
      controls = `<div class="import-controls">
        <div class="field">
          <label class="field-label" for="import-date">报告日期（统计日期） <span class="req">*</span></label>
          <input class="input" id="import-date" type="date" value="${U.esc(st.reportDate || '')}" data-change="import-date">
          <div class="field-hint">Amazon 业务报告（按子商品）默认不含日期列：通常下载「昨天」的单日报告，请选择对应日期；若表格自带日期列则优先用表格日期。</div>
        </div>
      </div>`;
    } else if (type === 'inbound') {
      controls = `<div class="import-notice">${icon('truck', 14)}<div><strong>最少只需要两列：ASIN、在途数量</strong>（也可用 SKU 代替 ASIN）。其余自动代入：按 ASIN 匹配产品库带出产品名称与 SKU；批次状态默认「在途」；下单日期默认今天；预计到仓日期默认 今天 + 头程 ${leadDays} 天；备注默认「批量入库」；货值 = 在途数量 × 到仓成本。同一 ASIN + 预计到仓日期 + 状态再次导入会<strong>覆盖</strong>原批次，不会重复累加；在途数量填 0 可清除该批次。</div></div>`;
    } else if (type === 'stock') {
      controls = `<div class="import-controls">
        <div class="field">
          <label class="field-label" for="import-date">库存日期（表格无日期列时使用）</label>
          <input class="input" id="import-date" type="date" value="${U.esc(st.reportDate || '')}" data-change="import-date">
          <div class="field-hint">Amazon 库存报告通常不含日期列：默认今天；表格自带日期列（Date / 日期 / 库存日期）时以表格为准。系统按日期最新的库存为准，较旧日期的库存不会覆盖已有更新日期的盘点。</div>
        </div>
      </div>
      <div class="import-notice">${icon('layers', 14)}<div><strong>自动代入在库数量：</strong>FBA 可售 + 预留（没有可售列时用 总数量 − 不可售 − 入库中；只有一列数量时直接取该列）。<strong>入库中 / 在途不计入在库</strong>，在途请用「批量入库（在途批次）」登记。导入后在库来源记为「库存表导入」，可售天数、补货建议与利润表期末库存立即重算。</div></div>`;
    } else if (type === 'products') {
      controls = `<div class="import-notice">${icon('box', 14)}<div><strong>自动采集并填充到产品库：</strong>产品 SKU、ASIN、产品名称、型号、产品类目、售价、FBA 配送费、包装尺寸、重量、平台佣金%。按 SKU（其次 ASIN）匹配：已有产品只更新 Listing 资料，<strong>不会覆盖</strong>你填写的采购成本、包装费用、头程费用、其他成本与 Coupon；不存在的 SKU 自动新建产品，导入后再补上采购成本、包装费用、头程费用即可。</div></div>`;
    }

    const help = `<details class="import-help">
      <summary>${icon('info', 14)}怎么从 Amazon 后台直接下载这份报表？支持哪些列名？</summary>
      <ul>${(IMPORT_HELP[type] || []).map((h) => `<li>${h}</li>`).join('')}</ul>
    </details>`;

    const demoNote = DB.meta.isDemo && !(res && res.validCount > 0)
      ? `<div class="import-notice">${icon('info', 14)}<div>当前是<strong>演示数据</strong>：确认导入有效记录后会自动切换为真实数据模式；演示记录不会自动删除，可导入前先到「参数设置 → 清空业务数据」。</div></div>`
      : '';

    let dropTitle = '点击选择，或把 CSV 文件拖到这里';
    let dropDesc = '支持 Amazon 后台导出的 CSV（UTF-8 / GB18030，逗号 / 制表符 / 分号分隔）· 第一行必须是表头 · 单文件建议 < 5MB';
    if (st.fileName) {
      dropTitle = `已选择：${U.esc(st.fileName)}`;
      dropDesc = `编码 ${U.esc(st.encoding || '未知')} · 点击可重新选择文件`;
    }
    const dropzone = `<label class="dropzone" id="import-dropzone" for="import-file">
      ${icon('upload', 26)}
      <div class="dropzone-title">${dropTitle}</div>
      <div class="dropzone-desc">${dropDesc}</div>
      <input type="file" id="import-file" accept=".csv,.txt,.tsv,text/csv,text/plain" data-change="import-file">
    </label>`;

    const templateRow = `<div class="import-template-row">
      <span>也可以下载系统模板（含表头与示例行），按模板整理后导入</span>
      <span class="row" style="flex-wrap:wrap;justify-content:flex-end">
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="ads">广告模板</button>
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="business">业务报告模板</button>
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="sales">销售模板</button>
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="traffic">流量模板</button>
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="products">产品资料模板</button>
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="inbound">批量入库模板</button>
        <button type="button" class="btn btn-xs" data-action="download-template" data-type="stock">库存表模板</button>
      </span>
    </div>`;

    let resultHtml = '';
    let canImport = false;
    let validCount = 0;
    let confirmLabel = '导入记录';

    if (st.readError) {
      resultHtml = `<div class="import-error-box"><div class="import-error-title">${icon('alert', 14)}文件读取失败</div><ul><li>${U.esc(st.readError)}</li></ul></div>`;
    } else if (res) {
      validCount = res.validCount != null ? res.validCount : (res.valid ? res.valid.length : 0);
      canImport = !!(res.ok && validCount > 0);
      const errCount = res.errors ? res.errors.length : 0;
      const salesN = res.valid ? res.valid.length : 0;
      const trafficN = res.trafficValid ? res.trafficValid.length : 0;
      const pNew = type === 'products' ? (res.newCount || 0) : 0;
      const pChg = type === 'products' ? (res.productRows || []).filter((r) => r.action === 'update' && r.changes && r.changes.length).length : 0;
      const pSame = type === 'products' ? Math.max(0, validCount - pNew - pChg) : 0;
      const inNew = type === 'inbound' ? (res.newCount || 0) : 0;
      const inChg = type === 'inbound' ? (res.changeCount || 0) : 0;
      const inSame = type === 'inbound' ? (res.sameCount || 0) : 0;
      const inDel = type === 'inbound' ? (res.removeCount || 0) : 0;
      const stChg = type === 'stock' ? (res.changeCount || 0) : 0;
      const stSame = type === 'stock' ? (res.sameCount || 0) : 0;
      const stStale = type === 'stock' ? (res.staleCount || 0) : 0;
      const stSameReal = stSame - stStale;
      const countLabel = type === 'business'
        ? `可导入 ${salesN} 销售 + ${trafficN} 流量`
        : type === 'products'
          ? `可导入 ${validCount} 个产品（新增 ${pNew} · 更新 ${pChg}${pSame ? ` · 无变化 ${pSame}` : ''}）`
          : type === 'inbound'
            ? `可导入 ${validCount} 个批次（新增 ${inNew} · 覆盖 ${inChg}${inSame ? ` · 无变化 ${inSame}` : ''}${inDel ? ` · 清除 ${inDel}` : ''}）`
            : type === 'stock'
              ? `可导入 ${validCount} 个产品库存（更新 ${stChg}${stSameReal ? ` · 无变化 ${stSameReal}` : ''}${stStale ? ` · 较旧不生效 ${stStale}` : ''}）`
              : `可导入 ${validCount} 行`;
      const chips = `<div class="import-summary">
        <span class="sum-chip">${icon('fileText', 13)}共 ${res.total || 0} 行</span>
        <span class="sum-chip ok">${icon('check', 13)}${countLabel}</span>
        ${errCount ? `<span class="sum-chip bad">${icon('x', 13)}异常 ${errCount} 行</span>` : ''}
        ${res.skipped ? `<span class="sum-chip">${icon('filter', 13)}跳过汇总/空行 ${res.skipped}</span>` : ''}
        ${res.fatal ? `<span class="sum-chip bad">${icon('alert', 13)}无法解析</span>` : ''}
        ${st.encoding ? `<span class="sum-chip">编码 ${U.esc(st.encoding)}</span>` : ''}
      </div>`;

      confirmLabel = type === 'business'
        ? `导入 ${salesN} 条销售 + ${trafficN} 条流量`
        : type === 'products'
          ? (pNew + pChg === 0
            ? `导入 ${validCount} 个产品（资料一致，无变化）`
            : `导入 ${validCount} 个产品（新增 ${pNew} / 更新 ${pChg}）`)
          : type === 'inbound'
            ? (inNew + inChg + inDel === 0
              ? `导入 ${validCount} 个批次（全部无变化）`
              : `导入 ${validCount} 个批次（新增 ${inNew} / 覆盖 ${inChg}${inDel ? ` / 清除 ${inDel}` : ''}）`)
            : type === 'stock'
              ? (stChg === 0
                ? (stStale ? `导入 ${validCount} 个产品库存（${stStale} 个较旧不生效）` : `导入 ${validCount} 个产品库存（无变化）`)
                : `导入 ${validCount} 个产品库存（更新 ${stChg}）`)
              : `导入 ${validCount} 条记录`;

      const prodMap = {};
      products.forEach((p) => { prodMap[p.id] = p; });
      (res.autoProducts || []).forEach((a) => { if (a && a.product) prodMap[a.product.id] = a.product; });
      const prodLabel = (pid) => {
        const p = prodMap[pid];
        return p ? (p.shortName || p.name) : '—';
      };

      let body = '';
      if (res.fatal) {
        body += `<div class="import-error-box"><div class="import-error-title">${icon('alert', 14)}文件无法导入</div><ul><li>${U.esc(res.fatal)}</li></ul></div>`;
      }
      if (type === 'ads' && res.mapped && res.mapped.length && res.mapped.indexOf('日期') < 0 && !res.fatal) {
        body += `<div class="import-notice">${icon('calendar', 14)}<div>报表不含日期列：全部记录按<strong>报表日期 ${U.esc(st.reportDate || '—')}</strong> 导入。若这份报表覆盖多天，请按天分别导出，或使用带「日期」列的模板。</div></div>`;
      }
      if (res.mapping && res.mapping.length) {
        const parts = res.mapping.map((m) => `<strong>${U.esc(m.name)}</strong>（${U.esc(m.sku)}）${m.count} 行${m.auto ? ' · <span class="warn-line">自动创建</span>' : ''}`).join('；');
        body += `<div class="import-notice">${icon('box', 14)}<div>产品归属：${parts}</div></div>`;
      }
      if (type === 'products' && res.ok) {
        body += `<div class="import-notice">${icon('checkCircle', 14)}<div>${pNew + pChg === 0
          ? `本次 ${validCount} 个产品资料与产品库完全一致，<strong>不会产生任何改动</strong>；你填写的采购成本、包装费用、头程费用、其他成本与 Coupon 保持不变。`
          : `本次将<strong>新增 ${pNew} 个产品</strong>、<strong>更新 ${pChg} 个产品</strong>的 Listing 资料（名称 / ASIN / 型号 / 类目 / 售价 / 平台佣金% / FBA 配送费 / 包装尺寸 / 重量）${pSame ? `，另有 ${pSame} 个产品资料一致、不会改动` : ''}。采购成本、包装费用、头程费用、其他成本、Coupon 不会被覆盖${pNew ? '；新增产品导入后请到「产品库」补全采购成本、包装费用、头程费用' : ''}。`}</div></div>`;
      }
      if (type === 'inbound' && res.ok) {
        const bits = [];
        if (inNew) bits.push(`<strong>新增 ${inNew} 个在途批次</strong>`);
        if (inChg) bits.push(`<strong>覆盖 ${inChg} 个批次</strong>`);
        if (inDel) bits.push(`<strong>清除 ${inDel} 个批次</strong>`);
        body += `<div class="import-notice">${icon('truck', 14)}<div>${bits.length
          ? `本次将${bits.join('、')}${inSame ? `，另有 ${inSame} 个批次与现有记录一致、不会改动` : ''}。确认后立即计入在途数量与补货测算。`
          : `本次 ${validCount} 个批次与现有记录完全一致，<strong>不会产生任何改动</strong>。`}${res.autoFields && res.autoFields.length ? `未提供的列自动代入：${U.esc(res.autoFields.join('、'))}。` : ''}</div></div>`;
      }
      if (type === 'stock' && res.ok) {
        body += `<div class="import-notice">${icon('checkCircle', 14)}<div>${stChg === 0
          ? (stStale
            ? `本次 ${validCount} 个产品中，${stStale} 个的库存日期早于现有库存日期${stSameReal ? `、其余 ${stSameReal} 个与当前一致` : ''}，<strong>不会产生任何改动</strong>。系统按日期最新的库存为准；如需覆盖，请把「库存日期」选为今天或更晚日期后重新导入。`
            : `本次 ${validCount} 个产品的在库数量与当前完全一致，<strong>不会产生任何改动</strong>。`)
          : `本次将<strong>更新 ${stChg} 个产品</strong>的在库数量（口径：${U.esc(res.qtyBasis || '—')}）${stSameReal ? `，另有 ${stSameReal} 个与当前一致、不会改动` : ''}${stStale ? `，${stStale} 个因库存日期较旧不会生效` : ''}。入库中 / 在途数量不计入在库；导入后在库来源记为「库存表导入」，可售天数、补货建议与利润表期末库存立即重算。`}</div></div>`;
      }
      if (type !== 'products' && res.autoProducts && res.autoProducts.length) {
        const names = res.autoProducts.map((a) => U.esc(a.product.name) + '（' + U.esc(a.product.sku) + '）').join('、');
        body += `<div class="import-notice warn">${icon('alert', 14)}<div>将自动创建 ${res.autoProducts.length} 个新产品：${names}。导入后请到「产品库」补全采购成本、包装、头程、尺寸与重量，否则利润与补货测算会偏低。</div></div>`;
      }
      if (res.defaulted && res.defaulted.length) {
        body += `<div class="import-notice">${icon('info', 14)}<div>报表中没有这些可选列：${U.esc(res.defaulted.join('、'))}，将按空值 / 0 处理。</div></div>`;
      }
      if (errCount) {
        const shown = res.errors.slice(0, 12);
        body += `<div class="import-error-box">
          <div class="import-error-title">${icon('alert', 14)}以下 ${errCount} 行未通过校验，将被跳过</div>
          <ul>${shown.map((e) => `<li>第 ${U.esc(String(e.row))} 行：${U.esc(e.message)}</li>`).join('')}${errCount > shown.length ? `<li>…等共 ${errCount} 条</li>` : ''}</ul>
        </div>`;
      }
      if (validCount && type === 'products') {
        const sample = (res.productRows || []).slice(0, 8);
        const totalRows = (res.productRows || []).length;
        const dimTxt = (r) => {
          if (!(r.lengthCm || r.widthCm || r.heightCm)) return '—';
          return [r.lengthCm, r.widthCm, r.heightCm].map((x) => (x ? U.num(x, x % 1 ? 1 : 0) : '—')).join(' × ') + ' cm';
        };
        const rowsHtml = sample.map((r) => {
          const isNew = r.action === 'create';
          const note = isNew
            ? '新产品 · 导入后补全采购 / 包装 / 头程成本'
            : (r.changes && r.changes.length ? '覆盖：' + r.changes.join('、') : '资料一致，无变化');
          return `<tr>
            <td><span class="pill ${isNew ? 'pill-green' : 'pill-blue'}">${isNew ? '新增' : '更新'}</span></td>
            <td><div class="cell-main" style="font-size:12px">${U.esc(r.sku)}</div><span class="sub">${U.esc(r.asin || '—')}</span></td>
            <td><div class="cell-main" style="font-size:12px">${U.esc(r.name)}</div><span class="sub">${U.esc(r.category || '—')}${r.model ? ' · ' + U.esc(r.model) : ''}</span></td>
            <td class="num">${r.price > 0 ? U.money(r.price) : '—'}</td>
            <td class="num">${r.fbaFee > 0 ? U.money(r.fbaFee) : '—'}</td>
            <td class="num nowrap">${dimTxt(r)}</td>
            <td class="num nowrap">${r.weightG > 0 ? U.num(r.weightG, r.weightG % 1 ? 1 : 0) + ' g' : '—'}</td>
            <td><span class="sub" style="margin-top:0">${U.esc(note)}</span></td>
          </tr>`;
        }).join('');
        const more = totalRows - sample.length;
        body += `<div class="import-preview-label">导入预览 · 前 ${sample.length} 条（共 ${validCount} 个可导入：新增 ${pNew} / 更新 ${pChg}${pSame ? ` / 无变化 ${pSame}` : ''}；已匹配列：${U.esc(res.mapped.join('、') || '—')}）</div>
          <div class="import-preview"><div class="table-wrap">
            <table class="data-table"><thead><tr><th>状态</th><th>SKU / ASIN</th><th>产品名称 / 类目 · 型号</th><th class="num">售价</th><th class="num">FBA 配送费</th><th class="num">包装尺寸</th><th class="num">重量</th><th>说明</th></tr></thead><tbody>${rowsHtml}</tbody></table>
          </div></div>${more > 0 ? `<div class="field-hint" style="margin-top:6px">…另有 ${more} 个产品未在预览中显示，确认后一并导入。</div>` : ''}`;
      } else if (validCount && type === 'inbound') {
        const allRows = res.inboundRows || [];
        const sample = allRows.slice(0, 8);
        const rowsHtml = sample.map((r) => {
          const act = r.action === 'remove' ? ['清除', 'pill-red'] : r.action === 'create' ? ['新增', 'pill-green'] : (r.unchanged ? ['无变化', 'pill-gray'] : ['覆盖', 'pill-blue']);
          return `<tr>
            <td><span class="pill ${act[1]}">${act[0]}</span></td>
            <td><div class="cell-main" style="font-size:12px">${U.esc(r.asin || '—')}</div><span class="sub">${U.esc(r.sku || '—')}</span></td>
            <td>${U.esc(r.name)}</td>
            <td class="num">${r.action === 'remove' ? `0<span class="sub">原 ${U.num(r.prevQty)}</span>` : `${U.num(r.qty)}${r.action === 'update' ? `<span class="sub">原 ${U.num(r.prevQty)}</span>` : ''}`}</td>
            <td><span class="pill ${r.status === 'plan' ? 'pill-gray' : 'pill-blue'}">${r.status === 'plan' ? '计划中' : '在途'}</span></td>
            <td class="num nowrap">${U.esc(r.shipDate || '—')}</td>
            <td class="num nowrap">${U.esc(r.etaDate || '—')}</td>
            <td>${U.esc(r.note || '—')}</td>
          </tr>`;
        }).join('');
        const more = allRows.length - sample.length;
        body += `<div class="import-preview-label">导入预览 · 前 ${sample.length} 条（共 ${validCount} 个批次：新增 ${inNew} / 覆盖 ${inChg}${inSame ? ` / 无变化 ${inSame}` : ''}${inDel ? ` / 清除 ${inDel}` : ''}；已匹配列：${U.esc(res.mapped.join('、') || '—')}${res.autoFields && res.autoFields.length ? `；自动代入：${U.esc(res.autoFields.join('、'))}` : ''}）</div>
          <div class="import-preview"><div class="table-wrap">
            <table class="data-table"><thead><tr><th>操作</th><th>ASIN / SKU</th><th>产品</th><th class="num">在途数量</th><th>批次状态</th><th class="num">下单日期</th><th class="num">预计到仓</th><th>备注</th></tr></thead><tbody>${rowsHtml}</tbody></table>
          </div></div>${more > 0 ? `<div class="field-hint" style="margin-top:6px">…另有 ${more} 个批次未在预览中显示，确认后一并导入。</div>` : ''}`;
      } else if (validCount && type === 'stock') {
        const allRows = res.stockRows || [];
        const sample = allRows.slice(0, 8);
        const rowsHtml = sample.map((r) => {
          const diff = r.prevQty == null ? null : r.qty - r.prevQty;
          const diffTxt = r.stale ? '<span class="sub">较旧不生效</span>' : r.prevQty == null ? '<span class="pos">新增在库</span>' : diff === 0 ? '—' : `<span class="${diff > 0 ? 'pos' : 'neg'}">${diff > 0 ? '+' : ''}${U.num(diff)}</span>`;
          const prevTxt = r.prevQty == null ? '未录入' : `${U.num(r.prevQty)}<span class="sub">${U.esc(NG.products.stockSourceLabel(r.prevSource))}${r.prevDate ? ' @ ' + U.esc(r.prevDate) : ''}</span>`;
          return `<tr>
            <td><span class="pill ${r.stale ? 'pill-amber' : r.changed ? 'pill-blue' : 'pill-gray'}">${r.stale ? '较旧·不生效' : r.changed ? '更新' : '无变化'}</span></td>
            <td><div class="cell-main" style="font-size:12px">${U.esc(r.sku || '—')}</div><span class="sub">${U.esc(r.asin || '—')}</span></td>
            <td>${U.esc(r.name)}</td>
            <td class="num nowrap">${U.esc(r.date)}</td>
            <td class="num">${prevTxt}</td>
            <td class="num strong">${U.num(r.qty)}</td>
            <td class="num">${diffTxt}</td>
          </tr>`;
        }).join('');
        const more = allRows.length - sample.length;
        body += `<div class="import-preview-label">导入预览 · 前 ${sample.length} 条（共 ${validCount} 个产品：更新 ${stChg}${stSameReal ? ` / 无变化 ${stSameReal}` : ''}${stStale ? ` / 较旧不生效 ${stStale}` : ''}；在库口径：${U.esc(res.qtyBasis || '—')}；已匹配列：${U.esc(res.mapped.join('、') || '—')}）</div>
          <div class="import-preview"><div class="table-wrap">
            <table class="data-table"><thead><tr><th>状态</th><th>SKU / ASIN</th><th>产品</th><th class="num">库存日期</th><th class="num">原在库</th><th class="num">导入后在库</th><th class="num">变化</th></tr></thead><tbody>${rowsHtml}</tbody></table>
          </div></div>${more > 0 ? `<div class="field-hint" style="margin-top:6px">…另有 ${more} 个产品未在预览中显示，确认后一并导入。</div>` : ''}`;
      } else if (validCount) {
        const sample = res.valid.slice(0, 5);
        let cols, rowsHtml, numFrom;
        if (type === 'ads') {
          cols = ['产品', '日期', '广告活动', '投放类型', '匹配', '投放词 / 搜索词', '展示', '点击', '花费', '订单', '销售额'];
          rowsHtml = sample.map((r) => `<tr>
            <td>${U.esc(prodLabel(r.productId))}</td>
            <td class="nowrap">${U.esc(r.date)}</td>
            <td><div class="cell-main" style="font-size:12px">${U.esc(r.campaign)}</div>${r.adGroup ? `<span class="sub">${U.esc(r.adGroup)}</span>` : ''}</td>
            <td>${U.esc(U.targetingLabel(r.targetingType))}</td>
            <td>${U.esc(U.matchLabel(r.matchType))}</td>
            <td><div class="term-main" style="font-size:12px">${U.esc(r.searchTerm || U.targetDisplay(r.target))}</div>${r.searchTerm && r.target && r.searchTerm !== U.targetDisplay(r.target) ? `<div class="sub">投放：${U.esc(U.targetDisplay(r.target))}</div>` : ''}</td>
            <td class="num">${U.num(r.impressions)}</td>
            <td class="num">${U.num(r.clicks)}</td>
            <td class="num">${U.money(r.spend)}</td>
            <td class="num">${U.num(r.orders)}</td>
            <td class="num">${U.money(r.sales)}</td>
          </tr>`).join('');
          numFrom = 6;
        } else if (type === 'business') {
          cols = ['产品', '日期', 'SKU', '订单', '销量', '销售额', 'Sessions', '页面浏览', 'Buy Box'];
          rowsHtml = sample.map((r, i) => {
            const t = res.trafficValid[i] || {};
            return `<tr>
              <td>${U.esc(prodLabel(r.productId))}</td>
              <td class="nowrap">${U.esc(r.date)}</td>
              <td>${U.esc(r.sku)}</td>
              <td class="num">${U.num(r.orders)}</td>
              <td class="num">${U.num(r.units)}</td>
              <td class="num">${U.money(r.grossSales)}</td>
              <td class="num">${U.num(t.sessions)}</td>
              <td class="num">${U.num(t.pageViews)}</td>
              <td class="num">${t.buyBoxPct != null ? U.pct(t.buyBoxPct) : '—'}</td>
            </tr>`;
          }).join('');
          numFrom = 3;
        } else if (type === 'sales') {
          cols = ['产品', '日期', 'SKU', '订单', '销量', '销售额', '促销折扣', '退款金额', '可售库存'];
          rowsHtml = sample.map((r) => `<tr>
            <td>${U.esc(prodLabel(r.productId))}</td>
            <td class="nowrap">${U.esc(r.date)}</td>
            <td>${U.esc(r.sku)}</td>
            <td class="num">${U.num(r.orders)}</td>
            <td class="num">${U.num(r.units)}</td>
            <td class="num">${U.money(r.grossSales)}</td>
            <td class="num">${U.money(r.promoDiscount)}</td>
            <td class="num">${U.money(r.refunds)}</td>
            <td class="num">${r.stock != null ? U.num(r.stock) : '—'}</td>
          </tr>`).join('');
          numFrom = 3;
        } else {
          cols = ['产品', '日期', 'SKU', 'Sessions', '页面浏览量', 'Buy Box 赢得率'];
          rowsHtml = sample.map((r) => `<tr>
            <td>${U.esc(prodLabel(r.productId))}</td>
            <td class="nowrap">${U.esc(r.date)}</td>
            <td>${U.esc(r.sku)}</td>
            <td class="num">${U.num(r.sessions)}</td>
            <td class="num">${U.num(r.pageViews)}</td>
            <td class="num">${r.buyBoxPct != null ? U.pct(r.buyBoxPct) : '—'}</td>
          </tr>`).join('');
          numFrom = 3;
        }
        const previewNote = type === 'business'
          ? `前 ${sample.length} 条（每行 = 1 条销售 + 1 条流量，共 ${salesN} 条销售 / ${trafficN} 条流量可导入；表头 ${def.templateHeaders.length} 列已匹配 ${res.mapped.length} 列）`
          : `前 ${sample.length} 条（共 ${validCount} 条可导入；已匹配列：${res.mapped.join('、') || '—'}）`;
        body += `<div class="import-preview-label">导入预览 · ${previewNote}</div>
          <div class="import-preview"><div class="table-wrap">
            <table class="data-table"><thead><tr>${cols.map((c, i) => `<th${i >= numFrom ? ' class="num"' : ''}>${c}</th>`).join('')}</tr></thead><tbody>${rowsHtml}</tbody></table>
          </div></div>`;
      }
      resultHtml = chips + body;
    }

    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="import-modal-title">
        <div class="modal-head">
          <div>
            <div class="modal-title" id="import-modal-title">导入报表 · Amazon 原始 CSV 可直接上传</div>
            <div class="modal-sub">选择数据类型 → 上传或拖入 CSV → 核对归属与预览 → 确认导入。同键记录自动覆盖旧值，不会重复累加；「产品资料」只补全产品库的 Listing 信息（尺寸、重量、FBA 配送费、售价等），不会覆盖你填写的成本；「批量入库」只登记在途批次；「Amazon 库存表」只更新各产品在库数量。</div>
          </div>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('x', 16)}</button>
        </div>
        <div class="modal-body">
          <div class="modal-type-grid cols2x2">${typeCards}</div>
          ${controls}
          ${demoNote}
          ${help}
          ${dropzone}
          ${templateRow}
          ${resultHtml}
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-action="close-modal">取消</button>
          <span class="spacer"></span>
          ${res && validCount > 0 && !res.fatal && res.errors && res.errors.length ? `<span class="field-hint" style="margin:0">仅导入 ${validCount} 条有效记录，跳过 ${res.errors.length} 条异常</span>` : ''}
          <button type="button" class="btn btn-primary" data-action="confirm-import"${canImport ? '' : ' disabled'}>${icon('check', 15)}${canImport ? confirmLabel : (type === 'products' ? '导入产品' : '导入记录')}</button>
        </div>
      </div>
    </div>`;
  }

  function confirmModal(opts) {
    opts = opts || {};
    return `<div class="modal-backdrop" data-action="modal-backdrop">
      <div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
        <div class="modal-head">
          <div>
            <div class="modal-title" id="confirm-modal-title">${U.esc(opts.title || '请确认')}</div>
            ${opts.sub ? `<div class="modal-sub">${U.esc(opts.sub)}</div>` : ''}
          </div>
          <button type="button" class="modal-close" data-action="close-modal" aria-label="关闭">${icon('x', 16)}</button>
        </div>
        <div class="modal-body">
          <div class="confirm-body">${opts.body || ''}</div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-action="close-modal">${U.esc(opts.cancelLabel || '取消')}</button>
          <span class="spacer"></span>
          <button type="button" class="btn ${opts.danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-ok">${U.esc(opts.confirmLabel || '确认')}</button>
        </div>
      </div>
    </div>`;
  }

  NG.views = NG.views || {};
  Object.assign(NG.views, { importModal, confirmModal, IMPORT_TYPES });
})();
