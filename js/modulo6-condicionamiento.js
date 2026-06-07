/**
 * modulo6-condicionamiento.js — Sistemas Mal Condicionados
 * Escenario: Rumores y pánico en la red de distribución
 * Muestra el número de condición κ(A) y el efecto de perturbaciones
 */

(function () {
  'use strict';

  const { fmt, fmt2, fmt4, invertMatrix, matNormInf, matVecMul, vecSub, vecNormInf,
          forwardSubstitution, backSubstitution, copyMatrix } = window.MathUtils;
  const { createBarChart } = window.Charts;

  /* ── Valores por defecto ─────────────────────────────────── */
  const DEFAULT_A = [
    [4, 3, 1],
    [3, 4, 2],
    [1, 2, 3]
  ];
  const DEFAULT_B = [10, 14, 8];

  function init() {
    // Rellenar matriz
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const el = document.getElementById(`m6_a${i}${j}`);
        if (el) el.value = DEFAULT_A[i][j];
      }
    for (let i = 0; i < 3; i++) {
      const el = document.getElementById(`m6_b${i}`);
      if (el) el.value = DEFAULT_B[i];
    }

    // Slider de rumor
    const slider = document.getElementById('m6_rumor');
    const slVal  = document.getElementById('m6_rumor_val');
    if (slider && slVal) {
      slider.addEventListener('input', () => {
        slVal.textContent = parseFloat(slider.value).toFixed(1) + '%';
      });
    }

    document.getElementById('m6_simBtn')?.addEventListener('click', simular);
  }

  function leerParams() {
    const A = [];
    for (let i = 0; i < 3; i++) {
      const row = [];
      for (let j = 0; j < 3; j++)
        row.push(parseFloat(document.getElementById(`m6_a${i}${j}`)?.value) || 0);
      A.push(row);
    }
    const b = [];
    for (let i = 0; i < 3; i++)
      b.push(parseFloat(document.getElementById(`m6_b${i}`)?.value) || 0);

    const rumor = parseFloat(document.getElementById('m6_rumor')?.value) || 0;
    return { A, b, delta: rumor / 100 };
  }

  /* ── Resolver Ax = b con eliminación de Gauss ──────────── */
  function resolverGauss(A, b) {
    const n = A.length;
    const aug = A.map((row, i) => [...row, b[i]]);

    for (let col = 0; col < n; col++) {
      // Pivoteo parcial
      let maxRow = col;
      for (let row = col + 1; row < n; row++)
        if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) maxRow = row;
      [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];

      if (Math.abs(aug[col][col]) < 1e-14)
        throw new Error('Matriz singular: no tiene solución única.');

      for (let row = col + 1; row < n; row++) {
        const f = aug[row][col] / aug[col][col];
        for (let j = col; j <= n; j++) aug[row][j] -= f * aug[col][j];
      }
    }

    // Sustitución hacia atrás
    const x = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = aug[i][n];
      for (let j = i + 1; j < n; j++) sum -= aug[i][j] * x[j];
      x[i] = sum / aug[i][i];
    }
    return x;
  }

  function simular() {
    const out = document.getElementById('m6_results');
    out.classList.remove('hidden');
    try {
      const p = leerParams();
      const { A, b, delta } = p;

      // Solución base
      const x0 = resolverGauss(A, b);

      // Perturbación del vector b: b_pert = b * (1 + delta)
      const bPert = b.map(v => v * (1 + delta));
      const xPert = resolverGauss(A, bPert);

      // Número de condición
      const invA = invertMatrix(A);
      let kappa;
      if (!invA) {
        kappa = Infinity;
      } else {
        kappa = matNormInf(A) * matNormInf(invA);
      }

      // Cambio relativo en la solución
      const normX0   = vecNormInf(x0);
      const normDiff = vecNormInf(vecSub(xPert, x0));
      const cambioRel = normX0 > 1e-14 ? (normDiff / normX0) * 100 : 0;

      renderResultados(x0, xPert, kappa, cambioRel, delta, p);
    } catch (err) {
      out.innerHTML = `<div class="error-box">⚠ ${err.message}</div>`;
    }
  }

  function renderResultados(x0, xPert, kappa, cambioRel, delta, p) {
    const out = document.getElementById('m6_results');
    const zonas = ['Norte', 'Centro', 'Sur'];

    const kappaClase = kappa < 10
      ? { cls: 'status-ok',   texto: 'MUY BIEN CONDICIONADO', color: '#10b981' }
      : kappa < 100
      ? { cls: 'status-info', texto: 'MODERADAMENTE CONDICIONADO', color: '#00d4ff' }
      : kappa < 1000
      ? { cls: 'status-warn', texto: 'MAL CONDICIONADO', color: '#f59e0b' }
      : { cls: 'status-error', texto: 'PÉSIMAMENTE CONDICIONADO', color: '#ef4444' };

    // Zona más vulnerable
    const cambios = zonas.map((_, i) => Math.abs(xPert[i] - x0[i]) / (Math.abs(x0[i]) || 1) * 100);
    const maxIdx  = cambios.indexOf(Math.max(...cambios));

    let html = `<div class="results-container">`;

    // Número de condición
    html += `<div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">Número de condición κ(A)</div>
          <div class="result-value" style="color:${kappaClase.color}">${isFinite(kappa) ? fmt(kappa, 2) : '∞'}</div>
          <div class="mt-1"><span class="status-indicator ${kappaClase.cls}">${kappaClase.texto}</span></div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">Perturbación (rumor)</div>
          <div class="result-value text-orange">${fmt2(delta * 100)}%</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">Cambio relativo en solución</div>
          <div class="result-value" style="color:${cambioRel > 50 ? '#ef4444' : cambioRel > 10 ? '#f59e0b' : '#10b981'}">${fmt2(cambioRel)}%</div>
        </div>
      </div>
    </div>`;

    // Tabla comparativa
    html += `<div class="result-table-wrap mb-3">
      <table class="result-table">
        <thead><tr>
          <th>Zona</th>
          <th>Demanda base</th>
          <th>Con rumor ${fmt2(delta*100)}%</th>
          <th>Cambio absoluto</th>
          <th>Cambio %</th>
        </tr></thead>
        <tbody>`;

    zonas.forEach((zona, i) => {
      const diff = xPert[i] - x0[i];
      const pct  = cambios[i];
      html += `<tr ${i === maxIdx ? 'style="background:rgba(239,68,68,0.05)"' : ''}>
        <td>${zona} ${i === maxIdx ? '⚠' : ''}</td>
        <td>${fmt2(x0[i])}</td>
        <td style="color:${diff > 0 ? '#ef4444' : '#10b981'}">${fmt2(xPert[i])}</td>
        <td style="color:${Math.abs(diff) > 1 ? '#f59e0b' : '#475569'}">${diff >= 0 ? '+' : ''}${fmt2(diff)}</td>
        <td style="color:${pct > 20 ? '#ef4444' : '#f59e0b'}">${fmt2(pct)}%</td>
      </tr>`;
    });
    html += `</tbody></table></div>`;

    // Gráfico de barras comparativo
    html += `<div class="chart-wrapper mb-3" style="height:280px">
      <canvas id="m6_barChart"></canvas>
    </div>`;

    // Interpretación
    const estable = kappa < 100 && cambioRel < 50;
    html += `<div class="interp-box">
      📡 <strong>Análisis:</strong> Con un rumor del <strong>${fmt2(delta*100)}%</strong>,
      la demanda en la <strong>Zona ${zonas[maxIdx]}</strong> aumentó 
      <strong>${fmt2(cambios[maxIdx])}%</strong> (la más vulnerable).
      El número de condición es <strong>κ = ${isFinite(kappa) ? fmt(kappa, 2) : '∞'}</strong>, 
      lo que indica que el sistema 
      <strong>${estable ? 'ES estable' : 'NO ES estable'}</strong> ante perturbaciones.
    </div>`;

    if (kappa > 100) {
      html += `<div class="warning-box">
        ⚠ Un número de condición alto significa que pequeños errores en los datos
        (rumores, mediciones imprecisas) pueden causar grandes variaciones en la solución.
        Se recomienda reformular el sistema o usar regularización.
      </div>`;
    }

    html += `</div>`;
    out.innerHTML = html;

    createBarChart('m6_barChart',
      zonas,
      [
        { label: 'Demanda base',    data: x0.map(v => parseFloat(fmt2(v))),    color: 'rgba(0,212,255,0.6)',    borderColor: '#00d4ff' },
        { label: `Con rumor ${fmt2(delta*100)}%`, data: xPert.map(v => parseFloat(fmt2(v))), color: 'rgba(239,68,68,0.6)', borderColor: '#ef4444' },
      ],
      { yLabel: 'Unidades de demanda' }
    );
  }

  document.addEventListener('DOMContentLoaded', init);
  window.Modulo6 = { init };

})();
