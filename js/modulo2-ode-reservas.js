/**
 * modulo2-ode-reservas.js — EDO: Vaciado de Reservas de Carburante
 * Métodos: Euler, Heun (Euler mejorado), Runge-Kutta 4to orden
 * Escenario: Reserva R(t) con R'(t) = entrada(t) - consumo(t)
 */

(function () {
  'use strict';

  const { fmt2, fmt4 } = window.MathUtils;
  const { createLineChart } = window.Charts;

  /* ── Inicialización ──────────────────────────────────────── */
  function init() {
    const btn = document.getElementById('m2_simBtn');
    if (btn) btn.addEventListener('click', simular);

    // Actualizar display de slider factor pánico
    const panicSlider = document.getElementById('m2_panic');
    const panicVal   = document.getElementById('m2_panic_val');
    if (panicSlider && panicVal) {
      panicSlider.addEventListener('input', () => {
        panicVal.textContent = parseFloat(panicSlider.value).toFixed(1) + 'x';
      });
    }
  }

  /* ── Leer parámetros ─────────────────────────────────────── */
  function leerParams() {
    return {
      R0:      parseFloat(document.getElementById('m2_R0').value)     || 10000,
      entrada: parseFloat(document.getElementById('m2_entrada').value)|| 500,
      consumo: parseFloat(document.getElementById('m2_consumo').value)|| 800,
      panic:   parseFloat(document.getElementById('m2_panic').value)  || 1.0,
      dias:    parseInt(document.getElementById('m2_dias').value)      || 30,
      h:       parseFloat(document.getElementById('m2_h').value)       || 1.0,
    };
  }

  /* ── Derivada: R'(t) = entrada - consumo*panic ───────────── */
  function dR(entrada, consumoEfectivo) {
    return entrada - consumoEfectivo;
  }

  /* ══════════════════════════════════════════════════════════
     MÉTODO DE EULER
     R(t+h) = R(t) + h * f(t, R(t))
  ══════════════════════════════════════════════════════════ */
  function euler(R0, entrada, consumoEfectivo, dias, h) {
    const resultados = [{ t: 0, R: R0 }];
    let R = R0;
    for (let t = h; t <= dias + h * 0.01; t += h) {
      R = R + h * dR(entrada, consumoEfectivo);
      if (R < 0) R = 0;
      resultados.push({ t: parseFloat(t.toFixed(4)), R });
    }
    return resultados;
  }

  /* ══════════════════════════════════════════════════════════
     MÉTODO DE HEUN (Euler Mejorado / Predictor-Corrector)
     k1 = f(t, R)
     k2 = f(t+h, R + h*k1)
     R(t+h) = R(t) + h/2*(k1 + k2)
  ══════════════════════════════════════════════════════════ */
  function heun(R0, entrada, consumoEfectivo, dias, h) {
    const resultados = [{ t: 0, R: R0 }];
    let R = R0;
    const f = () => dR(entrada, consumoEfectivo); // f no depende de t ni R en este modelo
    for (let t = h; t <= dias + h * 0.01; t += h) {
      const k1 = f();
      const k2 = f(); // misma expresión (puede extenderse a f no-autónoma)
      R = R + h / 2 * (k1 + k2);
      if (R < 0) R = 0;
      resultados.push({ t: parseFloat(t.toFixed(4)), R });
    }
    return resultados;
  }

  /* ══════════════════════════════════════════════════════════
     RUNGE-KUTTA 4to ORDEN
     k1 = f(t,      R)
     k2 = f(t+h/2,  R + h/2*k1)
     k3 = f(t+h/2,  R + h/2*k2)
     k4 = f(t+h,    R + h*k3)
     R(t+h) = R(t) + h/6*(k1 + 2k2 + 2k3 + k4)
  ══════════════════════════════════════════════════════════ */
  function rk4(R0, entrada, consumoEfectivo, dias, h) {
    const resultados = [{ t: 0, R: R0 }];
    let R = R0;
    const f = (t, r) => dR(entrada, consumoEfectivo); // autónoma
    for (let t = h; t <= dias + h * 0.01; t += h) {
      const tPrev = t - h;
      const k1 = f(tPrev,       R);
      const k2 = f(tPrev + h/2, R + h/2 * k1);
      const k3 = f(tPrev + h/2, R + h/2 * k2);
      const k4 = f(tPrev + h,   R + h   * k3);
      R = R + h / 6 * (k1 + 2 * k2 + 2 * k3 + k4);
      if (R < 0) R = 0;
      resultados.push({ t: parseFloat(t.toFixed(4)), R });
    }
    return resultados;
  }

  /* ── Función principal ───────────────────────────────────── */
  function simular() {
    const out = document.getElementById('m2_results');
    out.classList.remove('hidden');
    out.innerHTML = '<div class="text-center py-3"><span class="text-secondary-custom">Simulando...</span></div>';

    setTimeout(() => {
      try {
        const p = leerParams();
        const consumoEfectivo = p.consumo * p.panic;
        const nivelCritico = p.R0 * 0.20;

        const resEuler = euler(p.R0, p.entrada, consumoEfectivo, p.dias, p.h);
        const resHeun  = heun(p.R0, p.entrada, consumoEfectivo, p.dias, p.h);
        const resRK4   = rk4(p.R0, p.entrada, consumoEfectivo, p.dias, p.h);

        // Encontrar día crítico para RK4
        const diaCritico = resRK4.find(r => r.R <= nivelCritico);

        renderResultados(p, resEuler, resHeun, resRK4, nivelCritico, diaCritico);
      } catch (err) {
        out.innerHTML = `<div class="error-box">⚠ Error: ${err.message}</div>`;
      }
    }, 50);
  }

  function renderResultados(p, resEuler, resHeun, resRK4, nivelCritico, diaCritico) {
    const out = document.getElementById('m2_results');
    const Rfinal_rk4 = resRK4[resRK4.length - 1].R;
    const porcentaje = (Rfinal_rk4 / p.R0 * 100).toFixed(1);

    let nivelClass = 'ok';
    if (Rfinal_rk4 <= nivelCritico) nivelClass = 'critical';
    else if (Rfinal_rk4 <= p.R0 * 0.5) nivelClass = 'warn';

    let html = `<div class="results-container">`;

    // Indicadores
    html += `<div class="row g-3 mb-3">
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">Reserva final (RK4)</div>
          <div class="result-value" style="color:${nivelClass === 'critical' ? '#ef4444' : nivelClass === 'warn' ? '#f59e0b' : '#10b981'}">${fmt2(Rfinal_rk4)}</div>
          <div class="result-label">litros</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">Nivel crítico</div>
          <div class="result-value text-orange">${fmt2(nivelCritico)}</div>
          <div class="result-label">20% de R₀</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">Día crítico (RK4)</div>
          <div class="result-value ${diaCritico ? 'text-red' : 'text-green'}">${diaCritico ? fmt2(diaCritico.t) : 'No alcanzado'}</div>
          <div class="result-label">${diaCritico ? '⚠ Nivel de alerta' : '✓ Sin crisis'}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">% restante</div>
          <div class="result-value">${porcentaje}%</div>
          <div class="level-bar mt-1">
            <div class="level-fill ${nivelClass}" style="width:${Math.min(porcentaje,100)}%"></div>
          </div>
        </div>
      </div>
    </div>`;

    // Gráfico
    html += `<div class="chart-wrapper mb-3" style="height:350px">
      <canvas id="m2_lineChart"></canvas>
    </div>`;

    // Tabla (solo mostrar cada 5 pasos para no saturar)
    const step = Math.max(1, Math.floor(resRK4.length / 20));
    const filas = resRK4.filter((_, i) => i % step === 0 || i === resRK4.length - 1);

    html += `<h6 class="text-cyan mb-2" style="font-size:0.78rem;text-transform:uppercase;letter-spacing:.08em">Tabla de valores</h6>
    <div class="result-table-wrap mb-3">
      <table class="result-table">
        <thead><tr><th>Día</th><th>Euler (L)</th><th>Heun (L)</th><th>RK4 (L)</th><th>Diferencia E-RK4</th></tr></thead>
        <tbody>`;

    filas.forEach((row, idx) => {
      const eu = resEuler[Math.min(idx * step, resEuler.length - 1)].R;
      const hu = resHeun[Math.min(idx * step, resHeun.length - 1)].R;
      const rk = row.R;
      const difERK = Math.abs(eu - rk);
      html += `<tr>
        <td>${fmt2(row.t)}</td>
        <td>${fmt2(eu)}</td>
        <td>${fmt2(hu)}</td>
        <td style="color:#10b981">${fmt2(rk)}</td>
        <td style="color:${difERK > 100 ? '#f59e0b' : '#475569'}">${fmt2(difERK)}</td>
      </tr>`;
    });
    html += `</tbody></table></div>`;

    // Interpretación
    const consumoEfectivo = p.consumo * p.panic;
    const tasaNet = p.entrada - consumoEfectivo;
    html += `<div class="interp-box">
      ⛽ <strong>Análisis:</strong> La tasa neta de cambio es 
      <strong>${fmt2(tasaNet)}</strong> litros/día 
      (${tasaNet < 0 ? '📉 decreciendo' : '📈 creciendo'}).
      ${diaCritico
        ? `Con RK4, la reserva alcanza el nivel crítico (${fmt2(nivelCritico)} L) el día <strong>${fmt2(diaCritico.t)}</strong>.`
        : `La reserva <strong>NO alcanza</strong> el nivel crítico en ${p.dias} días.`
      }
      Con factor de pánico ${p.panic}x, el consumo efectivo es <strong>${fmt2(consumoEfectivo)}</strong> L/día.
    </div>`;

    // Análisis doble consumo
    const consumoDoble = p.consumo * 2;
    const tasaDoble = p.entrada - consumoDoble;
    const resRK4_doble = rk4(p.R0, p.entrada, consumoDoble, p.dias, p.h);
    const diaCriticoDoble = resRK4_doble.find(r => r.R <= p.R0 * 0.2);
    html += `<div class="warning-box">
      📊 <strong>¿Qué pasa si el consumo se duplica?</strong>
      Tasa neta: ${fmt2(tasaDoble)} L/día.
      ${diaCriticoDoble
        ? `Nivel crítico alcanzado el día <strong>${fmt2(diaCriticoDoble.t)}</strong>.`
        : `Aún así la reserva aguanta los ${p.dias} días.`
      }
    </div>`;

    html += `</div>`;
    out.innerHTML = html;

    // Crear gráfico
    const labels = resRK4.map(r => fmt2(r.t));
    createLineChart('m2_lineChart', labels, [
      { label: 'Euler',    data: resEuler.map(r=>r.R), color: '#ef4444', fill: false },
      { label: 'Heun',     data: resHeun.map(r=>r.R),  color: '#f59e0b', fill: false },
      { label: 'RK4',      data: resRK4.map(r=>r.R),   color: '#10b981', fill: true, fillColor: 'rgba(16,185,129,0.06)' },
    ], {
      xLabel: 'Días',
      yLabel: 'Reserva (litros)',
      hLines: [{ value: p.R0 * 0.2, color: '#ef4444', label: `Nivel crítico (${fmt2(p.R0*0.2)} L)` }],
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.Modulo2 = { init };

})();
