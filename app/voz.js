"use strict";
/* A voz do próprio aparelho, para se poder tocar sem olhar para o ecrã.
   Sai pelas colunas e entra no microfone, por isso guarda-se quando falou: quem ouve a guitarra tem de o saber. */
const Voz = (() => {
  const s = window.speechSynthesis;
  const ESTRANHAS = /Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley/; // vozes de brincar do macOS e do iOS
  let voz = null, atual = null, falas = [];
  const medidas = {}; // quanto cada palavra demora a começar e a dizer-se neste aparelho
  let atraso = 0.15, vagar = 1; // vagar: quanto esta voz é mais lenta (ou mais rápida) do que o previsto
  const previsto = texto => 0.4 + Math.max(0, texto.length - 4) * 0.055;

  function escolher() {
    const pt = s.getVoices().filter(v => /^pt/i.test(v.lang));
    const nota = v => (/PT$/i.test(v.lang) ? 4 : 0) + (ESTRANHAS.test(v.name) ? 0 : 2) + (v.localService ? 1 : 0); // sem rede começa mais depressa
    voz = pt.sort((a, b) => nota(b) - nota(a))[0] || null;
  }
  if (s) { escolher(); s.addEventListener?.("voiceschanged", escolher); }

  function dizer(texto, volume = 1) {
    if (!voz) return;
    const u = new SpeechSynthesisUtterance(texto), pedida = performance.now(), f = { de: Micro.agora() ?? 0, ate: Infinity };
    u.voice = voz; u.lang = voz.lang; u.volume = volume; u.rate = 1.1;
    let comecou = 0;
    u.onstart = () => { comecou = performance.now(); if (volume) atraso = Math.min(0.6, (comecou - pedida) / 1000); };
    u.onend = u.onerror = e => {
      f.ate = Micro.agora() ?? 0;
      if (atual === u) atual = null;
      if (e.type !== "end" || !comecou || !volume) return;
      medidas[texto] = (performance.now() - comecou) / 1000;
      vagar = Math.min(2, Math.max(0.7, medidas[texto] / previsto(texto)));
    };
    atual = u; // sem esta referência, o Chrome às vezes esquece-se de avisar que acabou
    if (volume) { falas.push(f); if (falas.length > 12) falas.shift(); }
    s.speak(u);
  }
  function calar() {
    if (!atual) return;
    atual = null; s.cancel();
    for (const f of falas) f.ate = Math.min(f.ate, Micro.agora() ?? 0);
  }
  return {
    ha: () => !!voz,
    dizer, calar,
    aFalar: () => !!atual,
    /* Os browsers só deixam falar depois de um clique: uma fala muda, no clique, abre a porta */
    acordar: () => { if (voz && !atual) dizer(" ", 0); },
    /* Segundos entre pedir uma palavra e ela acabar de se ouvir */
    demora: texto => atraso + (medidas[texto] ?? previsto(texto) * vagar),
    /* Neste instante do relógio do áudio, o microfone podia estar a ouvir a voz? */
    falava: (t, atrasoMicro) => falas.some(f => t > f.de - 0.05 && t < f.ate + atrasoMicro + 0.1),
  };
})();
