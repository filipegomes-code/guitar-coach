"use strict";
/* Liga o microfone e entrega blocos de amostras a quem estiver a ouvir. */
const Micro = (() => {
  let ctx, fluxo, fonte, no, recetor = null, surdoAte = 0;
  const CODIGO = `registerProcessor("captura", class extends AudioWorkletProcessor {
    constructor() { super(); this.b = new Float32Array(1024); this.n = 0; }
    process([e]) {
      if (e[0]) for (const v of e[0]) {
        this.b[this.n++] = v;
        if (this.n === 1024) { this.port.postMessage(this.b.slice()); this.n = 0; }
      }
      return true;
    }
  });`;

  async function contexto() {
    ctx ||= new AudioContext();
    if (ctx.state === "suspended") await ctx.resume();
    return ctx;
  }

  async function ligar(aoReceber, idMicro) {
    desligar();
    if (!navigator.mediaDevices?.getUserMedia) throw { name: "SemSuporte" };
    // Os filtros de chamadas (eco, ruído, ganho) estragam o som de uma corda: ficam desligados
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: {
      echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1,
      ...(idMicro ? { deviceId: { ideal: idMicro } } : {}),
    } });
    const c = await contexto();
    if (!ligar.pronto) {
      const url = URL.createObjectURL(new Blob([CODIGO], { type: "text/javascript" }));
      await c.audioWorklet.addModule(url);
      ligar.pronto = true;
    }
    fonte = c.createMediaStreamSource(fluxo);
    no = new AudioWorkletNode(c, "captura");
    recetor = aoReceber;
    no.port.onmessage = e => { if (performance.now() > surdoAte) recetor?.(e.data); };
    fonte.connect(no);
    no.connect(c.destination); // sai silêncio; só serve para o browser manter o nó a correr
    return c.sampleRate;
  }

  function desligar() {
    recetor = null;
    fonte?.disconnect(); no?.disconnect();
    fluxo?.getTracks().forEach(t => t.stop());
    fonte = no = fluxo = null;
  }

  async function micros() {
    const l = await navigator.mediaDevices.enumerateDevices();
    return l.filter(d => d.kind === "audioinput" && d.deviceId && d.label);
  }
  const atual = () => fluxo?.getAudioTracks()[0]?.getSettings().deviceId;

  /* Toca uma corda sintetizada (Karplus-Strong). O micro fica surdo enquanto soa. */
  async function tocar(freq) {
    const c = await contexto(), sr = c.sampleRate, dur = 1.8;
    surdoAte = performance.now() + 2000;
    const b = c.createBuffer(1, sr * dur, sr), x = b.getChannelData(0);
    const N = Math.floor(sr / freq - 0.5), frac = sr / freq - 0.5 - N;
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
    const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start();
  }

  function explicarErro(e) {
    const n = e?.name;
    if (n === "NotAllowedError") return "O browser não tem licença para usar o microfone. Carrega no ícone à esquerda do endereço, permite o microfone e tenta outra vez.";
    if (n === "NotFoundError") return "Não encontrei nenhum microfone. Liga um e tenta outra vez.";
    if (n === "NotReadableError") return "O microfone está ocupado ou bloqueado pelo sistema. Fecha outros programas que o usem e tenta outra vez.";
    if (n === "SemSuporte") return "Este browser não deixa usar o microfone aqui. Abre a app no Chrome ou no Edge.";
    return "Não consegui ligar o microfone (" + (n || e) + "). Tenta outra vez.";
  }
  return { ligar, desligar, micros, atual, tocar, explicarErro };
})();
