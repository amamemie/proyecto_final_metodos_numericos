/**
 * modulo3-interpolacion.js — Interpolación de Precios
 * Métodos: Lagrange, Newton (diferencias divididas), Splines cúbicos naturales
 * Escenario: Curva continua de precios de alimentos
 */

(function () {
  'use strict';

  const { fmt2, fmt4, fmt } = window.MathUtils;
  const { createScatterLineChart } = window.Charts;

  /* ── Datos por defecto ───────────────────────────────────── */
  const DEFAULT_DIAS   = [1, 5, 10, 15, 20, 30];
  const DEFAULT_PRECIOS = [8, 10, 13, 16, 19, 22];

  function init() {
    renderTablaEditable();
    document.getElementById('m3_addRow')?.addEventListener('click', agregarFila);
    document.getElementById('m3_calcBtn')?.addEventListener('click', calcular);
    document.getElementById('m3_method')?.addEventListener('change', calcular);
  }

  /* ── Tabla editable de datos ──────────────────────────────── */
  function renderTablaEditable() {
    const tbody = document.getElementById('m3_dataBody');
    if (!tbody) return;
    tbody.innerHTML = '';
    DEFAULT_DIAS.forEach((d, i) => agregarFilaData(d, DEFAULT_PRECIOS[i]));
  }

  function agregarFilaData(dia = '', precio = '') {
    const tbody = document.getElementById('m3_dataBody');
    if (!tbody) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="number" value="${dia}" placeholder="Día" style="width:70px"></td>
      <td><input type="number" value="${precio}" placeholder="Bs." step="0.01" style="width:80px"></td>
      <td><button onclick="this.closest('tr').remove()" 
          style="background:transparent;border:none;color:#ef4444;cursor:pointer;font-size:1rem">×</button></td>`;
    tbody.appendChild(tr);
  }

  function agregarFila() { agregarFilaData(); }

  function leerDatos() {
    const rows = document.querySelectorAll('#m3_dataBody tr');
    const xs = [], ys = [];
    rows.forEach(row => {
      const inputs = row.querySelectorAll('input');
      const x = parseFloat(inputs[0]?.value);
      const y = parseFloat(inputs[1]?.value);
      if (isFinite(x) && isFinite(y)) { xs.push(x); ys.push(y); }
    });
    // Ordenar por x
    const pairs = xs.map((x, i) => ({x, y: ys[i]})).sort((a,b) => a.x - b.x);
    return { xs: pairs.map(p=>p.x), ys: pairs.map(p=>p.y) };
  }

  /* ── Función principal ───────────────────────────────────── */
  function calcular() {
    const out = document.getElementById('m3_results');
    out.classList.remove('hidden');
    try {
      const { xs, ys } = leerDatos();
      if (xs.length < 2) throw new Error('Se necesitan al menos 2 puntos de datos.');

      const xQuery = parseFloat(document.getElementById('m3_xquery').value);
      const method  = document.getElementById('m3_method').value;

      // Generar curva densa para gráfico
      const xMin = xs[0], xMax = xs[xs.length - 1];
      const nPts = 200;
      const xLine = [];
      for (let i = 0; i <= nPts; i++) xLine.push(xMin + (xMax - xMin) * i / nPts);

      let yLine, yQuery, extraInfo;

      switch (method) {
        case 'lagrange': {
          yLine = xLine.map(x => lagrange(xs, ys, x));
          yQuery = isFinite(xQuery) ? lagrange(xs, ys, xQuery) : null;
          extraInfo = renderLagrangeInfo(xs, ys);
          break;
        }
        case 'newton': {
          const dd = diferenciasDiv(xs, ys);
          yLine = xLine.map(x => evalNewton(xs, dd, x));
          yQuery = isFinite(xQuery) ? evalNewton(xs, dd, xQuery) : null;
          extraInfo = renderNewtonInfo(xs, ys, dd);
          break;
        }
        case 'splines': {
          const sp = splinesCubicos(xs, ys);
          yLine = xLine.map(x => evalSpline(xs, sp, x));
          yQuery = isFinite(xQuery) ? evalSpline(xs, sp, xQuery) : null;
          extraInfo = renderSplineInfo(xs, sp);
          break;
        }
        default: throw new Error('Método no reconocido');
      }

      renderResultados(xs, ys, xLine, yLine, xQuery, yQuery, extraInfo, method);
    } catch (err) {
      out.innerHTML = `<div class="error-box">⚠ ${err.message}</div>`;
    }
  }

  /* ══════════════════════════════════════════════════════════
     INTERPOLACIÓN DE LAGRANGE
     P(x) = Σ y_i * L_i(x)
     L_i(x) = Π_{j≠i} (x - x_j) / (x_i - x_j)
  ══════════════════════════════════════════════════════════ */
  function lagrange(xs, ys, x) {
    const n = xs.length;
    let result = 0;
    for (let i = 0; i < n; i++) {
      let Li = 1;
      for (let j = 0; j < n; j++) {
        if (j !== i) {
          if (Math.abs(xs[i] - xs[j]) < 1e-14)
            throw new Error('Puntos duplicados en x. Elimina filas con el mismo día.');
          Li *= (x - xs[j]) / (xs[i] - xs[j]);
        }
      }
      result += ys[i] * Li;
    }
    return result;
  }

  function renderLagrangeInfo(xs, ys) {
    const n = xs.length;
    let formula = 'P(x) = ';
    const terms = [];
    for (let i = 0; i < n; i++) {
      const num = xs.filter((_, j) => j !== i).map(xj => `(x-${xj})`).join('·');
      const den = xs.filter((_, j) => j !== i).map(xj => fmt2(xs[i] - xj)).join('·');
      terms.push(`${fmt2(ys[i])} × [${num}] / [${den}]`);
    }
    formula += terms.slice(0, 3).join('\n+ ') + (n > 3 ? '\n+ ...' : '');
    return `<div class="formula-box">${formula}</div>`;
  }

  /* ══════════════════════════════════════════════════════════
     INTERPOLACIÓN DE NEWTON (Diferencias Divididas)
     f[x0,...,xk] = (f[x1,...,xk] - f[x0,...,xk-1]) / (xk - x0)
  ══════════════════════════════════════════════════════════ */
  function diferenciasDiv(xs, ys) {
    const n = xs.length;
    // tabla[i][j] = diferencia dividida de orden j iniciando en i
    const tabla = Array.from({length: n}, (_, i) => new Array(n).fill(0));
    for (let i = 0; i < n; i++) tabla[i][0] = ys[i];
    for (let j = 1; j < n; j++) {
      for (let i = 0; i < n - j; i++) {
        const denom = xs[i + j] - xs[i];
        if (Math.abs(denom) < 1e-14) throw new Error('Valores x repetidos detectados.');
        tabla[i][j] = (tabla[i + 1][j - 1] - tabla[i][j - 1]) / denom;
      }
    }
    return tabla;
  }

  function evalNewton(xs, dd, x) {
    const n = xs.length;
    let result = dd[0][0];
    let prod = 1;
    for (let j = 1; j < n; j++) {
      prod *= (x - xs[j - 1]);
      result += dd[0][j] * prod;
    }
    return result;
  }

  function renderNewtonInfo(xs, ys, dd) {
    const n = xs.length;
    let html = `<h6 class="text-cyan mb-2" style="font-size:0.78rem">Tabla de Diferencias Divididas</h6>
    <div class="result-table-wrap">
      <table class="result-table diff-table">
        <thead><tr><th>x_i</th><th>f[x_i]</th>`;
    for (let j = 1; j < n; j++) html += `<th>Orden ${j}</th>`;
    html += `</tr></thead><tbody>`;

    for (let i = 0; i < n; i++) {
      html += `<tr><td>${xs[i]}</td>`;
      for (let j = 0; j < n - i; j++) {
        const cls = j === 0 ? '' : (i === 0 ? ' class="highlight"' : '');
        html += `<td${cls}>${fmt(dd[i][j], 4)}</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table></div>`;
    return html;
  }

  /* ══════════════════════════════════════════════════════════
     SPLINES CÚBICOS NATURALES
     Resuelve el sistema tridiagonal para los momentos M_i
  ══════════════════════════════════════════════════════════ */
  function splinesCubicos(xs, ys) {
    const n = xs.length;
    const h = [];
    for (let i = 0; i < n - 1; i++) h.push(xs[i + 1] - xs[i]);

    // Construir sistema tridiagonal para los momentos M
    const A = new Array(n).fill(0);
    const B = new Array(n).fill(0);
    const C = new Array(n).fill(0);
    const D = new Array(n).fill(0);

    // Condición de borde natural: M_0 = M_{n-1} = 0
    B[0] = 1; B[n - 1] = 1;

    for (let i = 1; i < n - 1; i++) {
      A[i] = h[i - 1] / 6;
      B[i] = (h[i - 1] + h[i]) / 3;
      C[i] = h[i] / 6;
      D[i] = (ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1];
    }

    // Thomas algorithm (eliminación tridiagonal)
    const M = resolverTridiagonal(A, B, C, D, n);

    // Calcular coeficientes del spline en cada tramo
    const splines = [];
    for (let i = 0; i < n - 1; i++) {
      splines.push({
        xi: xs[i], xi1: xs[i + 1], yi: ys[i], yi1: ys[i + 1],
        Mi: M[i], Mi1: M[i + 1], hi: h[i]
      });
    }
    return splines;
  }

  function resolverTridiagonal(a, b, c, d, n) {
    // Eliminación hacia adelante
    const cP = [...c], dP = [...d];
    for (let i = 1; i < n; i++) {
      if (Math.abs(b[i - 1]) < 1e-14) continue;
      const m = a[i] / b[i - 1];
      b[i] -= m * cP[i - 1];
      dP[i] -= m * dP[i - 1];
    }
    // Sustitución hacia atrás
    const x = new Array(n).fill(0);
    x[n - 1] = dP[n - 1] / b[n - 1];
    for (let i = n - 2; i >= 0; i--) {
      x[i] = (dP[i] - cP[i] * x[i + 1]) / b[i];
    }
    return x;
  }

  function evalSpline(xs, splines, x) {
    // Encontrar tramo
    let seg = splines[0];
    for (const s of splines) {
      if (x >= s.xi) seg = s;
      else break;
    }
    const { xi, xi1, yi, yi1, Mi, Mi1, hi } = seg;
    const t1 = (xi1 - x);
    const t2 = (x  - xi);
    return (
      Mi  * t1 ** 3 / (6 * hi) +
      Mi1 * t2 ** 3 / (6 * hi) +
      (yi  / hi - Mi  * hi / 6) * t1 +
      (yi1 / hi - Mi1 * hi / 6) * t2
    );
  }

  function renderSplineInfo(xs, splines) {
    let html = `<h6 class="text-cyan mb-2" style="font-size:0.78rem">Coeficientes por tramo</h6>
    <div class="result-table-wrap">
      <table class="result-table">
        <thead><tr><th>Tramo</th><th>Intervalo</th><th>M_i</th><th>M_{i+1}</th></tr></thead><tbody>`;
    splines.forEach((s, i) => {
      html += `<tr>
        <td>${i + 1}</td>
        <td>[${fmt2(s.xi)}, ${fmt2(s.xi1)}]</td>
        <td>${fmt(s.Mi, 4)}</td>
        <td>${fmt(s.Mi1, 4)}</td>
      </tr>`;
    });
    html += `</tbody></table></div>`;
    return html;
  }

  /* ── Renderizar resultados ────────────────────────────────── */
  function renderResultados(xs, ys, xLine, yLine, xQuery, yQuery, extraInfo, method) {
    const out = document.getElementById('m3_results');

    // Verificar dispersión (rango/media)
    const rango = Math.max(...ys) - Math.min(...ys);
    const media = ys.reduce((s,v)=>s+v,0) / ys.length;
    const dispersion = rango / media;

    let html = `<div class="results-container">`;

    // Consulta
    if (xQuery !== null && isFinite(yQuery)) {
      html += `<div class="result-panel mb-3">
        <div class="row align-items-center">
          <div class="col-md-6">
            <div class="result-label">Precio estimado en el día ${xQuery}</div>
            <div class="result-value text-cyan">${fmt2(yQuery)} Bs.</div>
          </div>
          <div class="col-md-6">
            <span class="badge-method badge-${method}">${method}</span>
          </div>
        </div>
      </div>`;
    }

    // Gráfico
    html += `<div class="chart-wrapper mb-3" style="height:300px">
      <canvas id="m3_chart"></canvas>
    </div>`;

    // Info extra del método
    if (extraInfo) html += `<div class="mb-3">${extraInfo}</div>`;

    // Advertencia dispersión
    if (dispersion > 0.5) {
      html += `<div class="warning-box">
        ⚠ Los datos muestran alta dispersión (${(dispersion*100).toFixed(0)}% del rango respecto a la media).
        La interpolación puede tener oscilaciones (fenómeno de Runge) especialmente fuera del rango de datos.
      </div>`;
    }

    html += `<div class="interp-box">
      📈 <strong>Interpretación:</strong> Con el método de <strong>${method}</strong>, 
      en el día <strong>${xQuery || '—'}</strong> el precio estimado es 
      <strong>${yQuery !== null ? fmt2(yQuery) + ' Bs.' : '—'}</strong>.
      El precio pasó de <strong>${fmt2(ys[0])} Bs.</strong> a <strong>${fmt2(ys[ys.length-1])} Bs.</strong>,
      un incremento del <strong>${fmt2((ys[ys.length-1]/ys[0]-1)*100)}%</strong>.
    </div>`;

    html += `</div>`;
    out.innerHTML = html;

    // Gráfico
    const scatterPts = xs.map((x, i) => ({x, y: ys[i]}));
    const linePts    = xLine.map((x, i) => ({x, y: yLine[i]}));

    // Agregar punto consultado si existe
    if (xQuery !== null && isFinite(yQuery)) {
      scatterPts.push({x: xQuery, y: yQuery});
    }

    createScatterLineChart('m3_chart', scatterPts, linePts, {
      scatterLabel: 'Datos reales',
      lineLabel: `Curva interpolada (${method})`,
      xLabel: 'Día',
      yLabel: 'Precio (Bs.)',
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.Modulo3 = { init };

})();
