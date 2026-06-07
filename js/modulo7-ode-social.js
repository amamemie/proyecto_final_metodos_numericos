/**
 * modulo7-ode-social.js — Dinámica Social: Difusión de Descontento
 * Modelo N-M-D (Neutrales, Manifestantes, Mediadores)
 * Métodos: Heun, RK4
 */

(function () {
  'use strict';

  const { fmt2, fmt4 } = window.MathUtils;
  const { createLineChart } = window.Charts;

  function init() {
    document.getElementById('m7_simBtn')?.addEventListener('click', simular);
    document.getElementById('m7_noMedBtn')?.addEventListener('click', escenarioSinMediadores);
    document.getElementById('m7_dialogBtn')?.addEventListener('click', escenarioDialogo);

    // Conectar sliders con campos numéricos
    ['N0','M0','D0','a','b','c','k','r'].forEach(id => {
      const slider = document.getElementById(`m7_${id}_sl`);
      const input  = document.getElementById(`m7_${id}`);
      if (slider && input) {
        slider.addEventListener('input', () => { input.value = slider.value; });
        input.addEventListener('input', () => { slider.value = input.value; });
      }
    });
  }

  function leerParams() {
    const g = id => parseFloat(document.getElementById(id)?.value) || 0;
    return {
      N0:     g('m7_N0')   || 900,
      M0:     g('m7_M0')   || 80,
      D0:     g('m7_D0')   || 20,
      a:      g('m7_a')    || 0.002,
      b:      g('m7_b')    || 0.05,
      c:      g('m7_c')    || 0.003,
      k:      g('m7_k')    || 0.01,
      r:      g('m7_r')    || 0.02,
      dias:   g('m7_dias') || 60,
      h:      g('m7_h')    || 0.5,
      method: document.getElementById('m7_method')?.value || 'rk4',
    };
  }

  /* ══════════════════════════════════════════════════════════
     SISTEMA DE ODEs N-M-D
     N'(t) = -a·N·M + b·D
     M'(t) =  a·N·M - c·M·D
     D'(t) =  k·M   - r·D
  ══════════════════════════════════════════════════════════ */
  function derivadas(N, M, D, a, b, c, k, r) {
    const dN = -a * N * M + b * D;
    const dM =  a * N * M - c * M * D;
    const dD =  k * M     - r * D;
    return { dN, dM, dD };
  }

  /* ── HEUN ────────────────────────────────────────────────── */
  function simHeun(p) {
    const { N0, M0, D0, a, b, c, k, r, dias, h } = p;
    const resultados = [{ t: 0, N: N0, M: M0, D: D0 }];
    let N = N0, M = M0, D = D0;

    for (let t = h; t <= dias + h * 0.01; t += h) {
      // Predictor (Euler)
      const d1 = derivadas(N, M, D, a, b, c, k, r);
      const Np = Math.max(0, N + h * d1.dN);
      const Mp = Math.max(0, M + h * d1.dM);
      const Dp = Math.max(0, D + h * d1.dD);

      // Corrector
      const d2 = derivadas(Np, Mp, Dp, a, b, c, k, r);
      N = Math.max(0, N + h / 2 * (d1.dN + d2.dN));
      M = Math.max(0, M + h / 2 * (d1.dM + d2.dM));
      D = Math.max(0, D + h / 2 * (d1.dD + d2.dD));

      resultados.push({ t: parseFloat(t.toFixed(2)), N, M, D });
    }
    return resultados;
  }

  /* ── RK4 ─────────────────────────────────────────────────── */
  function simRK4(p) {
    const { N0, M0, D0, a, b, c, k, r, dias, h } = p;
    const resultados = [{ t: 0, N: N0, M: M0, D: D0 }];
    let N = N0, M = M0, D = D0;

    for (let t = h; t <= dias + h * 0.01; t += h) {
      const k1 = derivadas(N,                M,                D,                a, b, c, k, r);
      const k2 = derivadas(N+h/2*k1.dN,     M+h/2*k1.dM,     D+h/2*k1.dD,     a, b, c, k, r);
      const k3 = derivadas(N+h/2*k2.dN,     M+h/2*k2.dM,     D+h/2*k2.dD,     a, b, c, k, r);
      const k4 = derivadas(N+h  *k3.dN,     M+h  *k3.dM,     D+h  *k3.dD,     a, b, c, k, r);

      N = Math.max(0, N + h/6*(k1.dN + 2*k2.dN + 2*k3.dN + k4.dN));
      M = Math.max(0, M + h/6*(k1.dM + 2*k2.dM + 2*k3.dM + k4.dM));
      D = Math.max(0, D + h/6*(k1.dD + 2*k2.dD + 2*k3.dD + k4.dD));

      resultados.push({ t: parseFloat(t.toFixed(2)), N, M, D });
    }
    return resultados;
  }

  function escenarioSinMediadores() {
    setVal('m7_D0', 0, 'm7_D0_sl');
    setVal('m7_k',  0, 'm7_k_sl');
    simular();
  }

  function escenarioDialogo() {
    setVal('m7_c', 0.008, 'm7_c_sl');
    setVal('m7_k', 0.05,  'm7_k_sl');
    setVal('m7_D0', 50,   'm7_D0_sl');
    simular();
  }

  function setVal(id, val, slId) {
    const el = document.getElementById(id);
    const sl = document.getElementById(slId);
    if (el) el.value = val;
    if (sl) sl.value = val;
  }

  function simular() {
    const out = document.getElementById('m7_results');
    out.classList.remove('hidden');
    try {
      const p = leerParams();

      if (p.N0 + p.M0 + p.D0 <= 0) throw new Error('Las poblaciones iniciales deben ser positivas.');

      const resRK4  = simRK4(p);
      const resHeun = simHeun(p);

      // Usar el método seleccionado para visualizar
      const res = p.method === 'heun' ? resHeun : resRK4;

      renderResultados(res, resRK4, resHeun, p);
    } catch (err) {
      out.innerHTML = `<div class="error-box">⚠ ${err.message}</div>`;
    }
  }

  function renderResultados(res, resRK4, resHeun, p) {
    const out = document.getElementById('m7_results');

    // Pico de manifestantes
    let picoDia = 0, picoM = res[0].M;
    res.forEach(r => { if (r.M > picoM) { picoM = r.M; picoDia = r.t; } });

    // ¿Se estabiliza? (última décima vs segunda decima del tiempo)
    const ultParte  = res.slice(-Math.floor(res.length / 10));
    const mFinal    = ultParte.reduce((s, r) => s + r.M, 0) / ultParte.length;
    const mMedio    = res[Math.floor(res.length / 2)].M;
    const estabiliza = Math.abs(mFinal - mMedio) / (mMedio || 1) < 0.2;

    const Nfinal = res[res.length - 1].N;
    const Mfinal = res[res.length - 1].M;
    const Dfinal = res[res.length - 1].D;

    let html = `<div class="results-container">`;

    // Indicadores
    html += `<div class="row g-3 mb-3">
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">¿Conflicto se estabiliza?</div>
          <div class="result-value mt-1">
            <span class="status-indicator ${estabiliza ? 'status-ok' : 'status-error'}">
              <span class="pulse-dot"></span> ${estabiliza ? 'SÍ' : 'NO'}
            </span>
          </div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">Pico de manifestantes</div>
          <div class="result-value text-orange">${Math.round(picoM)}</div>
          <div class="result-label">en el día ${picoDia}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">Neutrales al final</div>
          <div class="result-value text-cyan">${Math.round(Nfinal)}</div>
        </div>
      </div>
      <div class="col-md-3">
        <div class="result-panel text-center">
          <div class="result-label">Mediadores al final</div>
          <div class="result-value text-green">${Math.round(Dfinal)}</div>
        </div>
      </div>
    </div>`;

    // Gráfico
    html += `<div class="chart-wrapper mb-3" style="height:360px">
      <canvas id="m7_lineChart"></canvas>
    </div>`;

    // Comparación Heun vs RK4 (error en M final)
    const errHeunRK4 = Math.abs(resHeun[resHeun.length-1].M - resRK4[resRK4.length-1].M);
    html += `<div class="row g-2 mb-3">
      <div class="col-md-6">
        <div class="result-panel">
          <div class="result-label mb-1">Comparación Heun vs RK4</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:0.85rem;color:#94a3b8">
            M final (Heun): ${fmt2(resHeun[resHeun.length-1].M)}<br>
            M final (RK4): ${fmt2(resRK4[resRK4.length-1].M)}<br>
            Diferencia: <span style="color:${errHeunRK4 > 1 ? '#f59e0b' : '#10b981'}">${fmt4(errHeunRK4)}</span>
          </div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="result-panel">
          <div class="result-label mb-1">Parámetros del modelo</div>
          <div style="font-family:'JetBrains Mono',monospace;font-size:0.82rem;color:#94a3b8">
            a=${p.a} (contagio) | b=${p.b} (retorno)<br>
            c=${p.c} (diálogo) | k=${p.k} (reacción)<br>
            r=${p.r} (desgaste)
          </div>
        </div>
      </div>
    </div>`;

    // Tabla (cada N pasos)
    const step = Math.max(1, Math.floor(res.length / 15));
    const filas = res.filter((_, i) => i % step === 0 || i === res.length - 1);
    html += `<div class="result-table-wrap mb-3">
      <table class="result-table">
        <thead><tr><th>Día</th><th>N(t) Neutrales</th><th>M(t) Manifestantes</th><th>D(t) Mediadores</th></tr></thead>
        <tbody>`;
    filas.forEach(row => {
      html += `<tr>
        <td>${fmt2(row.t)}</td>
        <td style="color:#00d4ff">${Math.round(row.N)}</td>
        <td style="color:#ef4444">${Math.round(row.M)}</td>
        <td style="color:#10b981">${Math.round(row.D)}</td>
      </tr>`;
    });
    html += `</tbody></table></div>`;

    // Interpretación
    const escenario = p.D0 === 0 && p.k === 0
      ? 'sin mediadores'
      : p.c > 0.005 ? 'de diálogo efectivo' : 'base';

    html += `<div class="interp-box">
      👥 <strong>Escenario ${escenario}:</strong> La población de manifestantes 
      alcanza su pico de <strong>${Math.round(picoM)} personas</strong> en el día 
      <strong>${picoDia}</strong>.
      ${estabiliza
        ? `El sistema <strong>converge hacia un equilibrio</strong> con ${Math.round(Mfinal)} manifestantes al día ${p.dias}.`
        : `El conflicto <strong>no se estabiliza</strong>; los manifestantes siguen siendo ${Math.round(Mfinal)} al día ${p.dias}.`
      }
      ${p.D0 === 0 ? ' ⚠️ Sin mediadores, el conflicto tiende a perpetuarse.' : ''}
    </div>`;

    html += `</div>`;
    out.innerHTML = html;

    // Crear gráfico
    const labels = res.map(r => fmt2(r.t));
    createLineChart('m7_lineChart', labels, [
      { label: 'N(t) Neutrales',     data: res.map(r => Math.round(r.N)), color: '#00d4ff', fill: false },
      { label: 'M(t) Manifestantes', data: res.map(r => Math.round(r.M)), color: '#ef4444', fill: true, fillColor: 'rgba(239,68,68,0.05)' },
      { label: 'D(t) Mediadores',    data: res.map(r => Math.round(r.D)), color: '#10b981', fill: false },
    ], {
      xLabel: 'Días',
      yLabel: 'Personas',
    });
  }

  document.addEventListener('DOMContentLoaded', init);
  window.Modulo7 = { init };

})();
