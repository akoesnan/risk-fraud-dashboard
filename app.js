// ============================================================
// BNPL Risk & Fraud Dashboard — Application Logic
// Chart rendering, interactions, real-time simulation
// ============================================================

(function () {
  'use strict';

  // ---- Chart.js Global Config ----
  Chart.defaults.color = '#8892b0';
  Chart.defaults.borderColor = 'rgba(100, 120, 255, 0.06)';
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.pointStyleWidth = 8;
  Chart.defaults.plugins.legend.labels.padding = 16;
  Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(6, 11, 26, 0.95)';
  Chart.defaults.plugins.tooltip.borderColor = 'rgba(0, 212, 255, 0.2)';
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;
  Chart.defaults.plugins.tooltip.padding = 10;
  Chart.defaults.plugins.tooltip.titleFont = { weight: '600' };

  const charts = {};

  // ---- Helpers ----
  function getCtx(id) {
    const el = document.getElementById(id);
    return el ? el.getContext('2d') : null;
  }

  function gradientFill(ctx, color1, color2, height = 280) {
    const g = ctx.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, color1);
    g.addColorStop(1, color2);
    return g;
  }

  function riskClass(score) {
    if (score >= 80) return 'risk-critical';
    if (score >= 60) return 'risk-high';
    if (score >= 35) return 'risk-med';
    return 'risk-low';
  }

  function riskColor(score) {
    if (score >= 80) return '#ff006e';
    if (score >= 60) return '#ff6b35';
    if (score >= 35) return '#ffbe0b';
    return '#00ff88';
  }

  // ---- Navigation ----
  const navItems = document.querySelectorAll('.nav-item[data-section]');
  const sections = document.querySelectorAll('.section');
  const pageTitle = document.getElementById('page-title');

  const sectionTitles = {
    overview: 'Dashboard Overview',
    transactions: 'Transaction Monitoring',
    fraud: 'Fraud Analytics',
    risk: 'Risk Scoring & Alerts',
    merchants: 'Merchant Risk Monitoring',
    portfolio: 'Portfolio & Credit Risk',
    geo: 'Geographic Intelligence'
  };

  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const target = item.dataset.section;
      navItems.forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      sections.forEach(s => s.classList.remove('active'));
      document.getElementById('section-' + target).classList.add('active');
      pageTitle.textContent = sectionTitles[target] || 'Dashboard';

      // Lazy init charts for the section
      if (target === 'transactions' && !charts.onlineVol) initTransactionSection();
      if (target === 'fraud' && !charts.fraudTrend2) initFraudSection();
      if (target === 'risk' && !charts.riskDist2) initRiskSection();
      if (target === 'merchants' && !charts.mccRisk) initMerchantSection();
      if (target === 'portfolio' && !charts.delinquency) initPortfolioSection();
      if (target === 'geo' && !charts.geoFraud) initGeoSection();
    });
  });

  // ---- Clock ----
  function updateClock() {
    const now = new Date();
    document.getElementById('header-time').textContent =
      now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
  setInterval(updateClock, 1000);
  updateClock();

  // ---- KPI Cards ----
  function renderKPIs() {
    const k = DATA.kpis;
    document.getElementById('kpi-txn').textContent = k.totalTransactions.value.toLocaleString();
    document.getElementById('kpi-txn-sub').innerHTML =
      `🌐 ${k.totalTransactions.online.toLocaleString()} | 🏬 ${k.totalTransactions.offline.toLocaleString()}`;
    document.getElementById('kpi-fraud').textContent = k.fraudRate.value + '%';
    document.getElementById('kpi-fraud-sub').textContent = k.fraudRate.flagged + ' flagged today';
    document.getElementById('kpi-exposure').textContent = k.totalExposure.value + ' B IDR';
    document.getElementById('kpi-chargeback').textContent = k.chargebackRate.value + '%';
    document.getElementById('kpi-risk').textContent = k.avgRiskScore.value + ' / 100';
    document.getElementById('kpi-blocked').textContent = k.blockedTransactions.value.toLocaleString();

    // Sparklines
    const sparkOpts = (color) => ({
      type: 'line',
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: { x: { display: false }, y: { display: false } },
        elements: {
          point: { radius: 0 },
          line: { borderWidth: 1.5, tension: 0.4 }
        }
      },
      data: {
        labels: Array.from({ length: 24 }, (_, i) => i),
        datasets: [{
          data: [],
          borderColor: color,
          fill: true,
          backgroundColor: color.replace(')', ', 0.08)').replace('rgb', 'rgba')
        }]
      }
    });

    const sparks = [
      ['spark-txn', k.totalTransactions.spark, '#00d4ff'],
      ['spark-fraud', k.fraudRate.spark, '#ff006e'],
      ['spark-exposure', k.totalExposure.spark, '#ffbe0b'],
      ['spark-chargeback', k.chargebackRate.spark, '#ff6b35'],
      ['spark-risk', k.avgRiskScore.spark, '#00ff88'],
      ['spark-blocked', k.blockedTransactions.spark, '#7b2ff7']
    ];

    sparks.forEach(([id, data, color]) => {
      const ctx = getCtx(id);
      if (!ctx) return;
      const cfg = sparkOpts(color);
      cfg.data.datasets[0].data = data;
      new Chart(ctx, cfg);
    });
  }

  // ---- Transaction Volume Chart (Overview) ----
  function renderTxnVolume() {
    const ctx = getCtx('chart-txn-volume');
    if (!ctx) return;
    const vol = DATA.transactionVolume;

    charts.txnVolume = new Chart(ctx, {
      type: 'line',
      data: {
        labels: vol.labels,
        datasets: [
          {
            label: 'Online',
            data: vol.online,
            borderColor: '#00d4ff',
            backgroundColor: gradientFill(ctx, 'rgba(0, 212, 255, 0.15)', 'rgba(0, 212, 255, 0)'),
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: '#00d4ff'
          },
          {
            label: 'Offline',
            data: vol.offline,
            borderColor: '#7b2ff7',
            backgroundColor: gradientFill(ctx, 'rgba(123, 47, 247, 0.12)', 'rgba(123, 47, 247, 0)'),
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 5,
            pointHoverBackgroundColor: '#7b2ff7'
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: { legend: { position: 'top' } },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true }
        }
      }
    });
  }

  // ---- Fraud Donut ----
  function renderFraudDonut(canvasId) {
    const ctx = getCtx(canvasId);
    if (!ctx) return;
    const fbc = DATA.fraudByCategory;

    const chart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: fbc.map(f => f.type),
        datasets: [{
          data: fbc.map(f => f.count),
          backgroundColor: fbc.map(f => f.color),
          borderWidth: 0,
          hoverOffset: 8
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { font: { size: 10 }, padding: 10 }
          }
        }
      }
    });
    if (canvasId === 'chart-fraud-donut') charts.fraudDonut = chart;
    else charts.fraudDonut2 = chart;
  }

  // ---- Fraud Trend ----
  function renderFraudTrend(canvasId) {
    const ctx = getCtx(canvasId);
    if (!ctx) return;
    const ft = DATA.fraudTrend;

    const chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: ft.labels,
        datasets: [
          { label: 'Identity Fraud', data: ft.identityFraud, borderColor: '#ff006e', borderWidth: 2, tension: 0.4, pointRadius: 0, pointHoverRadius: 4 },
          { label: 'Payment Fraud', data: ft.paymentFraud, borderColor: '#ff6b35', borderWidth: 2, tension: 0.4, pointRadius: 0, pointHoverRadius: 4 },
          { label: 'Account Takeover', data: ft.accountTakeover, borderColor: '#ffbe0b', borderWidth: 2, tension: 0.4, pointRadius: 0, pointHoverRadius: 4 },
          { label: 'Friendly Fraud', data: ft.friendlyFraud, borderColor: '#00d4ff', borderWidth: 2, tension: 0.4, pointRadius: 0, pointHoverRadius: 4 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: { legend: { position: 'top' } },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true }
        }
      }
    });
    if (canvasId === 'chart-fraud-trend') charts.fraudTrend = chart;
    else charts.fraudTrend2 = chart;
  }

  // ---- Fraud Heatmap ----
  function renderHeatmap(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const hm = DATA.fraudHeatmap;
    container.innerHTML = '';

    const emptyLabel = document.createElement('div');
    emptyLabel.className = 'heatmap-label';
    container.appendChild(emptyLabel);

    for (let h = 0; h < 24; h++) {
      const hdr = document.createElement('div');
      hdr.className = 'heatmap-header';
      hdr.textContent = h.toString().padStart(2, '0');
      container.appendChild(hdr);
    }

    hm.days.forEach((day) => {
      const label = document.createElement('div');
      label.className = 'heatmap-label';
      label.textContent = day;
      container.appendChild(label);

      for (let h = 0; h < 24; h++) {
        const cell = document.createElement('div');
        cell.className = 'heatmap-cell';
        const dp = hm.data.find(d => d.day === day && d.hour === h);
        const val = dp ? dp.value : 0;
        const maxVal = 20;
        const intensity = Math.min(val / maxVal, 1);
        const r = Math.round(255 * intensity);
        const g = Math.round(10 * (1 - intensity));
        const b = Math.round(110 * intensity);
        cell.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${0.15 + intensity * 0.7})`;
        cell.title = `${day} ${h}:00 — ${val} fraud cases`;
        container.appendChild(cell);
      }
    });
  }

  // ---- Risk Distribution ----
  function renderRiskDist(canvasId) {
    const ctx = getCtx(canvasId);
    if (!ctx) return;
    const rd = DATA.riskDistribution;

    const colors = rd.labels.map((_, i) => {
      if (i < 3) return '#00ff88';
      if (i < 5) return '#00d4ff';
      if (i < 7) return '#ffbe0b';
      if (i < 9) return '#ff6b35';
      return '#ff006e';
    });

    const chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: rd.labels,
        datasets: [{
          label: 'Transactions',
          data: rd.data,
          backgroundColor: colors.map(c => c + '33'),
          borderColor: colors,
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.8
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, title: { display: true, text: 'Risk Score Range', color: '#5a6380' } },
          y: { beginAtZero: true, title: { display: true, text: 'Transaction Count', color: '#5a6380' } }
        }
      }
    });
    if (canvasId === 'chart-risk-dist') charts.riskDist = chart;
    else charts.riskDist2 = chart;
  }

  // ---- Alert Feed ----
  function renderAlerts(containerId, alerts, maxItems = 10) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    alerts.slice(0, maxItems).forEach(a => {
      const item = document.createElement('div');
      item.className = 'alert-item';
      item.innerHTML = `
        <div class="alert-severity-dot ${a.severity}"></div>
        <div class="alert-info">
          <div class="alert-title">${a.rule}</div>
          <div class="alert-desc">
            <span class="badge badge-${a.severity}">${a.severity}</span>
            <span class="badge badge-${a.channel.toLowerCase()}">${a.channel}</span>
            ${a.merchant} · ${a.user} · ${a.city} · Risk: ${a.riskScore}
          </div>
        </div>
        <div class="alert-meta">
          <div class="alert-time">${a.time}</div>
          <div class="alert-amount">${DATA.formatIDR(a.amount)}</div>
        </div>
      `;
      container.appendChild(item);
    });

    const criticalCount = alerts.filter(a => a.severity === 'critical').length;
    document.querySelectorAll('#critical-count, #critical-count-2').forEach(el => {
      if (el) el.textContent = criticalCount + ' critical';
    });
    const badgeEl = document.getElementById('alert-count-badge');
    if (badgeEl) badgeEl.textContent = alerts.length;
  }

  // ---- Init Overview ----
  function initOverview() {
    renderKPIs();
    renderTxnVolume();
    renderFraudDonut('chart-fraud-donut');
    renderFraudTrend('chart-fraud-trend');
    renderHeatmap('fraud-heatmap');
    renderRiskDist('chart-risk-dist');
    renderAlerts('overview-alerts', DATA.alerts, 8);
    initOverviewMap();
  }

  // ---- Transaction Section ----
  function initTransactionSection() {
    const vol = DATA.transactionVolume;

    const ctxOn = getCtx('chart-online-vol');
    if (ctxOn) {
      charts.onlineVol = new Chart(ctxOn, {
        type: 'bar',
        data: {
          labels: vol.labels,
          datasets: [{
            label: 'Online Transactions',
            data: vol.online,
            backgroundColor: 'rgba(0, 212, 255, 0.3)',
            borderColor: '#00d4ff',
            borderWidth: 1,
            borderRadius: 4,
            barPercentage: 0.7
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { x: { grid: { display: false } }, y: { beginAtZero: true } }
        }
      });
    }

    const ctxOff = getCtx('chart-offline-vol');
    if (ctxOff) {
      charts.offlineVol = new Chart(ctxOff, {
        type: 'bar',
        data: {
          labels: vol.labels,
          datasets: [{
            label: 'Offline Transactions',
            data: vol.offline,
            backgroundColor: 'rgba(123, 47, 247, 0.3)',
            borderColor: '#7b2ff7',
            borderWidth: 1,
            borderRadius: 4,
            barPercentage: 0.7
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { x: { grid: { display: false } }, y: { beginAtZero: true } }
        }
      });
    }

    renderGeoTable('geo-table');
    renderChannelComparison('channel-comparison');
  }

  // ---- Geo Table ----
  function renderGeoTable(tableId) {
    const tbody = document.querySelector(`#${tableId} tbody`);
    if (!tbody) return;
    tbody.innerHTML = '';
    DATA.geoData.forEach(city => {
      const total = city.onlineTxns + city.offlineTxns;
      const fraudRate = ((city.fraudCases / total) * 100).toFixed(3);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${city.city}</strong></td>
        <td class="mono">${city.onlineTxns.toLocaleString()}</td>
        <td class="mono">${city.offlineTxns.toLocaleString()}</td>
        <td class="mono"><span style="color:${riskColor(city.avgRisk)}">${city.fraudCases}</span></td>
        <td>
          <span style="color:${riskColor(city.avgRisk)}">${city.avgRisk}</span>
          <div class="risk-bar ${riskClass(city.avgRisk)}">
            <div class="risk-bar-fill" style="width:${city.avgRisk}%"></div>
          </div>
        </td>
        <td>${city.topMerchant}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ---- Channel Comparison ----
  function renderChannelComparison(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const onMerchants = DATA.merchantRiskOnline;
    const offMerchants = DATA.merchantRiskOffline;

    const avgRiskOn = Math.round(onMerchants.reduce((s, m) => s + m.risk, 0) / onMerchants.length);
    const avgRiskOff = Math.round(offMerchants.reduce((s, m) => s + m.risk, 0) / offMerchants.length);
    const totalTxnOn = onMerchants.reduce((s, m) => s + m.totalTxns, 0);
    const totalTxnOff = offMerchants.reduce((s, m) => s + m.totalTxns, 0);
    const avgChargeOn = (onMerchants.reduce((s, m) => s + m.chargebackRate, 0) / onMerchants.length).toFixed(2);
    const avgChargeOff = (offMerchants.reduce((s, m) => s + m.chargebackRate, 0) / offMerchants.length).toFixed(2);
    const avgTicketOn = Math.round(onMerchants.reduce((s, m) => s + m.avgTicket, 0) / onMerchants.length);
    const avgTicketOff = Math.round(offMerchants.reduce((s, m) => s + m.avgTicket, 0) / offMerchants.length);

    container.innerHTML = `
      <div class="comparison-card">
        <h4><span class="badge badge-online">🌐 Online</span></h4>
        <div class="comparison-stat"><span class="stat-label">Avg Risk Score</span><span class="stat-value" style="color:${riskColor(avgRiskOn)}">${avgRiskOn}/100</span></div>
        <div class="comparison-stat"><span class="stat-label">Total Transactions</span><span class="stat-value">${totalTxnOn.toLocaleString()}</span></div>
        <div class="comparison-stat"><span class="stat-label">Avg Chargeback Rate</span><span class="stat-value">${avgChargeOn}%</span></div>
        <div class="comparison-stat"><span class="stat-label">Avg Ticket Size</span><span class="stat-value">${DATA.formatIDR(avgTicketOn)}</span></div>
        <div class="comparison-stat"><span class="stat-label">Active Merchants</span><span class="stat-value">${onMerchants.length}</span></div>
        <div class="comparison-stat"><span class="stat-label">Total Flagged</span><span class="stat-value text-magenta">${onMerchants.reduce((s, m) => s + m.flaggedTxns, 0)}</span></div>
      </div>
      <div class="comparison-card offline">
        <h4><span class="badge badge-offline">🏬 Offline</span></h4>
        <div class="comparison-stat"><span class="stat-label">Avg Risk Score</span><span class="stat-value" style="color:${riskColor(avgRiskOff)}">${avgRiskOff}/100</span></div>
        <div class="comparison-stat"><span class="stat-label">Total Transactions</span><span class="stat-value">${totalTxnOff.toLocaleString()}</span></div>
        <div class="comparison-stat"><span class="stat-label">Avg Chargeback Rate</span><span class="stat-value">${avgChargeOff}%</span></div>
        <div class="comparison-stat"><span class="stat-label">Avg Ticket Size</span><span class="stat-value">${DATA.formatIDR(avgTicketOff)}</span></div>
        <div class="comparison-stat"><span class="stat-label">Active Merchants</span><span class="stat-value">${offMerchants.length}</span></div>
        <div class="comparison-stat"><span class="stat-label">Total Flagged</span><span class="stat-value text-magenta">${offMerchants.reduce((s, m) => s + m.flaggedTxns, 0)}</span></div>
      </div>
    `;
  }

  // ---- Fraud Section ----
  function initFraudSection() {
    renderFraudTrend('chart-fraud-trend-2');
    renderFraudDonut('chart-fraud-donut-2');
    renderHeatmap('fraud-heatmap-2');
    renderVelocityAlerts();
    renderMCCFraud();
  }

  function renderVelocityAlerts() {
    const container = document.getElementById('velocity-alerts-container');
    if (!container) return;
    container.innerHTML = '';

    DATA.velocityAlerts.forEach(va => {
      const card = document.createElement('div');
      card.className = 'velocity-card';
      card.innerHTML = `
        <div class="velocity-header">
          <span class="velocity-user">👤 ${va.user}</span>
          <span class="badge badge-${va.riskScore >= 80 ? 'critical' : 'high'}">Risk: ${va.riskScore}</span>
        </div>
        <div class="velocity-detail">
          <span>⚡ ${va.txnCount} txns in ${va.timeWindow}</span>
          <span>💰 ${DATA.formatIDR(va.totalAmount)}</span>
          <span>📱 ${va.deviceId}</span>
          <span class="badge badge-${va.channel.toLowerCase()}">${va.channel}</span>
        </div>
        <div class="velocity-detail mt-1">
          <span>🏪 ${va.merchants.join(', ')}</span>
        </div>
      `;
      container.appendChild(card);
    });
  }

  function renderMCCFraud() {
    const ctx = getCtx('chart-mcc-fraud');
    if (!ctx) return;
    const mcc = DATA.mccAnalysis;

    charts.mccFraud = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: mcc.map(m => m.mcc),
        datasets: [
          {
            label: 'Avg Risk Score',
            data: mcc.map(m => m.avgRisk),
            backgroundColor: mcc.map(m => riskColor(m.avgRisk) + '44'),
            borderColor: mcc.map(m => riskColor(m.avgRisk)),
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'y'
          },
          {
            label: 'Fraud Count',
            data: mcc.map(m => m.fraudCount),
            type: 'line',
            borderColor: '#ff006e',
            backgroundColor: 'transparent',
            borderWidth: 2,
            tension: 0.4,
            pointRadius: 3,
            pointBackgroundColor: '#ff006e',
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: { legend: { position: 'top' } },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 45 } },
          y: { beginAtZero: true, position: 'left', title: { display: true, text: 'Avg Risk', color: '#5a6380' } },
          y1: { beginAtZero: true, position: 'right', grid: { display: false }, title: { display: true, text: 'Fraud Count', color: '#5a6380' } }
        }
      }
    });
  }

  // ---- Risk & Alerts Section ----
  function initRiskSection() {
    renderRiskDist('chart-risk-dist-2');
    renderAlerts('live-alerts', DATA.alerts, 15);
    renderFlaggedUsers();
    renderRuleEngine();
  }

  function renderFlaggedUsers() {
    const tbody = document.querySelector('#flagged-users-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    DATA.flaggedUsers.forEach(u => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${u.name}</strong><br><span class="text-muted" style="font-size:0.7rem">${u.city} · ${u.lastActivity}</span></td>
        <td>
          <span style="color:${riskColor(u.riskScore)};font-weight:700">${u.riskScore}</span>
          <div class="risk-bar ${riskClass(u.riskScore)}">
            <div class="risk-bar-fill" style="width:${u.riskScore}%"></div>
          </div>
        </td>
        <td class="mono">${u.flaggedTxns} / ${u.totalTxns}</td>
        <td class="mono">${DATA.formatIDR(u.totalAmount)}</td>
        <td><span class="badge badge-${u.channel.toLowerCase()}">${u.channel}</span></td>
        <td>${u.flags.map(f => `<span class="badge badge-high" style="margin:1px;font-size:0.6rem">${f}</span>`).join('')}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderRuleEngine() {
    const tbody = document.querySelector('#rule-engine-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    DATA.ruleEngine.forEach(r => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="max-width:220px;white-space:normal"><strong>${r.rule}</strong></td>
        <td class="mono">${r.triggered}</td>
        <td class="mono text-magenta">${r.blocked}</td>
        <td>
          <span style="color:${r.falsePositive > 25 ? '#ff6b35' : '#00ff88'}">${r.falsePositive}%</span>
        </td>
        <td>
          <span style="color:${riskColor(r.avgRiskScore)}">${r.avgRiskScore}</span>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ---- Merchant Section ----
  function initMerchantSection() {
    renderMerchantTable('online');
    renderMCCRisk();
    renderSuspiciousPatterns();
    renderChannelComparison('merchant-comparison');

    document.querySelectorAll('#merchant-tabs .channel-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#merchant-tabs .channel-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderMerchantTable(btn.dataset.merchantchannel);
      });
    });
  }

  function renderMerchantTable(channel) {
    const data = channel === 'online' ? DATA.merchantRiskOnline : DATA.merchantRiskOffline;
    const tbody = document.querySelector('#merchant-risk-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';

    data.forEach((m, i) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="mono">${i + 1}</td>
        <td><strong>${m.name}</strong></td>
        <td><span class="badge badge-${channel}">${m.mcc}</span></td>
        <td>
          <span style="color:${riskColor(m.risk)};font-weight:700">${m.risk}</span>
          <div class="risk-bar ${riskClass(m.risk)}">
            <div class="risk-bar-fill" style="width:${m.risk}%"></div>
          </div>
        </td>
        <td class="mono">${m.totalTxns.toLocaleString()}</td>
        <td class="mono">${DATA.formatCompact(m.totalVolume)}</td>
        <td class="mono" style="color:${m.chargebackRate > 0.5 ? '#ff6b35' : '#8892b0'}">${m.chargebackRate}%</td>
        <td class="mono" style="color:${m.refundRate > 3 ? '#ff6b35' : '#8892b0'}">${m.refundRate}%</td>
        <td class="mono text-magenta">${m.flaggedTxns}</td>
        <td>${m.city}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderMCCRisk() {
    const ctx = getCtx('chart-mcc-risk');
    if (!ctx) return;
    const mcc = DATA.mccAnalysis;

    charts.mccRisk = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: mcc.map(m => m.mcc),
        datasets: [{
          label: 'Avg Risk Score',
          data: mcc.map(m => m.avgRisk),
          backgroundColor: mcc.map(m => riskColor(m.avgRisk) + '44'),
          borderColor: mcc.map(m => riskColor(m.avgRisk)),
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, max: 60 },
          y: { grid: { display: false } }
        }
      }
    });
  }

  function renderSuspiciousPatterns() {
    const container = document.getElementById('suspicious-patterns');
    if (!container) return;
    container.innerHTML = '';

    DATA.suspiciousPatterns.forEach(p => {
      const iconMap = { critical: '🔴', high: '🟠', medium: '🟡' };
      const item = document.createElement('div');
      item.className = 'pattern-item';
      item.innerHTML = `
        <div class="pattern-icon ${p.severity}">${iconMap[p.severity] || '⚪'}</div>
        <div class="pattern-info">
          <div class="pattern-title">${p.pattern}</div>
          <div class="pattern-meta">
            <span>🏪 ${p.merchant}</span>
            <span class="badge badge-${p.channel.toLowerCase()}">${p.channel}</span>
            <span>🕐 ${p.detectedAt}</span>
            <span>📊 ${p.affectedTxns} txns</span>
          </div>
        </div>
      `;
      container.appendChild(item);
    });
  }

  // ---- Portfolio Section ----
  function initPortfolioSection() {
    renderDelinquency();
    renderVintage();
    initDelinquencyMap();
    renderGauge();
    renderRiskBand();
  }

  function renderDelinquency() {
    const ctx = getCtx('chart-delinquency');
    if (!ctx) return;
    const d = DATA.delinquency;

    charts.delinquency = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: d.labels,
        datasets: [{
          label: 'Portfolio %',
          data: d.data,
          backgroundColor: d.colors.map(c => c + '55'),
          borderColor: d.colors,
          borderWidth: 2,
          borderRadius: 8,
          barPercentage: 0.6
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.parsed.y.toFixed(1)}% of portfolio`
            }
          }
        },
        scales: {
          x: { grid: { display: false } },
          y: { beginAtZero: true, title: { display: true, text: '% of Portfolio', color: '#5a6380' } }
        }
      }
    });
  }

  function renderVintage() {
    const ctx = getCtx('chart-vintage');
    if (!ctx) return;
    const v = DATA.vintageAnalysis;

    const colors = ['#00d4ff', '#7b2ff7', '#ff006e', '#ffbe0b', '#00ff88'];

    charts.vintage = new Chart(ctx, {
      type: 'line',
      data: {
        labels: v.months,
        datasets: v.datasets.map((ds, i) => ({
          label: ds.cohort,
          data: ds.data,
          borderColor: colors[i],
          backgroundColor: 'transparent',
          borderWidth: 2,
          tension: 0.3,
          pointRadius: 2,
          pointHoverRadius: 5,
          pointBackgroundColor: colors[i]
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: { legend: { position: 'top' } },
        scales: {
          x: { grid: { display: false }, title: { display: true, text: 'Months Since Origination', color: '#5a6380' } },
          y: { beginAtZero: true, title: { display: true, text: 'Cumulative Default %', color: '#5a6380' } }
        }
      }
    });
  }

  function renderGauge() {
    const ctx = getCtx('chart-gauge');
    if (!ctx) return;
    const ce = DATA.collectionEfficiency;

    charts.gauge = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Collection Rate', 'Remaining'],
        datasets: [{
          data: [ce.current, 100 - ce.current],
          backgroundColor: [
            ce.current >= 90 ? '#00ff88' : ce.current >= 80 ? '#ffbe0b' : '#ff006e',
            'rgba(255,255,255,0.03)'
          ],
          borderWidth: 0,
          circumference: 270,
          rotation: 225
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        cutout: '78%',
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        }
      }
    });

    const valueEl = document.getElementById('gauge-value');
    if (valueEl) {
      valueEl.textContent = ce.current.toFixed(1) + '%';
      valueEl.style.color = ce.current >= 90 ? '#00ff88' : ce.current >= 80 ? '#ffbe0b' : '#ff006e';
    }
  }

  function renderRiskBand() {
    const ctx = getCtx('chart-risk-band');
    if (!ctx) return;

    const bands = ['Very Low', 'Low', 'Medium', 'High', 'Very High'];
    const values = [35, 28, 20, 12, 5];
    const colors = ['#00ff88', '#00d4ff', '#ffbe0b', '#ff6b35', '#ff006e'];

    charts.riskBand = new Chart(ctx, {
      type: 'polarArea',
      data: {
        labels: bands,
        datasets: [{
          data: values,
          backgroundColor: colors.map(c => c + '44'),
          borderColor: colors,
          borderWidth: 2
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { position: 'right', labels: { font: { size: 11 } } }
        },
        scales: {
          r: {
            grid: { color: 'rgba(100, 120, 255, 0.06)' },
            ticks: { display: false }
          }
        }
      }
    });
  }

  // ---- Geo Section ----
  function initGeoSection() {
    initGeoMap();
    renderGeoFraud();
    renderGeoRisk();
    renderGeoTable2();
  }

  function renderGeoFraud() {
    const ctx = getCtx('chart-geo-fraud');
    if (!ctx) return;
    const geo = DATA.geoData.slice(0, 12);

    charts.geoFraud = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: geo.map(g => g.city),
        datasets: [{
          label: 'Fraud Cases',
          data: geo.map(g => g.fraudCases),
          backgroundColor: geo.map(g => riskColor(g.avgRisk) + '44'),
          borderColor: geo.map(g => riskColor(g.avgRisk)),
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 45 } },
          y: { beginAtZero: true }
        }
      }
    });
  }

  function renderGeoRisk() {
    const ctx = getCtx('chart-geo-risk');
    if (!ctx) return;
    const geo = DATA.geoData.slice(0, 12);

    charts.geoRisk = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: geo.map(g => g.city),
        datasets: [{
          label: 'Avg Risk Score',
          data: geo.map(g => g.avgRisk),
          backgroundColor: geo.map(g => riskColor(g.avgRisk) + '44'),
          borderColor: geo.map(g => riskColor(g.avgRisk)),
          borderWidth: 1,
          borderRadius: 4,
          barPercentage: 0.7
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 45 } },
          y: { beginAtZero: true, max: 60 }
        }
      }
    });
  }

  function renderGeoTable2() {
    const tbody = document.querySelector('#geo-table-2 tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    DATA.geoData.forEach(city => {
      const total = city.onlineTxns + city.offlineTxns;
      const fraudRate = ((city.fraudCases / total) * 100).toFixed(3);
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${city.city}</strong></td>
        <td class="mono">${city.onlineTxns.toLocaleString()}</td>
        <td class="mono">${city.offlineTxns.toLocaleString()}</td>
        <td class="mono"><span style="color:${riskColor(city.avgRisk)}">${city.fraudCases}</span></td>
        <td class="mono">${fraudRate}%</td>
        <td>
          <span style="color:${riskColor(city.avgRisk)}">${city.avgRisk}</span>
          <div class="risk-bar ${riskClass(city.avgRisk)}">
            <div class="risk-bar-fill" style="width:${city.avgRisk}%"></div>
          </div>
        </td>
        <td>${city.topMerchant}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ================================================================
  // ---- LEAFLET MAP FUNCTIONS ----
  // ================================================================

  const TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
  const TILE_ATTR = '&copy; <a href="https://carto.com/">CARTO</a>';
  const INDONESIA_CENTER = [-2.5, 118];
  const INDONESIA_ZOOM = 5;

  const mapInstances = {};

  function createBaseMap(containerId, center, zoom) {
    const map = L.map(containerId, {
      center: center || INDONESIA_CENTER,
      zoom: zoom || INDONESIA_ZOOM,
      scrollWheelZoom: true,
      zoomControl: true,
      attributionControl: true
    });
    L.tileLayer(TILE_URL, { attribution: TILE_ATTR, subdomains: 'abcd', maxZoom: 18 }).addTo(map);
    return map;
  }

  function addLegend(map, title, items) {
    const legend = L.control({ position: 'bottomright' });
    legend.onAdd = function () {
      const div = L.DomUtil.create('div', 'map-legend');
      let html = `<h4>${title}</h4>`;
      items.forEach(item => {
        html += `<div class="map-legend-item"><span class="map-legend-dot" style="background:${item.color};box-shadow:0 0 6px ${item.color}"></span>${item.label}</div>`;
      });
      div.innerHTML = html;
      return div;
    };
    legend.addTo(map);
    return legend;
  }

  function fraudPopup(city) {
    const total = city.onlineTxns + city.offlineTxns;
    const fraudRate = ((city.fraudCases / total) * 100).toFixed(3);
    const rc = city.avgRisk >= 50 ? 'danger' : city.avgRisk >= 30 ? 'warning' : 'safe';
    return `
      <div class="map-popup-title">${city.city}</div>
      <div class="map-popup-row"><span class="map-popup-label">Fraud Cases</span><span class="map-popup-value danger">${city.fraudCases}</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Fraud Rate</span><span class="map-popup-value ${rc}">${fraudRate}%</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Avg Risk Score</span><span class="map-popup-value ${rc}">${city.avgRisk}/100</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Online Txns</span><span class="map-popup-value">${city.onlineTxns.toLocaleString()}</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Offline Txns</span><span class="map-popup-value">${city.offlineTxns.toLocaleString()}</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Top Merchant</span><span class="map-popup-value">${city.topMerchant}</span></div>
    `;
  }

  function delinquencyPopup(region) {
    const dc = region.delinquencyRate >= 8 ? 'danger' : region.delinquencyRate >= 5 ? 'warning' : 'safe';
    return `
      <div class="map-popup-title">${region.city}</div>
      <div style="font-size:0.68rem;color:#8892b0;margin-bottom:4px">${region.province}</div>
      <div class="map-popup-row"><span class="map-popup-label">Delinquency Rate</span><span class="map-popup-value ${dc}">${region.delinquencyRate}%</span></div>
      <div class="map-popup-row"><span class="map-popup-label">30+ DPD</span><span class="map-popup-value ${dc}">${region.dpdOver30}%</span></div>
      <div class="map-popup-row"><span class="map-popup-label">90+ DPD</span><span class="map-popup-value danger">${region.dpdOver90}%</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Exposure</span><span class="map-popup-value">${region.exposureIDR}B IDR</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Active Loans</span><span class="map-popup-value">${region.activeLoans.toLocaleString()}</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Default Rate</span><span class="map-popup-value ${region.defaultRate >= 3 ? 'danger' : 'warning'}">${region.defaultRate}%</span></div>
      <div class="map-popup-row"><span class="map-popup-label">Collection Rate</span><span class="map-popup-value ${region.collectionRate >= 90 ? 'safe' : 'warning'}">${region.collectionRate}%</span></div>
    `;
  }

  function delinquencyColor(rate) {
    if (rate >= 10) return '#ff006e';
    if (rate >= 7) return '#ff6b35';
    if (rate >= 4) return '#ffbe0b';
    return '#00ff88';
  }

  // ---- Overview Fraud Map ----
  function initOverviewMap() {
    const el = document.getElementById('overview-map');
    if (!el) return;

    const map = createBaseMap('overview-map');
    mapInstances.overview = map;

    const markersLayer = L.layerGroup().addTo(map);

    function renderMarkers(mode) {
      markersLayer.clearLayers();
      const geo = DATA.geoData;
      const maxVal = Math.max(...geo.map(g => mode === 'fraud' ? g.fraudCases : g.avgRisk));

      geo.forEach(city => {
        const val = mode === 'fraud' ? city.fraudCases : city.avgRisk;
        const normalized = val / maxVal;
        const radius = 8 + normalized * 28;
        const color = riskColor(city.avgRisk);

        L.circleMarker(city.coords, {
          radius,
          fillColor: color,
          fillOpacity: 0.35 + normalized * 0.35,
          color: color,
          weight: 1.5,
          opacity: 0.7
        })
          .bindPopup(fraudPopup(city), { maxWidth: 260 })
          .addTo(markersLayer);

        if (val > maxVal * 0.6) {
          L.circleMarker(city.coords, {
            radius: 3, fillColor: '#fff', fillOpacity: 0.8, color: '#fff', weight: 0
          }).addTo(markersLayer);
        }
      });
    }

    renderMarkers('fraud');

    addLegend(map, 'Fraud Intensity', [
      { color: '#ff006e', label: 'Critical (80+)' },
      { color: '#ff6b35', label: 'High (60-79)' },
      { color: '#ffbe0b', label: 'Medium (35-59)' },
      { color: '#00ff88', label: 'Low (<35)' }
    ]);

    document.querySelectorAll('[data-mapview]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-mapview]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderMarkers(btn.dataset.mapview);
      });
    });

    setTimeout(() => map.invalidateSize(), 200);
  }

  // ---- Delinquency Map (Portfolio) ----
  function initDelinquencyMap() {
    const el = document.getElementById('delinquency-map');
    if (!el) return;

    const map = createBaseMap('delinquency-map');
    mapInstances.delinquency = map;

    const markersLayer = L.layerGroup().addTo(map);

    function renderMarkers(mode) {
      markersLayer.clearLayers();
      const regions = DATA.delinquencyGeo;
      const maxVal = Math.max(...regions.map(r => mode === 'delinquency' ? r.delinquencyRate : r.exposureIDR));

      regions.forEach(region => {
        const val = mode === 'delinquency' ? region.delinquencyRate : region.exposureIDR;
        const normalized = val / maxVal;
        const radius = 8 + normalized * 30;
        const color = mode === 'delinquency'
          ? delinquencyColor(region.delinquencyRate)
          : (region.exposureIDR >= 120 ? '#ff006e' : region.exposureIDR >= 60 ? '#ffbe0b' : '#00d4ff');

        L.circleMarker(region.coords, {
          radius,
          fillColor: color,
          fillOpacity: 0.3 + normalized * 0.4,
          color: color,
          weight: 1.5,
          opacity: 0.7
        })
          .bindPopup(delinquencyPopup(region), { maxWidth: 260 })
          .addTo(markersLayer);

        if (normalized > 0.5) {
          L.circleMarker(region.coords, {
            radius: 3, fillColor: '#fff', fillOpacity: 0.7, color: '#fff', weight: 0
          }).addTo(markersLayer);
        }
      });
    }

    renderMarkers('delinquency');

    addLegend(map, 'Delinquency Rate', [
      { color: '#ff006e', label: '≥10% (Critical)' },
      { color: '#ff6b35', label: '7-9% (High)' },
      { color: '#ffbe0b', label: '4-6% (Medium)' },
      { color: '#00ff88', label: '<4% (Low)' }
    ]);

    document.querySelectorAll('[data-delinqview]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-delinqview]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderMarkers(btn.dataset.delinqview);
      });
    });

    setTimeout(() => map.invalidateSize(), 200);
  }

  // ---- Geo Intelligence Map ----
  function initGeoMap() {
    const el = document.getElementById('geo-map');
    if (!el) return;

    const map = createBaseMap('geo-map', INDONESIA_CENTER, 5);
    mapInstances.geo = map;

    const markersLayer = L.layerGroup().addTo(map);
    let currentLegend = null;

    function renderMarkers(mode) {
      markersLayer.clearLayers();
      if (currentLegend) map.removeControl(currentLegend);

      const geo = DATA.geoData;

      if (mode === 'fraud') {
        const maxVal = Math.max(...geo.map(g => g.fraudCases));
        geo.forEach(city => {
          const normalized = city.fraudCases / maxVal;
          const radius = 8 + normalized * 30;
          const color = riskColor(city.avgRisk);
          L.circleMarker(city.coords, {
            radius, fillColor: color, fillOpacity: 0.35 + normalized * 0.35,
            color, weight: 1.5, opacity: 0.7
          }).bindPopup(fraudPopup(city), { maxWidth: 260 }).addTo(markersLayer);
          if (normalized > 0.6) {
            L.circleMarker(city.coords, { radius: 3, fillColor: '#fff', fillOpacity: 0.8, color: '#fff', weight: 0 }).addTo(markersLayer);
          }
        });
        currentLegend = addLegend(map, '🔴 Fraud Cases', [
          { color: '#ff006e', label: 'Critical' },
          { color: '#ff6b35', label: 'High' },
          { color: '#ffbe0b', label: 'Medium' },
          { color: '#00ff88', label: 'Low' }
        ]);
      } else if (mode === 'risk') {
        const maxVal = Math.max(...geo.map(g => g.avgRisk));
        geo.forEach(city => {
          const normalized = city.avgRisk / maxVal;
          const radius = 10 + normalized * 25;
          const color = riskColor(city.avgRisk);
          L.circleMarker(city.coords, {
            radius, fillColor: color, fillOpacity: 0.3 + normalized * 0.4,
            color, weight: 2, opacity: 0.8
          }).bindPopup(fraudPopup(city), { maxWidth: 260 }).addTo(markersLayer);
        });
        currentLegend = addLegend(map, '🟡 Risk Score', [
          { color: '#ff006e', label: '80-100' },
          { color: '#ff6b35', label: '60-79' },
          { color: '#ffbe0b', label: '35-59' },
          { color: '#00ff88', label: '0-34' }
        ]);
      } else if (mode === 'volume') {
        const maxVal = Math.max(...geo.map(g => g.onlineTxns + g.offlineTxns));
        geo.forEach(city => {
          const total = city.onlineTxns + city.offlineTxns;
          const normalized = total / maxVal;
          const radius = 8 + normalized * 30;
          L.circleMarker(city.coords, {
            radius, fillColor: '#00d4ff', fillOpacity: 0.2 + normalized * 0.4,
            color: '#00d4ff', weight: 1.5, opacity: 0.6
          }).bindPopup(fraudPopup(city), { maxWidth: 260 }).addTo(markersLayer);
        });
        currentLegend = addLegend(map, '🔵 Transaction Volume', [
          { color: 'rgba(0,212,255,0.9)', label: 'High Volume' },
          { color: 'rgba(0,212,255,0.5)', label: 'Medium Volume' },
          { color: 'rgba(0,212,255,0.25)', label: 'Low Volume' }
        ]);
      }
    }

    renderMarkers('fraud');

    document.querySelectorAll('#geo-map-tabs .channel-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#geo-map-tabs .channel-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderMarkers(btn.dataset.geomapview);
      });
    });

    setTimeout(() => map.invalidateSize(), 200);
  }

  // ---- Real-time Alert Simulation ----
  function simulateNewAlert() {
    const newAlert = DATA.generateAlert();
    DATA.alerts.unshift(newAlert);
    if (DATA.alerts.length > 50) DATA.alerts.pop();

    renderAlerts('overview-alerts', DATA.alerts, 8);
    if (document.getElementById('section-risk').classList.contains('active')) {
      renderAlerts('live-alerts', DATA.alerts, 15);
    }
  }

  // New alert every 8–15 seconds
  setInterval(simulateNewAlert, (8 + Math.random() * 7) * 1000);

  // ---- Init ----
  initOverview();

})();
