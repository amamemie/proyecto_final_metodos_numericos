/**
 * modulo5-raices.js — Raíces de Ecuaciones
 * Métodos: Bisección, Newton-Raphson, Secante
 * Escenario: Umbrales críticos de abastecimiento
 */

(function () {
  'use strict';

  const { fmt, fmt2, fmt4, safeEval, numericalDerivative } = window.MathUtils;
  const { createLineChart, destroyChart } = window.Charts;

  function init() {
    document.getElementById('m5_calcBtn')?.addEventListener('click', calcular);

    // Cambio de método: mostrar/ocultar campos
    document.getElementById('m5_method')?.addEventListener('change', actualizarCampos);
    actualizarCampos();

    // Escenarios predefinidos
    document.getElementById('m5_escGasto')?.addEventListener('click', () => {
      document.getElementById('m5_fx').value = '0.4*x*x - 3*x - 3000 + 100*x';
      document.getElementById('m5_a').value = '0';
      document.getElementById('m5_b').value = '100';
      document.getElementById('m5_x0').value = '50';
    });
    document.getElementById('m5_escRepo')?.addEventListener('click', () => {
      document.getElementById('m5_fx').value = 'x - 800 + 300*Math.exp(-0.05*x)';
      document.getElementById('m5_a').value  = '100';
      document.getElementById('m5_b').value  = '1000';
      document.getElementById('m5_x0').value = '500';
    });
  }

  function actualizarCampos() {
    const method = document.getElementById('m5_method')?.value;
    const bisFields  = document.getElementById('m5_bisFields');
    const nrFields   = document.getElementById('m5_nrFields');
    const secFields  = document.getElementById('m5_secFields');
    if (bisFields)  bisFields.style.display  = (method === 'biseccion') ? 'block' : 'none';
    if (nrFields)   nrFields.style.display   = (method === 'newton')    ? 'block' : 'none';
    if (secFields)  secFields.style.display  = (method === 'secante')   ? 'block' : 'none';
  }

  function leerParams() {
    return {
      fx:      document.getElementById('m5_fx').value.trim() || 'x**2 - 4',
      method:  document.getElementById('m5_method').value,
      a:       parseFloat(document.getElementById('m5_a').value),
      b:       parseFloat(document.getElementById('m5_b').value),
      x0:      parseFloat(document.getElementById('m5_x0').value),
      x1:      parseFloat(document.getElementById('m5_x1')?.value),
      fpx:     document.getElementById('m5_fpx')?.value?.trim() || '',
      tol:     parseFloat(document.getElementById('m5_tol').value)     || 1e-6,
      maxIter: parseInt(document.getElementById('m5_maxIter').value)   || 100,
    };
  }

  function calcular() {
    const out = document.getElementById('m5_results');
    out.classList.remove('hidden');
    try {
      const p = leerParams();

      // Verificar que f(x) se puede evaluar
      safeEval(p.fx, 0);

      let resultado;
      switch (p.method) {
        case 'biseccion': resultado = biseccion(p.fx, p.a, p.b, p.tol, p.maxIter); break;
        case 'newton':    resultado = newtonRaphson(p.fx, p.fpx, p.x0, p.tol, p.maxIter); break;
        case 'secante':   resultado = secante(p.fx, p.x0, p.x1, p.tol, p.maxIter); break;
        default: throw new Error('Método no reconocido');
      }

      renderResultados(resultado, p);
    } catch (err) {
      out.innerHTML = `<div class="error-box">⚠ ${err.message}</div>`;
    }
  }

  /* ══════════════════════════════════════════════════════════
     BISECCIÓN
     Requiere f(a)*f(b) < 0
  ══════════════════════════════════════════════════════════ */
  function biseccion(fx, a, b, tol, maxIter) {
    if (!isFinite(a) || !isFinite(b)) throw new Error('Intervalo [a,b] inválido');
    const fa = safeEval(fx, a);
    const fb = safeEval(fx, b);
    if (fa * fb > 0) throw new Error(`f(a) y f(b) tienen el mismo signo. f(${a})=${fmt2(fa)}, f(${b})=${fmt2(fb)}. Elige otro intervalo.`);

    const iters = [];
    let ai = a, bi = b;
    for (let k = 0; k < maxIter; k++) {
      const c  = (ai + bi) / 2;
      const fc = safeEval(fx, c);
      const error = Math.abs(bi - ai) / 2;
      iters.push({ k: k + 1, xn: c, fxn: fc, error });

      if (Math.abs(fc) < 1e-14 || error < tol)
        return { raiz: c, iters, convergido: true, metodo: 'Bisección' };

      if (fa * fc < 0) bi = c;
      else ai = c;
    }
    return { raiz: (ai + bi) / 2, iters, convergido: false, metodo: 'Bisección' };
  }

  /* ══════════════════════════════════════════════════════════
     NEWTON-RAPHSON
     x_{n+1} = x_n - f(x_n)/f'(x_n)
  ══════════════════════════════════════════════════════════ */
  function newtonRaphson(fx, fpx, x0, tol, maxIter) {
    if (!isFinite(x0)) throw new Error('x₀ inválido');
    const iters = [];
    let x = x0;

    for (let k = 0; k < maxIter; k++) {
      const fv  = safeEval(fx, x);
      const fpv = fpx.trim()
        ? safeEval(fpx, x)
        : numericalDerivative(fx, x);

      if (Math.abs(fpv) < 1e-14)
        throw new Error(`Derivada nula en x=${fmt2(x)}. Elige otro punto inicial.`);

      const xNew  = x - fv / fpv;
      const error = Math.abs(xNew - x);
      iters.push({ k: k + 1, xn: xNew, fxn: safeEval(fx, xNew), error });

      if (error < tol || Math.abs(safeEval(fx, xNew)) < tol)
        return { raiz: xNew, iters, convergido: true, metodo: 'Newton-Raphson' };

      x = xNew;
    }
    return { raiz: x, iters, convergido: false, metodo: 'Newton-Raphson' };
  }

  /* ══════════════════════════════════════════════════════════
     MÉTODO DE LA SECANTE
     x_{n+1} = x_n - f(x_n) * (x_n - x_{n-1}) / (f(x_n) - f(x_{n-1}))
  ══════════════════════════════════════════════════════════ */
  function secante(fx, x0, x1, tol, maxIter) {
    if (!isFinite(x0) || !isFinite(x1)) throw new Error('x₀ o x₁ inválido');
    if (Math.abs(x0 - x1) < 1e-14) throw new Error('x₀ y x₁ deben ser distintos');

    const iters = [];
    let xa = x0, xb = x1;

    for (let k = 0; k < maxIter; k++) {
      const fa = safeEval(fx, xa);
      const fb = safeEval(fx, xb);
      const den = fb - fa;

      if (Math.abs(den) < 1e-14)
        throw new Error('Denominador nulo. Elige otros valores iniciales.');

      const xNew  = xb - fb * (xb - xa) / den;
      const error = Math.abs(xNew - xb);
      iters.push({ k: k + 1, xn: xNew, fxn: safeEval(fx, xNew), error });

      if (error < tol || Math.abs(safeEval(fx, xNew)) < tol)
        return { raiz: xNew, iters, convergido: true, metodo: 'Secante' };

      xa = xb;
      xb = xNew;
    }
    return { raiz: xb, iters, convergido: false, metodo: 'Secante' };
  }

  /* ── Orden de convergencia estimado ──────────────────────── */
  function estimarOrdenConvergencia(iters) {
    if (iters.length < 3) return '—';
    const n = iters.length;
    const e1 = iters[n - 1].error;
    const e2 = iters[n - 2].error;
    const e3 = iters[n - 3].error;
    if (e2 < 1e-14 || e3 < 1e-14) return '—';
    const orden = Math.log(e1 / e2) / Math.log(e2 / e3);
    return isFinite(orden) ? fmt2(Math.abs(orden)) : '—';
  }

  /* ── Renderizar resultados ────────────────────────────────── */
  function renderResultados(res, p) {
    const out = document.getElementById('m5_results');
    const orden = estimarOrdenConvergencia(res.iters);

    const est = res.convergido
      ? '<span class="status-indicator status-ok"><span class="pulse-dot"></span> CONVERGIÓ</span>'
      : '<span class="status-indicator status-warn">⚠ NO CONVERGIÓ</span>';

    let html = `<div class="results-container">`;

    html += `<div class="d-flex align-items-center gap-3 mb-3 flex-wrap">
      ${est}
      <span class="badge-method badge-newton">${res.metodo}</span>
      <span class="text-muted-custom" style="font-size:0.82rem">${res.iters.length} iteraciones | Orden ≈ ${orden}</span>
    </div>`;

    // Raíz
    html += `<div class="result-panel mb-3">
      <div class="row">
        <div class="col-md-4 text-center">
          <div class="result-label">Raíz encontrada</div>
          <div class="result-value text-cyan">${fmt(res.raiz, 8)}</div>
        </div>
        <div class="col-md-4 text-center">
          <div class="result-label">f(raíz)</div>
          <div class="result-value" style="font-size:1.1rem">${fmt(safeEval(p.fx, res.raiz), 6)}</div>
        </div>
        <div class="col-md-4 text-center">
          <div class="result-label">Iteraciones</div>
          <div class="result-value">${res.iters.length}</div>
        </div>
      </div>
    </div>`;

    // Tabla iteraciones
    const mostrar = res.iters.length > 15 ? [...res.iters.slice(0,8), null, ...res.iters.slice(-4)] : res.iters;
    html += `<div class="result-table-wrap mb-3">
      <table class="result-table">
        <thead><tr><th>n</th><th>xₙ</th><th>f(xₙ)</th><th>Error</th></tr></thead>
        <tbody>`;
    mostrar.forEach(row => {
      if (!row) { html += `<tr><td colspan="4" class="text-center">⋮</td></tr>`; return; }
      html += `<tr>
        <td>${row.k}</td>
        <td>${fmt(row.xn, 8)}</td>
        <td>${fmt(row.fxn, 6)}</td>
        <td style="color:${row.error < 1e-4 ? '#10b981' : '#f59e0b'}">${fmt(row.error, 6)}</td>
      </tr>`;
    });
    html += `</tbody></table></div>`;

    // Gráfico
    html += `<div class="chart-wrapper mb-3" style="height:280px">
      <canvas id="m5_fnChart"></canvas>
    </div>`;

    // Interpretación
    html += `<div class="interp-box">
      🎯 <strong>La raíz de f(x) = 0 es x ≈ ${fmt(res.raiz, 6)}</strong>.
      En el contexto del escenario, este valor representa el <strong>umbral crítico</strong>
      donde el sistema entra en equilibrio o desequilibrio. 
      El método <strong>${res.metodo}</strong> convergió en <strong>${res.iters.length}</strong> iteraciones
      con orden de convergencia estimado ≈ ${orden}.
    </div>`;

    html += `</div>`;
    out.innerHTML = html;

    // Gráfico de la función con raíz marcada
    const raiz = res.raiz;
    let xMin, xMax;
    if (p.method === 'biseccion') { xMin = p.a; xMax = p.b; }
    else {
      xMin = raiz - Math.abs(raiz) * 0.8 - 2;
      xMax = raiz + Math.abs(raiz) * 0.8 + 2;
    }

    const nPts = 200;
    const xVals = [], yVals = [];
    for (let i = 0; i <= nPts; i++) {
      const x = xMin + (xMax - xMin) * i / nPts;
      xVals.push(fmt2(x));
      try { yVals.push(safeEval(p.fx, x)); } catch { yVals.push(null); }
    }

    // Agregar punto de la raíz
    const raizIdx = Math.round((raiz - xMin) / (xMax - xMin) * nPts);
    const raizPt = new Array(nPts + 1).fill(null);
    if (raizIdx >= 0 && raizIdx <= nPts) raizPt[raizIdx] = 0;

    createLineChart('m5_fnChart', xVals, [
      { label: 'f(x)',  data: yVals,  color: '#00d4ff', fill: false, tension: 0.3, points: false },
      { label: 'Raíz',  data: raizPt, color: '#ef4444', fill: false, points: true, width: 0 },
    ], {
      xLabel: 'x',
      yLabel: 'f(x)',
      hLines: [{ value: 0, color: '#475569', label: 'y = 0' }],
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.Modulo5 = { init };

})();
