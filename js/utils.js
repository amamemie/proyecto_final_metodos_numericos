/**
 * utils.js — Funciones matemáticas comunes
 * Simulación Numérica de Crisis
 * Todas las funciones son puras, sin efectos secundarios en la UI.
 */

/* ── Operaciones con matrices ─────────────────────────────── */

/**
 * Multiplica matriz A (n×m) por vector x (m×1)
 * @param {number[][]} A - Matriz
 * @param {number[]}   x - Vector
 * @returns {number[]}   resultado vector
 */
function matVecMul(A, x) {
  const n = A.length;
  const result = new Array(n).fill(0);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < A[i].length; j++)
      result[i] += A[i][j] * x[j];
  return result;
}

/**
 * Multiplica dos matrices A (n×m) y B (m×p)
 */
function matMul(A, B) {
  const n = A.length, m = B.length, p = B[0].length;
  const C = Array.from({length: n}, () => new Array(p).fill(0));
  for (let i = 0; i < n; i++)
    for (let k = 0; k < m; k++)
      for (let j = 0; j < p; j++)
        C[i][j] += A[i][k] * B[k][j];
  return C;
}

/**
 * Transpuesta de una matriz
 */
function transpose(A) {
  const n = A.length, m = A[0].length;
  return Array.from({length: m}, (_, i) => Array.from({length: n}, (_, j) => A[j][i]));
}

/**
 * Suma vectorial
 */
function vecAdd(a, b) { return a.map((v, i) => v + b[i]); }

/**
 * Resta vectorial
 */
function vecSub(a, b) { return a.map((v, i) => v - b[i]); }

/**
 * Multiplicación escalar por vector
 */
function vecScale(a, s) { return a.map(v => v * s); }

/**
 * Producto punto entre dos vectores
 */
function dotProduct(a, b) { return a.reduce((s, v, i) => s + v * b[i], 0); }

/**
 * Norma euclidiana de un vector
 */
function vecNorm2(v) { return Math.sqrt(v.reduce((s, x) => s + x * x, 0)); }

/**
 * Norma infinita de un vector
 */
function vecNormInf(v) { return Math.max(...v.map(Math.abs)); }

/**
 * Norma 1 de una matriz (máxima suma de columna)
 */
function matNorm1(A) {
  const n = A.length, m = A[0].length;
  let max = 0;
  for (let j = 0; j < m; j++) {
    let col = 0;
    for (let i = 0; i < n; i++) col += Math.abs(A[i][j]);
    if (col > max) max = col;
  }
  return max;
}

/**
 * Norma infinita de una matriz (máxima suma de fila)
 */
function matNormInf(A) {
  return Math.max(...A.map(row => row.reduce((s, v) => s + Math.abs(v), 0)));
}

/**
 * Crea una copia profunda de una matriz
 */
function copyMatrix(A) { return A.map(row => [...row]); }

/**
 * Crea la matriz identidad de tamaño n
 */
function identity(n) {
  return Array.from({length: n}, (_, i) => Array.from({length: n}, (_, j) => (i === j ? 1 : 0)));
}

/**
 * Inversión de una matriz n×n (eliminación de Gauss-Jordan)
 * @returns {number[][]|null} inversa o null si es singular
 */
function invertMatrix(A) {
  const n = A.length;
  const aug = A.map((row, i) => [...row, ...identity(n)[i]]);

  for (let col = 0; col < n; col++) {
    // Pivoteo parcial
    let maxRow = col;
    for (let row = col + 1; row < n; row++)
      if (Math.abs(aug[row][col]) > Math.abs(aug[maxRow][col])) maxRow = row;
    [aug[col], aug[maxRow]] = [aug[maxRow], aug[col]];

    const pivot = aug[col][col];
    if (Math.abs(pivot) < 1e-14) return null; // singular

    for (let j = col; j < 2 * n; j++) aug[col][j] /= pivot;

    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = aug[row][col];
      for (let j = col; j < 2 * n; j++) aug[row][j] -= factor * aug[col][j];
    }
  }

  return aug.map(row => row.slice(n));
}

/**
 * Número de condición κ(A) usando norma infinita
 * κ = ||A||∞ · ||A⁻¹||∞
 * @returns {number} número de condición o Infinity si singular
 */
function conditionNumber(A) {
  const invA = invertMatrix(A);
  if (!invA) return Infinity;
  return matNormInf(A) * matNormInf(invA);
}

/* ── Resolver sistema triangular ──────────────────────────── */

/**
 * Sustitución hacia adelante (L triangular inferior)
 * Lx = b
 */
function forwardSubstitution(L, b) {
  const n = L.length;
  const x = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    let sum = b[i];
    for (let j = 0; j < i; j++) sum -= L[i][j] * x[j];
    x[i] = sum / L[i][i];
  }
  return x;
}

/**
 * Sustitución hacia atrás (U triangular superior)
 * Ux = b
 */
function backSubstitution(U, b) {
  const n = U.length;
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i];
    for (let j = i + 1; j < n; j++) sum -= U[i][j] * x[j];
    if (Math.abs(U[i][i]) < 1e-14) throw new Error('Sistema singular o mal condicionado');
    x[i] = sum / U[i][i];
  }
  return x;
}

/* ── Formateo de números ──────────────────────────────────── */

/**
 * Formatea número científico con N decimales significativos
 */
function fmt(n, dec = 6) {
  if (!isFinite(n)) return '∞';
  if (Math.abs(n) < 1e-14) return '0';
  if (Math.abs(n) >= 1e5 || Math.abs(n) < 1e-3)
    return n.toExponential(dec);
  return n.toFixed(dec);
}

/**
 * Formatea con 2 decimales fijos (para precios/cantidades)
 */
function fmt2(n) { return isFinite(n) ? n.toFixed(2) : '∞'; }

/**
 * Formatea con 4 decimales
 */
function fmt4(n) { return isFinite(n) ? n.toFixed(4) : '∞'; }

/* ── Parser de funciones seguro ───────────────────────────── */

/**
 * Evalúa una expresión matemática f(x) de forma segura.
 * Solo permite operaciones matemáticas básicas y funciones de Math.
 * @param {string} expr  - Expresión, p.ej. "x^2 - 3*x + 2"
 * @param {number} x     - Valor de x
 * @returns {number}
 */
function safeEval(expr, x) {
  // Reemplazar operadores comunes
  let e = expr
    .replace(/\^/g, '**')
    .replace(/sen\(/g, 'Math.sin(')
    .replace(/cos\(/g, 'Math.cos(')
    .replace(/tan\(/g, 'Math.tan(')
    .replace(/exp\(/g, 'Math.exp(')
    .replace(/ln\(/g, 'Math.log(')
    .replace(/log\(/g, 'Math.log10(')
    .replace(/sqrt\(/g, 'Math.sqrt(')
    .replace(/abs\(/g, 'Math.abs(')
    .replace(/\bpi\b/g, 'Math.PI')
    .replace(/\be\b/g, 'Math.E');

  // Validación básica: solo caracteres matemáticos permitidos
  if (!/^[0-9x\s\+\-\*\/\.\(\)\^MathsincoatexplogqrbePI_\d]*$/.test(e.replace(/Math\.\w+/g, ''))) {
    throw new Error('Expresión no válida');
  }

  try {
    const fn = new Function('x', 'Math', `"use strict"; return (${e});`);
    const result = fn(x, Math);
    if (!isFinite(result)) throw new Error('Resultado no finito');
    return result;
  } catch (err) {
    throw new Error(`Error al evaluar f(${x}): ${err.message}`);
  }
}

/**
 * Derivada numérica de f(x) usando diferencias centrales
 */
function numericalDerivative(expr, x, h = 1e-5) {
  return (safeEval(expr, x + h) - safeEval(expr, x - h)) / (2 * h);
}

/* ── Utilidades de UI ─────────────────────────────────────── */

/**
 * Lee los valores de la matriz de un formulario HTML con id prefix_ij
 * @param {string} prefix - prefijo del id de los inputs
 * @param {number} n      - tamaño n×n
 */
function readMatrixFromForm(prefix, n) {
  const A = [];
  for (let i = 0; i < n; i++) {
    const row = [];
    for (let j = 0; j < n; j++) {
      const el = document.getElementById(`${prefix}_${i}${j}`);
      row.push(parseFloat(el?.value ?? 0) || 0);
    }
    A.push(row);
  }
  return A;
}

/**
 * Lee vector de un formulario con ids prefix_0, prefix_1, ...
 */
function readVectorFromForm(prefix, n) {
  const v = [];
  for (let i = 0; i < n; i++) {
    const el = document.getElementById(`${prefix}_${i}`);
    v.push(parseFloat(el?.value ?? 0) || 0);
  }
  return v;
}

/**
 * Genera un color con opacidad para Chart.js
 */
function chartColor(h, s, l, alpha = 1) {
  return `hsla(${h}, ${s}%, ${l}%, ${alpha})`;
}

/* ── Colores estándar para gráficos ───────────────────────── */
const CHART_COLORS = {
  cyan:   { solid: '#00d4ff', fade: 'rgba(0,212,255,0.15)'   },
  blue:   { solid: '#3b82f6', fade: 'rgba(59,130,246,0.15)'  },
  purple: { solid: '#8b5cf6', fade: 'rgba(139,92,246,0.15)'  },
  green:  { solid: '#10b981', fade: 'rgba(16,185,129,0.15)'  },
  orange: { solid: '#f59e0b', fade: 'rgba(245,158,11,0.15)'  },
  red:    { solid: '#ef4444', fade: 'rgba(239,68,68,0.15)'   },
  pink:   { solid: '#ec4899', fade: 'rgba(236,72,153,0.15)'  },
};

/* ── Exportaciones globales ───────────────────────────────── */
window.MathUtils = {
  matVecMul, matMul, transpose,
  vecAdd, vecSub, vecScale, dotProduct,
  vecNorm2, vecNormInf, matNorm1, matNormInf,
  copyMatrix, identity, invertMatrix, conditionNumber,
  forwardSubstitution, backSubstitution,
  fmt, fmt2, fmt4,
  safeEval, numericalDerivative,
  readMatrixFromForm, readVectorFromForm,
  chartColor, CHART_COLORS
};
