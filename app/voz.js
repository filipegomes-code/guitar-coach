"use strict";
/* A voz do próprio aparelho, para se poder tocar sem olhar para o ecrã.
   Sai pelas colunas e entra no microfone, por isso guarda-se quando falou: quem ouve a guitarra tem de o saber. */
const Voz = (() => {
  const s = window.speechSynthesis;
  const ESTRANHAS = /Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley/; // vozes de brincar do macOS e do iOS
  let voz = null, atual = null, falas = [], muda = null;
  const medidas = {}; // quanto cada palavra demora a começar e a dizer-se neste aparelho
  let atraso = 0.15, vagar = 1; // vagar: quanto esta voz é mais lenta (ou mais rápida) do que o previsto
  const previsto = texto => 0.4 + Math.max(0, texto.length - 4) * 0.055;

  function escolher() {
    const pt = s.getVoices().filter(v => /^pt/i.test(v.lang));
    const nota = v => (/PT$/i.test(v.lang) ? 4 : 0) + (ESTRANHAS.test(v.name) ? 0 : 2) + (v.localService ? 1 : 0); // sem rede começa mais depressa
    voz = pt.sort((a, b) => nota(b) - nota(a))[0] || null;
  }
  // O Safari não avisa quando as vozes chegam: enquanto não houver uma, volta-se a procurar sempre que ela faz falta
  const ha = () => { if (s && !voz) escolher(); return !!voz; };
  s?.addEventListener?.("voiceschanged", escolher);

  function fala(texto, volume) {
    const u = new SpeechSynthesisUtterance(texto);
    u.voice = voz; u.lang = voz.lang; u.volume = volume; u.rate = 1.1;
    return u;
  }
  function dizer(texto) {
    if (!ha()) return;
    const u = fala(texto, 1), pedida = performance.now(), f = { de: Micro.agora() ?? 0, ate: Infinity };
    const desde = t => (performance.now() - t) / 1000, maximo = 1.5 + 2.5 * previsto(texto);
    let comecou = 0;
    /* O Safari às vezes não avisa que começou nem que acabou (WebKit 238189): vai-se também perguntando se ainda fala */
    const vigia = setInterval(() => {
      if (desde(pedida) > maximo) acabou(false);
      else if (desde(pedida) > 0.3 && !s.speaking && !s.pending) acabou(true);
    }, 40);
    const acabou = inteira => {
      clearInterval(vigia);
      if (atual?.u !== u) return;
      atual = null; f.ate = Micro.agora() ?? 0;
      const durou = comecou ? desde(comecou) : desde(pedida) - atraso;
      if (!inteira || durou < 0.2) return; // foi cortada, ou não chegou a sair
      medidas[texto] = durou;
      vagar = Math.min(2, Math.max(0.7, durou / previsto(texto)));
    };
    u.onstart = () => { comecou = performance.now(); atraso = Math.min(0.6, desde(pedida)); };
    u.onend = () => acabou(true);
    u.onerror = () => acabou(false);
    if (atual) {
      clearInterval(atual.vigia);
      atual.f.ate = Math.min(atual.f.ate, Micro.agora() ?? 0);
      s.cancel();
    }
    atual = { u, vigia, f }; // sem esta referência, o Chrome às vezes esquece-se de avisar que acabou
    falas.push(f); if (falas.length > 12) falas.shift();
    s.speak(u);
  }
  function calar() {
    if (!atual) return;
    clearInterval(atual.vigia); atual = null; s.cancel();
    for (const f of falas) f.ate = Math.min(f.ate, Micro.agora() ?? 0);
  }
  return {
    ha,
    dizer, calar,
    aFalar: () => !!atual,
    /* Os browsers só deixam falar depois de um clique: uma fala muda, no clique, abre a porta.
       Não conta como fala, para ninguém a cortar nem ficar à espera dela. */
    acordar: () => { if (ha() && !atual) s.speak(muda = fala(" ", 0)); },
    /* Chama aoHaver se a voz só aparecer depois de a página abrir */
    esperar(aoHaver) {
      let vezes = 0;
      const relogio = setInterval(() => { if (ha()) aoHaver(); if (voz || ++vezes >= 20) clearInterval(relogio); }, 500);
    },
    /* Segundos entre pedir uma palavra e ela acabar de se ouvir */
    demora: texto => atraso + (medidas[texto] ?? previsto(texto) * vagar),
    /* Neste instante do relógio do áudio, o microfone podia estar a ouvir a voz? */
    falava: (t, atrasoMicro) => falas.some(f => t > f.de - 0.05 && t < Math.min(f.ate, f.de + 4) + atrasoMicro + 0.1),
  };
})();
