/* ==========================================================================
   Ukraine Conflict & Strike Monitor — Interactive Charting & State Logic
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.DASHBOARD_DATA;
  if (!DATA) {
    console.error('DASHBOARD_DATA not found. Ensure data/dashboard-data.js is loaded.');
    return;
  }

  // Formatting utilities
  const fmtInt = (n) => (n == null || isNaN(n)) ? '0' : Math.round(n).toLocaleString('en-US');
  const fmtDec = (n) => (n == null || isNaN(n)) ? '0.0' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  // Global Chart instances
  let unChart = null;
  let bucketChart = null;
  let dailyChart = null;
  let oblastTrendChart = null;
  let oblastTop15Chart = null;

  // Application state
  const state = {
    activeTab: 'tab-national',
    unRange: 'all',
    unMode: 'stacked',
    bucketSubtype: 'all',
    dailySmooth: 'raw',
    dailyMonth: 'all',
    selectedOblastKey: DATA.oblasts[0] ? DATA.oblasts[0].key : 'zaporizhzhia',
    oblastColorMetric: 'events',
    tableSortKey: 'events',
    tableSortAsc: false
  };

  // Shared Chart.js defaults
  Chart.defaults.font.family = "'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
  Chart.defaults.color = '#475569';
  Chart.defaults.plugins.tooltip.backgroundColor = '#0f172a';
  Chart.defaults.plugins.tooltip.padding = 12;
  Chart.defaults.plugins.tooltip.cornerRadius = 8;

  // ========================================================================
  // TAB NAVIGATION
  // ========================================================================
  function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');

    tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-tab');
        state.activeTab = targetId;

        tabButtons.forEach((b) => {
          const isMatch = b === btn;
          b.classList.toggle('active', isMatch);
          b.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });

        tabPanels.forEach((panel) => {
          panel.classList.toggle('active', panel.id === targetId);
        });

        // Trigger resize/render for Oblast charts when switching to Tab Two
        if (targetId === 'tab-oblast') {
          renderOblastTab();
        }
      });
    });
  }

  // ========================================================================
  // BOX ONE: UN CIVILIAN CASUALTIES CHART
  // ========================================================================
  function renderUnChart() {
    let rows = DATA.unCasualties;
    if (state.unRange === '2025-2026') {
      rows = rows.filter((r) => r.year >= 2025);
    } else if (state.unRange === '2026') {
      rows = rows.filter((r) => r.year === 2026);
    }

    const labels = rows.map((r) => r.label);
    const killed = rows.map((r) => r.killed);
    const injured = rows.map((r) => r.injured);

    const sumKilled = killed.reduce((a, b) => a + b, 0);
    const sumInjured = injured.reduce((a, b) => a + b, 0);
    document.getElementById('un-sum-killed').textContent = fmtInt(sumKilled);
    document.getElementById('un-sum-injured').textContent = fmtInt(sumInjured);
    document.getElementById('un-sum-total').textContent = fmtInt(sumKilled + sumInjured);

    const isStacked = state.unMode === 'stacked';
    const ctx = document.getElementById('chart-un-casualties').getContext('2d');

    if (unChart) unChart.destroy();

    unChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Civilians Killed',
            data: killed,
            backgroundColor: '#dc2626',
            borderRadius: isStacked ? 0 : 3,
            stack: isStacked ? 'casualties' : undefined
          },
          {
            label: 'Civilians Injured',
            data: injured,
            backgroundColor: '#f59e0b',
            borderRadius: isStacked ? { topLeft: 3, topRight: 3 } : 3,
            stack: isStacked ? 'casualties' : undefined
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            callbacks: {
              footer: (items) => {
                const total = items.reduce((acc, item) => acc + item.parsed.y, 0);
                return 'Total Casualties: ' + fmtInt(total);
              }
            }
          }
        },
        scales: {
          x: {
            stacked: isStacked,
            grid: { display: false },
            ticks: { maxRotation: 45, autoSkip: true, maxTicksLimit: 24 }
          },
          y: {
            stacked: isStacked,
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#e2e8f0' },
            title: { display: true, text: 'Verified Civilian Casualties' }
          }
        }
      }
    });
  }

  // ========================================================================
  // BOX TWO: ACLED 4-WEEK BUCKETS CHART
  // ========================================================================
  function renderFourWeekChart() {
    const bucketLabels = DATA.buckets.map((b) => b.shortLabel);
    const fullBucketTitles = DATA.buckets.map((b) => b.label);

    const bucketEvents = DATA.buckets.map((b) => {
      const wks = DATA.weeklyAcled.filter((w) => w.bucket === b.id);
      return wks.reduce((acc, w) => {
        if (state.bucketSubtype === 'Air/drone strike') return acc + w.airDrone;
        if (state.bucketSubtype === 'Shelling/artillery/missile attack') return acc + w.shelling;
        return acc + w.events;
      }, 0);
    });

    const bucketFatalities = DATA.buckets.map((b) => {
      const wks = DATA.weeklyAcled.filter((w) => w.bucket === b.id);
      return wks.reduce((acc, w) => acc + w.fatalities, 0);
    });

    // Update peak badges
    let maxEvIdx = 0;
    let maxFatIdx = 0;
    bucketEvents.forEach((v, idx) => { if (v > bucketEvents[maxEvIdx]) maxEvIdx = idx; });
    bucketFatalities.forEach((v, idx) => { if (v > bucketFatalities[maxFatIdx]) maxFatIdx = idx; });

    document.getElementById('peak-4wk-strikes').textContent =
      `${fmtInt(bucketEvents[maxEvIdx])} (${DATA.buckets[maxEvIdx].label})`;
    document.getElementById('peak-4wk-fatalities').textContent =
      `${fmtInt(bucketFatalities[maxFatIdx])} (${DATA.buckets[maxFatIdx].label})`;

    const ctx = document.getElementById('chart-acled-4week').getContext('2d');
    if (bucketChart) bucketChart.destroy();

    bucketChart = new Chart(ctx, {
      data: {
        labels: bucketLabels,
        datasets: [
          {
            type: 'bar',
            label: state.bucketSubtype === 'all' ? 'ACLED Strikes / Events (4-Wk)' : `${state.bucketSubtype} (4-Wk)`,
            data: bucketEvents,
            backgroundColor: 'rgba(29, 78, 216, 0.85)',
            hoverBackgroundColor: '#1d4ed8',
            borderRadius: 5,
            yAxisID: 'y',
            order: 2
          },
          {
            type: 'line',
            label: 'ACLED Reported Fatalities (4-Wk)',
            data: bucketFatalities,
            borderColor: '#dc2626',
            backgroundColor: '#dc2626',
            borderWidth: 2.5,
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.25,
            yAxisID: 'y1',
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            callbacks: {
              title: (items) => fullBucketTitles[items[0].dataIndex]
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            title: { display: true, text: 'Four-Week Periods (2026 YTD)' }
          },
          y: {
            type: 'linear',
            position: 'left',
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#e2e8f0' },
            title: { display: true, text: 'ACLED Strikes / Events', color: '#1d4ed8' }
          },
          y1: {
            type: 'linear',
            position: 'right',
            beginAtZero: true,
            border: { display: false },
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Reported Fatalities', color: '#dc2626' }
          }
        }
      }
    });
  }

  // ========================================================================
  // BOX THREE: DAILY STRIKES & FATALITIES CHART
  // ========================================================================
  function movingAverage(arr, windowSize) {
    return arr.map((_, idx) => {
      if (arr[idx] == null) return null;
      const start = Math.max(0, idx - windowSize + 1);
      const slice = arr.slice(start, idx + 1).filter((v) => v != null);
      if (slice.length === 0) return null;
      return +(slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(2);
    });
  }

  function renderDailyChart() {
    let rows = DATA.dailySeries;
    if (state.dailyMonth !== 'all') {
      rows = rows.filter((r) => r.date.startsWith(state.dailyMonth));
    }

    const labels = rows.map((r) => r.label);
    let uavData = rows.map((r) => r.uav);
    let missileData = rows.map((r) => r.ballistic + r.cruise + r.guidedAir + r.missile);
    let fatData = rows.map((r) => r.dailyEstFatalities);

    if (state.dailySmooth === '7d') {
      uavData = movingAverage(uavData, 7);
      missileData = movingAverage(missileData, 7);
      fatData = movingAverage(fatData, 7);
    }

    const ctx = document.getElementById('chart-acled-daily').getContext('2d');
    if (dailyChart) dailyChart.destroy();

    dailyChart = new Chart(ctx, {
      data: {
        labels,
        datasets: [
          {
            type: 'bar',
            label: state.dailySmooth === '7d' ? 'Strike UAVs (7d Avg)' : 'Daily Strike UAVs',
            data: uavData,
            backgroundColor: 'rgba(29, 78, 216, 0.8)',
            stack: 'strikes',
            yAxisID: 'y',
            order: 3
          },
          {
            type: 'bar',
            label: state.dailySmooth === '7d' ? 'Missiles (7d Avg)' : 'Daily Missiles (Ballistic/Cruise/Air)',
            data: missileData,
            backgroundColor: '#7c3aed',
            stack: 'strikes',
            yAxisID: 'y',
            order: 2
          },
          {
            type: 'line',
            label: state.dailySmooth === '7d' ? 'ACLED Daily Fatality Rate (7d Avg)' : 'ACLED Daily Fatality Rate (Weekly/7)',
            data: fatData,
            borderColor: '#dc2626',
            backgroundColor: 'rgba(220, 38, 38, 0.12)',
            borderWidth: 2,
            pointRadius: state.dailyMonth === 'all' ? 0 : 3,
            pointHoverRadius: 5,
            tension: 0.2,
            yAxisID: 'y1',
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8 } },
          tooltip: {
            callbacks: {
              afterBody: (items) => {
                const row = rows[items[0].dataIndex];
                if (!row || row.weeklyAcledEvents == null) return ['ACLED weekly data: Pending post-Nov 28 release'];
                return [
                  `ACLED Week (${row.acledWeek}): ${fmtInt(row.weeklyAcledEvents)} events, ${fmtInt(row.weeklyAcledFatalities)} fatalities`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            stacked: true,
            grid: { display: false },
            ticks: { maxRotation: 45, autoSkip: true, maxTicksLimit: 24 }
          },
          y: {
            stacked: true,
            position: 'left',
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#e2e8f0' },
            title: { display: true, text: 'Daily Long-Range Strikes', color: '#1d4ed8' }
          },
          y1: {
            position: 'right',
            beginAtZero: true,
            border: { display: false },
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'ACLED Fatalities / Day', color: '#dc2626' }
          }
        }
      }
    });
  }

  // ========================================================================
  // TAB TWO: OBLAST ANALYSIS
  // ========================================================================
  function populateOblastDropdown() {
    const sel = document.getElementById('oblast-selector');
    sel.innerHTML = '';
    DATA.oblasts.forEach((ob) => {
      const opt = document.createElement('option');
      opt.value = ob.key;
      opt.textContent = `${ob.name} (${ob.ukName}) — ${fmtInt(ob.events)} strikes`;
      sel.appendChild(opt);
    });
    sel.value = state.selectedOblastKey;
    sel.addEventListener('change', (e) => {
      state.selectedOblastKey = e.target.value;
      renderOblastTab();
    });
  }

  function updateSelectedOblastDetails() {
    const ob = DATA.oblasts.find((o) => o.key === state.selectedOblastKey) || DATA.oblasts[0];
    if (!ob) return;

    const totalNatEvents = DATA.oblasts.reduce((acc, o) => acc + o.events, 0);
    const totalNatFat = DATA.oblasts.reduce((acc, o) => acc + o.fatalities, 0);

    document.getElementById('selected-oblast-title').textContent = `Oblast Focus: ${ob.name} (${ob.ukName})`;
    document.getElementById('ob-kpi-events').textContent = fmtInt(ob.events);
    document.getElementById('ob-kpi-share').textContent = `${((ob.events / totalNatEvents) * 100).toFixed(1)}% of national ACLED events`;

    document.getElementById('ob-kpi-fatalities').textContent = fmtInt(ob.fatalities);
    document.getElementById('ob-kpi-fat-share').textContent = `${((ob.fatalities / totalNatFat) * 100).toFixed(1)}% of national ACLED fatalities`;

    document.getElementById('ob-kpi-alerts').textContent = `${fmtDec(ob.totalAlertHours)} hrs`;
    document.getElementById('ob-kpi-alert-avg').textContent = `Avg ${fmtDec(ob.avgDailyAlertMins)} mins/day across ${ob.daysWithAlerts} alert days`;

    const dominant = ob.airDrone >= ob.shelling ? 'Air / Drone Strike' : 'Shelling / Artillery / Missile';
    document.getElementById('ob-kpi-modality').textContent = ob.events === 0 ? 'No ACLED Events' : dominant;
    document.getElementById('ob-kpi-modality-detail').textContent =
      `${fmtInt(ob.airDrone)} air/drone vs ${fmtInt(ob.shelling)} shelling/missile`;

    document.getElementById('oblast-trend-heading').textContent = `4-Week Strike & Fatality Trajectory: ${ob.name}`;
    document.getElementById('oblast-weapon-summary').textContent =
      `2026 Breakdown: ${fmtInt(ob.airDrone)} Air/Drone • ${fmtInt(ob.shelling)} Shelling/Missile • ${fmtInt(ob.landmine)} Landmine/IED • ${ob.hromadas} Hromadas`;

    // Render Oblast 4-week chart
    const ctx = document.getElementById('chart-oblast-trend').getContext('2d');
    if (oblastTrendChart) oblastTrendChart.destroy();

    oblastTrendChart = new Chart(ctx, {
      data: {
        labels: DATA.buckets.map((b) => b.shortLabel),
        datasets: [
          {
            type: 'bar',
            label: 'Strikes / Events',
            data: ob.bucketEvents,
            backgroundColor: 'rgba(29, 78, 216, 0.85)',
            borderRadius: 4,
            yAxisID: 'y'
          },
          {
            type: 'line',
            label: 'Fatalities',
            data: ob.bucketFatalities,
            borderColor: '#dc2626',
            backgroundColor: '#dc2626',
            borderWidth: 2,
            pointRadius: 3.5,
            tension: 0.25,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8 } }
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            position: 'left',
            border: { display: false },
            grid: { color: '#e2e8f0' },
            title: { display: true, text: 'Events' }
          },
          y1: {
            beginAtZero: true,
            position: 'right',
            border: { display: false },
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Fatalities' }
          }
        }
      }
    });
  }

  function renderOblastTiles() {
    const grid = document.getElementById('oblast-tile-grid');
    grid.innerHTML = '';

    const metric = state.oblastColorMetric;
    const maxVal = Math.max(
      1,
      ...DATA.oblasts.map((o) => (metric === 'events' ? o.events : metric === 'fatalities' ? o.fatalities : o.totalAlertHours))
    );

    DATA.oblasts.forEach((ob) => {
      const val = metric === 'events' ? ob.events : metric === 'fatalities' ? ob.fatalities : ob.totalAlertHours;
      const ratio = Math.min(1, Math.sqrt(val / maxVal));

      let bgTint = '#ffffff';
      if (val > 0) {
        if (metric === 'events') {
          bgTint = `rgba(29, 78, 216, ${(0.05 + ratio * 0.22).toFixed(2)})`;
        } else if (metric === 'fatalities') {
          bgTint = `rgba(220, 38, 38, ${(0.05 + ratio * 0.24).toFixed(2)})`;
        } else {
          bgTint = `rgba(217, 119, 6, ${(0.05 + ratio * 0.24).toFixed(2)})`;
        }
      }

      const tile = document.createElement('div');
      tile.className = 'oblast-tile' + (ob.key === state.selectedOblastKey ? ' selected' : '');
      tile.style.backgroundColor = bgTint;

      const statText =
        metric === 'events'
          ? `${fmtInt(ob.events)} strikes`
          : metric === 'fatalities'
          ? `${fmtInt(ob.fatalities)} fatalities`
          : `${fmtDec(ob.totalAlertHours)} alert hrs`;

      const subText =
        metric === 'alerts'
          ? `${fmtInt(ob.events)} strikes`
          : `${fmtInt(ob.fatalities)} fatalities`;

      tile.innerHTML = `
        <span class="body-sub-text-1" style="color:#0f172a; font-weight:600;">${ob.name}</span>
        <span class="tile-stat">${statText}</span>
        <span class="body-sub-text-2">${subText}</span>
      `;

      tile.addEventListener('click', () => {
        state.selectedOblastKey = ob.key;
        document.getElementById('oblast-selector').value = ob.key;
        renderOblastTab();
      });

      grid.appendChild(tile);
    });
  }

  function renderOblastTop15Chart() {
    const top15 = [...DATA.oblasts].sort((a, b) => b.events - a.events).slice(0, 15);
    const ctx = document.getElementById('chart-oblast-top15').getContext('2d');
    if (oblastTop15Chart) oblastTop15Chart.destroy();

    oblastTop15Chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: top15.map((o) => o.name),
        datasets: [
          {
            label: 'ACLED Strikes / Events (2026)',
            data: top15.map((o) => o.events),
            backgroundColor: '#1d4ed8',
            borderRadius: 4
          },
          {
            label: 'ACLED Reported Fatalities (2026)',
            data: top15.map((o) => o.fatalities),
            backgroundColor: '#dc2626',
            borderRadius: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { position: 'top', align: 'end', labels: { usePointStyle: true, boxWidth: 8 } }
        },
        scales: {
          x: { grid: { display: false } },
          y: {
            beginAtZero: true,
            border: { display: false },
            grid: { color: '#e2e8f0' }
          }
        }
      }
    });
  }

  function renderOblastTable() {
    const tbody = document.getElementById('oblast-table-body');
    tbody.innerHTML = '';

    const sorted = [...DATA.oblasts].sort((a, b) => {
      const k = state.tableSortKey;
      const valA = a[k];
      const valB = b[k];
      if (typeof valA === 'string') {
        return state.tableSortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return state.tableSortAsc ? valA - valB : valB - valA;
    });

    sorted.forEach((ob) => {
      const tr = document.createElement('tr');
      if (ob.key === state.selectedOblastKey) tr.className = 'selected-row';

      tr.innerHTML = `
        <td class="body-text-2"><strong>${ob.name}</strong> <span class="body-sub-text-2">(${ob.ukName})</span></td>
        <td class="body-text-2 num-col">${fmtInt(ob.events)}</td>
        <td class="body-text-2 num-col" style="color:#dc2626; font-weight:600;">${fmtInt(ob.fatalities)}</td>
        <td class="body-text-2 num-col">${fmtInt(ob.airDrone)}</td>
        <td class="body-text-2 num-col">${fmtInt(ob.shelling)}</td>
        <td class="body-text-2 num-col">${fmtDec(ob.totalAlertHours)}</td>
        <td class="body-text-2 num-col">${fmtInt(ob.daysWithAlerts)}</td>
      `;

      tr.style.cursor = 'pointer';
      tr.addEventListener('click', () => {
        state.selectedOblastKey = ob.key;
        document.getElementById('oblast-selector').value = ob.key;
        renderOblastTab();
      });

      tbody.appendChild(tr);
    });
  }

  function renderOblastTab() {
    renderOblastTiles();
    updateSelectedOblastDetails();
    renderOblastTop15Chart();
    renderOblastTable();
  }

  // ========================================================================
  // FILTER EVENT LISTENERS
  // ========================================================================
  function bindFilterControls() {
    // Box 1: UN Range
    document.querySelectorAll('#un-range-filter .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#un-range-filter .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.unRange = btn.getAttribute('data-range');
        renderUnChart();
      });
    });

    // Box 1: UN Mode
    document.querySelectorAll('#un-mode-filter .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#un-mode-filter .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.unMode = btn.getAttribute('data-mode');
        renderUnChart();
      });
    });

    // Box 2: 4-week subtype
    document.querySelectorAll('#bucket-subtype-filter .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#bucket-subtype-filter .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.bucketSubtype = btn.getAttribute('data-subtype');
        renderFourWeekChart();
      });
    });

    // Box 3: Daily smoothing
    document.querySelectorAll('#daily-smoothing-filter .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#daily-smoothing-filter .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.dailySmooth = btn.getAttribute('data-smooth');
        renderDailyChart();
      });
    });

    // Box 3: Daily month selector
    document.getElementById('daily-month-filter').addEventListener('change', (e) => {
      state.dailyMonth = e.target.value;
      renderDailyChart();
    });

    // Tab 2: Oblast tile color metric
    document.querySelectorAll('#oblast-metric-toggle .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#oblast-metric-toggle .pill-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.oblastColorMetric = btn.getAttribute('data-metric');
        renderOblastTiles();
      });
    });

    // Tab 2: Table column sorting
    document.querySelectorAll('#oblast-data-table th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.getAttribute('data-sort');
        if (state.tableSortKey === key) {
          state.tableSortAsc = !state.tableSortAsc;
        } else {
          state.tableSortKey = key;
          state.tableSortAsc = key === 'name';
        }
        renderOblastTable();
      });
    });
  }

  // ========================================================================
  // BOOTSTRAP
  // ========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    bindFilterControls();
    populateOblastDropdown();

    // Render Tab One charts immediately
    renderUnChart();
    renderFourWeekChart();
    renderDailyChart();
  });
})();
