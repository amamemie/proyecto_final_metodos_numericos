/**
 * charts.js — Helpers reutilizables de Chart.js
 * Simulación Numérica de Crisis
 * Funciones para crear y actualizar gráficos con tema oscuro consistente.
 */

/* ── Configuración global de Chart.js ─────────────────────── */
Chart.defaults.color = '#94a3b8';
Chart.defaults.borderColor = 'rgba(255,255,255,0.06)';
Chart.defaults.font.family = "'JetBrains Mono', monospace";
Chart.defaults.font.size = 11;
Chart.defaults.plugins.legend.labels.boxWidth = 12;
Chart.defaults.plugins.legend.labels.padding = 16;
Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(10,12,20,0.95)';
Chart.defaults.plugins.tooltip.borderColor = 'rgba(0,212,255,0.3)';
Chart.defaults.plugins.tooltip.borderWidth = 1;
Chart.defaults.plugins.tooltip.titleColor = '#00d4ff';
Chart.defaults.plugins.tooltip.bodyColor = '#e2e8f0';
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.cornerRadius = 8;

const DARK_GRID = {
  color: 'rgba(255,255,255,0.05)',
  drawBorder: false,
};

const DARK_TICKS = {
  color: '#475569',
};

/* ── Mapa de instancias de gráficos ───────────────────────── */
const _charts = {};

/**
 * Destruye un gráfico existente si ya existe, para recrearlo.
 * @param {string} canvasId
 */
function destroyChart(canvasId) {
  if (_charts[canvasId]) {
    _charts[canvasId].destroy();
    delete _charts[canvasId];
  }
}

/* ── Gráfico de líneas ────────────────────────────────────── */

/**
 * Crea un gráfico de líneas con múltiples series.
 * @param {string}   canvasId - Id del elemento canvas
 * @param {string[]} labels   - Etiquetas del eje X
 * @param {Array}    datasets - Array de {label, data, color, dash, fill, yVal}
 * @param {Object}   opts     - Opciones extras
 */
function createLineChart(canvasId, labels, datasets, opts = {}) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId)?.getContext('2d');
  if (!ctx) return null;

  const ds = datasets.map(d => ({
    label: d.label,
    data: d.data,
    borderColor: d.color || '#00d4ff',
    backgroundColor: d.fill ? (d.fillColor || 'rgba(0,212,255,0.08)') : 'transparent',
    borderWidth: d.width || 2,
    borderDash: d.dash || [],
    pointRadius: d.points !== false ? 3 : 0,
    pointHoverRadius: 6,
    tension: d.tension ?? 0.4,
    fill: d.fill || false,
    yAxisID: d.yAxisID || 'y',
  }));

  // Líneas horizontales adicionales (e.g. nivel crítico)
  const annotations = {};
  if (opts.hLines) {
    opts.hLines.forEach((hl, idx) => {
      annotations[`hline${idx}`] = {
        type: 'line',
        yMin: hl.value, yMax: hl.value,
        borderColor: hl.color || '#ef4444',
        borderWidth: 1.5,
        borderDash: [6, 3],
        label: {
          display: true,
          content: hl.label || '',
          color: hl.color || '#ef4444',
          backgroundColor: 'rgba(10,12,20,0.9)',
          font: { size: 10 },
        }
      };
    });
  }

  _charts[canvasId] = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: ds },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 600, easing: 'easeOutQuart' },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top' },
        annotation: Object.keys(annotations).length ? { annotations } : undefined,
        tooltip: {
          callbacks: {
            label: ctx => `${ctx.dataset.label}: ${typeof ctx.raw === 'number' ? ctx.raw.toFixed(4) : ctx.raw}`,
          }
        }
      },
      scales: {
        x: { grid: DARK_GRID, ticks: { ...DARK_TICKS, maxTicksLimit: 12 }, title: { display: !!opts.xLabel, text: opts.xLabel || '', color: '#64748b' } },
        y: { grid: DARK_GRID, ticks: DARK_TICKS, title: { display: !!opts.yLabel, text: opts.yLabel || '', color: '#64748b' }, ...(opts.yScale || {}) },
      },
    },
  });
  return _charts[canvasId];
}

/* ── Gráfico de barras ────────────────────────────────────── */

/**
 * @param {string}   canvasId
 * @param {string[]} labels
 * @param {Array}    datasets  - [{label, data, color}]
 * @param {Object}   opts
 */
function createBarChart(canvasId, labels, datasets, opts = {}) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId)?.getContext('2d');
  if (!ctx) return null;

  const ds = datasets.map(d => ({
    label: d.label,
    data: d.data,
    backgroundColor: d.color || 'rgba(0,212,255,0.6)',
    borderColor: d.borderColor || d.color || '#00d4ff',
    borderWidth: 1,
    borderRadius: 4,
    borderSkipped: false,
  }));

  _charts[canvasId] = new Chart(ctx, {
    type: 'bar',
    data: { labels, datasets: ds },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700, easing: 'easeOutBack' },
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { grid: DARK_GRID, ticks: DARK_TICKS, stacked: opts.stacked || false },
        y: { grid: DARK_GRID, ticks: DARK_TICKS, stacked: opts.stacked || false, title: { display: !!opts.yLabel, text: opts.yLabel || '', color: '#64748b' } },
      },
    },
  });
  return _charts[canvasId];
}

/* ── Gráfico de dispersión + línea ────────────────────────── */

/**
 * @param {string} canvasId
 * @param {Array}  scatterData  - [{x, y}] puntos originales
 * @param {Array}  lineData     - [{x, y}] curva continua
 * @param {Object} opts
 */
function createScatterLineChart(canvasId, scatterData, lineData, opts = {}) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId)?.getContext('2d');
  if (!ctx) return null;

  _charts[canvasId] = new Chart(ctx, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: opts.scatterLabel || 'Datos originales',
          data: scatterData,
          backgroundColor: '#f59e0b',
          borderColor: '#fbbf24',
          pointRadius: 7,
          pointHoverRadius: 10,
          showLine: false,
        },
        {
          label: opts.lineLabel || 'Curva interpolada',
          data: lineData,
          type: 'line',
          borderColor: '#00d4ff',
          backgroundColor: 'rgba(0,212,255,0.06)',
          borderWidth: 2,
          pointRadius: 0,
          tension: 0.4,
          fill: true,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 600 },
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { grid: DARK_GRID, ticks: DARK_TICKS, title: { display: true, text: opts.xLabel || 'Día', color: '#64748b' } },
        y: { grid: DARK_GRID, ticks: DARK_TICKS, title: { display: true, text: opts.yLabel || 'Precio (Bs.)', color: '#64748b' } },
      },
    }
  });
  return _charts[canvasId];
}

/* ── Gráfico de área ──────────────────────────────────────── */

function createAreaChart(canvasId, labels, data, opts = {}) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId)?.getContext('2d');
  if (!ctx) return null;

  _charts[canvasId] = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: opts.dataLabel || 'Gasto diario',
        data,
        borderColor: '#00d4ff',
        backgroundColor: 'rgba(0,212,255,0.12)',
        borderWidth: 2,
        fill: true,
        tension: 0.4,
        pointRadius: 2,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700 },
      plugins: { legend: { position: 'top' } },
      scales: {
        x: { grid: DARK_GRID, ticks: DARK_TICKS, title: { display: true, text: opts.xLabel || 'Día', color: '#64748b' } },
        y: { grid: DARK_GRID, ticks: DARK_TICKS, title: { display: true, text: opts.yLabel || 'Bs.', color: '#64748b' } },
      },
    }
  });
  return _charts[canvasId];
}

/* ── Exportaciones globales ───────────────────────────────── */
window.Charts = {
  destroyChart,
  createLineChart,
  createBarChart,
  createScatterLineChart,
  createAreaChart,
};
