// ============================================================
// BNPL Risk & Fraud Dashboard — Mock Data Generator
// Realistic Indonesian BNPL context data
// ============================================================

const DATA = (() => {

  // --- Helpers ---
  const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const randFloat = (min, max, dec = 2) => +(Math.random() * (max - min) + min).toFixed(dec);
  const pick = arr => arr[rand(0, arr.length - 1)];
  const uuid = () => 'TXN-' + Date.now().toString(36).toUpperCase() + '-' + rand(1000, 9999);

  // --- Constants ---
  const CITIES = [
    'Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Semarang', 'Makassar',
    'Palembang', 'Tangerang', 'Depok', 'Bekasi', 'Yogyakarta', 'Denpasar',
    'Malang', 'Bogor', 'Balikpapan', 'Manado', 'Pontianak', 'Banjarmasin'
  ];

  const CITY_COORDS = {
    'Jakarta': [-6.2, 106.85], 'Surabaya': [-7.25, 112.75], 'Bandung': [-6.91, 107.61],
    'Medan': [3.59, 98.67], 'Semarang': [-6.97, 110.42], 'Makassar': [-5.14, 119.42],
    'Palembang': [-2.99, 104.76], 'Tangerang': [-6.18, 106.63], 'Depok': [-6.4, 106.82],
    'Bekasi': [-6.24, 106.99], 'Yogyakarta': [-7.79, 110.36], 'Denpasar': [-8.65, 115.22],
    'Malang': [-7.98, 112.63], 'Bogor': [-6.6, 106.8], 'Balikpapan': [-1.27, 116.83],
    'Manado': [1.47, 124.84], 'Pontianak': [-0.03, 109.34], 'Banjarmasin': [-3.32, 114.59]
  };

  const MERCHANTS_ONLINE = [
    { name: 'Tokopedia', mcc: 'E-Commerce', risk: rand(15, 35) },
    { name: 'Shopee', mcc: 'E-Commerce', risk: rand(20, 40) },
    { name: 'Bukalapak', mcc: 'E-Commerce', risk: rand(18, 38) },
    { name: 'Blibli', mcc: 'E-Commerce', risk: rand(10, 30) },
    { name: 'Lazada', mcc: 'E-Commerce', risk: rand(22, 42) },
    { name: 'Traveloka', mcc: 'Travel', risk: rand(8, 25) },
    { name: 'Tiket.com', mcc: 'Travel', risk: rand(10, 28) },
    { name: 'JD.ID', mcc: 'E-Commerce', risk: rand(25, 45) },
    { name: 'Zalora', mcc: 'Fashion', risk: rand(12, 32) },
    { name: 'Sociolla', mcc: 'Beauty', risk: rand(10, 28) },
    { name: 'Ruparupa', mcc: 'Home & Living', risk: rand(8, 22) },
    { name: 'Bhinneka', mcc: 'Electronics', risk: rand(30, 55) },
    { name: 'iBox Online', mcc: 'Electronics', risk: rand(25, 50) },
    { name: 'MatahariMall', mcc: 'Department Store', risk: rand(12, 30) },
    { name: 'Orami', mcc: 'Baby & Kids', risk: rand(8, 20) },
  ];

  const MERCHANTS_OFFLINE = [
    { name: 'Indomaret', mcc: 'Convenience Store', risk: rand(5, 15) },
    { name: 'Alfamart', mcc: 'Convenience Store', risk: rand(5, 15) },
    { name: 'Matahari Dept Store', mcc: 'Department Store', risk: rand(8, 20) },
    { name: 'Transmart', mcc: 'Hypermarket', risk: rand(6, 18) },
    { name: 'Electronic City', mcc: 'Electronics', risk: rand(20, 45) },
    { name: 'IKEA Indonesia', mcc: 'Home & Living', risk: rand(10, 25) },
    { name: 'Ace Hardware', mcc: 'Hardware', risk: rand(8, 22) },
    { name: 'MAP Active', mcc: 'Sports & Fashion', risk: rand(10, 28) },
    { name: 'Sogo', mcc: 'Department Store', risk: rand(8, 20) },
    { name: 'Guardian', mcc: 'Health & Beauty', risk: rand(5, 15) },
    { name: 'Watsons', mcc: 'Health & Beauty', risk: rand(5, 15) },
    { name: 'Erafone', mcc: 'Electronics', risk: rand(25, 50) },
    { name: 'iBox Store', mcc: 'Electronics', risk: rand(20, 45) },
    { name: 'Courts', mcc: 'Furniture', risk: rand(15, 35) },
    { name: 'Gramedia', mcc: 'Books & Stationery', risk: rand(3, 12) },
  ];

  const FRAUD_TYPES = [
    'Identity Fraud', 'Payment Fraud', 'Account Takeover',
    'Friendly Fraud', 'Merchant Collusion', 'Synthetic Identity',
    'Device Spoofing', 'Promo Abuse'
  ];

  const RULE_NAMES = [
    'Velocity Check — 5+ txns in 10min',
    'Amount Threshold — > IDR 10M single txn',
    'New Device + High Value',
    'Geo Anomaly — City Mismatch',
    'Multiple Accounts — Same Device ID',
    'Unusual Hour — 01:00–05:00',
    'Merchant Category Mismatch',
    'Rapid Address Change',
    'Failed Auth Attempts > 3',
    'Dormant Account Reactivation'
  ];

  const USER_NAMES = [
    'Budi Santoso', 'Siti Rahayu', 'Ahmad Hidayat', 'Dewi Lestari',
    'Rizky Pratama', 'Putri Wulandari', 'Andi Setiawan', 'Rina Marlina',
    'Dian Permata', 'Fajar Nugroho', 'Mega Puspita', 'Hendra Wijaya',
    'Nadia Safitri', 'Bambang Kurniawan', 'Citra Dewantari'
  ];

  const ALERT_SEVERITIES = ['critical', 'high', 'medium', 'low'];

  // --- KPI Data ---
  function generateKPIs() {
    const onlineTxn = rand(42000, 58000);
    const offlineTxn = rand(28000, 38000);
    const totalTxn = onlineTxn + offlineTxn;
    const fraudFlagged = rand(380, 620);
    const fraudRate = +((fraudFlagged / totalTxn) * 100).toFixed(3);
    const totalExposure = randFloat(185, 320, 1);
    const chargebackRate = randFloat(0.12, 0.45);
    const avgRiskScore = rand(22, 38);
    const blockedTxn = rand(120, 280);

    const sparkline = (base, variance) =>
      Array.from({ length: 24 }, () => base + rand(-variance, variance));

    return {
      totalTransactions: { value: totalTxn, online: onlineTxn, offline: offlineTxn, spark: sparkline(Math.round(totalTxn / 24), 800) },
      fraudRate: { value: fraudRate, flagged: fraudFlagged, spark: sparkline(fraudRate, 0.15) },
      totalExposure: { value: totalExposure, unit: 'B IDR', spark: sparkline(totalExposure, 15) },
      chargebackRate: { value: chargebackRate, unit: '%', spark: sparkline(chargebackRate, 0.08) },
      avgRiskScore: { value: avgRiskScore, spark: sparkline(avgRiskScore, 5) },
      blockedTransactions: { value: blockedTxn, spark: sparkline(blockedTxn, 40) }
    };
  }

  // --- Transaction Volume (30 days) ---
  function generateTransactionVolume() {
    const days = 30;
    const labels = [];
    const onlineData = [];
    const offlineData = [];
    const now = new Date();

    for (let d = days - 1; d >= 0; d--) {
      const date = new Date(now);
      date.setDate(date.getDate() - d);
      const label = date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      labels.push(label);

      const isWeekend = date.getDay() === 0 || date.getDay() === 6;
      const onlineBase = isWeekend ? 2200 : 1800;
      const offlineBase = isWeekend ? 1500 : 1100;

      onlineData.push(onlineBase + rand(-300, 500));
      offlineData.push(offlineBase + rand(-200, 400));
    }

    return { labels, online: onlineData, offline: offlineData };
  }

  // --- Fraud by Category ---
  function generateFraudByCategory() {
    return [
      { type: 'Identity Fraud', count: rand(85, 140), color: '#ff006e' },
      { type: 'Payment Fraud', count: rand(60, 110), color: '#ff4d6d' },
      { type: 'Account Takeover', count: rand(40, 80), color: '#c9184a' },
      { type: 'Friendly Fraud', count: rand(55, 95), color: '#ff758f' },
      { type: 'Merchant Collusion', count: rand(25, 55), color: '#ff8fa3' },
      { type: 'Synthetic Identity', count: rand(15, 40), color: '#ffb3c1' },
      { type: 'Device Spoofing', count: rand(20, 50), color: '#ffccd5' },
      { type: 'Promo Abuse', count: rand(30, 65), color: '#fff0f3' }
    ];
  }

  // --- Fraud Trend (last 30 days) ---
  function generateFraudTrend() {
    const days = 30;
    const labels = [];
    const identityFraud = [];
    const paymentFraud = [];
    const accountTakeover = [];
    const friendlyFraud = [];
    const now = new Date();

    for (let d = days - 1; d >= 0; d--) {
      const date = new Date(now);
      date.setDate(date.getDate() - d);
      labels.push(date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }));
      identityFraud.push(rand(3, 12));
      paymentFraud.push(rand(2, 9));
      accountTakeover.push(rand(1, 6));
      friendlyFraud.push(rand(2, 8));
    }

    return { labels, identityFraud, paymentFraud, accountTakeover, friendlyFraud };
  }

  // --- Fraud Heatmap (hour × day) ---
  function generateFraudHeatmap() {
    const data = [];
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) {
        const isNight = hour >= 22 || hour <= 5;
        const isWeekend = day >= 5;
        const base = isNight ? 8 : 3;
        const mult = isWeekend ? 1.5 : 1;
        data.push({ day: days[day], hour, value: Math.round((base + rand(0, 6)) * mult) });
      }
    }
    return { days, data };
  }

  // --- Risk Score Distribution ---
  function generateRiskDistribution() {
    const buckets = [];
    const labels = [];
    for (let i = 0; i < 10; i++) {
      labels.push(`${i * 10}-${i * 10 + 9}`);
      if (i < 3) buckets.push(rand(3000, 8000));
      else if (i < 5) buckets.push(rand(1500, 3500));
      else if (i < 7) buckets.push(rand(500, 1500));
      else if (i < 9) buckets.push(rand(100, 500));
      else buckets.push(rand(20, 150));
    }
    return { labels, data: buckets };
  }

  // --- Real-time Alerts ---
  function generateAlert() {
    const severity = pick(ALERT_SEVERITIES);
    const channel = pick(['Online', 'Offline']);
    const merchant = channel === 'Online' ? pick(MERCHANTS_ONLINE) : pick(MERCHANTS_OFFLINE);
    const rule = pick(RULE_NAMES);
    const user = pick(USER_NAMES);
    const amount = channel === 'Online' ? rand(150000, 15000000) : rand(100000, 8000000);
    const riskScore = severity === 'critical' ? rand(85, 99)
      : severity === 'high' ? rand(65, 84)
        : severity === 'medium' ? rand(40, 64)
          : rand(15, 39);

    const now = new Date();
    const minutesAgo = rand(0, 30);
    const time = new Date(now - minutesAgo * 60000);

    return {
      id: uuid(),
      time: time.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      timestamp: time,
      severity, channel,
      merchant: merchant.name, mcc: merchant.mcc,
      user, amount, riskScore, rule,
      city: pick(CITIES)
    };
  }

  function generateAlerts(count = 25) {
    return Array.from({ length: count }, () => generateAlert())
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  // --- Top Flagged Users ---
  function generateFlaggedUsers() {
    return USER_NAMES.slice(0, 10).map(name => ({
      name,
      totalTxns: rand(15, 80),
      flaggedTxns: rand(3, 20),
      riskScore: rand(55, 98),
      totalAmount: rand(5000000, 85000000),
      lastActivity: `${rand(1, 45)} min ago`,
      channel: pick(['Online', 'Offline', 'Both']),
      city: pick(CITIES),
      flags: Array.from({ length: rand(1, 3) }, () => pick(FRAUD_TYPES))
    })).sort((a, b) => b.riskScore - a.riskScore);
  }

  // --- Rule Engine Summary ---
  function generateRuleEngine() {
    return RULE_NAMES.map(rule => ({
      rule,
      triggered: rand(5, 150),
      blocked: rand(2, 80),
      falsePositive: randFloat(5, 45),
      avgRiskScore: rand(35, 85)
    })).sort((a, b) => b.triggered - a.triggered);
  }

  // --- Merchant Risk Table ---
  function generateMerchantRisk(type) {
    const merchants = type === 'online' ? MERCHANTS_ONLINE : MERCHANTS_OFFLINE;
    return merchants.map(m => ({
      ...m,
      totalTxns: rand(800, 15000),
      totalVolume: rand(50000000, 2000000000),
      chargebackRate: randFloat(0.05, 1.2),
      refundRate: randFloat(0.5, 5.5),
      avgTicket: rand(150000, 5000000),
      flaggedTxns: rand(5, 120),
      activeSince: `${rand(6, 48)} months`,
      city: pick(CITIES)
    })).sort((a, b) => b.risk - a.risk);
  }

  // --- MCC Analysis ---
  function generateMCCAnalysis() {
    const mccs = ['E-Commerce', 'Electronics', 'Travel', 'Fashion', 'Health & Beauty',
      'Convenience Store', 'Department Store', 'Home & Living', 'Hardware',
      'Sports & Fashion', 'Furniture', 'Baby & Kids', 'Books & Stationery', 'Hypermarket'];
    return mccs.map(mcc => ({
      mcc,
      avgRisk: rand(8, 55),
      txnCount: rand(500, 12000),
      fraudCount: rand(2, 80),
      chargebackRate: randFloat(0.05, 0.9)
    })).sort((a, b) => b.avgRisk - a.avgRisk);
  }

  // --- Geographic Data ---
  function generateGeoData() {
    return CITIES.map(city => ({
      city,
      coords: CITY_COORDS[city],
      onlineTxns: rand(500, 12000),
      offlineTxns: rand(300, 8000),
      fraudCases: rand(5, 120),
      avgRisk: rand(15, 55),
      topMerchant: pick([...MERCHANTS_ONLINE, ...MERCHANTS_OFFLINE]).name
    })).sort((a, b) => b.fraudCases - a.fraudCases);
  }

  // --- Delinquency Data ---
  function generateDelinquency() {
    return {
      labels: ['Current', '1-30 DPD', '31-60 DPD', '61-90 DPD', '90+ DPD'],
      data: [randFloat(78, 88), randFloat(5, 10), randFloat(2, 5), randFloat(1, 3), randFloat(0.5, 2)],
      colors: ['#00ff88', '#00d4ff', '#ffbe0b', '#ff6b35', '#ff006e']
    };
  }

  // --- Vintage Analysis ---
  function generateVintageAnalysis() {
    const cohorts = ['2025-Q1', '2025-Q2', '2025-Q3', '2025-Q4', '2026-Q1'];
    const months = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12'];
    const datasets = cohorts.map((cohort, idx) => {
      const maxMonths = 12 - idx * 2;
      const data = [];
      let cumulative = 0;
      for (let m = 0; m < Math.min(maxMonths, 12); m++) {
        cumulative += randFloat(0.1, 0.8);
        data.push(+cumulative.toFixed(2));
      }
      return { cohort, data };
    });
    return { months, datasets };
  }

  // --- Collection Efficiency ---
  function generateCollectionEfficiency() {
    return {
      current: randFloat(82, 95),
      target: 90,
      history: Array.from({ length: 12 }, () => randFloat(78, 96))
    };
  }

  // --- Velocity Alerts ---
  function generateVelocityAlerts() {
    return Array.from({ length: 8 }, () => {
      const user = pick(USER_NAMES);
      return {
        user,
        txnCount: rand(4, 12),
        timeWindow: `${rand(3, 15)} min`,
        totalAmount: rand(2000000, 25000000),
        channel: pick(['Online', 'Offline']),
        merchants: Array.from({ length: rand(1, 4) }, () =>
          pick([...MERCHANTS_ONLINE, ...MERCHANTS_OFFLINE]).name
        ),
        deviceId: 'DEV-' + rand(10000, 99999),
        riskScore: rand(70, 99)
      };
    }).sort((a, b) => b.riskScore - a.riskScore);
  }

  // --- Suspicious Merchant Patterns ---
  function generateSuspiciousPatterns() {
    const patterns = [
      'Volume spike >300% vs 7-day avg',
      'Dormant 60+ days then sudden activity',
      'Unusually high avg ticket size',
      'High refund-to-sale ratio >15%',
      'Concentrated transactions in off-hours',
      'Multiple failed transactions before success',
      'Same customer IDs across transactions',
      'Round-number transaction amounts'
    ];
    return patterns.map(pattern => ({
      pattern,
      merchant: pick([...MERCHANTS_ONLINE, ...MERCHANTS_OFFLINE]).name,
      channel: pick(['Online', 'Offline']),
      detectedAt: `${rand(1, 48)}h ago`,
      severity: pick(['critical', 'high', 'medium']),
      affectedTxns: rand(5, 80)
    }));
  }

  // --- Delinquency by Region (for map) ---
  function generateDelinquencyGeo() {
    const regions = [
      { city: 'Jakarta', coords: [-6.2, 106.85], province: 'DKI Jakarta' },
      { city: 'Surabaya', coords: [-7.25, 112.75], province: 'Jawa Timur' },
      { city: 'Bandung', coords: [-6.91, 107.61], province: 'Jawa Barat' },
      { city: 'Medan', coords: [3.59, 98.67], province: 'Sumatera Utara' },
      { city: 'Semarang', coords: [-6.97, 110.42], province: 'Jawa Tengah' },
      { city: 'Makassar', coords: [-5.14, 119.42], province: 'Sulawesi Selatan' },
      { city: 'Palembang', coords: [-2.99, 104.76], province: 'Sumatera Selatan' },
      { city: 'Tangerang', coords: [-6.18, 106.63], province: 'Banten' },
      { city: 'Depok', coords: [-6.4, 106.82], province: 'Jawa Barat' },
      { city: 'Bekasi', coords: [-6.24, 106.99], province: 'Jawa Barat' },
      { city: 'Yogyakarta', coords: [-7.79, 110.36], province: 'DI Yogyakarta' },
      { city: 'Denpasar', coords: [-8.65, 115.22], province: 'Bali' },
      { city: 'Malang', coords: [-7.98, 112.63], province: 'Jawa Timur' },
      { city: 'Bogor', coords: [-6.6, 106.8], province: 'Jawa Barat' },
      { city: 'Balikpapan', coords: [-1.27, 116.83], province: 'Kalimantan Timur' },
      { city: 'Manado', coords: [1.47, 124.84], province: 'Sulawesi Utara' },
      { city: 'Pontianak', coords: [-0.03, 109.34], province: 'Kalimantan Barat' },
      { city: 'Banjarmasin', coords: [-3.32, 114.59], province: 'Kalimantan Selatan' },
      { city: 'Pekanbaru', coords: [0.51, 101.45], province: 'Riau' },
      { city: 'Lampung', coords: [-5.43, 105.26], province: 'Lampung' },
      { city: 'Padang', coords: [-0.95, 100.35], province: 'Sumatera Barat' },
      { city: 'Samarinda', coords: [-0.5, 117.15], province: 'Kalimantan Timur' },
      { city: 'Jayapura', coords: [-2.53, 140.72], province: 'Papua' },
      { city: 'Kupang', coords: [-10.17, 123.6], province: 'NTT' },
      { city: 'Mataram', coords: [-8.58, 116.1], province: 'NTB' },
      { city: 'Ambon', coords: [-3.7, 128.18], province: 'Maluku' },
    ];

    return regions.map(r => ({
      ...r,
      totalBorrowers: rand(2000, 45000),
      activeLoans: rand(1500, 35000),
      delinquencyRate: randFloat(1.5, 12.5),
      dpdOver30: randFloat(2, 15),
      dpdOver90: randFloat(0.5, 5),
      exposureIDR: rand(5, 180),
      avgLoanSize: rand(500000, 5000000),
      defaultRate: randFloat(0.3, 4.5),
      collectionRate: randFloat(72, 98)
    }));
  }

  // --- Public API ---
  return {
    kpis: generateKPIs(),
    transactionVolume: generateTransactionVolume(),
    fraudByCategory: generateFraudByCategory(),
    fraudTrend: generateFraudTrend(),
    fraudHeatmap: generateFraudHeatmap(),
    riskDistribution: generateRiskDistribution(),
    alerts: generateAlerts(30),
    flaggedUsers: generateFlaggedUsers(),
    ruleEngine: generateRuleEngine(),
    merchantRiskOnline: generateMerchantRisk('online'),
    merchantRiskOffline: generateMerchantRisk('offline'),
    mccAnalysis: generateMCCAnalysis(),
    geoData: generateGeoData(),
    delinquency: generateDelinquency(),
    delinquencyGeo: generateDelinquencyGeo(),
    vintageAnalysis: generateVintageAnalysis(),
    collectionEfficiency: generateCollectionEfficiency(),
    velocityAlerts: generateVelocityAlerts(),
    suspiciousPatterns: generateSuspiciousPatterns(),
    // utilities
    generateAlert,
    CITIES,
    CITY_COORDS,
    FRAUD_TYPES,
    formatIDR: (num) => 'IDR ' + num.toLocaleString('id-ID'),
    formatCompact: (num) => {
      if (num >= 1e9) return (num / 1e9).toFixed(1) + 'B';
      if (num >= 1e6) return (num / 1e6).toFixed(1) + 'M';
      if (num >= 1e3) return (num / 1e3).toFixed(1) + 'K';
      return num.toString();
    }
  };

})();
