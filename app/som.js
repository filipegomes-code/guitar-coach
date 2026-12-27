"use strict";
/* Motor de som do Guitar Coach. Não depende do browser: recebe amostras e devolve notas.
   - medirAltura(): frequência de uma nota sozinha (YIN). Usado no afinador.
   - DetetorDeNotas: descobre cada toque e que nota nova entrou, mesmo com outras cordas a soar. */
const Som = (() => {
  const NOMES = ["Dó", "Dó♯", "Ré", "Ré♯", "Mi", "Fá", "Fá♯", "Sol", "Sol♯", "Lá", "Lá♯", "Si"];
  const freqDeMidi = m => 440 * 2 ** ((m - 69) / 12);
  const midiDeFreq = f => 69 + 12 * Math.log2(f / 440);
  const nomeDeMidi = m => NOMES[((Math.round(m) % 12) + 12) % 12];
  const cents = (f, ref) => 1200 * Math.log2(f / ref);

  function rms(x) {
    let s = 0;
    for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    return Math.sqrt(s / x.length);
  }

  /* YIN. Devolve {freq, clareza} ou null quando não há uma nota clara. */
  function medirAltura(x, sr, fMin = 60, fMax = 450) {
    const tMin = Math.floor(sr / fMax), tMax = Math.min(Math.ceil(sr / fMin), x.length >> 1);
    const n = x.length - tMax, d = new Float32Array(tMax + 1);
    d[0] = 1;
    let soma = 0;
    for (let t = 1; t <= tMax; t++) {
      let s = 0;
      for (let i = 0; i < n; i++) { const e = x[i] - x[i + t]; s += e * e; }
      soma += s;
      d[t] = soma ? s * t / soma : 1;
    }
    let t = tMin;
    while (t < tMax && d[t] > 0.15) t++;
    if (t >= tMax) return null;
    while (t + 1 < tMax && d[t + 1] < d[t]) t++;
    const a = d[t - 1], b = d[t], c = d[t + 1], q = a - 2 * b + c;
    return { freq: sr / (t + (q ? (a - c) / (2 * q) : 0)), clareza: 1 - b };
  }

  /* FFT radix-2; devolve as magnitudes de x (janela de Hann, zeros até N). */
  const tabelas = {};
  function espectro(x, N) {
    const tb = tabelas[N] ||= {
      cos: Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)),
      sin: Float64Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N)),
    };
    const re = new Float64Array(N), im = new Float64Array(N), L = x.length;
    for (let i = 0; i < L; i++) re[i] = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / L));
    for (let i = 1, j = 0; i < N; i++) {
      let b = N >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) { const t = re[i]; re[i] = re[j]; re[j] = t; }
    }
    for (let m = 2; m <= N; m <<= 1) {
      const h = m >> 1, p = N / m;
      for (let i = 0; i < N; i += m) for (let k = 0; k < h; k++) {
        const c = tb.cos[k * p], s = tb.sin[k * p], u = i + k, v = u + h;
        const r = re[v] * c + im[v] * s, q = im[v] * c - re[v] * s;
        re[v] = re[u] - r; im[v] = im[u] - q; re[u] += r; im[u] += q;
      }
    }
    const mag = new Float64Array(N / 2);
    for (let i = 0; i < N / 2; i++) mag[i] = Math.hypot(re[i], im[i]) * 4 / L;
    return mag;
  }

  const PARAM = { harmonia: 0.6, fluxo: 0.06, media: 2, nivel: 0.0002, comp: 120 };

  /* Que nota entrou? Compara o som depois do toque com o de antes. */
  function identificar(antes, depois, sr, anterior) {
    const N = 8192, A = espectro(antes, N), D = espectro(depois, N), bin = sr / N;
    let max = 0;
    const novo = D.map((v, i) => { const r = Math.max(0, v - A[i]); if (i * bin > 60 && i * bin < 2500 && r > max) max = r; return r; });
    if (!max) return null;
    const pico = f => {
      const c = f / bin, w = Math.max(1.5, c * 0.025);
      let m = 0, k = 0;
      for (let i = Math.ceil(c - w); i <= c + w; i++) if (novo[i] > m) { m = novo[i]; k = i; }
      // só conta se for mesmo um pico, e não a encosta de outra nota
      return m >= novo[k - 1] && m >= novo[k + 1] ? { m, k } : { m: 0, k: 0 };
    };
    let melhor = null;
    for (let midi = 38; midi <= 77; midi += 0.5) {
      const f = freqDeMidi(midi), h = [];
      for (let i = 1; i <= 6; i++) h.push(Math.sqrt(pico(f * i).m / max));
      const impares = h[0] + h[2] + h[4], pares = h[1] + h[3] + h[5];
      let s = h[0] * 1.3 + h[1] + h[2] * 0.8 + h[3] * 0.6 + h[4] * 0.5 + h[5] * 0.4;
      // sem harmónicos ímpares, a nota verdadeira está uma oitava acima
      s *= Math.min(1, 0.35 + impares / (pares + 0.01));
      if (h[0] < 0.2) s *= 0.55;
      if (!melhor || s > melhor.s) melhor = { s, midi, f };
    }
    if (melhor.s < 1.2) return null;
    // Palmas, voz e pancadas espalham a energia; numa corda ela está toda nos harmónicos
    let total = 0, naNota = 0;
    for (let i = Math.ceil(70 / bin); i * bin < 2500; i++) {
      const e = novo[i] ** 2, f = i * bin, n = Math.max(1, Math.round(f / melhor.f));
      total += e;
      if (Math.abs(f - n * melhor.f) < 14 + f * 0.015) naNota += e;
    }
    if (naNota / total < PARAM.harmonia) return null;
    // Frequência fina, pelo harmónico mais forte dos três primeiros
    let fino = null;
    for (let i = 1; i <= 3; i++) { const p = pico(melhor.f * i); if (p.m && (!fino || p.m > fino.m)) fino = { ...p, i }; }
    const { k, i } = fino, [a, b, c] = [novo[k - 1], novo[k], novo[k + 1]].map(v => Math.log(v + 1e-12));
    const freq = (k + (a - c) / (2 * (a - 2 * b + c) || 1)) * bin / i;
    const midi = Math.round(midiDeFreq(freq));
    // Corda repetida ainda a soar: a fundamental já lá estava e parece que subiu uma oitava
    if (anterior === midi - 12) {
      const b = Math.round(freq / 2 / bin), alto = c => Math.max(...D.subarray(c - 2, c + 3));
      if (alto(b) > 0.3 * alto(2 * b)) return { freq: freq / 2, midi: anterior };
    }
    return { freq, midi };
  }

  class DetetorDeNotas {
    constructor(sr, aoOuvir) {
      this.sr = sr; this.aoOuvir = aoOuvir;
      this.buf = new Float32Array(32768); this.total = 0;
      this.passo = 512; this.resto = 0;
      this.anterior = null; this.fluxos = []; this.ruido = 0.0005; this.volume = 0;
      this.pendente = null; this.ultimo = -1e9;
    }
    /* Últimas n amostras que acabam em `fim`. */
    janela(fim, n) {
      const o = new Float32Array(n), M = this.buf.length;
      for (let i = 0; i < n; i++) { const p = fim - n + i; o[i] = p < 0 ? 0 : this.buf[p % M]; }
      return o;
    }
    limpar() { this.pendente = null; this.ultimo = this.total; this.anterior = null; }
    receber(x) {
      for (let i = 0; i < x.length; i++) {
        this.buf[this.total % this.buf.length] = x[i];
        this.total++;
        if (++this.resto === this.passo) { this.resto = 0; this.analisar(); }
      }
    }
    analisar() {
      const w = this.janela(this.total, 1024), nivel = rms(w);
      this.ruido = nivel < this.ruido ? this.ruido * 0.9 + nivel * 0.1 : Math.min(this.ruido * 1.002, 0.01);
      // volume habitual deste microfone, para um micro fraco contar tanto como um forte
      this.volume = Math.max(nivel, this.volume * 0.9985, 0.001);
      const ganho = PARAM.comp / this.volume;
      const E = espectro(w, 1024).subarray(2, 80).map(v => Math.log1p(ganho * v));
      let fluxo = 0;
      if (this.anterior) for (let i = 0; i < E.length; i++) fluxo += Math.max(0, E[i] - this.anterior[i]);
      fluxo /= E.length;
      this.anterior = E;
      const media = [...this.fluxos].sort((a, b) => a - b)[this.fluxos.length >> 1] || 0;
      this.fluxos.push(fluxo); if (this.fluxos.length > 20) this.fluxos.shift();
      const { sr, total } = this, limiar = Math.max(PARAM.nivel, this.ruido * 2.5);
      if (!this.pendente && total - this.ultimo > sr * 0.16 && nivel > limiar && fluxo > PARAM.fluxo + media * PARAM.media) {
        this.pendente = total; this.ultimo = total;
      }
      if (this.pendente && total >= this.pendente + 4096 + 1024) {
        const t = this.pendente; this.pendente = null;
        const nota = identificar(this.janela(t - 1024, 4096), this.janela(t + 5120, 4096), sr, this.nota);
        if (nota) { this.nota = nota.midi; this.aoOuvir({ ...nota, instante: t / sr }); }
      }
    }
  }

  return { freqDeMidi, midiDeFreq, nomeDeMidi, cents, rms, medirAltura, DetetorDeNotas, PARAM };
})();
if (typeof module !== "undefined") module.exports = Som;
