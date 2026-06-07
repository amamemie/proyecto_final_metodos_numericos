/**
 * modulo4-integracion.js — Integración Numérica
 * Métodos: Trapecio, Simpson 1/3, Simpson 3/8
 * Escenario: Costo acumulado y pérdida del poder adquisitivo familiar
 */

(function () {
  'use strict';

  const { fmt2, fmt4 } = window.MathUtils;
  const { createAreaChart, createBarChart } = window.Charts;

  function init() {
    document.getElementById('m4_calcBtn')?.addEventListener('click', calcular);
  }

  function leerParams() {
    // Leer precios diarios del textarea (o valores por defecto)
    const raw = document.getElementById('m4_precios').value || '';
    let precios = raw.split(',').map(v => parseFloat(v.trim())).filter(isFinite);
    if (precios.length < 2) {
      // Generar curva de precios interpolada de 30 días con los datos del módulo 3
      precios = generarPrecios30Dias();
    }

    return {
      precios,
      ingreso:    parseFloat(document.getElementById('m4_ingreso').value)  || 3000,
      nSubint:    parseInt(document.getElementById('m4_n').value)          || precios.length - 1,
    };
  }

  function generarPrecios30Dias() {
    // Interpolación lineal simple entre los datos del módulo 3
    const xKnown = [1, 5, 10, 15, 20, 30];
    const yKnown = [8, 10, 13, 16, 19, 22];
    const precios = [];
    for (let d = 1; d <= 30; d++) {
      // Encontrar segmento
      let p = yKnown[0];
      for (let i = 0; i < xKnown.length - 1; i++) {
        if (d >= xKnown[i] && d <= xKnown[i + 1]) {
          const t = (d - xKnown[i]) / (xKnown[i + 1] - xKnown[i]);
          p = yKnown[i] + t * (yKnown[i + 1] - yKnown[i]);
          break;
        }
      }
      precios.push(p);
    }
    return precios;
  }

  /* ══════════════════════════════════════════════════════════
     REGLA DEL TRAPECIO
     ∫ f dx ≈ h/2 * [f(x0) + 2f(x1) + ... + 2f(xn-1) + f(xn)]
  ══════════════════════════════════════════════════════════ */
  function trapecio(y, h) {
    const n = y.length - 1;
    let suma = y[0] + y[n];
    for (let i = 1; i < n; i++) suma += 2 * y[i];
    return (h / 2) * suma;
  }

  /* ══════════════════════════════════════════════════════════
     SIMPSON 1/3 (n debe ser par)
     ∫ f dx ≈ h/3 * [f(x0) + 4f(x1) + 2f(x2) + 4f(x3) + ... + f(xn)]
  ══════════════════════════════════════════════════════════ */
  function simpson13(y, h) {
    let n = y.length - 1;
    if (n % 2 !== 0) { y = [...y, y[y.length - 1]]; n++; } // ajustar si impar
    let suma = y[0] + y[n];
    for (let i = 1; i < n; i++) suma += (i % 2 === 0 ? 2 : 4) * y[i];
    return (h / 3) * suma;
  }

  /* ══════════════════════════════════════════════════════════
     SIMPSON 3/8 (n debe ser múltiplo de 3)
     ∫ f dx ≈ 3h/8 * [f(x0) + 3f(x1) + 3f(x2) + 2f(x3) + ... + f(xn)]
  ══════════════════════════════════════════════════════════ */
  function simpson38(y, h) {
    let n = y.length - 1;
    // Ajustar a múltiplo de 3
    while (n % 3 !== 0) { y = [...y, y[y.length - 1]]; n++; }
    let suma = y[0] + y[n];
    for (let i = 1; i < n; i++) {
      suma += (i % 3 === 0 ? 2 : 3) * y[i];
    }
    return (3 * h / 8) * suma;
  }

  function calcular() {
    const out = document.getElementById('m4_results');
    out.classList.remove('hidden');
    try {
      const p = leerParams();
      const { precios, ingreso } = p;
      const n = precios.length - 1;
      const h = 1; // 1 día por subintervalo
      const dias = precios.length;

      // Calcular integrales
      const gastTrap  = trapecio(precios, h);
      const gastSimp1 = simpson13([...precios], h);
      const gastSimp3 = simpson38([...precios], h);

      // Gasto sin inflación (precio inicial × días)
      const gastSinInflacion = precios[0] * dias;

      // Pérdida de poder adquisitivo (usando RK4 = Simpson 1/3 como referencia)
      const perdida = gastSimp1 - gastSinInflacion;
      const perdidaPct = (perdida / ingreso * 100);

      renderResultados(p, precios, dias, gastTrap, gastSimp1, gastSimp3, gastSinInflacion, perdida, perdidaPct);
    } catch (err) {
      out.innerHTML = `<div class="error-box">⚠ ${err.message}</div>`;
    }
  }

  function renderResultados(p, precios, dias, gT, gS1, gS3, gSin, perdida, perdidaPct) {
    const out = document.getElementById('m4_results');
    const labels = Array.from({length: dias}, (_, i) => `Día ${i + 1}`);

    let html = `<div class="results-container">`;

    // Tabla comparativa
    html += `<h6 class="text-cyan mb-2" style="font-size:0.78rem;text-transform:uppercase;letter-spacing:.08em">Gasto Acumulado por Método</h6>
    <div class="result-table-wrap mb-3">
      <table class="result-table">
        <thead><tr><th>Método</th><th>Gasto Total (Bs.)</th><th>Error vs Trapecio</th></tr></thead>
        <tbody>
          <tr><td>Regla del Trapecio</td><td class="text-cyan">${fmt2(gT)}</td><td>—</td></tr>
          <tr><td>Simpson 1/3</td><td class="text-green">${fmt2(gS1)}</td><td>${fmt4(Math.abs(gS1-gT))}</td></tr>
          <tr><td>Simpson 3/8</td><td class="text-purple">${fmt2(gS3)}</td><td>${fmt4(Math.abs(gS3-gT))}</td></tr>
          <tr style="border-top:1px solid rgba(0,212,255,0.2)">
            <td>Sin inflación</td><td class="text-orange">${fmt2(gSin)}</td><td>—</td></tr>
        </tbody>
      </table>
    </div>`;

    // Indicadores de pérdida
    html += `<div class="row g-3 mb-3">
      <div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">Gasto real (Simpson 1/3)</div>
          <div class="result-value text-cyan">${fmt2(gS1)} Bs.</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">Pérdida por inflación</div>
          <div class="result-value text-red">+${fmt2(perdida)} Bs.</div>
        </div>
      </div>
      <div class="col-md-4">
        <div class="result-panel text-center">
          <div class="result-label">% del ingreso mensual</div>
          <div class="result-value" style="color:${perdidaPct > 100 ? '#ef4444' : '#f59e0b'}">${fmt2(perdidaPct)}%</div>
        </div>
      </div>
    </div>`;

    // Gráficos
    html += `<div class="row g-3 mb-3">
      <div class="col-md-7">
        <div class="chart-wrapper" style="height:280px">
          <canvas id="m4_areaChart"></canvas>
        </div>
      </div>
      <div class="col-md-5">
        <div class="chart-wrapper" style="height:280px">
          <canvas id="m4_barChart"></canvas>
        </div>
      </div>
    </div>`;

    // Interpretación
    html += `<div class="interp-box">
      💸 <strong>La familia gastó <span style="color:#ef4444">${fmt2(gS1)} Bs.</span> en ${dias} días</strong>,
      cuando sin inflación hubiera gastado <strong>${fmt2(gSin)} Bs.</strong><br>
      Esto representa una <strong>pérdida de ${fmt2(perdidaPct)}%</strong> de su ingreso mensual 
      de ${fmt2(p.ingreso)} Bs., equivalente a <strong>${fmt2(perdida)} Bs. adicionales</strong>.
      ${perdidaPct > 100 ? '<br>⚠️ <strong>El gasto supera el ingreso mensual declarado.</strong>' : ''}
    </div>`;

    html += `</div>`;
    out.innerHTML = html;

    // Gráfico de área
    createAreaChart('m4_areaChart', labels, precios, {
      dataLabel: 'Precio diario (Bs.)',
      xLabel: 'Día',
      yLabel: 'Precio (Bs.)',
    });

    // Gráfico de barras
    createBarChart('m4_barChart',
      ['Trapecio', 'Simpson 1/3', 'Simpson 3/8', 'Sin inflación'],
      [
        { label: 'Gasto (Bs.)', data: [gT, gS1, gS3, gSin],
          color: ['rgba(0,212,255,0.6)', 'rgba(16,185,129,0.6)', 'rgba(139,92,246,0.6)', 'rgba(245,158,11,0.6)'],
          borderColor: ['#00d4ff', '#10b981', '#8b5cf6', '#f59e0b'] }
      ],
      { yLabel: 'Bs.' }
    );
  }

  document.addEventListener('DOMContentLoaded', init);
  window.Modulo4 = { init };

})();
