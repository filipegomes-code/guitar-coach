"use strict";
/* Liga o microfone e entrega blocos de amostras a quem estiver a ouvir. */
const Micro = (() => {
  let ctx, idPedido, fluxo, fonte, no, recetor = null, surdoAte = 0;
  const CODIGO = `registerProcessor("captura", class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
    process([e]) {
      if (e[0]) for (let i = 0; i < e[0].length; i++) {
        this.b[this.n++] = e[0][i];
        if (this.n === 1024) { this.port.postMessage({ x: this.b.slice(), fim: currentTime + (i + 1) / sampleRate }); this.n = 0; }
      }
      return true;
    }
  });`;

  const esperar = ms => new Promise(r => setTimeout(r, ms));
  /* Um vídeo, uma chamada ou o gravador podem tirar o som à app. No Safari o estado fica "interrupted", e às vezes
     diz "running" com o relógio parado. Só conta como vivo se o relógio andar. */
  async function vivo(c) {
    if (c.state === "closed") return false;
    if (c.state !== "running") await Promise.race([c.resume().catch(() => {}), esperar(400)]);
    const t = c.currentTime;
    for (let i = 0; i < 30; i++) { if (c.currentTime > t) return true; await esperar(10); }
    return false;
  }
  let aAcordar = null;
  function contexto() { return aAcordar ||= acordar().finally(() => { aAcordar = null; }); }
  async function acordar() {
    if (ctx && !await vivo(ctx)) { // não acordou: começa de novo, como se a página fosse recarregada
      ctx.close().catch(() => {});
      ctx = null; ligar.pronto = false;
    }
    if (!ctx) {
      ctx = new AudioContext(); await vivo(ctx);
      if (recetor) await captar(ctx); // o micro estava ligado ao áudio antigo
    }
    return ctx;
  }

  async function ligar(aoReceber, idMicro) {
    desligar(true);
    if (!navigator.mediaDevices?.getUserMedia) throw { name: "SemSuporte" };
    // Os filtros de chamadas (eco, ruído, ganho) estragam o som de uma corda: ficam desligados
    // Entre séries o micro fica em espera, para não voltar a pedir licença
    if (!fluxo || idPedido !== idMicro || fluxo.getAudioTracks()[0]?.readyState !== "live") {
      desligar();
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1,
        ...(idMicro ? { deviceId: { ideal: idMicro } } : {}),
      } });
      idPedido = idMicro;
    }
    const c = await contexto();
    await captar(c);
    recetor = aoReceber;
    return c.sampleRate;
  }

  async function captar(c) {
    if (!ligar.pronto) {
      const url = URL.createObjectURL(new Blob([CODIGO], { type: "text/javascript" }));
      await c.audioWorklet.addModule(url);
      ligar.pronto = true;
    }
    fonte = c.createMediaStreamSource(fluxo);
    no = new AudioWorkletNode(c, "captura");
    no.port.onmessage = e => { if (performance.now() > surdoAte) recetor?.(e.data.x, e.data.fim); };
    fonte.connect(no);
    no.connect(c.destination); // sai silêncio; só serve para o browser manter o nó a correr
  }

  /* emEspera: deixa de ouvir, mas guarda a licença do micro para continuar daqui a pouco */
  function desligar(emEspera) {
    recetor = null;
    fonte?.disconnect(); no?.disconnect();
    fonte = no = null;
    if (emEspera) return;
    fluxo?.getTracks().forEach(t => t.stop());
    fluxo = null;
  }

  async function micros() {
    const l = await navigator.mediaDevices.enumerateDevices();
    return l.filter(d => d.kind === "audioinput" && d.deviceId && d.label);
  }
  const atual = () => fluxo?.getAudioTracks()[0]?.getSettings().deviceId;

  /* Uma corda sintetizada (Karplus-Strong). */
  const feitas = {};
  function corda(freq, dur) {
    const chave = freq.toFixed(1) + "/" + dur;
    if (feitas[chave]) return feitas[chave];
    const sr = ctx.sampleRate, b = ctx.createBuffer(1, sr * dur, sr), x = b.getChannelData(0);
    // o filtro em baixo adianta a volta meia amostra; sem este acerto as notas saíam agudas
    const volta = sr / freq + 0.5, N = Math.floor(volta), frac = volta - N;
    const l = new Float32Array(N + 1);
    let v = 0;
    for (let i = 0; i <= N; i++) l[i] = v = v * 0.7 + (Math.random() * 2 - 1) * 0.3;
    for (let i = 0, p = 0; i < x.length; i++) {
      const y = l[p] * frac + l[(p + 1) % (N + 1)] * (1 - frac);
      const w = l[(p + 1) % (N + 1)] * frac + l[(p + 2) % (N + 1)] * (1 - frac);
      x[i] = l[p]; l[p] = (y + w) * 0.4985; p = (p + 1) % (N + 1);
    }
    let pico = 0;
    for (const a of x) pico = Math.max(pico, Math.abs(a));
    for (let i = 0; i < x.length; i++) x[i] *= 0.6 / pico * Math.min(1, (x.length - i) / (sr * 0.3));
    return feitas[chave] = b;
  }

  /* Toca já uma corda. O micro fica surdo enquanto soa. */
  async function tocar(freq) {
    const soar = c => { const s = c.createBufferSource(); s.buffer = corda(freq, 1.8); s.connect(c.destination); s.start(); return s; };
    surdoAte = performance.now() + 2000;
    if (ctx?.state === "running") { // toca logo e só depois confirma que o áudio está vivo: confirmar antes atrasava o som
      const s = soar(ctx);
      if (await vivo(ctx)) return;
      s.stop();
    }
    const c = await contexto();
    surdoAte = performance.now() + 2000;
    soar(c);
  }
  /* Devolve à pessoa a nota que ela tocou, no mesmo volume para todas. O micro fica surdo enquanto soa. */
  async function repetir(x, sr) {
    const c = await contexto(), b = c.createBuffer(1, x.length, sr), y = b.getChannelData(0);
    let pico = 1e-6;
    for (const v of x) pico = Math.max(pico, Math.abs(v));
    for (let i = 0; i < x.length; i++) y[i] = x[i] * 0.7 / pico * Math.min(1, i / 200, (x.length - i) / 2000);
    surdoAte = performance.now() + b.duration * 1000 + 300;
    const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); marcar(s, c.currentTime);
  }
  /* No primeiro clique em qualquer sítio: ligar o áudio e fazer as cordas, para estarem prontas quando forem precisas */
  async function aquecer(freqs) {
    await contexto();
    for (const f of freqs) { await esperar(200); corda(f, 1.8); }
  }
  /* Ao voltar ao separador, o browser pode ter o áudio em pausa */
  const retomar = () => { if (ctx && ctx.state !== "running" && ctx.state !== "closed") ctx.resume().catch(() => {}); };

  /* ---------- Som marcado para uma hora certa, no relógio do áudio ---------- */
  let marcados = [];
  const agora = () => ctx?.currentTime;
  /* O que se vê tem de esperar pelo que se ouve */
  const agoraOuvido = () => ctx.currentTime - (ctx.outputLatency || 0);
  function marcar(no, t) { marcados.push(no); no.onended = () => { marcados = marcados.filter(x => x !== no); }; no.start(t); }
  function nota(freq, t, dur, volume = 1) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = corda(freq, Math.max(0.5, Math.min(3, dur * 1.1))); g.gain.value = volume;
    s.connect(g).connect(ctx.destination); marcar(s, t);
  }
  /* A batida é aguda de propósito: fica acima do que o DetetorDeNotas olha e não conta como toque */
  function tique(t, forte) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = forte ? 6500 : 5200;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(forte ? 0.25 : 0.18, t + 0.006);
    g.gain.linearRampToValueAtTime(0, t + 0.036);
    o.connect(g).connect(ctx.destination); marcar(o, t); o.stop(t + 0.04);
  }
  function calar() { for (const n of marcados) { n.onended = null; try { n.stop(); } catch {} n.disconnect(); } marcados = []; }

  function explicarErro(e) {
    const n = e?.name;
    if (n === "NotAllowedError") return "O browser não tem licença para usar o microfone. Carrega no ícone à esquerda do endereço, permite o microfone e tenta outra vez.";
    if (n === "NotFoundError") return "Não encontrei nenhum microfone. Liga um e tenta outra vez.";
    if (n === "NotReadableError") return "O microfone está ocupado ou bloqueado pelo sistema. Fecha outros programas que o usem e tenta outra vez.";
    if (n === "SemSuporte") return "Este browser não deixa usar o microfone aqui. Abre a app no Chrome ou no Edge.";
    return "Não consegui ligar o microfone (" + (n || e) + "). Tenta outra vez.";
  }
  return { ligar, desligar, micros, atual, tocar, repetir, aquecer, retomar, explicarErro, preparar: contexto, agora, agoraOuvido, nota, tique, calar };
})();
