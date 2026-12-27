/* Seed demo database: 28 days of a 3D-printer-nozzle launch plus a second product (silicone sock).
   Numbers are synthetic but generated consistently from raw inputs. */
(function () {
  'use strict';
  var NG = (window.NG = window.NG || {});

  function addDaysISO(iso, n) {
    var d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  function rnd(seed) {
    var x = Math.sin(seed * 12.9898 + 4.1414) * 43758.5453;
    return x - Math.floor(x);
  }

  function jitter(seed, amp) {
    return 1 + (rnd(seed) - 0.5) * 2 * amp;
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  var PRICE = 17.99;
  var SOCK_PRICE = 9.99;
  var START_DATE = '2026-11-29';
  var TOTAL_DAYS = 28;

  var CAMPAIGNS = [
    {
      name: 'SP-Auto-探索',
      adGroup: 'AG-Auto-探索',
      targetingType: 'auto',
      matchType: 'auto',
      startDay: 1,
      budget: 20,
      scale: 2.0,
      terms: [
        { target: 'close-match', searchTerm: '3d printer nozzle', imp: 520, ctr: 0.0055, cpc: 0.62, cvr: 0.090 },
        { target: 'close-match', searchTerm: 'hardened steel nozzle', imp: 300, ctr: 0.0062, cpc: 0.68, cvr: 0.110 },
        { target: 'close-match', searchTerm: 'nozzle for ender 3', imp: 260, ctr: 0.0058, cpc: 0.55, cvr: 0.115 },
        { target: 'loose-match', searchTerm: '3d printer nozzle kit', imp: 700, ctr: 0.0034, cpc: 0.58, cvr: 0.052 },
        { target: 'loose-match', searchTerm: 'brass nozzle 0.4mm', imp: 380, ctr: 0.0028, cpc: 0.50, cvr: 0 },
        { target: 'loose-match', searchTerm: 'bambu lab nozzle', imp: 240, ctr: 0.0042, cpc: 0.66, cvr: 0 },
        { target: 'substitutes', searchTerm: '3d printer nozzle 0.4mm', imp: 210, ctr: 0.0052, cpc: 0.60, cvr: 0.100 },
        { target: 'complements', searchTerm: '3d printer accessories', imp: 160, ctr: 0.0022, cpc: 0.45, cvr: 0.050 }
      ]
    },
    {
      name: 'SP-Manual-核心词-Exact',
      adGroup: 'AG-Exact-核心词',
      targetingType: 'keyword',
      matchType: 'exact',
      startDay: 1,
      budget: 30,
      scale: 2.0,
      terms: [
        { target: '3d printer nozzle', searchTerm: '', imp: 950, ctr: 0.0062, cpc: 0.82, cvr: 0.088 },
        { target: 'hardened steel nozzle', searchTerm: '', imp: 620, ctr: 0.0068, cpc: 0.86, cvr: 0.115 },
        { target: '0.4mm 3d printer nozzle', searchTerm: '', imp: 520, ctr: 0.0066, cpc: 0.74, cvr: 0.120 },
        { target: '3d printer nozzles 0.4mm', searchTerm: '', imp: 430, ctr: 0.0060, cpc: 0.76, cvr: 0.108 },
        { target: 'mk8 nozzle', searchTerm: '', imp: 560, ctr: 0.0056, cpc: 0.68, cvr: 0.102 },
        { target: 'v6 nozzle', searchTerm: '', imp: 390, ctr: 0.0052, cpc: 0.64, cvr: 0.086 },
        { target: 'ender 3 nozzle', searchTerm: '', imp: 600, ctr: 0.0050, cpc: 0.62, cvr: 0.096 }
      ]
    },
    {
      name: 'SP-ASIN-竞品拦截',
      adGroup: 'AG-ASIN-直接竞品',
      targetingType: 'asin',
      matchType: 'asin',
      startDay: 8,
      budget: 14,
      scale: 2.0,
      terms: [
        { target: 'B0DEMO1001', searchTerm: '', imp: 420, ctr: 0.0045, cpc: 0.72, cvr: 0.085 },
        { target: 'B0DEMO1002', searchTerm: '', imp: 360, ctr: 0.0048, cpc: 0.66, cvr: 0.100 },
        { target: 'B0DEMO1003', searchTerm: '', imp: 300, ctr: 0.0038, cpc: 0.60, cvr: 0.065 },
        { target: 'B0DEMO1004', searchTerm: '', imp: 280, ctr: 0.0040, cpc: 0.70, cvr: 0.078 },
        { target: 'B0DEMO1005', searchTerm: '', imp: 250, ctr: 0.0036, cpc: 0.64, cvr: 0 }
      ]
    },
    {
      name: 'SP-Manual-长尾-Phrase',
      adGroup: 'AG-Phrase-场景长尾',
      targetingType: 'keyword',
      matchType: 'phrase',
      startDay: 15,
      budget: 12,
      scale: 2.0,
      terms: [
        { target: 'nozzle for 3d printer', searchTerm: '', imp: 360, ctr: 0.0052, cpc: 0.62, cvr: 0.098 },
        { target: '3d printer nozzle 0.4mm', searchTerm: '', imp: 320, ctr: 0.0056, cpc: 0.68, cvr: 0.105 },
        { target: 'steel nozzle 3d printer', searchTerm: '', imp: 280, ctr: 0.0050, cpc: 0.66, cvr: 0.095 },
        { target: 'nozzle replacement 3d printer', searchTerm: '', imp: 240, ctr: 0.0046, cpc: 0.60, cvr: 0.080 },
        { target: 'brass nozzle 0.4mm', searchTerm: '', imp: 300, ctr: 0.0030, cpc: 0.48, cvr: 0 },
        { target: '0.4 mm nozzle', searchTerm: '', imp: 260, ctr: 0.0050, cpc: 0.58, cvr: 0.090 }
      ]
    }
  ];

  /* Second product: a deliberately unprofitable auto campaign (ACOS well above break-even). */
  var SOCK_CAMPAIGNS = [
    {
      name: 'SP-Auto-硅胶套',
      adGroup: 'AG-Auto-硅胶套',
      targetingType: 'auto',
      matchType: 'auto',
      startDay: 8,
      budget: 10,
      scale: 1.0,
      terms: [
        { target: 'close-match', searchTerm: 'silicone sock for 3d printer', imp: 520, ctr: 0.0042, cpc: 0.46, cvr: 0.085 },
        { target: 'loose-match', searchTerm: 'heat block cover', imp: 380, ctr: 0.0036, cpc: 0.42, cvr: 0.050 },
        { target: 'substitutes', searchTerm: 'silicone cover for hotend', imp: 240, ctr: 0.0040, cpc: 0.44, cvr: 0.070 }
      ]
    }
  ];

  function impFactor(day) { return 0.72 + 0.58 * (day - 1) / 27; }
  function ctrFactor(day) { return 0.82 + 0.36 * (day - 1) / 27; }
  function cpcFactor(day) { return 1.12 - 0.20 * (day - 1) / 27; }
  function cvrFactor(day) { return 0.72 + 0.50 * (day - 1) / 27; }

  function generateAds(out, camps, opts) {
    var productId = opts.productId;
    var price = opts.price;
    var idPrefix = opts.idPrefix;
    var seedOffset = opts.seedOffset || 0;

    camps.forEach(function (camp, campIdx) {
      var carries = {};
      for (var day = camp.startDay; day <= TOTAL_DAYS; day++) {
        var date = addDaysISO(START_DATE, day - 1);
        var rawRows = [];
        var rawSpend = 0;

        camp.terms.forEach(function (term, termIdx) {
          var base = seedOffset + (campIdx + 1) * 100 + termIdx * 13;
          var impRaw = term.imp * camp.scale * impFactor(day) * jitter(base + day * 3.1 + 0.7, 0.08);
          var clicksRaw = term.imp * camp.scale * impFactor(day) * jitter(base + day * 3.1 + 0.7, 0.08)
            * term.ctr * ctrFactor(day) * jitter(base + day * 5.3 + 2.1, 0.12);
          var cpcDaily = term.cpc * cpcFactor(day) * jitter(base + day * 7.7 + 4.4, 0.055);
          var cvrDaily = term.cvr * cvrFactor(day) * jitter(base + day * 9.1 + 6.2, 0.10);
          rawSpend += clicksRaw * cpcDaily;
          rawRows.push({ term: term, base: base, impRaw: impRaw, clicksRaw: clicksRaw, cpcDaily: cpcDaily, cvrDaily: cvrDaily });
        });

        var capFactor = rawSpend > camp.budget ? camp.budget / rawSpend : 1;

        rawRows.forEach(function (r, idx) {
          var key = campIdx + '_' + idx;
          if (!carries[key]) carries[key] = { click: 0, order: 0, extra: 0 };
          var c = carries[key];

          var imp = Math.max(0, Math.round(r.impRaw * capFactor));
          c.click += r.clicksRaw * capFactor;
          var clicks = Math.min(imp, Math.floor(c.click + 1e-9));
          c.click -= clicks;
          if (c.click < 0) c.click = 0;

          var spend = 0, orders = 0, units = 0, salesAmt = 0;
          if (clicks > 0) {
            spend = round2(clicks * r.cpcDaily);
            c.order += clicks * r.cvrDaily;
            orders = Math.min(clicks, Math.floor(c.order + 1e-9));
            c.order -= orders;
            if (orders > 0) {
              c.extra += orders * (0.12 + (rnd(r.base + day * 11.3) - 0.5) * 0.05);
              var extra = Math.floor(c.extra + 1e-9);
              c.extra -= extra;
              units = orders + extra;
              salesAmt = round2(units * price);
            }
          }

          out.push({
            id: idPrefix + campIdx + '_' + idx + '_' + day,
            productId: productId,
            date: date,
            campaign: camp.name,
            adGroup: camp.adGroup,
            targetingType: camp.targetingType,
            target: r.term.target,
            matchType: camp.matchType,
            searchTerm: r.term.searchTerm || '',
            impressions: imp,
            clicks: clicks,
            spend: spend,
            orders: orders,
            units: units,
            sales: salesAmt
          });
        });
      }
    });
  }

  function buildSockRecords(ads, sales, traffic) {
    var unitsPlan = [4, 5, 5, 6, 6, 7, 6, 7, 7, 8, 7, 8, 8, 7, 9, 8, 8, 9, 8, 9, 8];
    var sku = 'SOCK-SIL-3P';
    var stock = 270;
    var refundDays = { 14: 1, 23: 1 };

    unitsPlan.forEach(function (units, i) {
      var day = 8 + i;
      var date = addDaysISO(START_DATE, day - 1);
      var orders = Math.max(1, Math.round(units * 0.9));
      var gross = round2(units * SOCK_PRICE);
      var promo = round2(gross * 0.05);
      var refunds = refundDays[day] ? round2(refundDays[day] * SOCK_PRICE) : 0;
      stock -= units;

      sales.push({
        id: 'seed_sock_sale_' + day,
        productId: 'prod_sock',
        date: date,
        sku: sku,
        orders: orders,
        units: units,
        grossSales: gross,
        promoDiscount: promo,
        refunds: refunds,
        stock: stock
      });

      var baseCvr = 0.085 + 0.030 * i / 20;
      var sessNoise = jitter(1400 + day * 4.3, 0.035);
      var sessions = Math.max(units + 1, Math.round(units / (baseCvr * sessNoise)));
      var pageViews = Math.max(sessions, Math.round(sessions * (1.42 + (rnd(1500 + day * 6.1) - 0.5) * 0.16)));
      var buyBox = Math.min(100, Math.round((99.2 + (rnd(1600 + day * 8.7) - 0.5) * 1.4) * 10) / 10);
      if (day === 18) buyBox = 87.5;
      if (day === 19) buyBox = 96.8;

      traffic.push({
        id: 'seed_sock_traffic_' + day,
        productId: 'prod_sock',
        date: date,
        sku: sku,
        sessions: sessions,
        pageViews: pageViews,
        buyBoxPct: buyBox
      });
    });

    generateAds(ads, SOCK_CAMPAIGNS, { productId: 'prod_sock', price: SOCK_PRICE, idPrefix: 'seed_sock_ad_', seedOffset: 7000 });
  }

  function buildSeedDB() {
    var ads = [];
    var sales = [];
    var traffic = [];

    generateAds(ads, CAMPAIGNS, { productId: 'prod_nozzle', price: PRICE, idPrefix: 'seed_ad_', seedOffset: 0 });

    // Nozzle: one SKU, one row per day for 28 days.
    var unitPlan = [
      5, 6, 7, 8, 9, 11, 12,
      13, 14, 16, 12, 18, 20, 22,
      23, 24, 24, 26, 27, 29, 30, 29, 32, 31, 34, 36, 35, 37
    ];
    var stock = 1200;
    var refundDays = { 10: 1, 18: 2, 25: 1 };

    unitPlan.forEach(function (units, i) {
      var day = i + 1;
      var date = addDaysISO(START_DATE, day - 1);
      var orders = Math.max(1, Math.round(units * (day <= 7 ? 0.90 : 0.87)));
      var gross = round2(units * PRICE);
      var promo = round2(gross * 0.05);
      var refunds = refundDays[day] ? round2(refundDays[day] * PRICE) : 0;
      stock -= units;

      sales.push({
        id: 'seed_sale_' + day,
        productId: 'prod_nozzle',
        date: date,
        sku: 'NOZ-HS-04-5P',
        orders: orders,
        units: units,
        grossSales: gross,
        promoDiscount: promo,
        refunds: refunds,
        stock: stock
      });

      var baseCvr = 0.092 + 0.048 * (day - 1) / 27;
      if (day === 11) baseCvr *= 0.80; // Buy Box dip compresses conversion
      var sessNoise = jitter(400 + day * 4.3, 0.035);
      var sessions = Math.max(units + 1, Math.round(units / (baseCvr * sessNoise)));
      var pageViews = Math.max(sessions, Math.round(sessions * (1.38 + (rnd(500 + day * 6.1) - 0.5) * 0.16)));
      var buyBox = Math.min(100, Math.round((99.55 + (rnd(600 + day * 8.7) - 0.5) * 1.1) * 10) / 10);
      if (day === 11) buyBox = 86.5;
      if (day === 12) buyBox = 97.6;

      traffic.push({
        id: 'seed_traffic_' + day,
        productId: 'prod_nozzle',
        date: date,
        sku: 'NOZ-HS-04-5P',
        sessions: sessions,
        pageViews: pageViews,
        buyBoxPct: buyBox
      });
    });

    buildSockRecords(ads, sales, traffic);

    var nozzle = {
      id: 'prod_nozzle',
      name: '0.4mm 硬化钢 3D 打印机喷嘴 5 只装',
      shortName: '硬化钢 0.4mm 喷嘴 5 只装',
      model: 'HS-04-5P',
      category: '3D 打印机配件',
      asin: 'B0DEMO3DP1',
      sku: 'NOZ-HS-04-5P',
      launchDate: START_DATE,
      economics: {
        price: PRICE,
        couponPct: 5,
        referralPct: 15,
        fbaFee: 4.60,
        purchaseCost: 2.10,
        packagingCost: 0.35,
        firstLegCost: 0.65,
        otherCost: 0.30,
        lengthCm: 12,
        widthCm: 8,
        heightCm: 2.5,
        weightG: 85
      },
      stockManual: null
    };
    var sock = {
      id: 'prod_sock',
      name: '3D 打印机热端硅胶套 3 只装',
      shortName: '热端硅胶套 3 只装',
      model: 'HT-SOCK-3P',
      category: '热端配件',
      asin: 'B0DEMO3DP2',
      sku: 'SOCK-SIL-3P',
      launchDate: addDaysISO(START_DATE, 7),
      economics: {
        price: SOCK_PRICE,
        couponPct: 5,
        referralPct: 15,
        fbaFee: 3.20,
        purchaseCost: 0.85,
        packagingCost: 0.15,
        firstLegCost: 0.28,
        otherCost: 0.10,
        lengthCm: 14,
        widthCm: 10,
        heightCm: 1.5,
        weightG: 35
      },
      stockManual: null
    };

    return {
      meta: {
        version: 2,
        productName: nozzle.name,
        shortName: nozzle.shortName,
        asin: nozzle.asin,
        sku: nozzle.sku,
        launchDate: nozzle.launchDate,
        currency: 'USD',
        attribution: '7d',
        isDemo: true
      },
      economics: Object.assign({}, nozzle.economics),
      products: [nozzle, sock],
      rules: {
        targetAcos: 35,
        launchAcosCap: 50,
        negateClicks: 12,
        watchClicks: 5,
        minCtr: 0.35,
        minCvr: 8,
        lowBuyBox: 90,
        stockWarnDays: 22,
        stockCriticalDays: 12,
        stockTargetDays: 30,
        restockLeadDays: 14,
        restockSafetyDays: 7,
        scaleMinOrders: 2,
        anomalyFactor: 2.5
      },
      ads: ads,
      sales: sales,
      traffic: traffic,
      shipments: [
        {
          id: 'seed_ship_1',
          productId: 'prod_sock',
          qty: 240,
          shipDate: '2026-12-22',
          etaDate: '2027-01-05',
          status: 'shipped',
          arrivedDate: null,
          note: '头程海运 · 补货批次 #1'
        }
      ],
      tasks: {},
      metaExtra: {
        seededAt: '2026-12-27',
        seedLabel: '28 天冷启动演示数据（2 个产品）'
      }
    };
  }

  NG.buildSeedDB = buildSeedDB;
})();
