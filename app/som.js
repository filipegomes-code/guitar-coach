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

  const PARAM = { harmonia: 0.6, fluxo: 0.06, media: 2, nivel: 0.0002, comp: 120, outro: 0.8, repete: 0.22, parte: 0.6, cresce: 0.2, grossa: 0.45 };

  /* Que nota entrou? Compara o som depois do toque com o de antes. */
  function identificar(antes, depois, sr, anterior, soGrossas) {
    const nota = comparar(antes, depois, sr, anterior);
    // Exercício só do polegar: um harmónico de uma corda grossa é essa corda. O polegar não vai tocar por engano numa corda fina
    const g = soGrossas && nota && nota.midi > 50 && [3, 2].flatMap(n => GROSSAS.filter(m => Math.abs(cents(nota.freq / n, freqDeMidi(m))) < 60))[0];
    return g ? { freq: freqDeMidi(g), midi: g } : nota;
  }
  function comparar(antes, depois, sr, anterior) {
    const N = 8192, A = espectro(antes, N), D = espectro(depois, N), bin = sr / N;
    if (parou(A, D, bin)) return null;
    const nota = entrou(A, D, bin, anterior);
    if (nota?.midi === anterior || !(anterior < 52)) return nota; // só nas cordas grossas, que soam mais tempo
    return outraVez(A, D, bin, anterior, nota) || nota;
  }

  /* Parar uma corda também faz barulho, mas o som encolhe e quase nada cresce: não é um toque.
     Medido com cordas a serem paradas: cresce até 0,17 do que já soava; nos toques verdadeiros, de 0,3 para cima. */
  function parou(A, D, bin) {
    let antes = 0, novo = 0, sA = 0, sD = 0;
    for (let i = Math.ceil(70 / bin); i * bin < 2500; i++) {
      antes = Math.max(antes, A[i]); novo = Math.max(novo, D[i] - A[i]);
      sA += A[i] * A[i]; sD += D[i] * D[i];
    }
    return sD < sA && novo < antes * PARAM.cresce;
  }

  /* A mesma corda, tocada enquanto ainda soa: a diferença entre antes e depois sai torta e parece outra nota (Lá -> Lá sustenido,
     Mi grave -> Si, que é um harmónico dele). Se o que cresceu está nos harmónicos da nota de antes, incluindo os que a outra não tem, é ela outra vez. */
  function outraVez(A, D, bin, anterior, nota) {
    const f0 = freqDeMidi(anterior), alto = (X, f) => { const c = f / bin, w = Math.max(1.5, c * 0.015); let m = 0, k = 0; for (let i = Math.ceil(c - w); i <= c + w; i++) if (X[i] > m) { m = X[i]; k = i; } return { m, k }; };
    let total = 0, nela = 0, max = 0;
    for (let i = Math.ceil(Math.max(70, f0 * 0.8) / bin); i * bin < 2500; i++) {
      const e = Math.max(0, D[i] - A[i]) ** 2, f = i * bin, n = Math.max(1, Math.round(f / f0));
      total += e; if (Math.abs(f - n * f0) < 10 + f * 0.012) nela += e;
      max = Math.max(max, D[i]);
    }
    const perto = nota && Math.abs(nota.midi - anterior) < 2, quinta = nota && Math.abs(nota.freq / f0 - 3) < 0.09;
    let so = 0, soma = 0, vivos = 0, altos = 0;
    for (let n = 1; n <= 8; n++) {
      const d = alto(D, n * f0), a = alto(A, n * f0), r = nota ? n * f0 / nota.freq : 0;
      const comum = nota && Math.abs(r - Math.round(r)) < (perto ? 0.03 : 0.07) && Math.round(r) > 0;
      if (d.m > 0.05 * max) vivos++;
      if (n === 4 || n === 5) altos += Math.max(0, d.m - a.m);
      if (!comum) { so += Math.max(0, d.m - a.m); soma += d.m; }
    }
    if (quinta && altos < 0.04 * max) return null; // uma nota mais aguda faz ressoar a caixa por baixo, mas não acorda os harmónicos do meio
    return nela > PARAM.parte * total && so > PARAM.repete * soma && vivos >= 3 ? { freq: f0, midi: anterior } : null;
  }

  function entrou(A, D, bin, anterior) {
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
      // ressonância da caixa (95–130 Hz): h[0] pode ser forte por baixo de Si/Sol, mas sem 3.º nem 5.º harmónico
      if (h[1] > h[0] && h[2] + h[4] < 0.25 * (h[1] + h[3])) s *= 0.6;
      if (h[0] < 0.2 && (midi > 46 || h[2] < 0.35)) s *= 0.55;
      if (!melhor || s > melhor.s) melhor = { s, midi, f };
    }
    if (melhor.s < 1.2) return null;
    // Palmas, voz e pancadas espalham a energia acima da fundamental; abaixo dela pode haver ressonância da caixa
    let total = 0, naNota = 0;
    for (let i = Math.ceil(Math.max(70, melhor.f * 0.8) / bin); i * bin < 2500; i++) {
      const e = novo[i] ** 2, f = i * bin, n = Math.max(1, Math.round(f / melhor.f));
      total += e;
      if (Math.abs(f - n * melhor.f) < 14 + f * 0.015) naNota += e;
    }
    if (naNota / total < PARAM.harmonia) return null;
    // Com barulho no quarto, ou um micro que apanha mal os graves, de uma corda grossa pode sobrar mais o 3.º harmónico: o Mi grave parece Si
    const grave = GROSSAS.find(m => Math.abs(cents(melhor.f / 3, freqDeMidi(m))) < 60);
    if (grave && eGrossa(freqDeMidi(grave), pico, max)) return { freq: freqDeMidi(grave), midi: grave };
    // Frequência fina: nos graves (<170 Hz), preferir 2.º/3.º harmónico evita o desvio da ressonância da caixa (98–125 Hz)
    let fino = null;
    for (let i = 1; i <= 3; i++) {
      const p = pico(melhor.f * i);
      const w = p.m * (melhor.f < 170 && i > 1 ? 2.2 : 1);
      if (w && (!fino || w > fino.w)) fino = { ...p, i, w };
    }
    const { k, i } = fino, [a, b, c] = [novo[k - 1], novo[k], novo[k + 1]].map(v => Math.log(v + 1e-12));
    const freq = (k + (a - c) / (2 * (a - 2 * b + c) || 1)) * bin / i;
    const midi = Math.round(midiDeFreq(freq));
    // Corda repetida ainda a soar, ou nota aguda que saltou uma oitava acima (ex.: 2.ª Si -> MIDI 71 com 6.ª Mi a soar)
    if (midi >= 52) {
      const b0 = Math.round(freq / 2 / bin), alto = (X, c) => Math.max(...X.subarray(Math.max(1, c - 2), c + 3));
      const d0 = alto(D, b0), d2 = alto(D, 2 * b0);
      const tem3o = midi >= 66 && pico(freq * 1.5).m > 0.2 * max; // 3.º harmónico de freq/2: impossível na oitava acima
      if ((anterior === midi - 12 && d0 > 0.4 * d2) || (tem3o && d0 > 0.25 * d2)) {
        return { freq: freq / 2, midi: midi - 12 };
      }
    }
    return { freq, midi };
  }

  const GROSSAS = [40, 45, 50];
  /* Os harmónicos que a corda grossa tem e a nota aguda não. Medido nos sons gravados: na aguda verdadeira cada um fica quase sempre
     abaixo de 0,1 da força da nota; na grossa somam de 0,4 para cima. */
  function eGrossa(f0, pico, max) {
    let melhor = { soma: 0, forte: 0 };
    for (let q = -2; q <= 2; q++) { // a corda pode estar um pouco desafinada
      const h = [2, 4, 5, 7, 8].map(n => pico(f0 * 2 ** (q / 48) * n).m / max), soma = h.reduce((a, b) => a + b);
      if (soma > melhor.soma) melhor = { soma, forte: h.filter(v => v > 0.1).length };
    }
    return melhor.soma > PARAM.grossa && melhor.forte > 1;
  }

  class DetetorDeNotas {
    /* soGrossas: neste exercício só se tocam a 4.ª, a 5.ª e a 6.ª corda */
    constructor(sr, aoOuvir, soGrossas = false) {
      this.sr = sr; this.aoOuvir = aoOuvir; this.soGrossas = soGrossas;
      this.buf = new Float32Array(32768); this.total = 0;
      this.passo = 512; this.resto = 0;
      this.anterior = null; this.fluxos = []; this.ruido = 0.0005; this.volume = 0; this.volAlto = 0;
      this.pendente = null; this.ultimo = -1e9;
    }
    /* Últimas n amostras que acabam em `fim`. */
    janela(fim, n) {
      const o = new Float32Array(n), M = this.buf.length;
      for (let i = 0; i < n; i++) { const p = fim - n + i; o[i] = p < 0 ? 0 : this.buf[p % M]; }
      return o;
    }
    limpar() { this.pendente = null; this.ultimo = this.total; this.anterior = null; }
    receber(x, emVoz = false) {
      for (let i = 0; i < x.length; i++) {
        this.buf[this.total % this.buf.length] = x[i];
        this.total++;
        if (++this.resto === this.passo) { this.resto = 0; this.analisar(emVoz); }
      }
    }
    analisar(emVoz = false) {
      const { sr, total } = this, w = this.janela(total, 1024), S = espectro(w, 1024);
      const bin = sr / 1024, bT1 = Math.floor(4200 / bin), bT2 = Math.min(S.length - 1, Math.ceil(8000 / bin));
      let eBaixo = 0, eAlto = 0, eTique = 0;
      for (let i = 1; i < 4; i++) eBaixo += S[i] * S[i];
      for (let i = 4; i < 80; i++) eAlto += S[i] * S[i];
      for (let i = bT1; i <= bT2; i++) eTique += S[i] * S[i];
      // Nível só na banda da guitarra (< ~3,7 kHz): a batida (5,2/6,5 kHz) nunca sobe o ruído nem o ganho automático
      const eGuit = eBaixo + eAlto, nivel = Math.sqrt(eGuit / 2), nivelAlto = Math.sqrt(eAlto / 2);
      const eBatida = eTique > eGuit * 0.4; // tique forte nas colunas: não conta como ataque nem bloqueia o toque logo a seguir
      const calarGanho = eBatida || emVoz; // enquanto a voz da app fala nas colunas, não deixa subir o volume/ruído (senão ensurdece a guitarra)
      if (!calarGanho) this.ruido = nivel < this.ruido ? this.ruido * 0.9 + nivel * 0.1 : Math.min(this.ruido * 1.0005, 0.006);
      // graves (bins 1..3) e agudos (bins 4..79) com ganho próprio, comparados na MESMA escala (a do bloco anterior)
      // para um ataque forte não encolher o próprio ganho no instante em que entra
      const gBaixo = PARAM.comp / Math.max(this.volume, this.ruido * 6, 0.004);
      const gAlto = PARAM.comp / Math.max(this.volAlto, this.ruido * 4, 0.003);
      let fluxo = 0;
      if (this.anterior) {
        for (let i = 1; i < 80; i++) {
          const g = i < 4 ? gBaixo : gAlto;
          fluxo += Math.max(0, Math.log1p(g * S[i]) - Math.log1p(g * this.anterior[i]));
        }
        fluxo /= 79;
      }
      if (!eBatida) this.anterior = S;
      if (!calarGanho) {
        this.volume = Math.max(nivel, this.volume * 0.994, this.ruido * 6, 0.004);
        this.volAlto = Math.max(nivelAlto, this.volAlto * 0.99, this.ruido * 4, 0.003);
      } else {
        this.volume = Math.max(this.volume * 0.994, this.ruido * 6, 0.004);
        this.volAlto = Math.max(this.volAlto * 0.99, this.ruido * 4, 0.003);
      }
      // Limitar a mediana evita que a voz da app ou contar em voz alta subam o limiar ao ponto de tapar a guitarra
      const media = Math.min(0.09, [...this.fluxos].sort((a, b) => a - b)[this.fluxos.length >> 1] || 0);
      if (!calarGanho) { this.fluxos.push(fluxo); if (this.fluxos.length > 20) this.fluxos.shift(); }
      const limiar = Math.max(PARAM.nivel, this.ruido * 2.5);
      // Pousar o polegar na corda a vibrar também faz barulho (zumbe), e o toque vem logo a seguir: vale o último ataque, se for tão forte como o primeiro
      if (this.pendente && !eBatida && total - this.pendente > sr * 0.03 && this.pendente - this.primeiro < sr * 0.16
        && fluxo > PARAM.fluxo + media * PARAM.media && fluxo > this.ataque * PARAM.outro) { this.pendente = this.ultimo = total; this.ataque = Math.max(fluxo, this.ataque); }
      if (!eBatida && !this.pendente && total - this.ultimo > sr * 0.16 && nivel > limiar && fluxo > PARAM.fluxo + media * PARAM.media) {
        this.pendente = this.primeiro = total; this.ultimo = total; this.ataque = fluxo;
      } else if (this.pendente && total - this.pendente <= sr * 0.03 && !eBatida) this.ataque = Math.max(this.ataque, fluxo);
      if (this.pendente && total >= this.pendente + 4096 + 1024) {
        const t = this.pendente; this.pendente = null;
        const nota = identificar(this.janela(this.primeiro - 1024, 4096), this.janela(t + 5120, 4096), sr, this.nota, this.soGrossas);
        if (nota) { this.nota = nota.midi; this.aoOuvir({ ...nota, instante: t / sr }); }
        else this.ultimo = t - sr * 0.16; // se não era guitarra (voz, estalo), não trava o toque seguinte
      }
    }
  }

  /* Afinador: mede primeiro o ruído da sala e só dá leituras quando a corda se destaca dele.
     A distância não muda a nota, muda a força com que chega; é a força que aqui se avalia.
     Medido com cordas de nylon e três tipos de ruído: a partir de 4 vezes o ruído a leitura é de confiança. */
  const LER = 4, BOM = 10, BARULHO = 0.004;
  const percentil = (l, p) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * p))];
  class Afinador {
    constructor(sr) {
      this.sr = sr; this.buf = new Float32Array(6144); this.t = 0; this.bloco = 0;
      this.fase = "silencio"; this.niveis = []; this.tentativas = 0; this.ruido = 0;
      this.som = null; this.hist = []; this.recentes = []; this.toque = null; this.semNota = [];
      this.pico = 0; this.desdeLeitura = 0; this.nota = null;
      this.saltos = 0; this.picoToque = 0;
      // Diz que corda entrou, mesmo com outras a soar. A frequência fina continua a vir de medirAltura().
      this.detetor = new DetetorDeNotas(sr, o => { this.nota = o.freq; this.saltos = 0; this.hist = []; });
    }
    /* Devolve {fase: "silencio" | "tocar", som: null | "bom" | "fraco" | "barulho" | "nada", freq, repete, cedo}.
       freq só vem quando é de confiança; repete diz que houve um toque que não deu para ler. */
    receber(x) {
      const { buf, sr } = this, dur = x.length / sr, r = { freq: null, repete: false, cedo: false };
      buf.copyWithin(0, x.length); buf.set(x, buf.length - x.length);
      this.t += dur;
      this.detetor.receber(x);
      if (this.fase === "silencio") this.calibrar(rms(x), r); else this.medir(r, dur);
      return Object.assign(r, { fase: this.fase, som: this.som });
    }
    calibrar(n, r) {
      if (this.t < 0.3) return; // o micro pode dar um estalo ao ligar
      this.niveis.push(n);
      if (this.t < 2.3) return;
      const baixo = percentil(this.niveis, 0.1), alto = percentil(this.niveis, 0.9);
      if (alto > 0.001 && alto > baixo * 4 && ++this.tentativas < 3) { // já estava a tocar, ou alguém falou
        this.niveis = []; this.t = 0.3; r.cedo = true;
        return;
      }
      this.ruido = Math.max(0.0001, percentil(this.niveis, this.tentativas < 3 ? 0.8 : 0.2));
      this.fase = "tocar"; this.t = 0;
    }
    avaliarSom() { this.som = this.pico >= this.ruido * BOM ? "bom" : this.ruido > BARULHO ? "barulho" : "fraco"; }
    medir(r, dur) {
      const { buf, sr } = this, n = rms(buf);
      this.desdeLeitura += dur;
      this.recentes.push(n); if (this.recentes.length > 8) this.recentes.shift();
      if (!this.toque && n > this.ruido * 2 && n > this.recentes[0] * 1.4) { this.toque = { t: this.t, pico: n, lida: false }; this.nota = null; this.hist = []; this.picoToque = n; }
      this.picoToque = Math.max(this.picoToque, n);
      if (n < this.ruido) this.ruido = Math.max(0.0001, this.ruido * 0.95 + n * 0.05);
      if (++this.bloco % 3 === 0) {
        const m = medirAltura(buf, sr);
        // a mesma corda não sobe uma oitava enquanto soa, e nenhuma corda solta está uma oitava acima de outra
        if (m && this.nota && Math.abs(cents(m.freq, this.nota) - 1200) < 60) m.freq /= 2;
        // barulho que começou depois da medição: som contínuo sem nota nenhuma
        if (m) this.semNota = [];
        else {
          this.semNota.push(n);
          if (this.semNota.length > 40) { this.semNota.shift(); if (percentil(this.semNota, 0.1) > this.ruido) { this.ruido = percentil(this.semNota, 0.5); if (this.som) this.avaliarSom(); } }
        }
        if (n < this.ruido * LER) this.hist = [];
        else if (m) {
          // Enquanto uma corda soa a nota não salta. Se saltar, é outra corda a ressoar por simpatia: não se lê.
          // Só passa a valer se vier com força, porque então foi mesmo tocada sem eu dar por isso.
          if (this.nota && Math.abs(cents(m.freq, this.nota)) > 80) {
            this.saltos = m.clareza > 0.97 && n > this.picoToque * 0.35 ? this.saltos + 1 : 0;
            if (this.saltos < 6) return this.julgar(r, n);
            this.nota = null; this.hist = [];
          }
          this.saltos = 0;
          if (this.hist.length && Math.abs(cents(m.freq, this.hist.at(-1))) > 80) this.hist = [];
          this.hist.push(m.freq); if (this.hist.length > 5) this.hist.shift();
          if (this.hist.length >= 3 && cents(Math.max(...this.hist), Math.min(...this.hist)) < 40) {
            r.freq = percentil(this.hist, 0.5);
            this.desdeLeitura = 0; this.nota = r.freq;
            if (this.toque) this.toque.lida = true;
          }
        }
      }
      this.julgar(r, n);
    }
    /* Meio segundo depois de cada toque, diz se o som chegou bem */
    julgar(r, n) {
      const q = this.toque;
      if (q) {
        q.pico = Math.max(q.pico, n);
        if (this.t - q.t > 0.5) {
          this.toque = null;
          // um estalo forte que não é corda não diz nada sobre a distância
          if (q.lida || q.pico < this.ruido * BOM) { this.pico = q.pico; this.avaliarSom(); }
          r.repete = !q.lida;
        }
      } else if (this.desdeLeitura > (this.som ? 10 : 6)) this.som = this.ruido > BARULHO ? "barulho" : "nada";
    }
  }

  /* Energia de uma corda específica (1.º ao 3.º harmónico): serve para medir em tempo real se ela já calou. */
  function energia(x, sr, freq) {
    let soma = 0;
    const L = x.length;
    for (let h = 1; h <= 3; h++) {
      const w = 2 * Math.PI * (freq * h) / sr;
      let re = 0, im = 0;
      for (let i = 0; i < L; i++) {
        const v = x[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / L));
        re += v * Math.cos(w * i); im += v * Math.sin(w * i);
      }
      const mag = Math.hypot(re, im) * 4 / L;
      soma += mag * mag;
    }
    return Math.sqrt(soma);
  }

  /* ---------- Sala do som limpo: uma nota de cada vez, como saiu? ----------
     Uma corda mal carregada quase não soa: perde o som em menos de 0,15 s. Bem carregada aguenta mais do dobro. É isso que se mede,
     só na altura da nota, para o barulho do quarto não contar. O zumbido põe som acima dos 3 kHz, mas o limite muda com a guitarra e o micro:
     por isso só se compara com as notas anteriores da mesma pessoa. */
  const JANELA = 4096;
  /* x: a gravação; ini: a amostra do ataque; alvo: { freq }, solta: { freq } da mesma corda */
  function avaliarNota(x, sr, ini, alvo, solta) {
    const [morta, curta] = solta.freq > 300 ? [0.13, 0.19] : [0.15, 0.24]; // a 1.ª corda dura sempre menos
    const em = t => x.subarray(ini + Math.round(t * sr), ini + Math.round(t * sr) + JANELA);
    const altura = [0.05, 0.1, 0.18].map(t => em(t)).filter(j => j.length === JANELA).map(j => medirAltura(j, sr)).filter(Boolean);
    const quantas = f => altura.filter(a => Math.abs(cents(a.freq, f)) < 60).length;
    const certa = quantas(alvo.freq), aberta = quantas(solta.freq);
    const f = aberta > certa ? solta.freq : alvo.freq;
    const antes = x.subarray(Math.max(0, ini - JANELA - 1024), Math.max(0, ini - 1024));
    const fundo = antes.length === JANELA ? energia(antes, sr, f) : 0;
    const e = t => { const j = em(t); return j.length < JANELA ? null : Math.sqrt(Math.max(1e-12, energia(j, sr, f) ** 2 - fundo ** 2)); };
    const forte = e(0.03);
    let dez = null, vinte = null, t = 0.03;
    for (; t < 1.6 && vinte === null; t += 0.02) {
      const v = e(t);
      if (v === null) break;
      const cai = 20 * Math.log10(forte / v);
      if (dez === null && cai >= 10) dez = t;
      if (cai >= 20) vinte = t;
    }
    const soou = vinte ?? t;
    let saiu;
    if (forte < fundo * 2) saiu = "duvida";
    else if (aberta > certa) saiu = "solta";
    else if (!certa && altura.length >= 2) saiu = "outra";
    else if (dez !== null && dez <= morta) saiu = "abafada";
    else if (!certa) saiu = "duvida";
    else saiu = dez !== null && dez < curta ? "curta" : "limpa";
    return { saiu, soou, dez, aspero: aspereza(em(0.12), antes, sr), freq: altura[0]?.freq };
  }
  /* Quanto som há acima dos 3 kHz, em dB, comparado com o resto da nota e já sem o barulho que lá estava antes */
  function aspereza(j, antes, sr) {
    if (j.length < JANELA) return null;
    const A = espectro(j, JANELA), F = antes.length === JANELA ? espectro(antes, JANELA) : null, bin = sr / JANELA;
    let agudo = 0, resto = 0;
    for (let i = Math.ceil(150 / bin); i * bin < 7000; i++) {
      const v = Math.max(0, A[i] ** 2 - (F ? 2 * F[i] ** 2 : 0));
      if (i * bin >= 3000) agudo += v; else resto += v;
    }
    return 10 * Math.log10((agudo + 1e-14) / (resto + 1e-14));
  }

  /* Recebe o som do micro e, por cada toque, entrega a gravação e onde ele começa. aoTocar avisa logo no ataque. */
  class ColetorDeToques {
    constructor(sr, aoTocar, aoAcabar, dura = 1.7) {
      Object.assign(this, { sr, aoTocar, aoAcabar, dura: Math.round(dura * sr) });
      this.x = new Float32Array(Math.round(4 * sr)); this.n = 0; // n: amostras recebidas desde o início
      this.niveis = []; this.toque = null; this.picos = [];
    }
    receber(b) {
      this.x.copyWithin(0, b.length); this.x.set(b, this.x.length - b.length); this.n += b.length;
      const r = rms(b), l = this.niveis, calmo = l.length ? Math.min(...l.slice(-6)) : r, ultimo = l.length ? l[l.length - 1] : r;
      l.push(r); if (l.length > 12) l.shift();
      const fraco = this.picos.length ? [...this.picos].sort((p, q) => p - q)[this.picos.length >> 1] * 0.2 : 0;
      const t = this.toque, desde = t ? this.n - b.length - t.n : Infinity;
      if (l.length > 4 && r > Math.max(0.003, fraco) && r > calmo * 2.5 && r > ultimo * 1.6 && desde > this.sr * 0.12) {
        if (!t || desde > this.sr * 0.6) { if (t) this.fechar(); this.novo(b, r); this.aoTocar(); }
        else if (r > t.pico) this.novo(b, r); // o de antes era só o dedo a pousar na corda
      } else if (t) {
        if (desde < this.sr * 0.1) t.pico = Math.max(t.pico, r);
        if (this.n - t.n >= this.dura) this.fechar();
      }
    }
    novo(b, r) {
      let p = 0, i = 0;
      for (const v of b) p = Math.max(p, Math.abs(v));
      while (i < b.length && Math.abs(b[i]) < p * 0.3) i++;
      this.toque = { n: this.n - b.length + i, pico: r };
    }
    fechar() {
      const t = this.toque, ini = this.x.length - (this.n - t.n), de = Math.max(0, ini - Math.round(0.15 * this.sr));
      this.toque = null; this.picos.push(t.pico); if (this.picos.length > 7) this.picos.shift();
      this.aoAcabar(this.x.slice(de), ini - de);
    }
  }

  return { Afinador, freqDeMidi, midiDeFreq, nomeDeMidi, cents, rms, energia, medirAltura, DetetorDeNotas, avaliarNota, ColetorDeToques, PARAM };
})();
if (typeof module !== "undefined") module.exports = Som;
