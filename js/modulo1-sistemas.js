/**
 * modulo1-sistemas.js — Sistemas de Ecuaciones Lineales
 * Métodos: Jacobi, Gauss-Seidel, SOR, Descomposición LU, Gradiente Conjugado
 * Escenario: Optimización de abastecimiento y red de transporte
 */

(function () {
  'use strict';

  const { fmt, fmt4, fmt2, matVecMul, vecNorm2, vecNormInf, vecSub, copyMatrix,
          forwardSubstitution, backSubstitution } = window.MathUtils;
  const { createLineChart, createBarChart } = window.Charts;

  /* ── Valores por defecto ─────────────────────────────────── */
  const DEFAULT_A = [
    [8, -1, 1],
    [2,  9, 1],
    [1,  2, 7]
  ];
  const DEFAULT_B = [8, 11, 12];

  /* ── Inicialización del módulo ───────────────────────────── */
  function init() {
    // Rellenar matriz por defecto
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const el = document.getElementById(`m1_a${i}${j}`);
        if (el) el.value = DEFAULT_A[i][j];
      }
    for (let i = 0; i < 3; i++) {
      const el = document.getElementById(`m1_b${i}`);
      if (el) el.value = DEFAULT_B[i];
    }

    // Mostrar/ocultar campo omega según método
    const sel = document.getElementById('m1_method');
    if (sel) sel.addEventListener('change', () => {
      const omegaRow = document.getElementById('m1_omega_row');
      if (omegaRow) omegaRow.style.display = (sel.value === 'sor') ? 'block' : 'none';
    });

    // Botón calcular
    const btn = document.getElementById('m1_calcBtn');
    if (btn) btn.addEventListener('click', calcular);

    // Botón sensibilidad
    const btnSens = document.getElementById('m1_sensBtn');
    if (btnSens) btnSens.addEventListener('click', analizarSensibilidad);
  }

  /* ── Leer parámetros del formulario ──────────────────────── */
  function leerParams() {
    const A = [];
    for (let i = 0; i < 3; i++) {
      const row = [];
      for (let j = 0; j < 3; j++)
        row.push(parseFloat(document.getElementById(`m1_a${i}${j}`).value) || 0);
      A.push(row);
    }
    const b = [];
    for (let i = 0; i < 3; i++)
      b.push(parseFloat(document.getElementById(`m1_b${i}`).value) || 0);

    return {
      A, b,
      method:  document.getElementById('m1_method').value,
      tol:     parseFloat(document.getElementById('m1_tol').value) || 1e-6,
      maxIter: parseInt(document.getElementById('m1_maxIter').value)  || 100,
      omega:   parseFloat(document.getElementById('m1_omega').value)  || 1.25,
    };
  }

  /* ── Función principal ───────────────────────────────────── */
  function calcular() {
    const out = document.getElementById('m1_results');
    out.classList.remove('hidden');
    out.innerHTML = '<div class="text-center py-3"><div class="loading-spinner" style="display:inline-block"></div><span class="ms-2 text-secondary-custom">Calculando...</span></div>';

    setTimeout(() => {
      try {
        const p = leerParams();
        let resultado;

        switch (p.method) {
          case 'jacobi':   resultado = metodoJacobi(p.A, p.b, p.tol, p.maxIter); break;
          case 'gauss':    resultado = metodoGaussSeidel(p.A, p.b, p.tol, p.maxIter); break;
          case 'sor':      resultado = metodoSOR(p.A, p.b, p.tol, p.maxIter, p.omega); break;
          case 'lu':       resultado = metodoLU(p.A, p.b); break;
          case 'cg':       resultado = metodoGradConjugado(p.A, p.b, p.tol, p.maxIter); break;
          default:         throw new Error('Método no reconocido');
        }

        renderResultados(resultado, p);
      } catch (err) {
        out.innerHTML = `<div class="error-box">⚠ Error: ${err.message}</div>`;
      }
    }, 50);
  }

  /* ══════════════════════════════════════════════════════════
     MÉTODO DE JACOBI
     x_i^(k+1) = (b_i - Σ_{j≠i} a_ij * x_j^(k)) / a_ii
  ══════════════════════════════════════════════════════════ */
  function metodoJacobi(A, b, tol, maxIter) {
    const n = A.length;
    let x = new Array(n).fill(0);
    const iters = [];

    for (let k = 0; k < maxIter; k++) {
      const xNew = new Array(n).fill(0);
      for (let i = 0; i < n; i++) {
        if (Math.abs(A[i][i]) < 1e-14) throw new Error(`Diagonal nula en fila ${i+1}. Reorganiza el sistema.`);
        let suma = b[i];
        for (let j = 0; j < n; j++)
          if (j !== i) suma -= A[i][j] * x[j];
        xNew[i] = suma / A[i][i];
      }

      const error = vecNormInf(vecSub(xNew, x));
      iters.push({ k: k + 1, x: [...xNew], error });
      x = xNew;

      if (error < tol) return { x, iters, convergido: true, metodo: 'Jacobi' };
    }
    return { x, iters, convergido: false, metodo: 'Jacobi' };
  }

  /* ══════════════════════════════════════════════════════════
     MÉTODO DE GAUSS-SEIDEL
     x_i^(k+1) = (b_i - Σ_{j<i} a_ij*x_j^(k+1) - Σ_{j>i} a_ij*x_j^(k)) / a_ii
  ══════════════════════════════════════════════════════════ */
  function metodoGaussSeidel(A, b, tol, maxIter) {
    const n = A.length;
    let x = new Array(n).fill(0);
    const iters = [];

    for (let k = 0; k < maxIter; k++) {
      const xOld = [...x];
      for (let i = 0; i < n; i++) {
        if (Math.abs(A[i][i]) < 1e-14) throw new Error(`Diagonal nula en fila ${i+1}.`);
        let suma = b[i];
        for (let j = 0; j < n; j++)
          if (j !== i) suma -= A[i][j] * x[j];
        x[i] = suma / A[i][i];
      }

      const error = vecNormInf(vecSub(x, xOld));
      iters.push({ k: k + 1, x: [...x], error });
      if (error < tol) return { x, iters, convergido: true, metodo: 'Gauss-Seidel' };
    }
    return { x, iters, convergido: false, metodo: 'Gauss-Seidel' };
  }

  /* ══════════════════════════════════════════════════════════
     MÉTODO SOR (Successive Over-Relaxation)
     x_i^(k+1) = (1-ω)*x_i^(k) + ω*(b_i - Σ_{j≠i} a_ij*x_j) / a_ii
  ══════════════════════════════════════════════════════════ */
  function metodoSOR(A, b, tol, maxIter, omega) {
    const n = A.length;
    let x = new Array(n).fill(0);
    const iters = [];

    for (let k = 0; k < maxIter; k++) {
      const xOld = [...x];
      for (let i = 0; i < n; i++) {
        if (Math.abs(A[i][i]) < 1e-14) throw new Error(`Diagonal nula en fila ${i+1}.`);
        let suma = b[i];
        for (let j = 0; j < n; j++)
          if (j !== i) suma -= A[i][j] * x[j];
        const xGS = suma / A[i][i];
        x[i] = (1 - omega) * x[i] + omega * xGS;
      }

      const error = vecNormInf(vecSub(x, xOld));
      iters.push({ k: k + 1, x: [...x], error });
      if (error < tol) return { x, iters, convergido: true, metodo: `SOR (ω=${omega})` };
    }
    return { x, iters, convergido: false, metodo: `SOR (ω=${omega})` };
  }

  /* ══════════════════════════════════════════════════════════
     DESCOMPOSICIÓN LU (con pivoteo parcial)
     PA = LU → Ly = Pb → Ux = y
  ══════════════════════════════════════════════════════════ */
  function metodoLU(A, b) {
    const n = A.length;
    const L = Array.from({length: n}, () => new Array(n).fill(0));
    const U = copyMatrix(A);
    const P = Array.from({length: n}, (_, i) => i); // vector de permutación

    // Inicializar L con identidad
    for (let i = 0; i < n; i++) L[i][i] = 1;

    for (let col = 0; col < n; col++) {
      // Pivoteo parcial
      let maxRow = col;
      for (let row = col + 1; row < n; row++)
        if (Math.abs(U[row][col]) > Math.abs(U[maxRow][col])) maxRow = row;

      if (Math.abs(U[maxRow][col]) < 1e-14)
        throw new Error('Matriz singular o casi singular. No se puede descomponer.');

      [U[col], U[maxRow]] = [U[maxRow], U[col]];
      [P[col], P[maxRow]] = [P[maxRow], P[col]];
      // Ajustar L
      for (let k = 0; k < col; k++) {
        [L[col][k], L[maxRow][k]] = [L[maxRow][k], L[col][k]];
      }

      for (let row = col + 1; row < n; row++) {
        const factor = U[row][col] / U[col][col];
        L[row][col] = factor;
        for (let j = col; j < n; j++) U[row][j] -= factor * U[col][j];
      }
    }

    // Aplicar permutación a b
    const bp = P.map(i => b[i]);

    // Resolver Ly = bp (sustitución adelante)
    const y = forwardSubstitution(L, bp);

    // Resolver Ux = y (sustitución atrás)
    const x = backSubstitution(U, y);

    // Para LU: solo una "iteración" con el resultado final
    const error = vecNormInf(vecSub(matVecMul(A, x), b));

    return {
      x, iters: [{ k: 1, x: [...x], error }],
      convergido: true, metodo: 'Descomposición LU',
      extraData: { L, U, P }
    };
  }

  /* ══════════════════════════════════════════════════════════
     GRADIENTE CONJUGADO (solo para matrices simétricas positivas definidas)
     Minimiza f(x) = ½xᵀAx - bᵀx
  ══════════════════════════════════════════════════════════ */
  function metodoGradConjugado(A, b, tol, maxIter) {
    const n = A.length;
    let x = new Array(n).fill(0);
    let r = vecSub(b, matVecMul(A, x)); // r0 = b - Ax0
    let p = [...r];
    const iters = [];
    let rr = r.reduce((s, v) => s + v * v, 0);

    for (let k = 0; k < maxIter; k++) {
      const Ap = matVecMul(A, p);
      const pAp = p.reduce((s, v, i) => s + v * Ap[i], 0);

      if (Math.abs(pAp) < 1e-14) break;

      const alpha = rr / pAp;

      // x = x + alpha * p
      x = x.map((v, i) => v + alpha * p[i]);

      // r = r - alpha * Ap
      r = r.map((v, i) => v - alpha * Ap[i]);

      const rrNew = r.reduce((s, v) => s + v * v, 0);
      const error = Math.sqrt(rrNew);
      iters.push({ k: k + 1, x: [...x], error });

      if (error < tol) {
        return { x, iters, convergido: true, metodo: 'Gradiente Conjugado' };
      }

      const beta = rrNew / rr;
      p = p.map((v, i) => r[i] + beta * v);
      rr = rrNew;
    }
    return { x, iters, convergido: false, metodo: 'Gradiente Conjugado' };
  }

  /* ── Renderizar resultados ────────────────────────────────── */
  function renderResultados(res, p) {
    const out = document.getElementById('m1_results');
    const zonas = ['Norte', 'Centro', 'Sur'];
    const plantas = ['Planta A', 'Planta B', 'Planta C'];
    const est = res.convergido
      ? '<span class="status-indicator status-ok"><span class="pulse-dot"></span> CONVERGIÓ</span>'
      : '<span class="status-indicator status-warn">⚠ NO CONVERGIÓ</span>';

    let html = `<div class="results-container">`;

    // Estado + método
    html += `<div class="d-flex align-items-center gap-3 mb-3 flex-wrap">
      ${est}
      <span class="badge-method badge-${res.metodo.split(' ')[0].toLowerCase().replace('-','').replace('(','')}">
        ${res.metodo}
      </span>
      ${res.iters.length > 0 ? `<span class="text-muted-custom" style="font-size:0.82rem">${res.iters.length} iteración(es)</span>` : ''}
    </div>`;

    // Solución
    html += `<div class="row g-3 mb-3">`;
    res.x.forEach((val, i) => {
      html += `<div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">${zonas[i]}</div>
          <div class="result-value">${fmt2(val)}</div>
          <div class="result-label">unidades recibidas</div>
        </div>
      </div>`;
    });
    html += `</div>`;

    // Tabla de iteraciones (limitada a 20 para no saturar)
    if (res.iters.length > 0) {
      const mostrar = res.iters.length > 20
        ? [...res.iters.slice(0, 10), null, ...res.iters.slice(-5)]
        : res.iters;

      html += `<h6 class="text-cyan mt-3 mb-2" style="font-size:0.78rem;text-transform:uppercase;letter-spacing:.08em">
        Tabla de Iteraciones
      </h6>
      <div class="result-table-wrap mb-3">
        <table class="result-table">
          <thead><tr>
            <th>It.</th><th>x₁ (Norte)</th><th>x₂ (Centro)</th><th>x₃ (Sur)</th><th>Error</th>
          </tr></thead>
          <tbody>`;

      mostrar.forEach(row => {
        if (!row) {
          html += `<tr><td colspan="5" class="text-center text-muted-custom">⋮</td></tr>`;
          return;
        }
        html += `<tr>
          <td>${row.k}</td>
          <td>${fmt(row.x[0], 6)}</td>
          <td>${fmt(row.x[1], 6)}</td>
          <td>${fmt(row.x[2], 6)}</td>
          <td style="color:${row.error < 1e-3 ? '#10b981' : '#f59e0b'}">${fmt(row.error, 4)}</td>
        </tr>`;
      });
      html += `</tbody></table></div>`;
    }

    // Matrices L y U para LU
    if (res.extraData) {
      const { L, U } = res.extraData;
      html += `<div class="row g-3 mb-3">
        <div class="col-md-6">
          <div class="matrix-display">
            <div class="text-cyan mb-1" style="font-size:0.78rem;font-weight:600">Matriz L</div>
            <table>${L.map(row => `<tr>${row.map(v => `<td>${fmt(v,4)}</td>`).join('')}</tr>`).join('')}</table>
          </div>
        </div>
        <div class="col-md-6">
          <div class="matrix-display">
            <div class="text-cyan mb-1" style="font-size:0.78rem;font-weight:600">Matriz U</div>
            <table>${U.map(row => `<tr>${row.map(v => `<td>${fmt(v,4)}</td>`).join('')}</tr>`).join('')}</table>
          </div>
        </div>
      </div>`;
    }

    // Gráficos
    html += `<div class="row g-3">
      <div class="col-md-6">
        <div class="chart-wrapper" style="height:280px">
          <canvas id="m1_barChart"></canvas>
        </div>
      </div>
      <div class="col-md-6">
        <div class="chart-wrapper" style="height:280px">
          <canvas id="m1_convChart"></canvas>
        </div>
      </div>
    </div>`;

    // Interpretación
    html += `<div class="interp-box mt-3">
      📦 <strong>Interpretación:</strong> La <strong>Zona ${zonas[0]}</strong> recibe 
      <strong>${fmt2(res.x[0])}</strong> unidades,
      <strong>Zona ${zonas[1]}</strong> recibe <strong>${fmt2(res.x[1])}</strong> unidades y
      <strong>Zona ${zonas[2]}</strong> recibe <strong>${fmt2(res.x[2])}</strong> unidades.
      Total distribuido: <strong>${fmt2(res.x.reduce((s,v)=>s+v,0))}</strong> unidades.
    </div>`;

    html += `<button id="m1_sensBtn" class="btn-outline-custom mt-3">
      📊 Analizar sensibilidad (+10% demanda)
    </button><div id="m1_sensResult"></div>`;

    html += `</div>`;
    out.innerHTML = html;
    out.classList.remove('hidden');

    // Gráfico barras
    createBarChart('m1_barChart',
      zonas,
      [{ label: 'Unidades recibidas', data: res.x.map(v => parseFloat(fmt2(v))), color: 'rgba(0,212,255,0.7)', borderColor: '#00d4ff' }],
      { yLabel: 'Unidades', stacked: false }
    );

    // Gráfico convergencia
    if (res.iters.length > 1) {
      const labels = res.iters.map(r => r.k.toString());
      const errores = res.iters.map(r => r.error);
      createLineChart('m1_convChart', labels,
        [{ label: 'Error ||x^(k+1)-x^(k)||', data: errores, color: '#f59e0b', fill: false }],
        { xLabel: 'Iteración', yLabel: 'Error', yScale: { type: 'logarithmic' } }
      );
    }

    // Botón sensibilidad
    document.getElementById('m1_sensBtn')?.addEventListener('click', () => analizarSensibilidad(p, res.x));
  }

  function analizarSensibilidad(p0, xBase) {
    if (!p0 || !xBase) {
      const p = leerParams();
      let res;
      try {
        res = metodoJacobi(p.A, p.b, p.tol, p.maxIter);
        analizarSensibilidad(p, res.x);
      } catch (e) {}
      return;
    }

    // Aumentar b un 10%
    const bNew = p0.b.map(v => v * 1.1);
    let resNew;
    try {
      resNew = metodoJacobi(p0.A, bNew, p0.tol, p0.maxIter);
    } catch (e) { return; }

    const zonas = ['Norte', 'Centro', 'Sur'];
    let html = `<div class="interp-box mt-3 slide-in">
      📈 <strong>Análisis de sensibilidad (+10% demanda):</strong><br>`;
    resNew.x.forEach((v, i) => {
      const diff = v - xBase[i];
      html += `Zona ${zonas[i]}: ${fmt2(xBase[i])} → <strong>${fmt2(v)}</strong> 
               <span style="color:#10b981">(+${fmt2(diff)})</span><br>`;
    });
    html += `</div>`;
    const el = document.getElementById('m1_sensResult');
    if (el) el.innerHTML = html;
  }

  // Inicializar cuando el DOM esté listo
  document.addEventListener('DOMContentLoaded', init);
  window.Modulo1 = { init };

})();
