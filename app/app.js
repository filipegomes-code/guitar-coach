"use strict";
const $ = (s, r = document) => r.querySelector(s);
const vista = $("#vista"), fala = $("#fala");

/* Da mais fina (1.ª) à mais grossa (6.ª) */
const CORDAS = [
  { n: 1, nome: "Mi", midi: 64, grossura: 3 }, { n: 2, nome: "Si", midi: 59, grossura: 4 },
  { n: 3, nome: "Sol", midi: 55, grossura: 5 }, { n: 4, nome: "Ré", midi: 50, grossura: 5 },
  { n: 5, nome: "Lá", midi: 45, grossura: 7 }, { n: 6, nome: "Mi", midi: 40, grossura: 9 },
].map(c => ({ ...c, freq: Som.freqDeMidi(c.midi), y: 300 - 25 - (c.n - 1) * 50 }));
const corda = n => CORDAS[n - 1];
const rotulo = c => `${c.nome} (${c.n}.ª${c.casa ? `, casa ${c.casa}` : ""})`;
/* Uma nota de uma pauta ou de uma ordem. Solta, é a própria corda; carregada, é a corda com outra altura. */
const pisadas = {};
function tom(x) {
  const { n, casa } = typeof x === "object" ? x : Aulas.qual(x), c = corda(n);
  if (!casa) return c;
  const midi = c.midi + casa;
  return pisadas[n + "-" + casa] ||= { n, casa, midi, nome: Som.nomeDeMidi(midi), freq: Som.freqDeMidi(midi), y: c.y };
}
const DEDOS = ["", "indicador", "médio", "anelar", "mindinho"], DEDO_DA_CASA = [0, 1, 2, 4, 4]; // na casa 3 o mindinho não obriga a esticar a mão
const dedoDe = c => DEDOS[DEDO_DA_CASA[c.casa]];
const dedoDireito = c => c.n >= 4 ? "polegar (p)" : c.n === 3 ? "indicador (i)" : c.n === 2 ? "médio (m)" : "anelar (a)";
const letraDireita = c => c.n >= 4 ? "p" : c.n === 3 ? "i" : c.n === 2 ? "m" : "a";
const NOTAS_ESQ = ["3-2", "2-1", "2-3", "1-1", "1-3"];
const notasDe = s => [...new Set((s.pauta ? Aulas.ler(s.pauta) : s.ordem || [1, 2, 3]).map(tom))];
const comEsquerda = s => notasDe(s).some(c => c.casa);
/* O que a app sabe reconhecer: as cordas soltas e, nas aulas da mão esquerda, também as notas que lá se ensinam */
/* Que dedo da mão esquerda ainda pode estar pousado: numa corda solta diferente não é preciso tirá-lo.
   Só tem de sair quando se toca solta a corda em que ele está. */
const pousado = (antes, c) => c.casa ? c : antes?.n === c.n ? null : antes;
const maoSolta = p => p ? `podes deixar o ${dedoDe(p)} no ${p.nome}` : "";
const conhecidas = s => comEsquerda(s) ? [...CORDAS, ...NOTAS_ESQ.map(tom)] : CORDAS;

/* ---------- Dados guardados neste browser ---------- */
const CHAVE = "guitar-coach-1";
const VAZIO = () => ({ postura: [], nomes: false, nomesFase: 0, feito: null, afinadoEm: 0, atraso: 0.08, voz: true, numeros: true, cordas: {}, notas: {}, dias: [], micro: "",
  falhas: {}, tocado: {}, aquecido: "", aquece: { dia: "", passos: [], i: 0 }, treino: { dia: "", s: 0 } });
let dados = VAZIO();
try { dados = { ...dados, ...JSON.parse(localStorage.getItem(CHAVE) || "{}") }; } catch {}
dados.feito ||= { aula1: Aulas.daVersao1(dados.series), aula2: 0, aula3: 0 };
if (!(dados.versao >= 2)) { dados.feito = Aulas.paraVersao2(dados.feito); dados.versao = 2; }
if (dados.versao < 3) { dados.feito = Aulas.paraVersao3(dados.feito); dados.versao = 3; }
if (dados.versao < 4) { dados.feito = Aulas.paraVersao4(dados.feito); dados.versao = 4; }
if (dados.versao < 5) { dados.feito = Aulas.paraVersao5(dados.feito); dados.versao = 5; }
if (dados.versao < 6) { dados.feito = Aulas.paraVersao6(dados.feito); dados.versao = 6; }
if (dados.versao < 7) {
  dados.feito = Aulas.paraVersao7(dados.feito);
  dados.aquece.passos = dados.aquece.passos.map(x => x?.aula === "aula9" ? { ...x, aula: "aula10" } : x); // um aquecimento a meio
  dados.versao = 7;
}
dados.enganos ||= Aulas.enganosAntigos(dados.cordas);
dados.notas ||= {};
const POR_FAZER = { aula1: 0, aula2: 0, aula3: 0, aula4: 0, aula5: 0, aula6: 0, aula7: 0, aula8: 0, aula9: 0, aula10: 0 };
dados.feito = { ...POR_FAZER, ...dados.feito };
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} };

/* Cada browser tem os seus dados. Para mudar de browser, o progresso vai num link, na parte que nunca é enviada ao servidor. */
const paraLink = () => location.href.split("#")[0] + "#trazer=" + btoa(encodeURIComponent(JSON.stringify({ ...dados, micro: "", atraso: VAZIO().atraso }))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function doLink(hash) {
  try {
    const d = JSON.parse(decodeURIComponent(atob(hash.slice("#trazer=".length).replace(/-/g, "+").replace(/_/g, "/"))));
    // qualquer pessoa pode fazer um link: só entra o que tem a forma certa e nenhum texto pode trazer HTML
    const limpo = x => typeof x === "string" ? !/[<>&"'`]/.test(x) : x && typeof x === "object" ? Object.entries(x).every(([k, v]) => limpo(k) && limpo(v)) : true;
    const v = VAZIO(), tipo = x => Array.isArray(x) ? "lista" : typeof x;
    if (!(d.versao >= 2) || !limpo(d) || !d.feito || !Object.values(d.feito).every(Number.isInteger)) return null;
    if (Object.keys(v).some(k => k !== "feito" && k in d && (d[k] === null || tipo(d[k]) !== tipo(v[k])))) return null;
    return d;
  } catch { return null; }
}

/* ---------- Palco: as seis cordas ---------- */
const NS = "http://www.w3.org/2000/svg";
const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
const amplitude = Array(7).fill(0);
let aAnimar = false;
{
  const mosaico = [[178, 26, "#0b6b5d", ""], [178, 12, "#fff3d6", "14 10"], [154, 8, "#c4243b", ""], [198, 6, "#2b0f1c", ""], [208, 3, "#2b0f1c", ""]];
  $("#cordas").innerHTML = `<circle cx="860" cy="150" r="146" fill="#2b0f1c"/>` +
    mosaico.map(([r, w, c, d]) => `<circle cx="860" cy="150" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-dasharray="${d}"/>`).join("") +
    CORDAS.map(c => `<path class="corda" id="c${c.n}" stroke="${c.n > 3 ? "#8b7a72" : "#fffaf0"}" stroke-width="${c.grossura}"/>`).join("");
  $("#botoesCordas").innerHTML = CORDAS.map(c =>
    `<button data-corda="${c.n}" style="top:${c.y / 3}%" aria-label="${c.n}.ª corda"><span>${c.n}.ª</span><b>${c.nome}</b></button>`).join("");
  CORDAS.forEach(desenharCorda);
}
function desenharCorda(c) {
  const a = amplitude[c.n] * Math.sin(performance.now() / 18);
  $("#c" + c.n).setAttribute("d", `M-4000 ${c.y} H0 Q600 ${c.y + a * 2} 1200 ${c.y} H5200`);
}
function animar() {
  aAnimar = false;
  for (const c of CORDAS) if (amplitude[c.n]) {
    amplitude[c.n] = amplitude[c.n] < 0.4 ? 0 : amplitude[c.n] * 0.96;
    desenharCorda(c);
    aAnimar = true;
  }
  if (aAnimar) requestAnimationFrame(animar);
}
function vibrar(n) {
  if (parado) return;
  amplitude[n] = 15;
  if (!aAnimar) { aAnimar = true; requestAnimationFrame(animar); }
}
/* classe na nota x (corda, ou corda e casa); errada é a que saiu em vez dela; seguinte só se mostra se for com a mão esquerda;
   fica é onde o dedo pode continuar pousado enquanto se toca outra corda */
function marcar(x, classe, errada, seguinte, fica) {
  const [c, e, s, f] = [x, errada, seguinte, fica].map(v => v ? tom(v) : null);
  document.querySelectorAll("#botoesCordas button").forEach(b => {
    const n = +b.dataset.corda, minha = n === c?.n;
    b.className = minha ? classe : n === e?.n ? "errada" : "";
    b.lastChild.textContent = (minha ? c : corda(n)).nome; // com o dedo na casa 2, a corda Sol soa a Lá
  });
  const ponto = (v, cl, texto = v?.nome) => v?.casa ? `<i class="${cl}" style="left:${(v.casa - 0.3) * 25}%;top:${v.y / 3}%">${texto}</i>` : "";
  $("#pontos").innerHTML = (f && !c?.casa ? ponto(f, "fica", "fica") : "") + (s !== c && !(f && !c?.casa && s?.midi === f.midi) ? ponto(s, "segue") : "") + (e !== c ? ponto(e, "errada") : "") + ponto(c, classe);
}
/* Nas aulas da mão esquerda o palco mostra o começo do braço em vez da boca da guitarra */
/* A tocar, tudo o que se lê tem de caber no ecrã sem descer: a frase, as cordas, as notas e o Parar.
   As cordas ficam com o espaço que sobra. Se for pouco, aperta-se o resto; em último caso, a pauta anda sozinha com a música. */
const ALTO = 300;
let altoAgora = ALTO; // a meio da música as cordas só encolhem, e só se for preciso
let falaMaior = 0; // a frase só faz crescer o seu espaço, para as cordas não saltarem quando ela muda
function caber() {
  const corpo = document.body, linha = $("#ligar")?.parentNode, pauta = $("#pauta");
  if (!corpo.classList.contains("a-tocar") || !linha) return;
  const palco = $("#palco"), fala = $("#fala"), cordas = $("#cordas");
  const por = alto => { palco.style.setProperty("--alto", alto + "px"); cordas.setAttribute("preserveAspectRatio", `xMidYMid ${cordas.clientWidth > alto * 4 ? "meet" : "slice"}`); };
  const sobra = () => {
    fala.style.minHeight = "";
    falaMaior = Math.max(falaMaior, fala.offsetHeight);
    fala.style.minHeight = falaMaior + "px";
    linha.style.position = "static"; // presa ao fundo do ecrã, dizia sempre que cabia
    const usado = linha.getBoundingClientRect().bottom - palco.getBoundingClientRect().top - cordas.getBoundingClientRect().height;
    linha.style.position = "";
    return Math.floor(innerHeight - 8 - usado);
  };
  if (pauta) pauta.style.maxHeight = "";
  let alto = sobra();
  for (const [classe, chega] of [["aperta", 180], ["aperta-mais", 120]]) {
    if (alto >= chega) break;
    if (corpo.classList.contains(classe)) continue;
    corpo.classList.add(classe); falaMaior = 0; alto = sobra();
  }
  const menor = corpo.classList.contains("aperta-mais") ? 96 : 120;
  if (alto < menor && pauta) pauta.style.maxHeight = Math.max(56, pauta.offsetHeight - (menor - alto)) + "px";
  altoAgora = Math.max(menor, Math.min(altoAgora, alto));
  por(altoAgora);
}
function modoTocar(sim) {
  document.body.classList.toggle("a-tocar", sim);
  document.body.classList.remove("aperta", "aperta-mais");
  falaMaior = 0; altoAgora = ALTO; $("#fala").style.minHeight = ""; $("#palco").style.removeProperty("--alto");
  $("#cordas").setAttribute("preserveAspectRatio", "xMidYMid slice");
  if ($("#pauta")) $("#pauta").style.maxHeight = "";
  vigiaTamanho.disconnect();
  if (!sim) return;
  caber();
  for (const x of [$("#fala"), ...($("#exercicio")?.children || [])]) vigiaTamanho.observe(x);
}
const vigiaTamanho = new ResizeObserver(() => caber());
addEventListener("resize", () => { if (document.body.classList.contains("a-tocar")) modoTocar(true); });
const verBraco = sim => $("#palco").classList.toggle("braco", sim);
/* Antes de carregar em Começar, mostra no braço onde ficam as notas desta série (e deixa carregar para ouvir) */
function mostrarAmostra(s) {
  marcar(0);
  if (!s || s.contar) return;
  const notas = notasDe(s), pis = notas.filter(c => c.casa);
  if (pis.length) {
    $("#pontos").innerHTML = pis.map(c =>
      `<button type="button" data-amostra="${c.n}-${c.casa}" style="left:${(c.casa - 0.3) * 25}%;top:${c.y / 3}%" aria-label="Ouvir ${rotulo(c)}">${c.nome}<small>${dedoDe(c)}</small></button>`).join("");
  } else if (notas.length === 1) {
    marcar(notas[0], "prepara");
  }
}
$("#pontos").addEventListener("click", e => {
  const b = e.target.closest("[data-amostra]");
  if (!b || escuta || banda) return;
  const c = tom(b.dataset.amostra);
  vibrar(c.n); Micro.tocar(c.freq);
});
/* Botões interativos de ajuda nas aulas: ouvir notas passo a passo ou comparar duas oitavas (ex: 5.ª Lá e 3.ª casa 2) */
let relogioDemo = null;
document.addEventListener("click", e => {
  const b = e.target.closest("[data-ouvir-nota]");
  if (b) {
    if (escuta || banda) pararEscuta();
    clearTimeout(relogioDemo);
    const c = tom(b.dataset.ouvirNota);
    vibrar(c.n); Micro.tocar(c.freq); marcar(c, "alvo");
    return;
  }
  const cmp = e.target.closest("[data-comparar]");
  if (cmp) {
    if (escuta || banda) pararEscuta();
    clearTimeout(relogioDemo);
    const [a, d] = cmp.dataset.comparar.split(",").map(tom);
    vibrar(a.n); Micro.tocar(a.freq); marcar(a, "alvo");
    relogioDemo = setTimeout(() => { vibrar(d.n); Micro.tocar(d.freq); marcar(d, "alvo"); }, 1250);
  }
});
/* Sinal grande sobre a boca da guitarra, para se ver com o telemóvel longe. Sem argumentos, esconde. */
const DESENHOS = { certo: "M14 34 L27 47 L51 19", errado: "M18 18 L47 47 M47 18 L18 47" };
let relogioSinal;
function sinal(tipo, texto = "", tempo = 0, numero = "") {
  const s = $("#sinal");
  clearTimeout(relogioSinal);
  s.hidden = !tipo;
  if (!tipo) return;
  s.className = tipo;
  s.innerHTML = `${DESENHOS[tipo] ? `<svg viewBox="0 0 65 65"><path d="${DESENHOS[tipo]}"/></svg>` : `<b>${tipo === "duvida" ? "?" : numero}</b>`}<span></span>`;
  s.lastChild.textContent = texto;
  if (!parado) s.animate([{ transform: "translate(var(--x),50%) scale(.8)" }, { transform: "translate(var(--x),50%) scale(1)" }], { duration: 140, easing: "ease-out" });
  if (tempo) relogioSinal = setTimeout(sinal, tempo);
}
const dizer = (titulo, texto = "") => { fala.innerHTML = `<h1>${titulo}</h1><p>${texto}</p>`; };

let aoTocarCorda = null; // o que fazer quando se clica numa corda; cada ecrã pode mudar
function tocarCorda(b) {
  const c = corda(+b.dataset.corda);
  if (aoTocarCorda) return aoTocarCorda(c);
  vibrar(c.n); Micro.tocar(c.freq);
}
/* Uma corda soa quando se carrega, não quando se larga. O click fica para o teclado e os leitores de ecrã. */
let carregada = null;
$("#botoesCordas").addEventListener("mousedown", e => {
  const b = e.target.closest("button");
  if (!b || e.button) return;
  carregada = b; tocarCorda(b);
});
$("#botoesCordas").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b && b !== carregada) tocarCorda(b);
});
document.addEventListener("mouseup", () => setTimeout(() => { carregada = null; }));
document.addEventListener("mousedown", () => Micro.aquecer(CORDAS.map(c => c.freq)), { once: true, capture: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) Micro.retomar(); });

/* ---------- Vídeos ---------- */
const VIDEOS = {
  afinar: { id: "YwQfDX4INDY", de: 118, ate: 290, titulo: "Afinar, corda a corda", quem: "Dirceu Reis, em português do Brasil", nota: "Ele usa uma app no telemóvel. O gesto nas cravelhas é o mesmo com o afinador daqui." },
  postura: { id: "oJjrZRh0LPg", de: 275, ate: 515, titulo: "A postura clássica", quem: "Luciano Morais, em português do Brasil", nota: "Começa na parte do banquinho e explica porque é que a perna esquerda fica mais à frente." },
  semApoio: { id: "a5pyxXwXqco", de: 129, ate: 190, titulo: "O toque sem apoio, com a mão de perto", quem: "Axelle Guitar, em inglês", nota: "Primeiro mostra o gesto, também em câmara lenta. Depois toca Mi, Si e Sol soltas, três vezes cada: indicador, médio, indicador. Ela fala em usar a unha, mas se não a tens comprida, a ponta do dedo chega." },
  contar: { id: "VoTnWActAvE", de: 207, ate: 270, titulo: "Contar enquanto se toca", quem: "Bradford Werner, em inglês", nota: "Repara que ele diz os números em voz alta e toca ao mesmo tempo." },
  estudo: { id: "VoTnWActAvE", de: 24, ate: 73, titulo: "Uma música só com estas três cordas", quem: "Bradford Werner, em inglês", nota: "Não é a música desta aula, mas toca-se da mesma maneira: só com a mão direita." },
  primeiraNota: { id: "Lsgg_ve_Hd4", de: 72, ate: 212, titulo: "A primeira nota com a mão esquerda", quem: "Bradford Werner, em inglês", nota: "É a mesma nota desta aula: Lá, na 3.ª corda, casa 2. Olha para a mão mais do que para o texto." },
  dedoDobrado: { id: "HTjwvwCZmRo", de: 795, ate: 842, titulo: "O dedo bate na corda do lado?", quem: "Bradford Werner, em inglês", nota: "São 47 segundos. Ele mostra o dedo a bater na corda e, depois, a palma mais perto da guitarra e o dedo dobrado." },
  maoEsquerda: { id: "HTjwvwCZmRo", de: 572, ate: 728, titulo: "A mão esquerda, vista por quem toca", quem: "Bradford Werner, em inglês", nota: "Vês a mão como vês a tua. Por ordem: pulso, nós dos dedos, polegar e dedos dobrados. No fim, mostra um dedo deitado a bater na corda de baixo." },
  duasCordas: { id: "HjKpXSuRW9I", de: 0, titulo: "As notas da 1.ª e da 2.ª corda", quem: "Bradford Werner, em inglês", nota: "Mostra as notas desta aula e as da Aula 8. Ele também usa o mindinho na casa 3." },
  cincoMusicas: { id: "cvsyIbLw7rk", de: 0, titulo: "Várias músicas simples, até ao Hino da Alegria", quem: "Bradford Werner, em inglês", nota: "É comprido. Avança até ao Hino da Alegria, que é a última. A versão dele pode ter um ritmo um bocadinho diferente." },
};
const emFicheiro = location.protocol === "file:"; // o YouTube não toca dentro de páginas abertas como ficheiro
function video(chave) {
  const v = VIDEOS[chave], fundo = `style="background-image:url(https://i.ytimg.com/vi/${v.id}/hqdefault.jpg)"`;
  const url = `https://www.youtube.com/watch?v=${v.id}&t=${v.de}s`;
  return `<figure><div class="video" data-video="${chave}">${emFicheiro
    ? `<a href="${url}" target="_blank" rel="noopener" ${fundo}><span>Ver no YouTube</span></a>`
    : `<button ${fundo} aria-label="Ver o vídeo: ${v.titulo}"><span>Ver o vídeo</span></button>`}</div>
    <figcaption><b>${v.titulo}</b>${v.nota} ${v.quem}. <span class="anuncio"><b>Veio um anúncio?</b> Espera uns 5 segundos e carrega em Ignorar, em baixo à direita. Se não aparecer, <a href="${url}" target="_blank" rel="noopener">abre no YouTube</a>.</span></figcaption></figure>`;
}
document.addEventListener("click", e => {
  const caixa = e.target.closest(".video button")?.parentElement;
  if (!caixa) return;
  pararEscuta(); // senão o micro ouvia o vídeo
  const v = VIDEOS[caixa.dataset.video];
  caixa.innerHTML = `<iframe title="${v.titulo}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    src="https://www.youtube-nocookie.com/embed/${v.id}?start=${v.de}${v.ate ? `&end=${v.ate}` : ""}&autoplay=1&rel=0&hl=pt-PT&cc_lang_pref=pt"></iframe>`;
});
function fecharVideos() {
  document.querySelectorAll(".video iframe").forEach(f => {
    const caixa = f.parentElement, t = document.createElement("template");
    t.innerHTML = video(caixa.dataset.video);
    caixa.replaceWith(t.content.querySelector(".video"));
  });
}

/* ---------- Escuta ---------- */
let escuta = null; // {aoParar}
let pedido = 0;
async function ouvir(aoReceber, aoParar) {
  pararEscuta(true); fecharVideos(); pararDemosAbafar();
  const meu = ++pedido, caixa = $("#erroMicro");
  caixa.innerHTML = "";
  try {
    let processar = null, visto = 0;
    const sr = await Micro.ligar((x, fim) => {
      const n = Som.rms(x), barra = $("#nivel");
      if (barra) barra.style.width = Math.min(100, Math.max(0, 100 + 28 * Math.log10(n + 1e-6))) + "%";
      if (n > 0.002) visto = performance.now();
      const aviso = $("#fraco");
      if (aviso) aviso.hidden = performance.now() - visto < 6000;
      processar?.(x, fim);
    }, dados.micro);
    if (meu !== pedido) return Micro.desligar();
    visto = performance.now();
    escuta = { aoParar };
    document.body.classList.add("a-ouvir");
    manterLuz(true);
    $("#palco").scrollIntoView();
    // o clique no botão ouve-se no micro e contava como nota: só se começa a ouvir um segundo depois
    if ($("#ouvi")) { sinal("espera", "prepara", 0, 1); $("#ouvi").textContent = "Prepara-te."; }
    await new Promise(r => setTimeout(r, 1000));
    if (meu !== pedido) { if ($("#ouvi")?.textContent === "Prepara-te.") $("#ouvi").textContent = ""; return; }
    sinal(); visto = performance.now();
    processar = aoReceber(sr);
    const l = await Micro.micros(), s = $("#micros");
    if (s && l.length > 1) {
      s.replaceChildren(...l.map(m => new Option(m.label, m.deviceId, false, m.deviceId === Micro.atual())));
      s.hidden = false;
      s.onchange = () => { dados.micro = s.value; guardar(); ouvir(aoReceber, aoParar); };
    }
    return true;
  } catch (e) {
    if (meu !== pedido) return;
    Micro.desligar(); manterLuz(false); aoParar?.();
    caixa.innerHTML = `<p class="erro" role="alert"></p>`;
    caixa.firstChild.textContent = Micro.explicarErro(e);
  }
}
/* emEspera: para de ouvir, mas a app vai voltar a ligar sozinha */
function pararEscuta(emEspera) {
  pedido++;
  pararDescanso(); sinal();
  pararBanda();
  Micro.desligar(emEspera);
  document.body.classList.remove("a-ouvir");
  manterLuz(!!emEspera);
  const e = escuta; escuta = null;
  e?.aoParar?.();
}
/* Pausa entre séries: conta para trás no sinal grande e continua sem ninguém tocar no ecrã */
let descanso = null;
function pararDescanso() {
  if (!descanso) return;
  clearInterval(descanso); descanso = null;
  $("#ficar")?.remove();
  const b = $("#ligar"); if (b) { b.textContent = "Começar"; b.parentNode.classList.remove("fixos"); }
}
function descansar(segundos, aoFim) {
  let n = segundos;
  const mostrar = () => { sinal("conta", "segundos"); $("#sinal b").textContent = n; };
  mostrar();
  descanso = setInterval(() => { if (--n) return mostrar(); pararDescanso(); sinal(); aoFim(); }, 1000);
}
/* No telemóvel o ecrã apagava-se a meio do exercício, porque ninguém lhe toca */
let luz = null, querLuz = false;
async function manterLuz(sim) {
  querLuz = sim;
  if (!sim) { luz?.release(); luz = null; return; }
  if (luz && !luz.released) return;
  try {
    const l = await navigator.wakeLock?.request("screen");
    if (querLuz) luz = l; else l?.release();
  } catch {} // com pouca bateria o telemóvel pode recusar; a app funciona na mesma
}
document.addEventListener("visibilitychange", () => { if (document.hidden && (escuta || banda || descanso)) pararEscuta(); });
const nivelMicro = `<div class="linha"><span class="nota">Som do microfone</span><div class="nivel"><i id="nivel"></i></div><select id="micros" aria-label="Escolher microfone" hidden></select></div>`;
const barraMicro = `<div id="erroMicro"></div>
  ${nivelMicro}
  <p class="nota" id="fraco" hidden>Quase não ouço nada. Aproxima a guitarra do microfone ou sobe o volume dele nas definições de som.</p>`;

/* ---------- Desenhos do afinador ---------- */
/* Vista de lado, mais ou menos à escala: o telemóvel fica logo a seguir aos joelhos */
const desenhoLugar = `<svg class="lugar" viewBox="34 0 182 170" role="img" aria-label="Pessoa sentada com a guitarra e o telemóvel em cima de uma mesa à frente, a 30 a 50 centímetros da boca da guitarra">
  <g fill="none" stroke="#2b0f1c" stroke-width="5" stroke-linecap="round"><path d="M46 62V160M46 118H98V160"/><path d="M160 112H210M202 112V160"/></g>
  <g fill="none" stroke="#6b4d59" stroke-linecap="round" stroke-linejoin="round"><path stroke-width="24" d="M76 64V100"/><path stroke-width="17" d="M78 105H130"/><path stroke-width="13" d="M131 106V146"/><path stroke-width="9" d="M132 150H146"/></g>
  <circle cx="80" cy="34" r="14" fill="#6b4d59"/>
  <rect x="98" y="54" width="17" height="50" rx="5" fill="#f2b23e" stroke="#2b0f1c" stroke-width="3"/><path d="M115 72V86" stroke="#2b0f1c" stroke-width="6"/>
  <path d="M80 60L92 82L110 76" fill="none" stroke="#4a2435" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <g fill="none" stroke="#c4243b" stroke-width="3" stroke-linecap="round"><path d="M125 72Q130 79 125 86"/><path d="M134 67Q142 79 134 91"/><path d="M143 62Q154 79 143 96"/></g>
  <rect x="184" y="86" width="20" height="24" fill="#dccfd3"/><path d="M168 108L181 68" stroke="#0b6b5d" stroke-width="7" stroke-linecap="round"/>
  <path d="M118 44H176M118 38V50M176 38V50" stroke="#2b0f1c" stroke-width="2"/><text x="147" y="31" text-anchor="middle" font-size="18" font-weight="700" fill="#2b0f1c">30 a 50 cm</text></svg>`;
/* A cabeça vista por quem tem a guitarra ao colo: os bordões ficam em cima, como nas cordas do ecrã */
const CRAVELHAS = { 6: [230, 54], 5: [150, 62], 4: [70, 71], 3: [70, 79], 2: [150, 88], 1: [230, 96] };
const desenhoCabeca = `<svg class="cabeca" id="cabeca" viewBox="0 0 360 150" role="img" aria-label="Cabeça da guitarra. Em cima, a partir do braço: 6.ª, 5.ª e 4.ª. Em baixo, a partir do braço: 1.ª, 2.ª e 3.ª.">
  <path d="M278 46H360V104H278L262 114H34Q22 114 22 102V48Q22 36 34 36H262Z" fill="#2b0f1c"/><path d="M278 46V104" stroke="#fff3d6" stroke-width="5"/>
  <text x="352" y="138" text-anchor="end" font-size="15" fill="#6b4d59">braço</text>
  ${Object.entries(CRAVELHAS).map(([n, [x, y]]) => `<g id="k${n}"><path class="fio" d="M360 ${y}H${x}"/><path class="eixo" d="M${x} ${y}V${n > 3 ? 32 : 118}"/>
    <rect x="${x - 33}" y="${n > 3 ? 3 : 117}" width="66" height="30" rx="9"/><text x="${x}" y="${n > 3 ? 23 : 137}" text-anchor="middle" font-size="16" font-weight="700">${n}.ª ${corda(n).nome}</text></g>`).join("")}</svg>`;
/* Afinador de mola preso na ponta da cabeça, longe das cordas e das cravelhas */
const desenhoMola = `<svg class="cabeca" viewBox="0 0 360 178" role="img" aria-label="Afinador de mola preso na ponta da cabeça da guitarra, para lá das cravelhas">
  <path d="M278 64H360V122H278L262 132H54Q42 132 42 120V66Q42 54 54 54H262Z" fill="#2b0f1c"/><path d="M278 64V122" stroke="#fff3d6" stroke-width="5"/>
  <g fill="#dccfd3">${[120, 180, 240].map(x => `<rect x="${x - 15}" y="26" width="30" height="20" rx="7"/><rect x="${x - 15}" y="140" width="30" height="20" rx="7"/>`).join("")}</g>
  <path d="${Object.entries(CRAVELHAS).map(([n, [, y]]) => `M360 ${y + 18}H${{ 6: 240, 5: 180, 4: 120, 3: 120, 2: 180, 1: 240 }[n]}V${n > 3 ? 46 : 140}`).join("")}" fill="none" stroke="#8b7a72" stroke-width="2"/>
  <rect x="34" y="82" width="26" height="22" rx="5" fill="#8b7a72"/><rect x="8" y="58" width="66" height="70" rx="12" fill="#0b6b5d" stroke="#fff" stroke-width="3"/>
  <rect x="16" y="67" width="50" height="38" rx="5" fill="#fff"/><text x="41" y="94" text-anchor="middle" font-size="24" font-weight="700">E</text><circle cx="41" cy="116" r="4" fill="#fff"/>
  <text x="8" y="172" font-size="15">prende aqui</text><path d="M41 157V134M35 141L41 134L47 141" fill="none" stroke="#2b0f1c" stroke-width="2.5"/>
  <text x="352" y="156" text-anchor="end" font-size="15">braço</text></svg>`;
const LETRAS = { 6: "E", 5: "A", 4: "D", 3: "G", 2: "B", 1: "E" };
const ondeCravelha = n => `${n > 3 ? "em cima" : "em baixo"}, ${n === 6 || n === 1 ? "a mais perto do braço" : n === 5 || n === 2 ? "a do meio" : "a mais longe do braço"}`;

/* ---------- Desenhos explicativos das aulas ---------- */
/* Mão direita nos bordões: polegar à frente (lado do braço) a empurrar para baixo; i, m, a pousados nas finas */
const desenhoPolegar = `<svg class="esquema" viewBox="0 0 420 190" role="img" aria-label="As seis cordas: o polegar (p) fica à esquerda, ligeiramente à frente dos outros dedos, e faz um gesto curto para baixo e para fora nas três cordas grossas (6.ª, 5.ª e 4.ª), sem esbarrar na corda de baixo. Indicador (i), médio (m) e anelar (a) pousam de leve nas cordas 3.ª, 2.ª e 1.ª.">
  <rect x="6" y="6" width="408" height="178" rx="12" fill="#f7eff1"/>
  <text x="20" y="26" font-size="13" font-weight="600" fill="#6b4d59">← para o braço</text>
  <text x="400" y="26" text-anchor="end" font-size="13" font-weight="600" fill="#6b4d59">para a ponte →</text>
  ${[6, 5, 4, 3, 2, 1].map((n, i) => {
    const y = 46 + i * 23;
    return `<line x1="86" y1="${y}" x2="400" y2="${y}" stroke="${n >= 4 ? "#6b4d59" : "#b8a8ae"}" stroke-width="${n >= 4 ? 3.5 : 2}"/>
      <text x="76" y="${y + 5}" text-anchor="end" font-size="13" font-weight="700" fill="#2b0f1c">${n}.ª ${corda(n).nome}</text>`;
  }).join("")}
  <rect x="94" y="34" width="172" height="72" rx="10" fill="#0b6b5d" fill-opacity=".12" stroke="#0b6b5d" stroke-dasharray="4 4"/>
  <circle cx="128" cy="54" r="16" fill="#0b6b5d"/><text x="128" y="60" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">p</text>
  <path d="M128 72Q128 89 114 89M120 84L113 89L120 94" fill="none" stroke="#0b6b5d" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="148" y="51" width="110" height="40" rx="8" fill="#f7eff1" fill-opacity=".95"/>
  <text x="203" y="67" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0b6b5d">gesto curto,</text>
  <text x="203" y="83" text-anchor="middle" font-size="12.5" font-weight="700" fill="#0b6b5d">sem esbarrar</text>
  <circle cx="276" cy="115" r="14" fill="#2b0f1c"/><text x="276" y="120" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">i</text>
  <circle cx="304" cy="138" r="14" fill="#2b0f1c"/><text x="304" y="143" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">m</text>
  <circle cx="332" cy="161" r="14" fill="#2b0f1c"/><text x="332" y="166" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">a</text>
  <rect x="322" y="110" width="82" height="36" rx="8" fill="#f7eff1" fill-opacity=".95"/>
  <text x="363" y="125" text-anchor="middle" font-size="12" font-weight="700" fill="#6b4d59">pousam</text>
  <text x="363" y="140" text-anchor="middle" font-size="12" font-weight="600" fill="#6b4d59">sem puxar</text></svg>`;

/* Cada casa tem dois ferros. "Perto do ferro", sem dizer qual, enganou o primeiro aluno: diz-se sempre o número e o lado. */
const ferroDe = c => `${c.casa}.º ferro`;
const pertoDe = c => `perto do ${ferroDe(c)}, o do lado do corpo da guitarra`;
function desenhoCasa(nota) {
  const c = tom(nota), antes = c.casa > 1 ? `${c.casa - 1}.º ferro` : "início do braço";
  return `<svg class="esquema" viewBox="0 0 420 196" role="img" aria-label="A casa ${c.casa} vista de frente, com a cabeça da guitarra à esquerda e o corpo à direita. O ${dedoDe(c)} vai para entre o meio da casa e o ${ferroDe(c)}, à direita. Do lado errado soa mal, e em cima do ${ferroDe(c)} abafa.">
  <rect x="6" y="6" width="408" height="184" rx="12" fill="#f7eff1"/>
  <text x="20" y="27" font-size="13" font-weight="600" fill="#6b4d59">← cabeça</text>
  <text x="210" y="27" text-anchor="middle" font-size="15" font-weight="700" fill="#2b0f1c">${c.nome}, ${dedoDe(c)}</text>
  <text x="400" y="27" text-anchor="end" font-size="13" font-weight="600" fill="#6b4d59">corpo →</text>
  <text x="${c.casa > 1 ? 80 : 20}" y="58" ${c.casa > 1 ? `text-anchor="middle"` : ""} font-size="14" font-weight="700" fill="#6b4d59">${antes}</text>
  <text x="330" y="58" text-anchor="middle" font-size="16" font-weight="700" fill="#0b6b5d">${ferroDe(c)}</text>
  <rect x="30" y="68" width="360" height="62" rx="6" fill="#4a2435"/>
  <path d="M80 68V130" stroke="${c.casa > 1 ? "#dccfd3" : "#fff3d6"}" stroke-width="${c.casa > 1 ? 6 : 10}"/><path d="M330 68V130" stroke="#7fd6c4" stroke-width="8"/>
  <path d="M30 99H390" stroke="#fffaf0" stroke-width="4"/>
  <circle cx="116" cy="99" r="15" fill="#c4243b"/><path d="M110 93L122 105M122 93L110 105" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
  <circle cx="276" cy="99" r="19" fill="#0b6b5d" stroke="#fff" stroke-width="3"/><path d="M267 99L274 106L286 91" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="330" cy="99" r="13" fill="#c4243b"/><path d="M325 94L335 104M335 94L325 104" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
  <g text-anchor="middle" font-size="13"><text x="116" y="152" font-weight="700" fill="#c4243b">lado errado</text><text x="116" y="170" fill="#6b4d59">soa mal</text>
  <text x="246" y="152" font-weight="700" fill="#0b6b5d">o dedo é aqui</text><text x="246" y="170" fill="#0b6b5d">som limpo</text>
  <text x="358" y="152" font-weight="700" fill="#c4243b">em cima</text><text x="358" y="170" fill="#6b4d59">abafa</text></g></svg>
  <p class="nota">Não encontras o sítio? Começa no meio da casa e chega o dedo aos poucos para o ${ferroDe(c)}. Se abafar, recua um bocadinho.</p>`;
}

/* Do Lá para a nota seguinte, o dedo da mão esquerda fica ou sai? Só com desenho, porque ninguém lê isto antes de tocar. */
const DEDO_DEPOIS = {
  fica: { para: "Si", faz: "o dedo fica", cor: "#0b6b5d", corda: 2, porque: "é outra corda" },
  sai: { para: "Sol", faz: "o dedo sai", cor: "#c4243b", corda: 3, porque: "é a mesma corda" },
};
function desenhoDedo(...quais) {
  const linha = (q, i) => {
    const d = DEDO_DEPOIS[q], y = i * 124, y3 = 46, y2 = 86, toca = d.corda === 2 ? y2 : y3;
    const fio = (n, yy) => n === d.corda ? `<path d="M150 ${yy}H266q12 -11 24 0t24 0t24 0t24 0H402" fill="none" stroke="#f2b23e" stroke-width="5" stroke-linecap="round"/>` : `<path d="M150 ${yy}H402" stroke="#fffaf0" stroke-width="4"/>`;
    return `<g transform="translate(0 ${y})"><rect x="2" y="2" width="416" height="116" rx="12" fill="#f7eff1"/>
      <text x="18" y="46" font-size="20" font-weight="700" fill="#2b0f1c">Lá → ${d.para}</text>
      <text x="18" y="71" font-size="17" font-weight="700" fill="${d.cor}">${d.faz}</text>
      <text x="18" y="92" font-size="13" fill="#6b4d59">${d.porque}</text>
      <rect x="150" y="18" width="252" height="92" rx="4" fill="#4a2435"/><path d="M152 18V110" stroke="#fff3d6" stroke-width="7"/><path d="M212 18V110M272 18V110M332 18V110" stroke="#dccfd3" stroke-width="4"/>
      ${fio(3, y3)}${fio(2, y2)}
      ${q === "fica" ? `<circle cx="248" cy="${y3}" r="16" fill="#0b6b5d" stroke="#fff" stroke-width="3"/><path d="M240 ${y3}l6 6l11 -13" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<circle cx="248" cy="${y3}" r="15" fill="#4a2435" stroke="#fff" stroke-width="2.5" stroke-dasharray="5 5"/><path d="M248 ${y3 + 8}V${y3 - 8}M241 ${y3 - 2}L248 ${y3 - 9}L255 ${y3 - 2}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`}
      <rect x="354" y="${toca - 14}" width="42" height="28" rx="14" fill="#f2b23e"/><text x="375" y="${toca + 5}" text-anchor="middle" font-size="15" font-weight="700" fill="#2b0f1c">${d.para}</text></g>`;
  };
  return `<svg class="esquema" viewBox="0 0 420 ${quais.length * 124 - 4}" role="img" aria-label="${quais.map(q => `Do Lá para o ${DEDO_DEPOIS[q].para}: ${DEDO_DEPOIS[q].faz}, porque ${DEDO_DEPOIS[q].porque}.`).join(" ")}">${quais.map(linha).join("")}</svg>`;
}

/* O dedo do Lá visto da ponta do braço: deitado bate no Si, em arco passa-lhe por cima. */
const desenhoDobrar = (() => {
  const lado = (x, dedo, bate, cor, titulo, texto) => `<g transform="translate(${x} 0)"><rect x="2" y="2" width="204" height="196" rx="12" fill="#f7eff1"/>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${dedo}" stroke="#2b0f1c" stroke-width="32"/><path d="${dedo}" stroke="#e3b795" stroke-width="28"/></g>
    <rect x="16" y="121" width="130" height="19" rx="5" fill="#4a2435"/>
    <circle cx="48" cy="115" r="6" fill="#f2b23e" stroke="#2b0f1c" stroke-width="1.5"/><circle cx="96" cy="109" r="6" fill="${bate ? "#c4243b" : "#fffaf0"}" stroke="#2b0f1c" stroke-width="1.5"/>
    ${bate ? `<path d="M82 104l-7 -4M96 98V90M110 104l7 -4" transform="translate(0 -1)" stroke="#c4243b" stroke-width="3" stroke-linecap="round"/>` : ""}
    <g text-anchor="middle" fill="#fff" font-size="12" font-weight="700"><text x="48" y="135">Lá</text><text x="96" y="135">Si</text></g>
    <g text-anchor="middle"><text x="104" y="164" font-size="15" font-weight="700" fill="${cor}">${titulo}</text><text x="104" y="184" font-size="13" fill="#2b0f1c">${texto}</text></g></g>`;
  return `<svg class="esquema" viewBox="0 0 420 200" role="img" aria-label="O dedo que carrega no Lá, visto da ponta do braço. Deitado, bate na corda do Si. Dobrado em arco, passa por cima dela.">
    ${lado(0, "M52 100L112 86L176 96", true, "#c4243b", "Dedo deitado", "bate na corda do Si")}
    ${lado(212, "M48 97L56 58Q62 32 92 32H118Q150 32 160 62L172 104", false, "#0b6b5d", "Dedo dobrado", "passa por cima do Si")}</svg>`;
})();
const comoDobrar = `<h2 id="dobrar">O dedo bate na corda do Si?</h2>
      ${desenhoDobrar}
      <ol class="pilha"><li>Chega a <b>palma da mão</b> mais perto do braço da guitarra.</li>
      <li>Carrega com a <b>pontinha</b> do dedo, junto à unha. A unha tem de estar curta.</li></ol>`;

/* A mão esquerda inteira, vista da ponta do braço: polegar por cima deita os dedos, polegar atrás deixa-os em arco. */
const desenhoMao = (() => {
  const lado = (x, certo) => {
    const cor = certo ? "#0b6b5d" : "#c4243b", braco = certo ? "M104 300L106 222" : "M66 300L104 218";
    const palma = "M104 226L110 206", polegar = certo ? "M96 212Q64 182 70 116" : "M94 212Q58 176 62 84Q64 36 98 30";
    const dedo = certo ? "M118 204Q178 196 176 158Q172 134 134 134" : "M116 206Q150 196 146 164L134 136";
    const pele = (c, m) => `<g stroke="${c}"><path d="${braco}" stroke-width="${40 + m}" stroke-linecap="butt"/><path d="${palma}" stroke-width="${46 + m}"/><path d="${polegar}" stroke-width="${22 + m}"/><path d="${dedo}" stroke-width="${18 + m}"/></g>`;
    return `<g transform="translate(${x} 0)"><rect x="2" y="2" width="204" height="342" rx="12" fill="#f7eff1"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${pele("#2b0f1c", 4)}${pele("#e3b795", 0)}</g>
      <path d="M118 44V172H108Q82 160 82 108T108 44Z" fill="#8a5a3c" stroke="#2b0f1c" stroke-width="2"/><rect x="112" y="44" width="10" height="128" rx="2" fill="#4a2435"/>
      ${[56, 76, 96, 115, 134, 157].map((y, i) => `<circle cx="127" cy="${y}" r="${[5, 4.5, 4, 4.5, 4, 4][i]}" fill="${i === 4 ? "#f2b23e" : i === 5 && !certo ? "#c4243b" : "#fffaf0"}" stroke="#2b0f1c" stroke-width="1.5"/>`).join("")}
      ${certo ? "" : `<path d="M160 158l10 -4M161 167l10 2" stroke="#c4243b" stroke-width="3" stroke-linecap="round"/>`}
      <g font-size="12" font-weight="700" fill="#2b0f1c"><text x="16" y="${certo ? 92 : 24}">polegar</text>${certo ? "" : `<text x="174" y="166" fill="#c4243b">Mi</text>`}</g>
      <rect x="4" y="292" width="200" height="50" rx="10" fill="#f7eff1"/>
      <g text-anchor="middle"><text x="104" y="313" font-size="15" font-weight="700" fill="${cor}">${certo ? "Polegar atrás" : "Polegar por cima"}</text><text x="104" y="332" font-size="13" fill="#2b0f1c">${certo ? "o dedo passa por cima do Mi" : "o dedo deita-se e bate no Mi"}</text></g></g>`;
  };
  return `<svg class="esquema" viewBox="0 0 420 346" role="img" aria-label="A mão esquerda vista da ponta do braço da guitarra. Com o polegar a passar por cima do braço, o pulso dobra e o dedo deita-se e bate na corda do Mi. Com o polegar atrás do braço e o pulso quase direito, o dedo fica em arco e passa por cima do Mi.">${lado(0, false)}${lado(212, true)}</svg>`;
})();
const comoMao = `<h2 id="mao">Como pôr a mão esquerda</h2>
      ${desenhoMao}
      <ol class="pilha"><li><b>Polegar</b> atrás do braço, a meio, por trás do dedo médio. Só encosta. De frente, não se vê a ponta por cima.</li>
      <li><b>Pulso</b> quase direito, a seguir o antebraço.</li>
      <li><b>Palma</b> perto do braço, sem encostar, também do lado do mindinho.</li>
      <li><b>Dedos</b> dobrados, a carregar com a pontinha.</li></ol>`;

/* ---------- Demonstração animada: como parar (abafar) uma corda ----------
   Mostra as cordas a vibrar a sério, o dedo a encostar sem puxar (a corda cala-se logo), e a corda seguinte a soar limpa.
   Só anda quando a pessoa carrega, um passo de cada vez e devagar, e fica parada no fim de cada passo. */
const DEMOS_ABAFAR = {
  grave: {
    a: { rotulo: "6.ª Mi", y: 48, grossura: 4.5, nota: 6 },
    b: { rotulo: "5.ª Lá", y: 104, grossura: 3.8, nota: 5 },
    dedoA: "p", dedoB: "p", mesmoDedo: true,
    passos: ["1. Tocas a 6.ª", "2. Encostas na 6.ª", "3. Tocas a 5.ª"],
    textos: [
      "1. O polegar (p) toca a 6.ª corda (Mi grave) e ela fica a vibrar.",
      "2. Voltas a encostar o polegar de leve na própria 6.ª — SEM puxar! A corda cala-se na hora.",
      "3. Só agora desces o polegar para a 5.ª (Lá), que soa limpa e sozinha.",
    ],
    sujo: "Sem abafar: tocas a 5.ª enquanto a 6.ª ainda vibra — os dois graves misturam-se!",
    aria: "Animação de como parar a 6.ª corda com o polegar antes de tocar a 5.ª.",
  },
  dedo: {
    a: { rotulo: "2.ª Si", y: 104, grossura: 2.8, nota: 2 },
    b: { rotulo: "3.ª Lá", y: 48, grossura: 3.2, nota: "3-2" },
    dedoA: "m", dedoB: "i", mesmoDedo: false,
    passos: ["1. Tocas o Si", "2. Encostas no Si", "3. Tocas o Lá"],
    textos: [
      "1. O dedo médio direito (m) toca a 2.ª corda (Si solto) e ela fica a vibrar.",
      "2. Encostas o dedo direito de leve na própria 2.ª — SEM puxar! O Si cala-se logo.",
      "3. O indicador (i) toca a 3.ª (Lá), que soa limpa sem o Si por cima.",
    ],
    sujo: "Sem abafar: o Si solto continua a vibrar em cima do Lá — a melodia fica suja!",
    aria: "Animação de como parar a 2.ª corda com um dedo da mão direita antes de tocar a 3.ª.",
  },
};
/* Porque é que às vezes zumbe: a unha a tocar numa corda que ainda vibra. Com a polpa, a corda para calada. */
const dedoDeLado = `<path d="M-84 -19H-10Q15 -19 15 0Q15 19 -10 19H-84Z" fill="#e3b795" stroke="#2b0f1c" stroke-width="2" stroke-linejoin="round"/>
    <path d="M-26 -19Q2 -22 23 -7" fill="none" stroke="#2b0f1c" stroke-width="8" stroke-linecap="round"/><path d="M-26 -19Q2 -22 23 -7" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>`;
const desenhoEncostar = `<svg class="esquema" viewBox="0 0 420 172" role="img" aria-label="Duas maneiras de encostar o dedo à corda, vistas de lado: com a polpa, a parte mole, a corda cala-se; com a unha, a corda zumbe.">
  <rect x="2" y="2" width="204" height="168" rx="12" fill="#fff"/><rect x="214" y="2" width="204" height="168" rx="12" fill="#fff"/>
  <g transform="translate(112 66) rotate(8)">${dedoDeLado}</g>
  <circle cx="102" cy="94" r="8" fill="#0b6b5d"/>
  <g transform="translate(312 66) rotate(72)">${dedoDeLado}</g>
  <circle cx="327" cy="95" r="8" fill="#c4243b"/>
  <g fill="none" stroke="#c4243b" stroke-width="2.5" stroke-linecap="round"><path d="M342 86Q349 95 342 104"/><path d="M351 81Q361 95 351 109"/><path d="M312 104Q308 100 308 96"/></g>
  <g text-anchor="middle" fill="#2b0f1c"><text x="104" y="134" font-size="15" font-weight="700">Com a polpa</text><text x="104" y="154" font-size="13">a parte mole: cala-se</text>
  <text x="316" y="134" font-size="15" font-weight="700">Com a unha</text><text x="316" y="154" font-size="13">zumbe</text></g></svg>`;
const comoEncostar = `<h3>Como encostar sem zumbir</h3>
    ${desenhoEncostar}
    <ol class="pilha">
    <li><b>Não carregas para baixo nem puxas para cima.</b> O dedo volta à corda, toca-lhe de leve e fica parado.</li>
    <li><b>Encosta a polpa, não a unha.</b> Se a unha toca na corda enquanto ela vibra, ouves um zumbido. Deita um pouco mais o dedo.</li>
    <li><b>Encosta de uma vez</b> e espera que o som pare. Se mal lhe tocas, ou tiras logo o dedo, a corda pode continuar a vibrar.</li></ol>
    <p>Para treinar: toca a corda, conta até 2 e encosta. Repete até só ouvires silêncio.</p>`;
function demoAbafar(tipo) {
  const d = DEMOS_ABAFAR[tipo], cima = d.a.y < d.b.y ? d.a : d.b, baixo = d.a.y < d.b.y ? d.b : d.a;
  return `<div class="demo-abafar" data-demo-abafar="${tipo}">
    <div class="demo-passos">${d.passos.map((p, i) => `<button type="button" data-p="${i}">${p}</button>`).join("")}</div>
    <p class="demo-legenda" aria-live="polite">Vê e ouve uma coisa de cada vez, ao teu ritmo.</p>
    <svg viewBox="0 0 420 148" role="img" aria-label="${d.aria}">
      <rect x="2" y="2" width="416" height="144" rx="12" fill="#fff"/>
      <text class="lbl-a" x="68" y="${d.a.y + 5}" text-anchor="end" font-size="13" font-weight="700" fill="#2b0f1c">${d.a.rotulo}</text>
      <text class="lbl-b" x="68" y="${d.b.y + 5}" text-anchor="end" font-size="13" font-weight="700" fill="#2b0f1c">${d.b.rotulo}</text>
      <path class="fio-a" d="M78 ${d.a.y}Q240 ${d.a.y} 402 ${d.a.y}" fill="none" stroke="#6b4d59" stroke-width="${d.a.grossura}" stroke-linecap="round"/>
      <path class="fio-b" d="M78 ${d.b.y}Q240 ${d.b.y} 402 ${d.b.y}" fill="none" stroke="#6b4d59" stroke-width="${d.b.grossura}" stroke-linecap="round"/>
      <g class="ondas-a" opacity="0" fill="none" stroke="#c4243b" stroke-width="2" stroke-linecap="round">
        <path d="M352 ${d.a.y - 16}Q362 ${d.a.y - 22} 372 ${d.a.y - 16}"/><path d="M352 ${d.a.y + 16}Q362 ${d.a.y + 22} 372 ${d.a.y + 16}"/>
      </g>
      <g class="ondas-b" opacity="0" fill="none" stroke="#0b6b5d" stroke-width="2" stroke-linecap="round">
        <path d="M352 ${d.b.y - 16}Q362 ${d.b.y - 22} 372 ${d.b.y - 16}"/><path d="M352 ${d.b.y + 16}Q362 ${d.b.y + 22} 372 ${d.b.y + 16}"/>
      </g>
      <circle class="toque-anel" cx="204" cy="${d.a.y}" r="18" fill="none" stroke="#0b6b5d" stroke-width="3" opacity="0"/>
      <g class="selo-cala" opacity="0">
        <rect x="234" y="${d.a.y - 13}" width="118" height="26" rx="13" fill="#0b6b5d"/>
        <text x="293" y="${d.a.y + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">encostou: calou!</text>
      </g>
      <g class="selo-sujo" opacity="0">
        <rect x="232" y="${Math.round((cima.y + baixo.y) / 2) - 13}" width="112" height="26" rx="13" fill="#c4243b"/>
        <text x="288" y="${Math.round((cima.y + baixo.y) / 2) + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">soam as duas!</text>
      </g>
      ${d.mesmoDedo ? "" : `<g class="dedo-b" transform="translate(154 ${d.b.y - 16})" opacity="0.45"><circle r="15" fill="#2b0f1c"/><text y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">${d.dedoB}</text></g>`}
      <g class="dedo-a" transform="translate(204 ${d.a.y})"><circle r="16" fill="#0b6b5d" stroke="#fff" stroke-width="2.5"/><text y="5" text-anchor="middle" font-size="15" font-weight="700" fill="#fff">${d.dedoA}</text></g>
    </svg>
    <div class="linha">
      <button type="button" class="bt" data-demo-play="limpo">Ver o passo 1</button>
      <button type="button" class="bt leve" data-demo-play="sujo">E sem encostar?</button>
    </div>
    ${comoEncostar}
  </div>`;
}

let demoRaf = 0, demoSomTimers = [], demoEstado = null;
function pararDemosAbafar() {
  cancelAnimationFrame(demoRaf); demoRaf = 0;
  demoSomTimers.forEach(clearTimeout); demoSomTimers = [];
  demoEstado = null;
}
function iniciarDemosAbafar() {
  pararDemosAbafar();
  const caixas = [...document.querySelectorAll(".demo-abafar")];
  if (!caixas.length) return;
  const ler = el => ({
    el, d: DEMOS_ABAFAR[el.dataset.demoAbafar],
    passos: [...el.querySelectorAll(".demo-passos button")],
    legenda: el.querySelector(".demo-legenda"),
    fioA: el.querySelector(".fio-a"), fioB: el.querySelector(".fio-b"),
    ondasA: el.querySelector(".ondas-a"), ondasB: el.querySelector(".ondas-b"),
    anel: el.querySelector(".toque-anel"), cala: el.querySelector(".selo-cala"), sujo: el.querySelector(".selo-sujo"),
    dedoA: el.querySelector(".dedo-a"), dedoB: el.querySelector(".dedo-b"),
    lblA: el.querySelector(".lbl-a"), lblB: el.querySelector(".lbl-b"),
  });
  const lista = caixas.map(ler);
  const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
  const desenharUm = (u, t, modo, viva = 1, noPasso) => { // viva: de 1 a 0, quanto a corda ainda vibra; noPasso: o que se está a explicar
    const { d } = u, yA = d.a.y, yB = d.b.y, dir = yB > yA ? 1 : -1;
    let passo = 0, ampA = 0, ampB = 0, corA = "#6b4d59", corB = "#6b4d59", calou = 0, anelT = 0, emSujo = modo === "sujo";
    let ax = 204, ay = yA, bx = 154, by = yB - 14 * dir, opB = 0.45;
    if (emSujo) {
      // 0..1.4s toca A; 1.4..3.5s toca B SEM calar A (ambas vibram em vermelho!)
      const p = t / 3.6;
      if (t < 1.4) {
        passo = 0;
        const k = t / 1.4;
        ampA = 8.5 * Math.exp(-k * 1.1);
        corA = "#c4243b";
        ax = 204 - 10 * Math.sin(Math.min(1, k * 3) * Math.PI);
        ay = yA + (k < 0.25 ? lerp(-10 * dir, 12 * dir, k / 0.25) : lerp(12 * dir, 16 * dir, (k - 0.25) / 0.75));
      } else {
        passo = 2;
        const k = (t - 1.4) / 2.2;
        ampA = 6.5 * Math.exp(-k * 0.9);
        ampB = 8.5 * Math.exp(-k * 1.1);
        corA = "#c4243b"; corB = "#c4243b";
        if (d.mesmoDedo) {
          ax = 204 - 8 * Math.sin(Math.min(1, k * 3) * Math.PI);
          ay = yB + (k < 0.2 ? lerp(-10 * dir, 12 * dir, k / 0.2) : 12 * dir);
        } else {
          ay = yA + 18 * dir;
          by = yB + (k < 0.25 ? lerp(-10 * dir, 10 * dir, k / 0.25) : 10 * dir);
          opB = 1;
        }
      }
      u.passos.forEach((s, i) => { s.className = i === 0 || (t >= 1.4 && i === 2) ? "sujo" : ""; });
      if (u.legenda.textContent !== d.sujo) u.legenda.textContent = d.sujo;
      u.sujo.setAttribute("opacity", t >= 1.4 && p < 0.96 ? "1" : "0");
    } else {
      u.sujo.setAttribute("opacity", "0");
      if (t < 1.5) {
        passo = 0;
        const k = t / 1.5;
        ampA = k > 0.08 ? 8.5 * Math.exp(-(k - 0.08) * 1.1) : 0;
        corA = k > 0.08 ? "#c4243b" : "#6b4d59";
        ax = 204 - 12 * Math.sin(Math.min(1, k * 2.5) * Math.PI);
        ay = yA + (k < 0.2 ? lerp(-12 * dir, 14 * dir, k / 0.2) : lerp(14 * dir, 18 * dir, (k - 0.2) / 0.8));
      } else if (t < 2.6) {
        passo = 1;
        const k = (t - 1.5) / 1.1;
        // Encosta suavemente na própria corda A — sem puxar! A corda fica 100% parada na hora.
        ay = lerp(yA + 18 * dir, yA, Math.min(1, k / 0.22));
        ampA = k < 0.18 ? 4 * (1 - k / 0.18) : 0;
        corA = k < 0.18 ? "#c4243b" : "#b8a8ae";
        calou = k >= 0.18 ? Math.min(1, (k - 0.18) / 0.15) : 0;
        anelT = k >= 0.16 && k < 0.7 ? (k - 0.16) / 0.54 : 0;
      } else {
        passo = 2;
        const k = Math.min(1, (t - 2.6) / 1.6);
        corA = "#b8a8ae"; // A continua completamente calada!
        calou = k < 0.35 ? 1 - k / 0.35 : 0;
        if (d.mesmoDedo) {
          ay = k < 0.22 ? lerp(yA, yB, k / 0.22) : yB + lerp(0, 14 * dir, Math.min(1, (k - 0.22) / 0.28));
          ax = k >= 0.22 ? 204 - 10 * Math.sin(Math.min(1, (k - 0.22) * 3) * Math.PI) : 204;
        } else {
          ay = lerp(yA, yA + 16 * dir, Math.min(1, k / 0.3));
          by = k < 0.2 ? lerp(yB - 14 * dir, yB, k / 0.2) : yB + lerp(0, 12 * dir, Math.min(1, (k - 0.2) / 0.3));
          opB = 1;
        }
        ampB = k > 0.22 ? 8.5 * Math.exp(-(k - 0.22) * 1.1) : 0;
        corB = k > 0.22 ? "#0b6b5d" : "#6b4d59";
      }
      if (noPasso !== undefined) {
        u.passos.forEach((s, i) => { s.className = i === noPasso ? "on" : ""; });
        if (u.legenda.textContent !== d.textos[noPasso]) u.legenda.textContent = d.textos[noPasso];
      }
    }
    ampA *= viva; ampB *= viva;
    const w = performance.now() / 16;
    const da = ampA ? ampA * Math.sin(w * 1.15) : 0, db = ampB ? ampB * Math.sin(w * 1.45) : 0;
    u.fioA.setAttribute("d", `M78 ${yA}Q240 ${(yA + da).toFixed(1)} 402 ${yA}`);
    u.fioA.setAttribute("stroke", corA);
    u.fioB.setAttribute("d", `M78 ${yB}Q240 ${(yB + db).toFixed(1)} 402 ${yB}`);
    u.fioB.setAttribute("stroke", corB);
    u.lblA.setAttribute("fill", corA === "#c4243b" ? "#c4243b" : corA === "#b8a8ae" ? "#6b4d59" : "#2b0f1c");
    u.lblB.setAttribute("fill", corB === "#0b6b5d" ? "#0b6b5d" : corB === "#c4243b" ? "#c4243b" : "#2b0f1c");
    u.ondasA.setAttribute("opacity", ampA > 1.2 ? (0.35 + 0.5 * Math.abs(Math.sin(w * 0.25))).toFixed(2) : "0");
    u.ondasB.setAttribute("opacity", ampB > 1.2 ? (0.35 + 0.5 * Math.abs(Math.sin(w * 0.25))).toFixed(2) : "0");
    u.ondasB.setAttribute("stroke", emSujo ? "#c4243b" : "#0b6b5d");
    u.anel.setAttribute("r", (16 + anelT * 20).toFixed(1));
    u.anel.setAttribute("opacity", anelT ? (1 - anelT).toFixed(2) : "0");
    u.cala.setAttribute("opacity", calou.toFixed(2));
    u.dedoA.setAttribute("transform", `translate(${ax.toFixed(1)} ${ay.toFixed(1)})`);
    if (u.dedoB) { u.dedoB.setAttribute("transform", `translate(${bx.toFixed(1)} ${by.toFixed(1)})`); u.dedoB.setAttribute("opacity", opB); }
  };
  /* Cada passo: onde começa e acaba no desenho, a que velocidade, e quanto tempo a corda soa antes de o dedo mexer */
  const PASSOS = [{ de: 0, ate: 1.49, vel: 0.5, antes: 0 }, { de: 1.5, ate: 2.59, vel: 0.4, antes: 1.2 }, { de: 2.6, ate: 4.2, vel: 0.5, antes: 0 }];
  const SUJO = { de: 0, ate: 3.4, vel: 0.6, antes: 0 }, SOA = 6; // segundos até a corda parar sozinha
  const passoFrame = agora => {
    demoRaf = 0;
    if (escuta || banda || !demoEstado) return;
    const { u, passo, ini } = demoEstado, p = passo === "sujo" ? SUJO : PASSOS[passo], dt = Math.max(0, agora - ini) / 1000;
    const t = Math.min(p.ate, p.de + Math.max(0, dt - p.antes) * p.vel), viva = Math.max(0, 1 - dt / SOA);
    if (passo === "sujo") desenharUm(u, t, "sujo", viva);
    else desenharUm(u, dt < p.antes ? 0.9 : t, "limpo", viva, passo);
    if (dt < SOA) demoRaf = requestAnimationFrame(passoFrame);
  };
  for (const u of lista) {
    const seguinte = u.el.querySelector('[data-demo-play="limpo"]');
    let proximo = 0;
    desenharUm(u, 0, "limpo");
    const ver = async passo => {
      if (escuta || banda) pararEscuta();
      demoSomTimers.forEach(clearTimeout); demoSomTimers = [];
      Micro.calar();
      const este = demoEstado = { u, passo, ini: performance.now() };
      proximo = passo === "sujo" ? 0 : (passo + 1) % 3;
      seguinte.textContent = proximo ? `Ver o passo ${proximo + 1}` : passo === 2 ? "Ver outra vez" : "Ver o passo 1";
      await Micro.preparar();
      if (demoEstado !== este) return; // entretanto carregou noutro passo
      este.ini = performance.now();
      const fA = tom(u.d.a.nota).freq, fB = tom(u.d.b.nota).freq;
      const depois = (s, f) => demoSomTimers.push(setTimeout(f, s * 1000)), soar = f => Micro.nota(f, Micro.agora() + 0.02, 4, 0.85);
      if (passo === 0) depois(0.24, () => soar(fA));
      if (passo === 1) { soar(fA); depois(1.7, () => Micro.calar()); } // cala quando o dedo encosta
      if (passo === 2) depois(0.7, () => soar(fB));
      if (passo === "sujo") { depois(0.2, () => soar(fA)); depois(2.5, () => soar(fB)); } // sem calar a primeira
      cancelAnimationFrame(demoRaf); demoRaf = requestAnimationFrame(passoFrame);
    };
    seguinte.onclick = () => ver(proximo);
    u.el.querySelector('[data-demo-play="sujo"]').onclick = () => ver("sujo");
    u.passos.forEach((b, i) => { b.onclick = () => ver(i); });
  }
}

/* Bloco interativo: explica visualmente e de ouvido como carregar nas casas sobe a nota na mesma corda */
function blocoSubir(n, casas, titulo, texto, cmpCorda, cmpNota, cmpRotulo) {
  const passos = [0, ...Array.from({ length: casas }, (_, i) => i + 1)].map(casa => {
    const c = tom(casa ? `${n}-${casa}` : n), dest = casa === casas || (casas === 3 && casa === 1);
    return `<button type="button" class="${dest ? "destaque" : ""}" data-ouvir-nota="${casa ? `${n}-${casa}` : n}"><b>${c.nome}</b><small>${casa ? `casa ${casa}` : "solta"}</small></button>`;
  }).join("<span>→</span>");
  return `<div class="explica"><h3>${titulo}</h3><p>${texto}</p>
    <div class="passos-nota">${passos}</div>
    <p class="nota">Carrega em cada nota acima para ouvires o som a subir e veres onde fica no braço.</p>
    <button type="button" class="bt leve" data-comparar="${cmpCorda},${cmpNota}">${cmpRotulo}</button></div>`;
}

/* ---------- Percurso ---------- */
const POSTURA = [
  ["Cadeira sem braços", "Senta-te na metade da frente, com as costas direitas. As coxas ficam mais ou menos na horizontal."],
  ["Pé esquerdo mais alto", "Usa um banquinho de guitarra. Se não tiveres, serve uma pilha de livros firme, com uns 15 cm."],
  ["Curva da caixa na coxa esquerda", "Põe a perna esquerda um pouco à frente. A guitarra encosta também à coxa direita e ao peito."],
  ["Braço da guitarra a subir", "A cabeça da guitarra fica mais ou menos à altura dos teus olhos."],
  ["Antebraço direito pousado na caixa", "O ombro fica solto. A mão cai sobre as cordas, perto da boca da guitarra."],
  ["Mão esquerda livre", "Se a guitarra cair quando a largas, volta ao primeiro ponto. É a caixa que se segura, não o braço."],
];
// para começar a tocar chegam os nomes das três cordas finas
const aula0Feita = () => (dados.nomes || dados.nomesFase > 0) && dados.postura.length === POSTURA.length;

/* ---------- Treino de cada dia ---------- */
const hoje = () => new Date().toLocaleDateString("sv");
const CHEGA = 12 * 60; // segundos a tocar num dia, a partir dos quais a app sugere parar
function treinou(segundos) {
  if (dados.treino.dia !== hoje()) dados.treino = { dia: hoje(), s: 0 };
  dados.treino.s += segundos; guardar();
}
const jaChega = () => dados.treino.dia === hoje() && dados.treino.s >= CHEGA;
/* O aquecimento de hoje: { passos, i }. Fica escolhido quando se começa, para não mudar a meio. */
function aquecimento() {
  if (dados.aquecido === hoje() || !dados.dias.some(d => d < hoje())) return null;
  const { dia, passos, i } = dados.aquece, serve = x => PASSOS_AQUECER[x?.tipo] && AULAS[x.aula]?.series[x.serie]?.id === x.id && x.serie < dados.feito[x.aula];
  if (dia === hoje() && passos[i] && passos.every(serve)) return { passos, i };
  const novos = Aulas.aquecer(Object.fromEntries(Object.entries(AULAS).map(([id, a]) => [id, a.series])), dados.feito, dados.falhas, dados.tocado);
  return novos.length ? { passos: novos, i: 0 } : null;
}
const PASSOS_AQUECER = {
  acordar: ["Acordar as mãos", "É fácil. Vai com calma."],
  relembrar: ["Relembrar", "É de uma aula anterior, para não te esqueceres."],
  custou: ["O que te custou mais", "Agora que já tens as mãos quentes."],
  ultima: ["O mais recente", "Agora que já tens as mãos quentes."],
};
const nomeDoPasso = x => `"${AULAS[x.aula].series[x.serie].curto}", da ${AULAS[x.aula].nome}`;
const aulaDeHoje = () => !aula0Feita() ? "aula0" : Object.keys(AULAS).find(id => !aulaFeita(id)) || "progresso";
/* Abre um passo. arranque: "conta" (começa sozinho daí a uns segundos), "ja" ou nada (espera pelo Começar). Depois do último, acaba. */
function passoDoAquecer(i, arranque, extra = "") {
  const { passos } = dados.aquece;
  clearTimeout(relogioDemo); pararDemosAbafar();
  pararEscuta(!!arranque); modoTocar(false); marcar(0);
  dados.aquece.i = i;
  if (i >= passos.length) { dados.aquecido = hoje(); guardar(); location.hash = "percurso"; return; }
  guardar();
  aula(passos[i].aula, { ...passos[i], i, n: passos.length, arranque, extra });
  scrollTo(0, 0);
}
const ecras = {
  percurso() {
    const passo = aulaDeHoje();
    dizer("Aprende as cordas, uma de cada vez", "Toca numa corda do ecrã para a ouvires. A de cima é a mais grossa, tal como a vês quando tens a guitarra ao colo.");
    const li = (id, nome, texto, feito, estado) => `<li><h3>${nome}</h3><p>${texto} ${feito ? `<span class="feito">Feita.</span>` : estado || ""}</p>
      <a class="bt ${id === passo ? "" : "leve"}" href="#${id}">${feito ? "Rever" : "Abrir"} ${nome === "Afinador" ? "o afinador" : "a " + nome}</a></li>`;
    const q = aquecimento();
    vista.innerHTML = `<section class="pilha"><h2>O teu percurso</h2>
      ${jaChega() ? `<p class="ajuda">Por hoje chega. Amanhã a mão já se lembra melhor. Se te apetecer, podes continuar.</p>`
      : q ? `<div class="ajuda"><p><b>Primeiro aquece.</b> ${q.passos.length > 1 ? "São 2 a 3 minutos, do mais fácil para o mais difícil:" : ""}</p>
        <ol class="aquecer">${q.passos.map((x, i) => `<li class="${i < q.i ? "feito" : ""}"><b>${PASSOS_AQUECER[x.tipo][0]}:</b> ${nomeDoPasso(x)}</li>`).join("")}</ol>
        <div class="linha"><a class="bt" href="#aquecer">${q.i ? "Continuar a aquecer" : "Aquecer"}</a><button class="bt leve" id="hojeNao">Hoje não</button></div></div>`
      : `<p class="nota">10 a 15 minutos por dia valem mais do que muito tempo num dia só.</p>`}<ol class="passos">
      ${li("afinador", "Afinador", "Afina sempre antes de tocar. Cordas de nylon novas desafinam muito nos primeiros dias.")}</ol>
      ${NIVEIS.map(n => `<details class="etapa" ${nivelFeito(n) ? "" : "open"}><summary><h2>${n.nome}: ${n.tema}</h2><span>${nivelFeito(n) ? `<b class="feito">Nível feito</b>` : `${n === nivelDeHoje() ? `<b>Estás aqui.</b> ` : ""}${contaNivel(n)}`}</span></summary><ol class="passos">
      ${n.aulas.map(id => {
        if (id === "aula0") return li(id, "Aula 0", "Como te sentas, como seguras a guitarra e como se chamam as cordas.", aula0Feita());
        const a = AULAS[id];
        return li(id, a.nome, a.resumo, aulaFeita(id), dados.feito[id] ? `Vais na série ${dados.feito[id] + 1} de ${Aulas.precisas(a.series)}.` : "");
      }).join("")}</ol>${n.porVir ? `<p class="nota">${n.porVir}</p>` : ""}</details>`).join("")}
      <p class="nota">Depois vem o nível Intermédio, com acordes e peças a duas vozes. Ainda não está feito.</p></section>`;
    if ($("#hojeNao")) $("#hojeNao").onclick = () => { dados.aquecido = hoje(); guardar(); ecras.percurso(); };
    vista.insertAdjacentHTML("beforeend", `<section class="pilha"><h2>Treinos à parte</h2><ol class="passos">${cartaoMedida()}
      <li><h3>Sala do ×: parar uma corda</h3>
        <p>Não percebes o × ou a corda continua a vibrar? Treina aqui passo a passo com barra de vibração ao vivo.</p><a class="bt leve" href="#aula-abafar">Abrir a sala</a></li>
      <li><h3>Sala do som limpo</h3>
        <p>Tocas uma nota com a mão esquerda e vês se saiu limpa ou abafada. Podes ouvir a tua.</p><a class="bt leve" href="#aula-som-limpo">Abrir a sala</a></li>
      <li><h3>Sala Si e Sol</h3>
        <p>Ouves uma das duas e dizes qual foi. Só de ouvido, sem guitarra.</p><a class="bt leve" href="#aula-si-sol">Abrir a sala</a></li></ol></section>`);
  },

  /* ---------- Afinador ---------- */
  afinador() {
    let fixa = null, atual = 0, duvida = []; // duvida: as duas cordas possíveis quando a nota fica a meio
    const prontas = new Set();
    const intro = () => dizer("Afinador", "Toca uma corda de cada vez, só com a mão direita. Eu digo-te se tens de apertar ou de soltar.");
    intro();
    vista.innerHTML = `<div class="duas"><section class="pilha">
      <div id="erroMicro"></div>
      <div class="pilha" id="antes">
        <div class="colocar">${desenhoLugar}<p>Põe o telemóvel numa mesa à tua frente, encostado a uns livros e virado para a boca da guitarra.</p>
          <button class="bt" id="ligar">Ligar microfone</button></div>
        <p class="nota">O microfone costuma estar na ponta de baixo do telemóvel. Se puderes, deita-o de lado, para não o tapares. No PC, o que conta é a distância ao microfone. Depois de ligares, fica 2 segundos em silêncio e eu digo-te se te ouço bem.</p>
      <details class="mola"><summary>Tens um afinador de mola? Vê onde se põe</summary><div class="pilha">
        <p>Prende-o na cabeça da guitarra, que é a ponta do braço, onde estão as cravelhas. Não se põe na corda: ele sente a madeira a vibrar.</p>
        ${desenhoMola}
        <ol class="pilha"><li>Aperta a mola na madeira, sem tocar nas cordas nem nas cravelhas, com o ecrã virado para ti.</li>
          <li>Liga-o. Se tiver vários modos, escolhe guitarra (G ou Guitar) ou cromático (C).</li>
          <li>Toca uma corda de cada vez, só com a mão direita, e vê que letra aparece.</li>
          <li>Se o ponteiro estiver à esquerda, aperta. Se estiver à direita, solta. Ao meio, está afinada.</li></ol>
        <div class="letras">${[6, 5, 4, 3, 2, 1].map(n => `<div><b>${LETRAS[n]}</b>${corda(n).nome}<small>${n}.ª</small></div>`).join("")}</div>
        <p>Com ele não precisas do microfone da app. Usa um ou outro.</p></div></details>
      </div>
      <div class="pilha" id="durante" hidden>
        <p class="ordem" id="ordem" aria-live="polite"></p>
        <div class="medidor vazio" id="medidor"><i id="agulha"></i></div>
        <div class="escala"><span>Grave demais, aperta</span><span>Aguda demais, solta</span></div>
        <p class="som" id="som" role="status"></p>
        <div id="cabecaAqui"></div>
        <p id="detalhe"></p>
        ${nivelMicro}
        <div class="linha"><button class="bt leve" id="desligar">Desligar microfone</button><button class="bt leve" id="auto" hidden>Voltar a detetar a corda sozinho</button></div>
      </div>
      <div class="pilha" id="cravelhas"><h3>Que cravelha é de cada corda</h3>${desenhoCabeca}
        <p>É assim que vês a cabeça da guitarra com ela ao colo. Para teres a certeza, segue a corda com o dedo até à cravelha onde está enrolada.</p>
        <p>Para saberes para que lado rodar, roda só um bocadinho e toca outra vez. Se a nota subir, estás a apertar. Se descer, estás a soltar.</p></div>
      <h3>Se a corda estiver muito longe da nota</h3>
      <p>Carrega na corda, lá em cima, para dizeres qual estás a afinar e ouvires a nota certa. Roda a cravelha devagar e vai tocando. Confirma que rodas a cravelha da corda certa e, se a sentires demasiado esticada, para.</p>
    </section><div class="pilha"><div id="cabecaLado"></div>${video("afinar")}</div></div>`;
    const botao = $("#ligar"), medidor = $("#medidor");
    const escrever = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
    const pintarCordas = () => CORDAS.forEach(({ n }) => {
      const classe = [(n === (fixa?.n || atual) || duvida.includes(n)) && "alvo", prontas.has(n) && "pronta"].filter(Boolean).join(" ");
      $(`#botoesCordas [data-corda="${n}"]`).className = classe;
      $("#k" + n).setAttribute("class", classe);
    });
    const ordem = (t, ok) => { escrever("#ordem", t); $("#ordem").classList.toggle("ok", !!ok); medidor.classList.toggle("ok", !!ok); };
    const semLeitura = t => { ordem(t); medidor.classList.add("vazio"); };
    const listaProntas = () => {
      const t = [6, 5, 4, 3, 2, 1].filter(n => prontas.has(n)).map(n => rotulo(corda(n)));
      return t.length === 6 ? "As seis cordas já passaram pela nota certa. Volta à primeira que afinaste e confirma, porque mexer numa altera as outras."
        : t.length ? "Já afinadas: " + t.join(", ") + "." : "Quando a agulha ficar na zona verde, a corda está afinada.";
    };
    const SOM = {
      bom: "O som chega bem.",
      fraco: "O som chega fraco. Chega-te mais perto do microfone.",
      barulho: "Há muito barulho aqui. Procura um sítio mais calmo ou chega-te mais perto do microfone.",
      nada: "Não estou a ouvir nenhuma corda. Toca com mais força ou chega-te mais perto do microfone.",
    };
    const mostrarSom = tipo => { $("#som").className = "som " + (tipo || ""); escrever("#som", SOM[tipo] || ""); };

    aoTocarCorda = c => {
      fixa = c; duvida = []; $("#auto").hidden = false; pintarCordas(); vibrar(c.n); Micro.tocar(c.freq);
      if (escuta && $("#ordem").dataset.fase === "tocar") semLeitura("Toca tu agora");
      dizer(`A afinar ${rotulo(c)}`, "Ouve a nota e toca a mesma corda na guitarra.");
    };
    $("#auto").onclick = () => { fixa = null; atual = 0; duvida = []; $("#auto").hidden = true; pintarCordas(); intro(); };
    $("#desligar").onclick = () => pararEscuta();
    botao.onclick = async () => {
      botao.textContent = "A ligar";
      await ouvir(sr => {
        const af = new Som.Afinador(sr);
        let certas = 0, erradas = 0, desdeLeitura = 0, ultimaOrdem = "";
        const fase = f => { $("#ordem").dataset.fase = f; };
        $("#antes").hidden = true; $("#durante").hidden = false;
        // a afinar, o desenho fica à vista: por baixo da agulha no telemóvel, ao lado dela no PC
        $(matchMedia("(max-width:820px)").matches ? "#cabecaAqui" : "#cabecaLado").append($("#cabeca"));
        atual = 0; duvida = []; prontas.clear(); pintarCordas(); mostrarSom();
        fase("silencio"); semLeitura("Não toques ainda");
        escrever("#detalhe", "Estou a medir o barulho da sala. São 2 segundos.");
        return x => {
          const r = af.receber(x);
          if (r.cedo) escrever("#detalhe", "Ouvi qualquer coisa. Abafa as cordas com a mão e espera mais 2 segundos.");
          if (r.fase === "silencio") return;
          if ($("#ordem").dataset.fase === "silencio") {
            fase("tocar"); semLeitura(fixa ? `Toca ${rotulo(fixa)}` : "Toca uma corda");
            escrever("#detalhe", "Deixa-a soar até a agulha parar.");
          }
          mostrarSom(r.som);
          desdeLeitura += x.length / sr;
          if (r.repete) { // na dúvida não digo para mexer na cravelha
            semLeitura("Toca outra vez"); escrever("#detalhe", "Ouvi um toque, mas não deu para ter a certeza da nota. Ainda não mexas na cravelha. Abafa as outras cordas com a mão e toca só esta.");
            ultimaOrdem = ""; desdeLeitura = 0;
            return;
          }
          if (!r.freq) {
            if (ultimaOrdem && desdeLeitura > 2.5) {
              semLeitura("Toca outra vez"); escrever("#detalhe", `Da última vez: ${ultimaOrdem}. ${listaProntas()}`); ultimaOrdem = "";
            }
            return;
          }
          desdeLeitura = 0;
          const porPerto = [...CORDAS].sort((a, b) => Math.abs(Som.cents(r.freq, a.freq)) - Math.abs(Som.cents(r.freq, b.freq)));
          const c = fixa || porPerto[0], d = Som.cents(r.freq, c.freq);
          // Entre duas cordas não adivinho: mandar apertar um Sol que está alto demais podia parti-lo
          if (!fixa && Math.abs(d) > 120) {
            duvida = [porPerto[0].n, ...(Math.abs(Som.cents(r.freq, porPerto[1].freq)) < 400 ? [porPerto[1].n] : [])];
            atual = 0; ultimaOrdem = ""; pintarCordas(); semLeitura("Que corda tocaste?");
            const nomes = duvida.map(n => rotulo(corda(n))).join(" ou ");
            escrever("#detalhe", `A nota está longe de todas as cordas afinadas. Pode ser ${nomes}. Carrega no nome da corda que tocaste, lá em cima, e eu digo-te para que lado rodar.`);
            return;
          }
          if (fixa && Math.abs(d) > 250 && porPerto[0] !== fixa && Math.abs(Som.cents(r.freq, porPerto[0].freq)) < 60) {
            ultimaOrdem = ""; semLeitura("Tocaste outra corda?");
            escrever("#detalhe", `Estás a afinar ${rotulo(fixa)}, mas isto parece ${rotulo(porPerto[0])}. Se foi essa que tocaste, carrega no nome dela.`);
            return;
          }
          if (duvida.length) { duvida = []; atual = 0; }
          if (atual !== c.n) { atual = c.n; certas = erradas = 0; vibrar(c.n); if (!fixa) dizer(rotulo(c), "É a corda que estou a ouvir. Se tocaste outra, carrega no nome dela."); }
          const ok = Math.abs(d) <= 5;
          certas = ok ? certas + 1 : 0;
          erradas = Math.abs(d) > 10 ? erradas + 1 : 0;
          if (certas > 6) { prontas.add(c.n); if (prontas.size === 6) { dados.afinadoEm = Date.now(); guardar(); } }
          if (erradas > 6) prontas.delete(c.n); // estava afinada e deixou de estar
          pintarCordas();
          medidor.classList.remove("vazio");
          $("#agulha").style.left = 50 + Math.max(-49, Math.min(49, d)) + "%";
          ultimaOrdem = ok ? "Afinada" : d < 0 ? (d < -15 ? "Aperta" : "Aperta só um bocadinho") : d > 15 ? "Solta" : "Solta só um bocadinho";
          ordem(ultimaOrdem, ok);
          escrever("#detalhe", Math.abs(d) > 250
            ? `Ouvi ${Som.nomeDeMidi(Som.midiDeFreq(r.freq))}, que está longe de ${rotulo(c)}. Confirma que tocaste a corda certa.` : ok ? listaProntas() : `Cravelha da ${c.n}.ª corda: ${ondeCravelha(c.n)}.`);
        };
      }, () => { botao.textContent = "Ligar microfone"; $("#antes").hidden = false; $("#durante").hidden = true; duvida = []; $("#cravelhas h3").after($("#cabeca")); atual = 0; pintarCordas(); });
    };
  },

  /* ---------- Aula 0 ---------- */
  aula0() {
    dizer("Aula 0: antes de tocar", "Senta-te bem, põe a guitarra no sítio e aprende o nome das seis cordas.");
    vista.innerHTML = `<div class="duas"><section class="pilha"><h2>Como te sentas</h2>
      <p>Vai assinalando à medida que consegues. Se ainda não tens guitarra, lê na mesma e volta cá depois.</p>
      <ul class="lista">${POSTURA.map(([t, d], i) => `<li><label><input type="checkbox" value="${i}" ${dados.postura.includes(i) ? "checked" : ""}><span><b>${t}</b><br>${d}</span></label></li>`).join("")}</ul>
      <p class="nota">Isto é para quem toca com a mão direita nas cordas. Se te doer alguma coisa, para e ajusta: a posição certa não dói.</p>
      </section>${video("postura")}</div>
    <section class="pilha"><h2>Os dedos da mão direita</h2>
      <p>Na guitarra clássica cada dedo tem uma letra. Vais vê-las em todas as partituras.</p>
      <div class="dedos"><div><b>p</b>polegar</div><div><b>i</b>indicador</div><div><b>m</b>médio</div><div><b>a</b>anelar</div></div>
    </section>
    <section class="pilha" id="nomes"><h2>Os nomes das cordas</h2>
      <p>Contam-se de baixo para cima, da mais fina para a mais grossa: Mi, Si, Sol, Ré, Lá, Mi. A 1.ª e a 6.ª têm o mesmo nome, mas uma é aguda e a outra é grave. Carrega nelas lá em cima para as ouvires.</p>
      <div id="teste" class="pilha"></div></section>`;
    vista.querySelectorAll("input").forEach(i => i.onchange = () => {
      dados.postura = [...vista.querySelectorAll("input:checked")].map(x => +x.value); guardar(); resumo();
    });
    const teste = $("#teste"), botoes = $("#botoesCordas");
    const FASES = [
      { cordas: [1, 2, 3], de: 6, precisa: 5, nome: "as três finas" },
      { cordas: [4, 5, 6], de: 6, precisa: 5, nome: "as três grossas" },
      { cordas: [1, 2, 3, 4, 5, 6], de: 10, precisa: 8, nome: "as seis" },
    ];
    let fase, respostas, alvo;
    const resumo = () => {
      if (!$("#comecar")) return;
      const f = FASES[dados.nomesFase] || FASES[2];
      $("#estado0").innerHTML = aula0Feita() ? `<span class="feito">Aula 0 feita.</span>${dados.nomes ? "" : " Os nomes das três cordas grossas podes aprender depois, quando quiseres."}` : dados.nomes ? "Já sabes os nomes. Falta assinalares todos os pontos da postura." : dados.nomesFase === 1 ? "Já sabes as três finas, e chega para começares. Falta assinalares todos os pontos da postura."
        : `Parte ${dados.nomesFase + 1} de 3: ${f.nome}, sem os nomes à vista. Passas quando acertares ${f.precisa} das últimas ${f.de}.`;
      $("#seguir").hidden = !aula0Feita();
    };
    const parado0 = () => {
      botoes.classList.remove("mudo"); aoTocarCorda = null; marcar(0);
      teste.innerHTML = `<p id="estado0"></p><div class="linha"><button class="bt" id="comecar">${dados.nomes ? "Repetir o teste" : dados.nomesFase ? "Continuar o teste" : "Fazer o teste"}</button><a class="bt" id="seguir" href="#afinador">Seguir para o afinador</a></div>`;
      $("#comecar").onclick = comecar; resumo();
    };
    const perguntar = (extra = "") => {
      const f = FASES[fase], antes = alvo;
      do alvo = corda(f.cordas[Math.random() * f.cordas.length | 0]); while (alvo === antes);
      const nome = alvo.nome === "Mi" ? (alvo.n === 1 ? "o Mi agudo" : "o Mi grave") : "o " + alvo.nome;
      dizer(`Onde está ${nome}?`, `${extra} Tens ${respostas.slice(-f.de).filter(Boolean).length} certas. Precisas de ${f.precisa} nas últimas ${f.de}.`);
    };
    const comecar = () => {
      fase = dados.nomes ? 2 : dados.nomesFase; respostas = []; alvo = null; botoes.classList.add("mudo"); marcar(0);
      teste.innerHTML = `<p>Responde carregando nas cordas, lá em cima. Agora são só ${FASES[fase].nome}.</p><button class="bt leve" id="parar">Parar o teste</button>`;
      $("#parar").onclick = () => { ecras.aula0(); };
      aoTocarCorda = c => {
        vibrar(c.n); Micro.tocar(c.freq);
        const f = FASES[fase], certa = c === alvo;
        respostas.push(certa);
        if (!certa) return perguntar(`Essa era a ${c.n}.ª, ${c.nome}. A que pedi é a ${alvo.n}.ª. Vamos a outra.`);
        if (respostas.slice(-f.de).filter(Boolean).length < f.precisa) return perguntar("Certo.");
        dados.nomesFase = Math.max(dados.nomesFase, fase + 1);
        if (fase === 2) dados.nomes = true;
        guardar(); parado0();
        if (fase < 2) return dizer(`Já sabes ${f.nome}`, `${fase ? "" : "Para começares a tocar, chega. "}${fase ? "A seguir" : "Quando quiseres mais"}: ${FASES[fase + 1].nome}. Os nomes voltaram a aparecer, para os veres antes de continuares.`);
        dizer("Já sabes os nomes das cordas", aula0Feita() ? "Aula 0 feita. A seguir, afina a guitarra." : "Falta só assinalares os pontos da postura.");
      };
      perguntar();
      $("#palco").scrollIntoView();
    };
    parado0();
  },

  aquecer() {
    const q = aquecimento();
    if (!q) { location.replace("#percurso"); return; }
    dados.aquece = { dia: hoje(), ...q };
    passoDoAquecer(q.i);
  },
  aula1: () => aula("aula1"), aula2: () => aula("aula2"), aula3: () => aula("aula3"),
  aula4: () => aula("aula4"), aula5: () => aula("aula5"), aula6: () => aula("aula6"),
  aula7: () => aula("aula7"), aula8: () => aula("aula8"), aula9: () => aula("aula9"), aula10: () => aula("aula10"),
  "aula-medida": () => aMedida(),
  "aula-si-sol": () => salaSiSol(), // o nome começa por "aula" para o menu marcar o Percurso
  "aula-abafar": () => salaAbafar(),
  "aula-som-limpo": () => salaSomLimpo(),

  /* ---------- Progresso ---------- */
  progresso() {
    const comGraves = aulaFeita("aula3") || [4, 5, 6].some(n => dados.cordas[n]?.certas || Object.keys(dados.cordas[n]?.erros || {}).length);
    const idsCordas = comGraves ? [1, 2, 3, 4, 5, 6] : [1, 2, 3];
    const linhas = idsCordas.map(n => {
      const r = dados.cordas[n] || { certas: 0, erros: {} };
      const e = Object.entries(r.erros).sort((a, b) => b[1] - a[1]), erradas = e.reduce((s, x) => s + x[1], 0);
      return { c: corda(n), certas: r.certas, erradas, total: r.certas + erradas, pior: e[0] };
    });
    const linhasEsq = NOTAS_ESQ.map(k => {
      const r = dados.notas[k] || { certas: 0, erros: {} };
      const erradas = Object.values(r.erros).reduce((s, x) => s + x, 0);
      return { c: tom(k), certas: r.certas, erradas, total: r.certas + erradas };
    });
    const comEsq = linhasEsq.some(l => l.total);
    const barra = l => {
      const p = l.total ? Math.round(100 * l.certas / l.total) : 0;
      const nome = l.c.casa ? `${l.c.nome} <small>${l.c.n}.ª, casa ${l.c.casa}</small>` : rotulo(l.c);
      return `<div class="barra"><b>${nome}</b><div><i style="width:${p}%"></i></div><span>${l.total ? `${l.certas} de ${l.total} (${p}%)` : "Sem toques ainda"}</span></div>`;
    };
    const comDados = linhas.filter(l => l.total), pior = comDados.filter(l => l.erradas).sort((a, b) => b.erradas / b.total - a.erradas / a.total)[0];
    dizer(pior ? `Onde falhas mais: ${pior.c.nome}` : comDados.length ? "Ainda não falhaste nenhuma" : "Ainda não há nada para mostrar",
      pior ? `Quando te peço ${rotulo(pior.c)}, o engano mais comum é sair ${pior.pior[0]} (${pior.pior[1]} ${pior.pior[1] === 1 ? "vez" : "vezes"}).` : comDados.length ? "" : "Faz a primeira série da Aula 1 e volta cá.");
    const trocaSiSol = pior && [rotulo(corda(2)), rotulo(corda(3))].includes(rotulo(pior.c)) && [rotulo(corda(2)), rotulo(corda(3))].includes(pior.pior[0]);
    if (trocaSiSol) fala.insertAdjacentHTML("beforeend", `<a class="bt" href="#aula-si-sol">Distinguir o Si do Sol de ouvido</a>`);
    vista.innerHTML = `<section class="pilha"><h2>Toques certos em cada corda</h2><div class="barras">${linhas.map(barra).join("")}</div>
      ${comEsq ? `<h2>Notas com a mão esquerda</h2><div class="barras">${linhasEsq.map(barra).join("")}</div>` : ""}
      <ol class="passos">${cartaoMedida()}</ol>
      <h2>O teu nível: ${nivelDeHoje().nome}</h2>
      ${NIVEIS.map(n => `<h3>${n.nome}, ${n.tema}</h3><p>${nivelFeito(n) ? "Nível feito." : `${contaNivel(n)}.`} ${n.aulas.filter(id => id !== "aula0" && !aulaFeita(id) && dados.feito[id]).map(id => `${AULAS[id].nome}: ${dados.feito[id]} de ${Aulas.precisas(AULAS[id].series)} séries passadas.`).join(" ")}</p>`).join("")}
      <p>${dados.dias.length ? `Treinaste em ${dados.dias.length} ${dados.dias.length === 1 ? "dia" : "dias"}.` : ""}</p></section>
      <section class="pilha"><h2>Os teus dados</h2><p>Ficam só neste browser, neste aparelho. O som do microfone é analisado na hora e nunca é gravado.</p>
      <h3>Vais mudar de browser?</h3><p>O progresso não passa sozinho. Copia este link e abre-o no outro browser.</p>
      <div class="linha"><button class="bt" id="levar">Copiar o link</button></div><div id="oLink"></div>
      <div class="linha" id="apagar"><button class="bt leve">Apagar o progresso</button></div></section>`;
    $("#levar").onclick = async () => {
      const link = paraLink();
      $("#oLink").innerHTML = `<input class="link" readonly aria-label="Link com o teu progresso" value="${link}"><p class="nota" role="status"></p>`;
      const campo = $("#oLink input"); campo.onclick = () => campo.select(); campo.select();
      const copiou = await navigator.clipboard.writeText(link).then(() => true, () => false);
      const diz = $("#oLink p"); if (diz) diz.textContent = copiou ? "Copiado. Cola-o na barra de endereço do outro browser." : "Copia o link daqui de cima e cola-o na barra de endereço do outro browser.";
    };
    $("#apagar button").onclick = () => {
      $("#apagar").innerHTML = `<span>Apagas tudo e voltas ao início. Não dá para recuperar.</span><button class="bt" id="sim">Apagar o progresso</button><button class="bt leve" id="nao">Cancelar</button>`;
      $("#sim").onclick = () => { const m = dados.micro; dados = VAZIO(); dados.feito = { ...POR_FAZER }; dados.versao = 7; dados.enganos = []; dados.micro = m; guardar(); ecras.progresso(); };
      $("#nao").onclick = ecras.progresso;
    };
  },
};

/* ---------- Aulas com a guitarra ---------- */
const AULAS = {
  aula1: {
    nome: "Aula 1", titulo: "Aula 1: Mi, Si e Sol", resumo: "Tocar Mi, Si e Sol, só com a mão direita.", series: Aulas.AULA1,
    intro: "Três cordas, só com a mão direita. Eu ouço e digo-te que nota saiu.",
    fim: "Já encontras Mi, Si e Sol. A seguir, a Aula 2 junta a batida.",
    lado: () => `<section class="pilha"><h2>Como se toca</h2><ol class="pilha">
      <li>Pousa o polegar (p) na 6.ª corda, sem carregar. O pulso fica solto e os outros dedos curvos, como se segurasses uma bola pequena.</li>
      <li>Toca com a ponta do indicador (i), a puxar para dentro, na direção da palma.</li>
      <li>O dedo passa à frente da corda seguinte sem lhe tocar. É o toque sem apoio.</li>
      <li>Se a corda estalar, estás a puxá-la para fora. Puxa com menos força e mais na direção da palma.</li>
      <li>Primeiro é só o indicador. O médio (m) entra na série "Dois dedos", e daí em diante tocam à vez.</li>
      <li>Devagar. Deixa cada nota soar antes de tocares a seguinte.</li></ol></section>`,
    videos: ["semApoio"],
    nota: "Pelo som consigo saber a nota, mas não o dedo que usaste. Tocar com o dedo certo é contigo.",
    pergunta: "A mão está solta? Se te dói alguma coisa, para por hoje.",
  },
  aula2: {
    nome: "Aula 2", titulo: "Aula 2: tocar com a batida", resumo: "As mesmas três cordas, agora a tempo.", series: Aulas.AULA2, antes: "aula1",
    intro: "As mesmas três cordas, agora a tempo: ouves uma batida e tocas ao mesmo tempo que ela.",
    fim: "Já tocas a tempo. A seguir, a tua primeira música.",
    lado: () => `<section class="pilha"><h2>Como funciona</h2><ol class="pilha">
      <li><b>Espera.</b> Carregas em Começar e aparece 4, 3, 2, 1. Ainda não tocas: só ouves a batida.</li>
      <li><b>Toca.</b> Quando aparecer "Toca!", dás um toque em cada batida, ao mesmo tempo que a ouves.</li>
      <li><b>Conta.</b> Enquanto tocas, os números 1, 2, 3, 4 acendem um a um. Di-los em voz alta, para não correres. Depois do 4 volta ao 1. Se os esconderes, vês se já contas sem ajuda.</li>
      <li><b>Deixa soar.</b> Cada retângulo é uma nota, e tocas uma vez no número que está por baixo do nome. Onde diz "soa" não tocas: continuas a contar e deixas a corda soar.</li>
      <li><b>Até ao fim.</b> Se uma nota sair trocada, cedo ou tarde, a app diz-te e segue em frente. Só volta atrás, uma vez, se falhares quase todas as notas de um bocado. No fim vês como correu e escolhes: repetir ou seguir.</li></ol></section>`,
    videos: ["contar"],
    nota: "O som demora a chegar ao microfone, e cada aparelho tem o seu atraso. Por isso vejo se manténs o tempo certo entre as notas. Se tocares sempre um bocadinho tarde, não dou por isso.",
    pergunta: "Contaste em voz alta? Continuaste a alternar os dedos?",
  },
  aula3: {
    nome: "Aula 3", titulo: "Aula 3: a primeira música", resumo: "Uma música pequena, só com Mi, Si e Sol.", series: Aulas.AULA3, antes: "aula2",
    intro: "Uma música pequena, feita para estas três cordas. No fim, se quiseres, a app toca a melodia por cima da tua parte.",
    fim: "Tocaste uma música inteira. A seguir, na Aula 4, entram as três cordas graves com o polegar.",
    lado: () => `<section class="pilha"><h2>Antes de começares</h2><ol class="pilha">
      <li>Carrega em "Ouvir como soa" e segue as notas com os olhos.</li>
      <li>Diz os nomes em voz alta, a tempo, sem tocar.</li>
      <li>Repara que a mão vai sempre para a corda do lado. Nunca salta uma.</li>
      <li>Tocas sempre até ao fim, mesmo com enganos. No fim escolhes se queres repetir ou seguir.</li></ol></section>`,
    videos: ["estudo"],
    nota: "Deixa as cordas soar umas por cima das outras.",
    pergunta: "A mão ficou solta até ao fim?",
  },
  aula4: {
    nome: "Aula 4", titulo: "Aula 4: as cordas graves", resumo: "Tocar Ré, Lá e Mi grave com o polegar.", series: Aulas.AULA4, antes: "aula3", som: "graves",
    intro: "Até aqui o polegar descansou na 6.ª corda. Agora é ele quem toca as três cordas grossas (as de cima).",
    fim: "Já dominas as três cordas graves com o polegar. A seguir, na Aula 5, juntas o polegar aos outros dedos.",
    lado: () => `<section class="pilha"><h2>Como toca o polegar</h2>
      ${desenhoPolegar}
      <ol class="pilha">
      <li><b>Mão esquerda:</b> ainda não entra, fica solta.</li>
      <li><b>Pousa os outros dedos:</b> encosta de leve o indicador (i), o médio (m) e o anelar (a) nas cordas 3, 2 e 1, sem puxar. Eles seguram a mão quieta para não tremer.</li>
      <li><b>Polegar à frente:</b> o polegar (p) fica um pouco mais para o lado do braço do que o indicador, para não baterem um no outro.</li>
      <li><b>Com a batida:</b> antes de tocares a tempo, bates primeiro na perna sem guitarra. Se fugires à batida enquanto tocas, a app diz-te se foi cedo ou tarde e segue em frente.</li>
      <li>Se ainda não sabes os nomes destas três cordas (4.ª Ré, 5.ª Lá, 6.ª Mi grave), podes fazer a parte 2 do teste na <a href="#aula0">Aula 0</a>, ou aprender já aqui a tocar.</li></ol>
      <div class="explica"><h3>O polegar está a bater noutras cordas?</h3>
      <p>É o engano mais normal de todos no início — sobretudo quando entra a batida. Corrige com quatro coisas simples:</p>
      <ol class="pilha">
      <li><b>Pousa antes de tocar:</b> encosta primeiro a ponta do polegar na corda certa <i>antes</i> da batida, em vez de vires do ar tentar acertar-lhe.</li>
      <li><b>Gesto curto, para fora:</b> empurra a corda ligeiramente para fora (não para dentro da caixa), num círculo pequeno, para passar por cima da corda de baixo sem lhe tocar.</li>
      <li><b>Mexe só o polegar:</b> o movimento nasce na base do polegar, junto à palma. Deixa o pulso e a mão quietos (com i, m, a pousados nas finas).</li>
      <li><b>Menos força:</b> as cordas grossas já soam alto sozinhas. Quando carregas com força, o polegar escapa e esbarra na corda do lado.</li></ol></div>
      <div class="explica"><h3>O que é a marca × na pauta?</h3>
      <p>Quando mudas de uma corda grossa para outra, a anterior continua a vibrar. Encostas o polegar de leve <b>na própria corda que está a vibrar</b> (sem puxar!) antes de tocares a próxima:</p>
      ${demoAbafar("grave")}
      <a class="bt leve" href="#aula-abafar">Treinar o × na Sala do × (com microfone)</a></div></section>`,
    videos: [],
    nota: "As três cordas grossas são a 4.ª (Ré), a 5.ª (Lá) e a 6.ª (Mi grave). Na pauta têm uma risca verde por cima e a letra p.",
    pergunta: "O polegar ficou à frente do indicador, sem bater nos outros dedos?",
  },
  aula5: {
    nome: "Aula 5", titulo: "Aula 5: polegar e dedos", resumo: "Juntar o polegar nos graves ao indicador e médio nas finas.", series: Aulas.AULA5, antes: "aula4", som: "arpejo",
    intro: "Agora o polegar e os outros dedos trabalham juntos — só com os três dedos que já conheces (p, i e m).",
    fim: "Já coordenas o polegar com o indicador e o médio. A seguir, na Aula 6, entra a mão esquerda.",
    lado: () => `<section class="pilha"><h2>Cada dedo na sua corda</h2>
      <p>Um <b>arpejo</b> é tocar as cordas uma a seguir à outra, deixando-as soar juntas — é o som típico da guitarra clássica. A mão esquerda continua solta, e o anelar (a) fica para a Aula 10.</p>
      <div class="dedos tres"><div><b>p</b>polegar<small>6.ª, 5.ª, 4.ª (Mi, Lá, Ré)</small></div><div><b>i</b>indicador<small>3.ª (Sol)</small></div><div><b>m</b>médio<small>2.ª (Si)</small></div></div>
      <ol class="pilha">
      <li>Na pauta, cada nota diz a letra do dedo (p, i ou m). As cordas grossas têm uma risca verde em cima.</li>
      <li><b>Não precisas de mudar de sítio:</b> o indicador fica sempre à espera na 3.ª (Sol) e o médio na 2.ª (Si) enquanto o polegar muda de baixo.</li>
      <li><b>Deixa tudo soar:</b> não abafes uma corda quando tocas a seguinte.</li>
      <li><b>Ritmo:</b> tal como nas aulas anteriores, se fugires à batida a app diz-te se foi cedo ou tarde e segue em frente.</li></ol>
      <div class="explica"><h3>O que é a marca × na pauta? (opcional)</h3>
      <p>Dentro do compasso deixas tudo soar junto. Quando a corda grossa muda (<b>×</b>), podes encostar o polegar de leve <b>na corda grossa que ficou a vibrar</b> (sem puxar!) antes de tocares a nova. Se ainda estás a apanhar o arpejo, ignora o × por agora.</p>
      ${demoAbafar("grave")}
      <a class="bt leve" href="#aula-abafar">Não percebi o × — abrir a Sala do ×</a></div></section>`,
    videos: [],
    nota: "Pousa o polegar no baixo antes da batida e deixa i e m perto do Sol e do Si.",
    pergunta: "A mão ficou quieta por cima das cordas, sem saltar?",
  },
  aula6: {
    nome: "Aula 6", titulo: "Aula 6: entra a mão esquerda", resumo: "Como funcionam as casas, o Lá na 3.ª corda e uma música com ele.", series: Aulas.AULA6, antes: "aula5", som: "melodia",
    intro: "Só uma nota nova: carregas na 3.ª corda (casa 2) e o Sol sobe para Lá.",
    fim: "Já tocas com as duas mãos. A seguir, a Aula 7 junta o Dó e o Ré.",
    lado: () => `<section class="pilha">
      ${blocoSubir(3, 2, "O que são as casas — e porque é que a 3.ª corda passa a Lá",
        "O braço da guitarra tem ferrinhos atravessados: os espaços de madeira entre eles chamam-se <b>casas</b> (a casa 1 é o primeiro espaço, junto à cabeça). Quando carregas numa casa, encurtas a corda e o som sobe passo a passo. Só existem 7 nomes de notas (Dó, Ré, Mi, Fá, Sol, Lá, Si) — por isso repetem-se mais graves e mais agudas, tal como o Mi da 6.ª e da 1.ª corda.",
        5, "3-2", "Ouvir os dois Lás (5.ª corda e 3.ª, casa 2)")}
      <h2>Onde pôr o dedo</h2>
      ${desenhoCasa("3-2")}
      <ol class="pilha">
      <li>Põe a ponta do <b>dedo médio</b> esquerdo na 3.ª corda, na <b>casa 2</b>, perto do <b>2.º ferro</b>, o do lado do corpo da guitarra (como no desenho acima).</li>
      <li>Primeiro carregas com a esquerda, depois tocas com a direita. Se soar mal, chega o dedo ao 2.º ferro, o do lado do corpo, antes de fazeres mais força.</li>
      <li><b>Mão direita:</b> voltas a pousar o polegar na 6.ª corda (como nas Aulas 1 a 3) e alternas indicador e médio.</li></ol>
      ${comoMao}
      ${comoDobrar}
      ${video("dedoDobrado")}
      <h2>Depois do Lá, o dedo fica ou sai?</h2>
      ${desenhoDedo("fica", "sai")}
      <div class="explica"><h3>O que é a marca × numa melodia?</h3>
      <p>Numa melodia queres ouvir uma nota limpa de cada vez. Onde vês <b>×</b> (mudas depois de uma corda solta), encostas um dedo da mão direita de leve <b>na própria corda solta</b> (sem puxar!) para a calar:</p>
      ${demoAbafar("dedo")}
      <a class="bt leve" href="#aula-abafar">Treinar o × na Sala do ×</a></div></section>`,
    videos: ["primeiraNota"],
    nota: "É normal as pontas dos dedos ficarem doridas nos primeiros dias. Faz pouco de cada vez. Se te doer o pulso ou a mão, para.",
    pergunta: "O polegar esquerdo só encosta, ou está a apertar?",
  },
  aula7: {
    nome: "Aula 7", titulo: "Aula 7: Dó e Ré", resumo: "Duas notas novas na 2.ª corda e o Brilha, brilha, estrelinha.", series: Aulas.AULA7, antes: "aula6", som: "melodia",
    intro: "Duas notas novas na 2.ª corda (Si): carregas na casa 1 para Dó e na casa 3 para Ré.",
    fim: "Já tens seis notas seguidas nas cordas finas. A seguir, a Aula 8 vai para a 1.ª corda.",
    lado: () => `<section class="pilha">
      ${blocoSubir(2, 3, "Como a 2.ª corda (Si) sobe até ao Dó e ao Ré",
        "Na 2.ª corda acontece o mesmo: cada casa sobe o som. O Ré da casa 3 é a mesma nota da 4.ª corda, mas uma oitava mais agudo.",
        4, "2-3", "Ouvir os dois Rés (4.ª corda e 2.ª, casa 3)")}
      ${comoMao}
      <div class="explica"><h3>A mão está bem? Faz este teste</h3>
      <p>Carrega no Ré com o mindinho (2.ª corda, casa 3) e toca a corda de baixo, o Mi. <b>O Mi soa limpo?</b> Está bem. Soa abafado? O mindinho está deitado: põe o polegar atrás do braço e dobra-o mais.</p></div>
      ${video("maoEsquerda")}
      <h2>Que dedo vai a cada casa</h2>
      <div class="dedos tres"><div><b>casa 1</b>indicador<small>Dó, perto do 1.º ferro</small></div><div><b>casa 2</b>médio<small>Lá, perto do 2.º ferro</small></div><div><b>casa 3</b>mindinho<small>Ré, perto do 3.º ferro</small></div></div>
      <ol class="pilha">
      <li><b>Cada casa tem dois ferros.</b> O dedo vai sempre para perto do que fica do lado do corpo da guitarra, sem ficar em cima dele.</li>
      <li>Usamos o <b>mindinho</b> na casa 3 no início para não teres de esticar a mão; mais tarde também vais usar o anelar.</li>
      <li>Deixa os dedos perto das cordas quando não estão a carregar. Quanto menos se mexem, mais fácil é chegar a tempo.</li>
      <li>Quando passas do Dó para o Ré, podes deixar o indicador pousado.</li></ol></section>`,
    videos: ["duasCordas"],
    nota: "Se sair Si em vez de Dó ou Ré, a corda não ficou bem carregada. Dó: perto do 1.º ferro. Ré: perto do 3.º.",
    pergunta: "Os dedos ficaram perto das cordas?",
  },
  aula8: {
    nome: "Aula 8", titulo: "Aula 8: Fá, Sol e o Hino da Alegria", resumo: "As últimas duas notas das cordas finas e o Hino da Alegria.", series: Aulas.AULA8, antes: "aula7", som: "melodia",
    intro: "O mesmo desenho da Aula 7, agora na 1.ª corda (Mi): casa 1 é Fá e casa 3 é Sol agudo.",
    fim: "Tocaste o Hino da Alegria com as duas mãos. A seguir, a Aula 9 junta as oito notas que já sabes.",
    lado: () => `<section class="pilha">
      ${blocoSubir(1, 3, "Como a 1.ª corda (Mi) sobe até ao Fá e ao Sol",
        "As mesmas casas da Aula 7, uma corda mais abaixo. O Sol da casa 3 é uma oitava mais agudo do que a 3.ª corda solta.",
        3, "1-3", "Ouvir os dois Sóis (3.ª corda e 1.ª, casa 3)")}
      ${comoMao}
      <h2>Antes de começares</h2><ol class="pilha">
      <li><b>Casa 1 (Fá):</b> indicador, perto do 1.º ferro. <b>Casa 3 (Sol agudo):</b> mindinho, perto do 3.º ferro. São os do lado do corpo da guitarra.</li>
      <li>A 1.ª corda fica na borda do braço. Carrega a direito, para ela não fugir para fora.</li>
      <li>Antes de tocares o Hino, carrega em "Ouvir como soa" e diz os nomes das notas em voz alta.</li>
      <li>Do Mi para o Ré mudas de corda. É o sítio onde mais se falha, por isso vai devagar.</li></ol></section>`,
    videos: ["cincoMusicas"],
    nota: "Se sair Mi em vez de Fá ou Sol, a corda não ficou bem carregada. Fá: perto do 1.º ferro. Sol: perto do 3.º.",
    pergunta: "Que parte te custou mais? Volta a ela amanhã.",
  },
  aula9: {
    nome: "Aula 9", titulo: "Aula 9: juntar tudo", resumo: "As oito notas das três cordas finas, as trocas de corda com a mão esquerda e o Parabéns a você.", series: Aulas.AULA9, antes: "aula8", som: "melodia",
    intro: "Não há notas novas. Juntas as das Aulas 6, 7 e 8, e a mão esquerda passa de uma corda para a outra enquanto a direita toca.",
    fim: "Tocaste uma música com as oito notas das cordas finas. A seguir, na Aula 10, entra o último dedo da mão direita: o anelar (a).",
    lado: () => `<section class="pilha">
      <div class="explica"><h3>As oito notas, da mais grave à mais aguda</h3>
      <div class="passos-nota">${[3, "3-2", 2, "2-1", "2-3", 1, "1-1", "1-3"].map(x => { const c = tom(x); return `<button type="button" class="${c.casa ? "destaque" : ""}" data-ouvir-nota="${x}"><b>${c.nome}</b><small>${c.n}.ª, ${c.casa ? `casa ${c.casa}` : "solta"}</small></button>`; }).join("")}</div>
      <p class="nota">A verde, as que levam dedo. Carrega numa para a ouvires e veres onde fica no braço.</p></div>
      <h2>Como se muda de corda</h2><ol class="pilha">
      <li><b>Outro dedo (Ré para Lá):</b> o médio pousa no Lá e só depois o mindinho alivia. Não o deixes fugir para longe.</li>
      <li><b>O mesmo dedo (Dó para Fá):</b> o indicador alivia, passa para a corda do lado e volta a carregar, na mesma casa.</li>
      <li><b>As duas mãos:</b> o dedo da esquerda chega primeiro, e logo a seguir a direita toca.</li>
      <li><b>Mão direita:</b> alternas indicador e médio, também na 1.ª corda.</li></ol>
      ${comoMao}</section>`,
    videos: [],
    nota: "Se falhares uma troca, toca só essas duas notas algumas vezes, devagar, e depois volta ao exercício.",
    pergunta: "Qual foi a troca que te custou mais? Começa por ela amanhã.",
  },
  aula10: {
    nome: "Aula 10", titulo: "Aula 10: o dedo anelar e o arpejo p-i-m-a", resumo: "Acordar o anelar passo a passo e tocar arpejos completos nas seis cordas.", series: Aulas.AULA10, antes: "aula9", som: "arpejo",
    intro: "Falta só um dedo da mão direita: o anelar (a). Primeiro acorda sozinho na 1.ª corda, depois separa-se do médio e só no fim junta-se ao polegar.",
    fim: "Usas agora os quatro dedos da mão direita nas seis cordas, além da mão esquerda nas cordas finas. Parabéns!",
    lado: () => `<section class="pilha"><h2>Os quatro dedos da mão direita</h2>
      <div class="dedos"><div><b>p</b>polegar<small>6.ª, 5.ª, 4.ª (Mi, Lá, Ré)</small></div><div><b>i</b>indicador<small>3.ª (Sol)</small></div><div><b>m</b>médio<small>2.ª (Si)</small></div><div><b>a</b>anelar<small>1.ª (Mi agudo)</small></div></div>
      <div class="explica"><h3>Porque é que o anelar custa mais?</h3>
      <p>Na nossa mão, o anelar e o médio partilham tendões — por isso no início parece preso ou fraco. É completamente normal: vai devagar, sem força, e deixa a mão esquerda descansar durante toda esta aula.</p></div>
      <ol class="pilha">
      <li>Nas primeiras séries, pousa o polegar na 6.ª corda para a mão ficar quieta enquanto o anelar aprende o caminho.</li>
      <li>Tenta que o médio não salte quando o anelar puxa a 1.ª corda.</li>
      <li>Quando entrar o polegar (p-i-m-a), há duas cordas chamadas Mi: a 6.ª é o Mi grave (p) e a 1.ª é o Mi agudo (a).</li>
      <li>Deixa as cordas soar umas por cima das outras.</li></ol>
      <div class="explica"><h3>O que é a marca × na pauta? (opcional)</h3>
      <p>Quando a corda grossa muda (<b>×</b>), podes encostar o polegar de leve <b>na corda grossa que ficou a vibrar</b> (sem puxar!) antes de tocares a nova:</p>
      ${demoAbafar("grave")}
      <a class="bt leve" href="#aula-abafar">Treinar o × na Sala do ×</a></div></section>`,
    videos: [],
    nota: "Se sentires tensão nas costas da mão ou nos dedos, para e sacode a mão. O anelar solta-se em poucos dias de treino curto.",
    pergunta: "Conseguiste mexer o anelar sem puxar o médio atrás?",
  },
};
const aulaFeita = id => id === "aula0" ? aula0Feita() : dados.feito[id] >= Aulas.precisas(AULAS[id].series);
/* Os níveis dizem onde a pessoa vai. Um nível com aulas por fazer pela app (porVir) ainda não se dá por passado. */
const NIVEIS = [
  { nome: "Iniciante 1", tema: "a mão direita", aulas: ["aula0", "aula1", "aula2", "aula3", "aula4", "aula5"] },
  { nome: "Iniciante 2", tema: "entra a mão esquerda", aulas: ["aula6", "aula7", "aula8", "aula9"] },
  { nome: "Iniciante 3", tema: "as duas mãos juntas", aulas: ["aula10"], porVir: "Ainda falta aqui uma aula, com o polegar nos baixos e a melodia por cima." },
];
const nivelFeito = n => !n.porVir && n.aulas.every(aulaFeita);
const nivelDeHoje = () => NIVEIS.find(n => !nivelFeito(n));
const contaNivel = n => { const k = n.aulas.filter(aulaFeita).length; return `${k} de ${n.aulas.length} ${n.aulas.length === 1 ? "aula feita" : "aulas feitas"}`; };
/* ---------- Treino à tua medida: parte do engano que mais se repete ---------- */
/* O treino começado fica até ao fim, mesmo que entretanto apareça outro engano */
function enganoATreinar() {
  if (dados.medida) return { engano: dados.medida, n: dados.enganos.filter(x => x === dados.medida).length };
  return Aulas.maisComum(dados.enganos);
}
function cartaoMedida() {
  const m = enganoATreinar();
  return `<li><h3>Treino à tua medida</h3><p>${!m ? "Quando um engano teu se repetir, preparo-te aqui um treino só para ele. Por agora ainda não vi nenhum que se repita."
    : `O que mais te acontece é ${Aulas.treino(m.engano).nome}${m.n > 1 ? ` (${m.n} vezes)` : ""}. São três exercícios curtos só para isso.`}</p>${m ? `<a class="bt leve" href="#aula-medida">${dados.medida ? "Continuar" : "Abrir"} o treino</a>` : ""}</li>`;
}
function aMedida() {
  const m = enganoATreinar();
  if (!m) { location.replace("#percurso"); return; }
  if (!dados.medida) { dados.medida = m.engano; dados.feito.medida = 0; guardar(); }
  const t = Aulas.treino(m.engano);
  aula("medida", undefined, {
    nome: "Treino à tua medida", feita: "Treino feito", titulo: "Treino à tua medida", series: t.series, videos: [],
    intro: `O que mais te acontece é ${t.nome}. Vamos tratar só disso.`,
    fim: "Vou estar atento: se este engano voltar a repetir-se, preparo-te outro treino.",
    lado: () => `<section class="pilha"><h2>Porque é que acontece</h2><p>${t.dica}</p><p class="nota">Escolhi este treino pelos teus últimos enganos. Se o microfone ouviu mal alguma vez, a escolha pode falhar um bocadinho.</p></section>`,
    nota: "Devagar e certo vale mais do que depressa.", pergunta: "Notaste diferença?",
    aoAcabar: () => { dados.enganos = dados.enganos.filter(x => x !== m.engano); dados.medida = null; guardar(); },
  });
}
const MEIA_HORA = 30 * 60e3;

let porAbrir = null; // corda que a aula encontrou desafinada, para o afinador já abrir nela

/* ---------- Banda: batida, pauta e melodia a tempo ---------- */
let banda = null; // {parar, pausar, continuar}: as duas últimas só quando há uma batida a correr
function pararBanda() { const b = banda; banda = null; Micro.calar(); Voz.calar(); b?.parar(); }
const falar = texto => { if (dados.voz) Voz.dizer(texto.replace(/ \([^)]*\)/g, "")); }; // "Si (2.ª)" lê-se "Si"
/* modo: "ouvir" (a app toca tudo), "aprender" (o aluno toca, com micro, e só volta atrás se falhar quase um compasso inteiro),
   "avaliar" (o aluno toca até ao fim, com micro) ou "acompanhar" (o aluno toca, sem micro) */
const ENTRADA = 4, REENTRADA = 2; // batidas de espera: ao começar, e ao voltar atrás a meio
const TENTATIVAS = 3; // compassos seguidos fora da batida, antes de propor ir mais devagar
const SEM_SOM = 3; // compassos seguidos sem ouvir nota nenhuma: já não está ninguém a tocar
/* aoFalhar(engano, compasso, { volta, vezes }): "volta" se se voltou ao início do compasso, "vezes" são os compassos seguidos fora da batida.
   Sem engano, o compasso saiu bem. */
async function tocarPauta(s, bpm, modo, aoFim, desde = 0, aoFalhar = () => {}) {
  const meu = ++pedido;
  banda = { parar() {} }; // o áudio pode demorar a acordar, e nesse tempo já se pode carregar em Parar
  await Micro.preparar();
  if (meu !== pedido) return null; // entretanto pararam, carregaram outra vez ou saíram do ecrã
  if (!(dados.atraso >= 0 && dados.atraso <= 0.5)) dados.atraso = VAZIO().atraso; // valor fora do normal (ex. fora da batida)
  const tempo = 60 / bpm, ev = Aulas.ler(s.pauta).map(e => ({ ...e, som: tom(e), midi: tom(e).midi }));
  ev.forEach((e, i) => { e.dedo = pousado(ev[i - 1]?.dedo, e.som); });
  const batidas = ev.at(-1).inicio + ev.at(-1).dur, caixas = [...document.querySelectorAll("#pauta span")];
  const conta = [...document.querySelectorAll("#contagem b")], sei = conhecidas(s), notasQueSei = sei.map(c => c.midi);
  const compasso = e => e.inicio >> 2;
  const doisMis = ev.some(e => e.n === 1 && !e.casa) && ev.some(e => e.n === 6 && !e.casa);
  const nomeFala = c => doisMis && c.nome === "Mi" && !c.casa ? (c.n === 6 ? "Mi grave" : "Mi agudo") : c.nome;
  const esquerda = comEsquerda(s);
  /* A voz diz a nota antes da batida, e só quando ela muda. Com a melodia por cima, cala-se. */
  const comVoz = () => dados.voz && !s.melodia && Voz.ha();
  let porDizer = [];
  const planearVoz = motivo => {
    porDizer = [];
    if (!comVoz()) return;
    if (modo !== "ouvir" && !motivo) { // ao voltar atrás já se disse o que era
      falar(`Começa no ${nomeFala(ev[primeira].som)}`);
      porDizer.push({ texto: "Prepara", pedir: () => t0 + Math.min(3 * tempo - 0.15, 4 * tempo - Voz.demora("Prepara") - 0.2), limite: t0 + 3.3 * tempo });
    }
    const soBaixos = s.dedo === "pim" || s.dedo === "pima"; // nos arpejos i/m/a ficam fixos: a voz só avisa quando muda o baixo, senão fala em todas as batidas
    let baixoAnterior = ev[primeira]?.n >= 4 ? ev[primeira].midi : 0;
    ev.forEach((e, i) => {
      if (i < primeira) return;
      if (soBaixos) {
        if (e.n < 4 || (i === primeira && modo !== "ouvir") || e.midi === baixoAnterior) return;
        baixoAnterior = e.midi;
      } else if (i === primeira ? modo !== "ouvir" : e.midi === ev[i - 1].midi) return;
      const texto = nomeFala(e.som); // acaba dois décimos antes da batida, para a nota entrar limpa
      porDizer.push({
        texto,
        pedir: () => e.t - Math.min(Voz.demora(texto) + 0.2, tempo * 0.9),
        limite: () => e.t - Math.min(tempo * 0.45, Math.max(0.45, Voz.demora(texto) * 0.75)),
      });
    });
  };
  const verVoz = agora => {
    while (porDizer.length && agora > (typeof porDizer[0].limite === "function" ? porDizer[0].limite() : porDizer[0].limite)) porDizer.shift(); // já não ia a tempo
    if (porDizer.length && agora >= porDizer[0].pedir() && !Voz.aFalar()) falar(porDizer.shift().texto);
  };
  let t0, ini, base, entrada = ENTRADA, tortos = 0, ritmo = { cedo: 0, tarde: 0, fora: 0 }, primeira, porVer, toques, vistoB, vistoN, relogio, espera, trocas = [], calados = 0, atrasoCerto = null, regua = null; // regua: o atraso com que se dizem o "cedo" e o "tarde", igual em todo o lado
  const erradas = new Set(), jaVoltou = new Set(); // notas trocadas, e compassos a que já se voltou
  const porOuvir = new Set(); // notas que passaram sem eu as ouvir
  const NOMES = { cedo: "cedo", tarde: "tarde", nada: "não ouvi", estranha: "não percebi", certo: "certo" };
  /* Ao mudar de corda, o dedo que levanta também a faz soar: esse Sol a seguir a um Lá não é uma nota tocada */
  const aLevantar = (q, i) => {
    const e = ev[i], antes = ev[i - 1], t = q.t - dados.atraso;
    if (!antes?.casa || antes.n === e.n || q.midi === e.midi || q.midi !== corda(antes.n).midi) return false;
    if (Math.abs(t - e.t) < tempo * 0.45) return true;
    // logo a seguir à nota: só é o dedo a levantar se essa nota se ouviu mesmo
    return t > antes.t + 0.1 && t < e.t && toques.some(x => x.midi === antes.midi && x.t < q.t && Math.abs(x.t - dados.atraso - antes.t) < tempo * 0.45);
  };
  /* A mão esquerda prepara-se antes da batida, e o dedo a pousar (ou a levantar, na mesma corda) já faz soar a nota nova.
     Aqui o dedo pode adiantar-se sem a pessoa ter tocado antes do tempo. */
  const dedoMuda = i => { const e = ev[i], antes = ev[i - 1]; return !!antes && antes.midi !== e.midi && (!!e.casa || (!!antes.casa && antes.n === e.n)); };
  /* Se a nota nova se ouviu mais vezes do que as que havia para tocar, a primeira foi só o dedo */
  const foiODedo = q => ev.some((e, i) => {
    if (e.midi !== q.midi || !dedoMuda(i)) return false;
    const de = ev[i - 1].t + 0.1, t = x => x.t - dados.atraso;
    if (t(q) < de || t(q) > e.t - 0.08) return false;
    const visto = Math.max(compasso(e), compasso(ev[Math.min(porVer, ev.length - 1)]));
    let k = i; while (ev[k + 1]?.midi === e.midi && compasso(ev[k + 1]) <= visto) k++;
    const iguais = toques.filter(x => x.midi === e.midi && t(x) >= de && t(x) < ev[k].t + tempo * 0.45);
    return iguais[0] === q && iguais.length > k - i + 1;
  });
  /* Com o polegar nos graves, tocar na corda certa e esbarrar logo a seguir na corda de baixo (em < 0.28s) */
  const esbarrou = (q, i) => {
    if (s.dedo !== "p") return false;
    const e = ev[i];
    if (!e || e.n <= 1 || q.midi !== corda(e.n - 1).midi) return false;
    return toques.some(x => x.midi === e.midi && Math.abs(x.t - dados.atraso - e.t) < tempo * 0.45 && q.t > x.t && q.t - x.t < 0.28);
  };
  const ruidoToque = q => foiODedo(q) || ev.some((_, i) => aLevantar(q, i) || esbarrou(q, i));
  /* A corda certa, mas tão longe da batida que não conta para nenhuma nota. Foi ouvida, por isso não se pode dizer "não ouvi" */
  const foraDaHora = e => {
    const d = (q, x) => q.t - dados.atraso - x.t, perto = tempo * 0.45;
    const q = toques.find(q => q.midi === e.midi && Math.abs(d(q, e)) < tempo * 0.95 && !ruidoToque(q)
      && !ev.some(x => x.midi === q.midi && Math.abs(d(q, x)) < perto));
    return q && (d(q, e) < 0 ? "cedo" : "tarde");
  };
  const pintar = (ate, final) => {
    const tocadas = ev.slice(primeira), passados = tocadas.filter(e => e.t + tempo * 0.5 + dados.atraso < ate);
    const r = Aulas.avaliar(final ? tocadas : passados, toques.filter(q => !ruidoToque(q)), tempo, dados.atraso, notasQueSei);
    if (!final) r.estados.forEach((x, i) => { if (x.tipo === "nada") x.tipo = foraDaHora(tocadas[i]) || "nada"; });
    const cedoParaDizer = !final && toques.length < 4; // ainda não sei o atraso deste aparelho
    if (!final && !cedoParaDizer) regua = r.atraso;
    const visto = modo === "aprender" && ev[porVer] ? compasso(ev[porVer]) : 0; // o que já se disse de um compasso acabado não muda
    r.estados.forEach((x, i) => {
      const c = caixas[primeira + i];
      if (compasso(tocadas[i]) < visto) return;
      if (cedoParaDizer && (x.tipo === "cedo" || x.tipo === "tarde")) { c.lastChild.textContent = "ouvi"; return; }
      c.className = x.tipo;
      c.lastChild.textContent = x.tipo === "corda" ? "ouvi " + Som.nomeDeMidi(x.midi) : NOMES[x.tipo];
    });
    return r;
  };
  // Quem está a começar tem de saber, sem adivinhar, quando espera e quando toca
  const titulo = x => { const h = $("#fala h1"); if (h && h.textContent !== x) h.textContent = x; };
  const dicaGuia = (e, nova) => {
    if (!nova) return "Deixa soar e continua a contar.";
    if (esquerda) return e.som.casa ? `Mão esquerda: ${dedoDe(e.som)} na casa ${e.som.casa}.` : e.dedo ? `Corda solta: ${maoSolta(e.dedo)}.` : "Corda solta, sem carregar.";
    if (s.dedo === "pim" || s.dedo === "pima") return `Mão direita: ${dedoDireito(e.som)}.`;
    if (s.dedo === "p") return "Mão direita: polegar (p).";
    return null;
  };
  const guiar = b => {
    if (modo === "ouvir") return;
    if (b < entrada) return sinal("espera", b < entrada - 1 ? "espera" : "prepara", 0, entrada - b);
    if (b === entrada) {
      sinal("toca", "", tempo * 850, "Toca!");
      const p = $("#fala p"); if (p) p.textContent = "Toca ao mesmo tempo que ouves a batida e diz os números em voz alta.";
    }
    const e = ev.findLast(e => e.inicio <= b - entrada + base), nova = e.inicio === b - entrada + base;
    titulo(nova ? `Toca ${rotulo(e.som)}` : "Deixa soar");
    const d = dicaGuia(e, nova), p = $("#fala p");
    if (d && p && p.textContent !== d) p.textContent = d;
  };
  /* Contagem de entrada e o que falta da pauta, a partir de um compasso */
  const lancar = (n, motivo = "") => {
    entrada = motivo ? REENTRADA : ENTRADA;
    base = n * 4; t0 = Micro.agora() + 0.4; ini = t0 + (entrada - base) * tempo;
    ev.forEach(e => { e.t = ini + e.inicio * tempo; });
    primeira = porVer = ev.findIndex(e => compasso(e) === n); toques = []; trocas = []; vistoB = null;
    for (const i of erradas) if (i >= primeira) erradas.delete(i);
    vistoN = -1; espera = 0;
    caixas.slice(primeira).forEach(c => { c.className = ""; c.lastChild.textContent = ""; });
    for (let i = 0; i < batidas - base + entrada; i++) Micro.tique(t0 + i * tempo, (i - entrada) % 4 === 0);
    if (modo === "ouvir") ev.slice(primeira).forEach(e => Micro.nota(e.som.freq, e.t, e.dur * tempo, 0.8));
    if (s.melodia) { let b = 0; for (const [m, d] of s.melodia) { if (b >= base) Micro.nota(Som.freqDeMidi(m), ini + b * tempo, d * tempo, 0.55); b += d; } }
    const c = ev[primeira].som;
    const prep = c.casa ? `Carrega com o ${dedoDe(c)} no` : s.dedo === "p" || s.dedo === "pim" || s.dedo === "pima" ? `Prepara o ${dedoDireito(c)} na corda` : "Prepara o dedo na corda";
    if (modo === "ouvir") dizer("Agora só ouves", "Toco eu, para saberes como soa. Vê as cordas a acender.");
    else dizer(motivo ? "Outra vez, com calma" : "Ainda não toques", `${motivo} ${motivo ? `Voltas ao início deste bocado, ${c.casa ? "no" : "na corda"}` : prep} ${rotulo(c)}. Começas quando aparecer <b>Toca!</b>${s.depressa && bpm === s.bpm && !motivo ? " <b>Esta vai mais depressa do que a anterior.</b>" : ""}${s.melodia ? " A app toca a melodia." : ""}`);
    marcar(c, "prepara"); sinal();
    planearVoz(motivo);
  };
  /* Pausa: cala tudo e guarda o compasso. Ao continuar há outra vez quatro batidas para entrar. */
  const guardados = []; // "avaliar" só dá a nota no fim: o que já se tocou antes da pausa fica aqui
  const pausar = () => {
    if (espera?.pausa) return espera.n;
    const t = Micro.agoraOuvido();
    let n = espera ? espera.n : compasso(ev.findLast((e, i) => i >= primeira && e.t <= t) ?? ev[primeira]);
    if (modo === "aprender" && ev[porVer]) n = Math.min(n, compasso(ev[porVer])); // ainda não vi as últimas notas do compasso de antes
    const de = ev.findIndex(e => compasso(e) === n);
    if (modo === "avaliar") guardados.push(...pintar(0, true).estados.slice(0, de - primeira));
    Micro.calar(); Voz.calar(); acabarDeMostrar();
    caixas.slice(de).forEach(c => { c.className = ""; c.lastChild.textContent = ""; });
    espera = { n, pausa: true };
    return n;
  };
  const acabarDeMostrar = () => { sinal(); conta.forEach(c => c.className = ""); caixas.forEach(c => c.classList.remove("agora", "seguinte")); marcar(0); };
  const acabar = () => { clearInterval(relogio); acabarDeMostrar(); };
  const fim = r => { Micro.calar(); Voz.calar(); banda = null; acabar(); aoFim(r); };
  /* Falhou quase o compasso todo: para a batida, mostra o que saiu e volta ao início dele */
  const repetir = (n, motivo, tipo, texto, engano, dito) => {
    Micro.calar(); Voz.calar(); jaVoltou.add(n);
    conta.forEach(c => c.className = ""); caixas.forEach(c => c.classList.remove("agora", "seguinte"));
    aoFalhar(engano, n, { volta: true });
    titulo("Quase"); const p = $("#fala p"); if (p) p.textContent = motivo;
    sinal(tipo, texto); falar(dito);
    espera = { ate: Micro.agora() + 1, n, motivo };
    return true;
  };
  /* Cedo ou tarde não faz voltar atrás: diz-se o que foi e a música continua */
  const aviso = { cedo: ["Espera pela batida", "correr"], tarde: ["Um pouco tarde", "tarde"], fora: ["Fora da batida", "fora"] };
  const torto = (tipo, n) => {
    ritmo[tipo]++; tortos++;
    sinal("duvida", aviso[tipo][0], 1200);
    aoFalhar(aviso[tipo][1], n, { vezes: tortos });
    if (tortos % 2 === 0) atrasoCerto = null; // duas seguidas: se calhar medi mal o atraso deste aparelho, por isso volto a medir
  };
  /* Vê as notas cuja hora já passou. Devolve true quando mandou repetir ou parou.
     Um engano aponta-se e segue-se. Só se volta atrás, e uma vez em cada compasso, quando quase todas as notas dele saíram trocadas. Uma nota que não se ouviu pode ter sido bem tocada, com as outras cordas a tapá-la: segue-se em frente. */
  const conferir = agora => {
    for (; porVer < ev.length; porVer++) {
      const e = ev[porVer], perto = tempo * 0.45;
      if (agora < e.t + dados.atraso + perto + 0.2) return false; // o detetor só diz a nota uma décima depois do toque
      // um toque a meio caminho, na corda da nota do lado, é essa nota fora de tempo e não uma corda errada nesta
      const daVizinha = q => { const d = q.t - dados.atraso - e.t; return q.midi !== e.midi && Math.abs(d) > tempo * 0.3 && ev[porVer + Math.sign(d)]?.midi === q.midi; };
      // a nota de antes não saiu à hora e ouve-se agora, antes desta: é ela muito atrasada, e não uma corda errada
      const antes = ev[porVer - 1], atrasada = q => porVer > primeira && q.midi === antes.midi && q.midi !== e.midi && q.t - dados.atraso < e.t
        && !toques.some(x => x !== q && x.midi === q.midi && Math.abs(x.t - dados.atraso - antes.t) < perto);
      const naHora = toques.filter(q => Math.abs(q.t - dados.atraso - e.t) < perto && !daVizinha(q) && !atrasada(q) && !foiODedo(q) && !aLevantar(q, porVer) && !esbarrou(q, porVer));
      if (s.dedo === "p" && toques.some(q => esbarrou(q, porVer))) {
        const o = $("#ouvi");
        if (o) o.textContent = "A nota certa saiu, mas o polegar esbarrou na corda de baixo. Pousa-o antes da batida e faz um gesto mais curto, para fora.";
      }
      const c = e.som;
      const tapada = !naHora.length && Voz.falava(e.t + dados.atraso, 0); // a voz da app atrasou-se e falou por cima: a falha é minha
      if (naHora.length || tapada || foraDaHora(e)) porOuvir.delete(porVer); else porOuvir.add(porVer);
      if (naHora.length && !naHora.some(q => q.midi === e.midi) && !naHora.some(q => !notasQueSei.includes(q.midi))) {
        pintar(agora);
        const outra = sei.find(x => x.midi === naHora[0].midi);
        erradas.add(porVer); trocas.push([outra, c]);
        sinal("errado", `Saiu ${outra.nome}`, 1200);
      }
      if (ev[porVer + 1] && compasso(ev[porVer + 1]) === compasso(e)) continue;
      // fim do compasso: as cordas que ouvi estão certas, falta ver se foi a tempo.
      // O atraso do aparelho mede-se no primeiro compasso certo e não muda: daí em diante, o que sobra é de quem toca
      const r = pintar(agora);
      let mal = Aulas.aCorrer(ev.slice(primeira), toques.filter(q => !ruidoToque(q)), dados.atraso) ? "cedo" : "";
      const notas = ev.filter(x => compasso(x) === compasso(e)), saiu = trocas;
      trocas = [];
      const doCompasso = toques.filter(q => !ruidoToque(q)).map(q => q.t - dados.atraso).filter(t => t > notas[0].t - tempo / 2 && t < e.t + tempo * 0.7);
      calados = doCompasso.length ? 0 : calados + 1;
      if (calados >= SEM_SOM) { fim({ calado: true, desde: compasso(e) - SEM_SOM + 1 }); return true; }
      const aTempo = notas.filter(x => doCompasso.some(t => Math.abs(t - x.t) < perto)).length;
      // ouvi-as longe da batida; ou o atraso é negativo: o som nunca chega ao micro antes da batida, por isso é de quem entrou a meio caminho, e não do aparelho
      if (!mal && ((aTempo < notas.length / 2 && doCompasso.length - aTempo >= 2) || (atrasoCerto === null && r.atraso < -0.1))) mal = "fora";
      if (!mal && atrasoCerto === null && toques.length >= 4) atrasoCerto = dados.atraso = r.atraso;
      if (!mal && toques.length >= 4) { // pelas mesmas palavras que se veem nas notas
        const vistas = r.estados.filter((_, i) => ev[primeira + i] && compasso(ev[primeira + i]) === compasso(e)).map(x => x.tipo);
        const cedo = vistas.filter(t => t === "cedo").length, tarde = vistas.filter(t => t === "tarde").length;
        if (cedo + tarde > (cedo + tarde + vistas.filter(t => t === "certo").length) / 2) mal = cedo > tarde ? "cedo" : "tarde";
      }
      if (saiu.length > 1 && saiu.length > notas.length / 2 && !jaVoltou.has(compasso(e))) {
        if (mal === "cedo") return repetir(compasso(e), "Foste mais depressa do que a batida: espera por ela.", "duvida", "Depressa", "correr", "Mais devagar. Espera pela batida."); // já vai uma nota à frente
        const [outra, c] = saiu[0], quais = `Saiu ${nomeFala(outra)}. Era ${nomeFala(c)}.`;
        return repetir(compasso(e), `Saiu ${rotulo(outra)} e era ${rotulo(c)}.${s.dedo === "p" && outra.n === c.n - 1 ? ` Pousa primeiro o polegar na ${c.n}.ª e faz um gesto curto, sem esbarrar.` : ""}`, "errado", `Saiu ${outra.nome}`, Aulas.engano(c, outra), quais);
      }
      if (mal !== "cedo") for (const [outra, c] of saiu) aoFalhar(Aulas.engano(c, outra), compasso(e), {});
      if (mal) torto(mal, compasso(e));
      else if (tortos && !saiu.length) { tortos = 0; aoFalhar(null, compasso(e), {}); }
    }
    return false;
  };
  lancar(desde);
  relogio = setInterval(() => {
    if (espera) {
      if (!espera.pausa && Micro.agora() > espera.ate) lancar(espera.n, espera.motivo);
      return;
    }
    verVoz(Micro.agora());
    const t = Micro.agoraOuvido(), b = Math.floor((t - t0) / tempo);
    if (b !== vistoB && b >= 0 && b < batidas - base + entrada) {
      vistoB = b;
      guiar(b);
      if (b >= entrada || modo === "ouvir") conta.forEach((c, i) => c.className = i === (b - entrada + 4) % 4 ? "on" : "");
      if (modo === "avaliar" || modo === "aprender") pintar(Micro.agora());
    }
    if (modo === "aprender" && conferir(Micro.agora())) return;
    // a nota acende-se na batida, que é a hora de tocar; a seguinte tem só um tracejado, para dar tempo de lá chegar
    const ultima = ev.findLastIndex(e => e.t <= t), n = ultima < primeira ? -1 : ultima, seguinte = n < 0 ? primeira : n + 1;
    caixas.forEach((c, i) => { c.classList.toggle("agora", i === n); c.classList.toggle("seguinte", i === seguinte); });
    if (n !== vistoN) {
      vistoN = n;
      const linhaAgora = caixas[Math.max(n, primeira)].parentNode, folha = linhaAgora.parentNode;
      if (folha.scrollHeight > folha.clientHeight + 4) folha.scrollTop = linhaAgora.offsetTop; // não cabia toda: segue a música
      if (n >= 0) { marcar(ev[n].som, "alvo", 0, ev[n + 1]?.som, ev[n].dedo); if (modo === "ouvir") vibrar(ev[n].n); }
    }
    if (t > ini + batidas * tempo + 0.5) {
      if (modo === "aprender") { if (porVer < ev.length) return; guardar(); return fim({ chegou: true, porOuvir: porOuvir.size, erradas: erradas.size, ritmo, tortas: caixas.filter(c => /^(cedo|tarde)/.test(c.className)).length }); }
      let r = null;
      if (modo === "avaliar") { const a = pintar(0, true); dados.atraso = a.atraso; guardar(); r = Aulas.resultado([...guardados, ...a.estados]); }
      fim(r);
    }
  }, 25);
  banda = { parar: acabar, pausar, continuar: () => { if (espera?.pausa) lancar(espera.n); } };
  return { ouvido: q => {
    if (espera) return;
    // a voz da app também entra no micro: enquanto ela fala só se aceita a nota certa, à hora certa
    if (Voz.falava(q.t, dados.atraso) && !ev.some(e => e.midi === q.midi && Math.abs(q.t - dados.atraso - e.t) < tempo * 0.48)) return;
    if (q.t < t0 + (entrada - 0.5) * tempo) { const p = $("#fala p"); if (p && q.t > t0) p.textContent = "Ainda não, isto é só a contagem. Espera pelo Toca!"; return; }
    toques.push(q);
    const c = sei.find(c => c.midi === q.midi);
    if (c) vibrar(c.n);
    const o = $("#ouvi");
    if (o) {
      const ref = regua ?? dados.atraso;
      let perto = ev[primeira];
      for (let i = primeira + 1; i < ev.length; i++) if (Math.abs(q.t - ref - ev[i].t) < Math.abs(q.t - ref - perto.t)) perto = ev[i];
      const d = perto ? q.t - ref - perto.t : 0;
      if (!c) o.textContent = `Ouvi ${Som.nomeDeMidi(q.midi)} (não é uma das cordas desta aula).`;
      else if (perto && c.midi === perto.midi) {
        const ritmo = Math.abs(d) <= Aulas.FOLGA ? "a tempo" : Math.abs(d) < tempo * 0.45 ? (d < 0 ? "um pouco cedo" : "um pouco tarde") : "fora da batida";
        // adiantada numa mudança de dedo, ainda não sei se foi o toque ou só o dedo a pousar
        o.textContent = d < -Aulas.FOLGA && dedoMuda(ev.indexOf(perto)) ? `Ouvi ${rotulo(c)}.` : `Ouvi ${rotulo(c)} — ${ritmo}.`;
      } else o.textContent = `Ouvi ${rotulo(c)}.`;
    }
  } };
}

function aula(id, aquece, A = AULAS[id]) { // aquece: o passo do aquecimento, { serie, tipo, i, n, arranque, extra }
  const SERIES = A.series, feita = () => dados.feito[id] >= Aulas.precisas(SERIES);
  const aberta = dados.feito[id] > 0 || (aula0Feita() && (!A.antes || aulaFeita(A.antes)));
  let serie = aquece?.serie ?? Math.min(dados.feito[id], SERIES.length - 1), devagar = 1, desde = 0, repetidas = 0, antesFeita = null; // desde: compasso em que ficou
  let desdeQuando = 0; // quando ligou o microfone
  const somarTreino = () => { if (desdeQuando) treinou((Date.now() - desdeQuando) / 1000); desdeQuando = 0; };
  const falhou = () => { const k = SERIES[serie].id; dados.falhas[k] = (dados.falhas[k] || 0) + 1; };
  if (!aquece) dizer(A.titulo, A.intro); else dizer(PASSOS_AQUECER[aquece.tipo][0], aquece.n > 1 ? PASSOS_AQUECER[aquece.tipo][1] : "Vai com calma, para acordar as mãos.");
  vista.innerHTML = `<div class="duas"><section class="pilha" id="exercicio"></section>${A.lado()}</div>
    ${A.videos.length ? `<section class="duas">${A.videos.map(video).join("")}</section>` : ""}`;
  iniciarDemosAbafar();
  const caixa = $("#exercicio");
  const largura = e => `style="flex-grow:${e.dur}"`;
  const legendaSom = (modo, temMarcas) => {
    if (modo === "graves" && temMarcas) return `<p class="dica-som"><b>× à entrada</b> = cala a corda anterior antes de tocar esta. <a href="#aula-abafar">Treinar na Sala do ×</a></p>`;
    if (modo === "arpejo") return `<p class="dica-som"><b>Deixa soar juntas.</b>${temMarcas ? ` <b>× à entrada</b> = opcional, cala o baixo anterior antes do novo (<a href="#aula-abafar">Sala do ×</a>).` : ""}</p>`;
    if (modo === "melodia" && temMarcas) return `<p class="dica-som"><b>× à entrada</b> = cala a corda solta anterior antes de tocar esta. <a href="#aula-abafar">Treinar na Sala do ×</a></p>`;
    return "";
  };
  const pautaHtml = s => {
    const compassos = [], lista = Aulas.ler(s.pauta), marcas = Aulas.abafar(lista, A.som);
    lista.forEach((e, i) => (compassos[e.inicio >> 2] ||= []).push({ ...e, abafar: marcas[i] }));
    const doisMis = lista.some(e => e.n === 1 && !e.casa) && lista.some(e => e.n === 6 && !e.casa);
    const pista = e => e.casa ? `c.${e.casa}`
      : s.dedo === "pima" || s.dedo === "pim" || s.dedo === "p" ? (doisMis && (e.n === 1 || e.n === 6) ? `${letraDireita(e)} · ${e.n}.ª` : letraDireita(e))
      : "";
    /* Cada batida tem o seu lugar no retângulo: na primeira toca-se, nas outras a corda fica a soar */
    const nota = e => {
      const p = pista(e);
      return `<span ${largura(e)}${e.casa ? ` data-casa="${e.casa}"` : e.n >= 4 ? ` data-baixo="1"` : ""}${e.abafar ? ` data-abafar="1" title="Antes desta nota: cala a anterior"` : ""}><i class="batidas" style="grid-template-columns:repeat(${e.dur},minmax(0,1fr))">${Array.from({ length: e.dur }, (_, i) => `<i class="${i ? "soa" : ""}"><b>${i ? "soa" : tom(e).nome}</b>${!i && p ? `<em>${p}</em>` : ""}<u>${e.inicio % 4 + i + 1}</u></i>`).join("")}</i><small></small></span>`;
    };
    return `${legendaSom(A.som, marcas.some(Boolean))}<div class="contagem" id="contagem" aria-hidden="true" ${dados.numeros ? "" : "hidden"}><b>1</b><b>2</b><b>3</b><b>4</b></div>
      <ol class="pauta${dados.numeros ? "" : " sem-numeros"}" id="pauta">${compassos.map(c => `<li>${c.map(nota).join("")}</li>`).join("")}</ol>`;
  };
  const opcaoNumeros = () => `<label class="linha"><input type="checkbox" id="numeros" style="width:24px;height:24px" ${dados.numeros ? "checked" : ""}> Mostrar os números 1, 2, 3, 4</label>`;
  const opcaoVoz = esquerda => {
    const oQue = esquerda ? "as notas" : "as cordas";
    return Voz.ha()
      ? `<div class="linha"><label class="linha"><input type="checkbox" id="voz" style="width:24px;height:24px" ${dados.voz ? "checked" : ""}> Voz a dizer ${oQue}</label><button class="bt leve" id="provarVoz">Experimentar a voz</button></div>`
      : `<p class="nota">Este aparelho não tem uma voz em português, por isso não te consigo dizer ${oQue} em voz alta.</p>`;
  };
  const verOpcaoVoz = () => {
    const c = $("#opcaoVoz"), s = SERIES[serie];
    if (!c) return;
    c.innerHTML = opcaoVoz(comEsquerda(s));
    if (!$("#voz")) return;
    $("#voz").onchange = e => { dados.voz = e.target.checked; guardar(); if (!dados.voz) Voz.calar(); };
    const frase = s.dedo === "p" ? "Toca o Mi grave. Agora o Lá." : s.dedo === "pim" || s.dedo === "pima" ? "Toca o Mi grave. Agora o Sol." : comEsquerda(s) ? "Toca o Lá. Agora o Si." : "Toca o Sol. Agora o Si.";
    $("#provarVoz").onclick = () => { if (!escuta && !banda) { Voz.calar(); Voz.dizer(frase); } }; // a tocar, estragava a contagem
  };
  /* Que dedo vai para onde, só das notas desta série */
  const ondeCarregar = s => {
    const l = notasDe(s).filter(c => c.casa).sort((a, b) => a.midi - b.midi);
    return l.length ? `<ul class="onde">${l.map(c => `<li><b>${c.nome}</b> ${c.n}.ª corda, casa ${c.casa}, ${dedoDe(c)}, perto do ${ferroDe(c)}</li>`).join("")}</ul>` : "";
  };
  const desenhar = () => {
    const s = SERIES[serie];
    verBraco(!s.contar && comEsquerda(s)); mostrarAmostra(s);
    const regra = aquece ? (s.pauta ? "Toca até ao fim, mesmo que te enganes." : `São ${s.minimo} toques. Se te enganares, segue na mesma.`) : s.livre || s.contar ? "" : s.melodia ? "Passas com três em cada quatro notas certas, das que eu ouvir." : s.pauta ? `Toca até ao fim, mesmo que te enganes. No fim escolhes se queres repetir ou seguir.` : `Passas com ${s.minimo} toques certos, se ${Aulas.PRECISA} dos últimos ${Aulas.JANELA} também o forem.`;
    caixa.innerHTML = `<h2>${s.titulo}</h2>
      ${aquece ? `<p class="passo-aquecer"><b>Aquecimento, ${aquece.i + 1} de ${aquece.n}:</b> ${PASSOS_AQUECER[aquece.tipo][0].toLowerCase()} (${A.nome})</p>` : `<ol class="series">${SERIES.map((x, i) => `<li><button data-s="${i}" ${i > dados.feito[id] ? "disabled" : ""} ${i === serie ? "aria-current=true" : ""}>${x.curto}${x.extra ? " (extra)" : ""}</button></li>`).join("")}</ol>`}
      ${!aberta ? `<p>Primeiro acaba a ${!aula0Feita() ? "Aula 0: assinala a postura e aprende os nomes das três cordas finas" : AULAS[A.antes].nome}.</p><a class="bt" href="#${!aula0Feita() ? "aula0" : A.antes}">Abrir a ${!aula0Feita() ? "Aula 0" : AULAS[A.antes].nome}</a>`
      : `<p>${s.texto} ${regra}</p>
        ${s.ferro ? desenhoCasa(s.ordem[0]) : ""}${s.dedoDepois ? desenhoDedo(s.dedoDepois) : ""}${s.dedoDepois === "fica" ? `<button class="bt leve" id="verDobrar">O dedo bate na corda do Si?</button>` : ""}${s.mao ? `<button class="bt leve" id="verMao">Como ponho a mão?</button><a class="bt leve" id="verLimpo" href="#aula-som-limpo">A nota soa mal?</a>` : ""}${s.contar ? "" : ondeCarregar(s)}${s.contar ? "" : s.pauta ? pautaHtml(s) : `<div class="avanco"><i id="avanco"></i></div>${s.livre ? "" : `<div class="contas" id="contas"></div>`}`}
        <p id="ouvi" class="nota"></p><div id="ajuda" class="ajuda" hidden></div>
        ${s.melodia ? `<label class="linha"><input type="checkbox" id="fones" style="width:24px;height:24px"> Estou com auscultadores</label><p class="nota">Com auscultadores, eu ouço-te e digo como correu. Sem eles, o microfone ouvia a melodia, por isso só te acompanho.</p>` : ""}
        <div class="linha"><button class="bt" id="ligar">Começar</button><button class="bt" id="pausa" hidden>Pausa</button>${s.contar ? `</div>${opcaoNumeros()}` : `<button class="bt leve" id="recomecar" hidden>Voltar ao início</button><button class="bt leve" id="exemplo">Ouvir como soa</button><a href="#afinador">Abrir o afinador</a></div>${s.pauta ? opcaoNumeros() : ""}${s.pauta && !s.melodia ? `<div id="opcaoVoz"></div>` : ""}${barraMicro}`}
        ${aquece ? `<div class="linha saltar"><button class="bt leve" id="saltarPasso">Saltar este</button><button class="bt leve" id="saltarTudo">Saltar o aquecimento</button></div>` : ""}
        <p class="nota">${A.nota}</p>`}`;
    caixa.querySelectorAll("[data-s]").forEach(b => b.onclick = () => ir(+b.dataset.s));
    if (!aberta) return;
    $("#ligar").onclick = comecar;
    $("#pausa").onclick = pausa;
    if (aquece) {
      $("#saltarPasso").onclick = () => passoDoAquecer(aquece.i + 1);
      $("#saltarTudo").onclick = () => passoDoAquecer(aquece.n);
    }
    if ($("#verMao")) $("#verMao").onclick = () => $("#mao").scrollIntoView({ behavior: "smooth" });
    if ($("#verDobrar")) $("#verDobrar").onclick = () => $("#dobrar").scrollIntoView({ behavior: "smooth" });
    if ($("#numeros")) $("#numeros").onchange = e => { dados.numeros = e.target.checked; guardar(); if ($("#contagem")) { $("#contagem").hidden = !dados.numeros; $("#pauta").classList.toggle("sem-numeros", !dados.numeros); } };
    if (s.contar) return;
    if (!s.pauta) mostrar([]);
    verOpcaoVoz();
    if ($("#opcaoVoz") && !Voz.ha()) Voz.esperar(verOpcaoVoz);
    $("#exemplo").onclick = exemplo;
    $("#recomecar").onclick = () => { desde = repetidas = 0; pararEscuta(true); if (!s.pauta) mostrar([]); comecar(); }; // a velocidade escolhida mantém-se
  };
  /* Só aparece onde há caminho feito para apagar: a tocar uma série com contas ou pauta, ou parado a meio de uma pauta */
  const verRecomecar = () => { const s = SERIES[serie], b = $("#recomecar"); if (b) b.hidden = !!(s.livre || s.melodia) || !(escuta || desde); };
  const ir = (n, emEspera) => { pararEscuta(emEspera); serie = n; antesFeita = null; devagar = 1; desde = repetidas = 0; desenhar(); pronto(); };
  const mostrar = r => {
    const s = SERIES[serie];
    $("#avanco").style.width = Math.min(100, 100 * r.filter(Boolean).length / s.minimo) + "%";
    const u = r.slice(-Aulas.JANELA);
    if ($("#contas")) $("#contas").innerHTML = Array.from({ length: Aulas.JANELA }, (_, i) => `<i class="${u[i] === undefined ? "" : u[i] ? "on" : "mau"}"></i>`).join("");
  };
  const ajudar = (texto, rotuloBt, aoCarregar) => {
    const a = $("#ajuda"); a.hidden = !texto;
    if (!texto) return;
    a.innerHTML = `<p>${texto}</p><button class="bt leve">${rotuloBt}</button>`;
    a.lastChild.onclick = aoCarregar;
  };
  /* A tocar, a caixa da ajuda fica fora do ecrã: a ajuda vai para o lado do Parar, que está sempre à vista */
  const atalho = (rotuloBt, aoCarregar) => {
    $("#atalho")?.remove();
    if (!rotuloBt) return;
    $("#ligar").insertAdjacentHTML("afterend", `<button class="bt leve" id="atalho">${rotuloBt}</button>`);
    $("#atalho").onclick = aoCarregar;
  };
  /* Tens a guitarra nas mãos: a app segue sozinha, a não ser que a mandes parar */
  const seguir = (segundos, titulo, texto, outraVez) => {
    dizer(titulo, `${texto} ${outraVez ? `<button class="bt leve" id="outraVez">Repetir</button> ` : ""}<button class="bt leve" id="ficar">Parar aqui</button>`);
    if (outraVez) $("#outraVez").onclick = outraVez;
    $("#ficar").onclick = () => { pararEscuta(); pronto(); };
    botao("Começar já");
    descansar(segundos, comecar);
  };
  /* No fim, com enganos, quem decide é a pessoa: repetir ou seguir. O exercício já fica feito. */
  const escolher = texto => {
    somarTreino(); dados.tocado[SERIES[serie].id] = hoje();
    antesFeita ??= feita(); // para ainda se dizer "Aula feita" quando carregar em Seguir
    dados.feito[id] = Math.max(dados.feito[id], serie + 1); guardar();
    pararEscuta(); atalho();
    desde = repetidas = 0;
    dizer("Chegaste ao fim", `${texto} Queres repetir ou seguir? <button class="bt" id="repetirTudo">Repetir</button> <button class="bt" id="seguirEmFrente">Seguir</button>`);
    $("#repetirTudo").onclick = () => comecar();
    $("#seguirEmFrente").onclick = () => passar("", true);
    botao("Repetir");
    if (devagar === 1) ajudar("Se foi difícil, experimenta mais devagar.", "Repetir mais devagar", () => { devagar = 0.75; comecar(); });
    else ajudar("Tocaste mais devagar.", "Repetir à velocidade normal", () => { devagar = 1; comecar(); });
    falar("Chegaste ao fim.");
  };
  const passar = (extra, escolheu) => {
    somarTreino(); dados.tocado[SERIES[serie].id] = hoje();
    const antes = antesFeita ?? feita();
    dados.feito[id] = Math.max(dados.feito[id], serie + 1); guardar();
    if (aquece) {
      if (aquece.tipo === "custou") { const k = SERIES[serie].id; dados.falhas[k] = Math.floor((dados.falhas[k] || 0) / 2); }
      const { i, n } = aquece;
      if (i + 1 < n) return passoDoAquecer(i + 1, "conta", extra);
      dados.aquecido = hoje(); guardar();
      pararEscuta(); aquece = undefined; desenhar();
      const vais = aulaDeHoje();
      dizer("Aquecimento feito", `${extra} <a class="bt" href="#${vais}">${AULAS[vais] ? `Ir para a ${AULAS[vais].nome}` : "Seguir"}</a>`);
      return sinal("certo", "Já aqueceste");
    }
    const proxima = SERIES[serie + 1], acabou = !antes && feita();
    // dentro da aula segue sempre; no fim da aula para, e com melodia tens de dizer se usas auscultadores
    const sozinha = !!proxima && !acabou && !proxima.melodia, semGuitarra = SERIES[serie].contar;
    pararEscuta(sozinha);
    if (acabou) {
      A.aoAcabar?.();
      if (proxima) ir(serie + 1); else desenhar();
      const nivel = NIVEIS.find(n => n.aulas.at(-1) === id && nivelFeito(n));
      dizer(A.feita || `${A.nome} feita`, `${extra} ${nivel ? `<b>Passaste o nível ${nivel.nome}.</b> ` : ""}${A.fim} Por hoje chega: descansa, e amanhã continuas daqui. Se te apetecer, podes <a href="#percurso">continuar na mesma</a>.`);
      sinal("certo", A.feita || "Aula feita");
      $("#ouvi").textContent = A.pergunta;
      return;
    }
    if (proxima) {
      const esta = serie, outraVez = SERIES[esta].pauta && (() => { ir(esta, true); comecar(); });
      ir(serie + 1, sozinha);
      const vaiPousar = !!proxima.contar;
      const texto = `${extra} A seguir: ${proxima.titulo}. ${semGuitarra ? "Vai buscar a guitarra." : vaiPousar ? "Pousa a guitarra." : "Descansa a mão."}${jaChega() ? ` Já treinaste ${Math.round(dados.treino.s / 60)} minutos hoje, por isso podes parar quando quiseres.` : ""}`;
      if (sozinha) seguir(semGuitarra || vaiPousar ? 20 : escolheu ? 5 : 10, escolheu ? "Vamos lá" : "Série passada", texto, outraVez); else { dizer("Série passada", texto); sinal("certo", "Passaste"); }
    } else { desenhar(); dizer(A.feita || `${A.nome} feita`, `${extra} ${A.fim} <a href="#percurso">Voltar ao percurso</a>.`); sinal("certo", A.feita || "Aula feita"); }
    $("#ouvi").textContent = A.pergunta;
  };
  /* Pausa: com batida volta ao início do compasso em que ia; sem batida só deixa de ouvir */
  let emPausa = null; // o que estava escrito antes da pausa
  const pausa = () => {
    if (emPausa) {
      const [t, x] = emPausa;
      emPausa = null; $("#pausa").textContent = "Pausa"; sinal();
      if (escuta) desdeQuando = Date.now();
      if (banda) banda.continuar(); else dizer(t, x);
      return;
    }
    if (banda ? !banda.pausar : !escuta) return; // ainda está a ligar
    emPausa = [$("#fala h1").textContent, $("#fala p").innerHTML];
    somarTreino();
    const n = banda?.pausar();
    if (escuta && banda && !SERIES[serie].melodia) desde = n; // se sair daqui a meio da pausa, continua no mesmo sítio
    $("#pausa").textContent = "Continuar";
    dizer("Em pausa", "Carrega em Continuar quando quiseres."); sinal("espera", "pausa", 0, "II");
    $("#ouvi").textContent = "";
  };
  const botao = t => { const b = $("#ligar"); if (b) { b.textContent = t; b.parentNode.classList.toggle("fixos", t === "Parar"); }
    emPausa = null; const c = $("#pausa"); if (c) { c.hidden = t !== "Parar"; c.textContent = "Pausa"; }
    const tocar = !!b && (t === "Parar" || t === "A ligar"); if (tocar !== document.body.classList.contains("a-tocar")) modoTocar(tocar); };
  const pronto = () => { botao("Começar"); mostrarAmostra(SERIES[serie]); dizer(SERIES[serie].titulo, "Carrega em Começar quando quiseres."); if (devagar !== 1) aVelocidadeNormal(); if (!demoRaf) iniciarDemosAbafar(); };
  /* Abrandar é só para este exercício e tem de se poder desfazer sem recarregar a página */
  const aVelocidadeNormal = () => {
    fala.insertAdjacentHTML("beforeend", `<p>Este exercício está mais devagar. <button class="bt leve" id="normal">Voltar à velocidade normal</button></p>`);
    $("#normal").onclick = () => { devagar = 1; pronto(); };
  };
  /* Sem auscultadores a app não ouve quem toca: só a própria pessoa sabe se tocou até ao fim */
  const confirmar = () => {
    if (dados.feito[id] > serie) return passar("Chegaste ao fim.");
    dizer("Tocaste até ao fim?", `Sem auscultadores não te consigo ouvir, por isso dizes-me tu. Se te perdeste, tenta outra vez. <button class="bt" id="toquei">Sim, toquei</button>`);
    $("#toquei").onclick = () => passar("Chegaste ao fim.");
    botao("Tentar outra vez");
  };

  async function exemplo() {
    pararEscuta(); fecharVideos(); pararDemosAbafar();
    const s = SERIES[serie];
    botao("Parar"); $("#palco").scrollIntoView();
    if (s.pauta) return tocar(s, "ouvir", pronto);
    $("#pausa").hidden = true; // são só uns segundos
    dizer("Agora só ouves", "Toco eu, para saberes como soa. Vê as cordas a acender.");
    const meu = ++pedido;
    banda = { parar: pronto };
    await Micro.preparar();
    if (meu !== pedido) return;
    const ordem = s.ordem || [1, 3, 2, 1];
    const notas = ordem.length > 8 ? [...new Set(ordem)].flatMap(c => [c, c]) : ordem, n = notas.length < 3 ? Array(4).fill(notas[0]) : notas, t = Micro.agora() + 0.2;
    const relogios = n.map((c, i) => { Micro.nota(tom(c).freq, t + i, 1.6, 0.9); return setTimeout(() => { vibrar(tom(c).n); marcar(c, "alvo"); }, 200 + i * 1000); });
    relogios.push(setTimeout(() => { banda = null; marcar(0); pronto(); }, 400 + n.length * 1000));
    banda = { parar: depois(() => { relogios.forEach(clearTimeout); marcar(0); }) };
  }
  const depois = f => () => { f(); pronto(); };
  const tocar = async (s, modo, aoFim) => {
    const p = tocarPauta(s, s.bpm * devagar, modo, aoFim);
    banda.parar = pronto;
    if (await p) banda.parar = depois(banda.parar);
  };

  /* A batida sem guitarra: quatro para ouvir, o resto para contar e bater na perna */
  async function contar(s) {
    const meu = ++pedido;
    botao("Parar"); $("#palco").scrollIntoView();
    dizer("Primeiro só ouves", "Quatro batidas. Depois contas comigo e bates com a mão na perna.");
    banda = { parar: pronto };
    await Micro.preparar();
    if (meu !== pedido) return;
    const tempo = 60 / s.bpm;
    let t0, visto, quieto, parada = null; // parada: a batida em que se fez pausa
    const lancar = de => {
      const agora = Micro.agora() + 0.4;
      t0 = agora - de * tempo; visto = de - 1; quieto = false; parada = null;
      for (let i = de; i < s.contar + 4; i++) Micro.tique(t0 + i * tempo, i % 4 === 0);
      if (de < 4) dizer("Primeiro só ouves", "Quatro batidas. Depois contas comigo e bates com a mão na perna.");
      else dizer("Conta em voz alta e bate na perna", "Um número em cada batida. Depois do 4 volta ao 1.");
    };
    lancar(0);
    const relogio = setInterval(() => {
      if (parada !== null) return;
      const b = Math.floor((Micro.agoraOuvido() - t0) / tempo);
      if (b <= visto) return;
      visto = b;
      if (b >= s.contar + 4) { clearInterval(relogio); banda = null; sinal(); return passar("Já tens a batida no corpo."); }
      if (b === 4) dizer("Conta em voz alta e bate na perna", "Um número em cada batida. Depois do 4 volta ao 1.");
      // com os números escondidos só se mostram os quatro de entrada, e o sinal fica quieto para não marcar o tempo
      if (b < 4 || dados.numeros) { sinal(b < 4 ? "espera" : "toca", b < 4 ? "ouve" : "", 0, b % 4 + 1); quieto = false; }
      else if (!quieto) { sinal("toca", "conta tu"); quieto = true; }
    }, 25);
    banda = {
      parar: () => { clearInterval(relogio); sinal(); pronto(); },
      pausar: () => { parada = Math.max(0, visto - visto % 4); Micro.calar(); },
      continuar: () => lancar(parada),
    };
  }

  async function comecar() {
    if (escuta || banda) return pararEscuta();
    pararDescanso(); sinal();
    if (dados.voz) Voz.acordar();
    const s = SERIES[serie];
    ajudar();
    if (s.contar) return contar(s);
    if (s.melodia && !$("#fones").checked) {
      fecharVideos(); botao("Parar"); $("#palco").scrollIntoView();
      return tocar(s, "acompanhar", confirmar);
    }
    const usa = [...new Set(notasDe(s).map(c => c.n))], sei = conhecidas(s), esquerda = comEsquerda(s);
    let porAfinar = s.livre || Date.now() - dados.afinadoEm < MEIA_HORA ? [] : usa.map(corda);
    let dedoNoBraco = null, r = [], estranhas = 0, passo = 0, dedo = 0, alvo, anterior = null, aoTocar = null, aTocar = false;

    let seguidas = 0; // enganos seguidos na mesma nota
    let trocas = 0; // Si em vez de Sol, ou ao contrário
    const pedir = extra => {
      if (s.livre) {
        if (s.ordem?.length === 1) marcar(tom(s.ordem[0]), "alvo");
        return dizer("Toca à vontade", s.dicaLivre || "Mi, Si ou Sol, as três de baixo. Só com o indicador.");
      }
      alvo = tom(s.proxima ? s.proxima(passo, alvo?.n) : s.ordem[passo % s.ordem.length]);
      dedoNoBraco = pousado(dedoNoBraco, alvo);
      marcar(s.semDica ? 0 : alvo, "alvo", 0, 0, dedoNoBraco);
      dizer(`Toca ${s.semDica ? (alvo.n === 6 ? "Mi grave" : alvo.nome) : rotulo(alvo)}`, comDedo());
    };
    const comDedo = () => esquerda ? `Mão esquerda: ${alvo.casa ? `${dedoDe(alvo)} na casa ${alvo.casa}` : maoSolta(dedoNoBraco) || "sem carregar"}. Mão direita: ${dedo % 2 ? "médio" : "indicador"}.`
      : s.dedo === "p" ? "Com o polegar (p)."
      : s.dedo === "a" ? "Com o anelar (a)."
      : s.dedo === "pim" || s.dedo === "pima" ? `Com o ${dedoDireito(alvo)}.`
      : s.dedo ? "Com o indicador (i)."
      : `Com o ${dedo % 2 ? "médio (m)" : "indicador (i)"}.`;
    const pedirAfinacao = () => { marcar(porAfinar[0].n, "alvo"); dizer(`Afinação: toca ${rotulo(porAfinar[0])}`, "Só para ver se a corda está no sítio. Ainda não conta."); };
    const arrancar = async () => {
      porAfinar = []; ajudar();
      if (!s.pauta) return pedir();
      if (aTocar) return;
      aTocar = true;
      const minha = escuta, p = await tocarPauta(s, s.bpm * devagar, s.melodia ? "avaliar" : "aprender", q => {
        if (escuta !== minha) return;
        if (q.calado) {
          desde = q.desde; pararEscuta(); $("#ouvi").textContent = "";
          dizer("Não te estou a ouvir", "Parei porque há 12 batidas que não ouço nada. Se estavas a tocar, chega o aparelho à guitarra. Quando carregares em Começar, continuas no mesmo sítio.");
          return falar("Não te estou a ouvir.");
        }
        if (q.chegou) {
          const { cedo, tarde, fora } = q.ritmo, tortos = cedo + tarde + fora;
          const partes = [
            repetidas && `Repetiste ${repetidas === 1 ? "um bocado" : repetidas + " bocados"}.`,
            q.erradas && `${q.erradas === 1 ? "Uma nota saiu trocada" : q.erradas + " notas saíram trocadas"}.`,
            tortos && (cedo > tarde ? "Às vezes foste mais depressa do que a batida: espera por ela." : tarde > cedo ? "Às vezes chegaste tarde: prepara o dedo antes." : "Às vezes fugiste à batida."),
            !tortos && q.tortas && `${q.tortas === 1 ? "Uma nota saiu" : q.tortas + " notas saíram"} fora de tempo.`,
            q.porOuvir && `Não ouvi ${q.porOuvir === 1 ? "uma nota" : q.porOuvir + " notas"}, por isso não sei se ${q.porOuvir === 1 ? "saiu" : "saíram"} bem.`,
          ].filter(Boolean);
          const texto = partes.join(" ") || "Tudo certo à primeira.";
          if ((q.erradas || tortos) && !aquece) return escolher(texto);
          passar(texto);
          return falar("Passaste.");
        }
        const detalhe = [[q.cedo, "cedo"], [q.tarde, "tarde"], [q.corda, "noutra corda"], [q.nada, "que não ouvi"]].filter(x => x[0]).map(x => `${x[0]} ${x[1]}`).join(", ");
        const texto = `${q.certas} de ${q.total} certas${detalhe ? " (" + detalhe + ")" : ""}.`;
        if (q.passou) return passar(texto);
        escolher(texto + (q.cedo > q.tarde ? " Estás a correr: espera pela batida." : q.tarde > q.cedo ? " Estás a chegar tarde: prepara o dedo antes." : ""));
      }, s.melodia ? 0 : desde, (engano, compasso, { volta, vezes = 0 }) => {
        if (escuta !== minha) return;
        if (!engano) return atalho();
        dados.enganos = Aulas.anotar(dados.enganos, engano);
        if (volta) { desde = compasso; repetidas++; } // se parar aqui, continua neste compasso
        if (!/^(correr|tarde|fora)$/.test(engano)) falhou();
        guardar();
        if (vezes >= TENTATIVAS && devagar === 1) atalho("Tocar mais devagar", () => { devagar = 0.75; desde = compasso; pararEscuta(true); comecar(); });
      });
      if (escuta !== minha) return;
      aoTocar = p.ouvido;
    };
    const nota = (o, t) => {
      if (emPausa) return;
      const longe = c => Math.abs(Som.cents(o.freq, c.freq)), perto = sei.reduce((a, b) => longe(b) < longe(a) ? b : a);
      const ouvida = longe(perto) < 70 ? perto : undefined;
      if (porAfinar.length) {
        const c = porAfinar[0], d = Som.cents(o.freq, c.freq);
        if (Math.abs(d) <= 25) {
          vibrar(c.n); porAfinar.shift(); $("#ouvi").textContent = `${c.nome} está afinada.`;
          if (porAfinar.length) return pedirAfinacao();
          dados.afinadoEm = Date.now(); guardar(); return arrancar();
        }
        $("#ouvi").textContent = Math.abs(d) < 250 ? `A corda está ${Math.abs(d) > 60 ? "longe da nota" : "quase lá"}: ${d < 0 ? "grave demais, aperta" : "aguda demais, solta"}${Math.abs(d) > 60 ? "" : " só um bocadinho"}.` : `Ouvi ${Som.nomeDeMidi(o.midi)}. Confirma que tocaste a ${c.n}.ª corda.`;
        ajudar(`Podes <a href="#afinador">afinar ${rotulo(c)} no afinador</a> antes de tocares.`, "Começar mesmo assim", arrancar);
        $("#ajuda a").onclick = () => { porAbrir = c; };
        return;
      }
      if (s.pauta) return aoTocar?.({ t, midi: ouvida ? ouvida.midi : o.midi });
      if (s.livre) {
        r.push(true); mostrar(r);
        if (ouvida) vibrar(ouvida.n);
        $("#ouvi").textContent = !ouvida ? (esquerda ? "Ouvi-te. Vê se o dedo está perto do 2.º ferro, o do lado do corpo da guitarra." : "Ouvi-te. Não é nenhuma das cordas, talvez falte afinar.")
          : esquerda && !ouvida.casa ? `Saiu ${ouvida.nome} (corda solta). Chega o dedo ao 2.º ferro, o do lado do corpo, e carrega mais um pouco — não conta como erro.`
          : `Saiu ${rotulo(ouvida)}.`;
        sinal("certo", ouvida ? ouvida.nome : "Ouvi-te", 1500);
        if (r.length >= s.minimo) passar(esquerda ? "Já tiraste som com a mão esquerda." : "A guitarra já soa.");
        return;
      }
      // Numa aula de cordas soltas, outra nota qualquer é guitarra desafinada ou erro meu a ouvir: não conta contra ele
      if (!ouvida) {
        sinal("duvida", "Outra vez", 2500);
        const casa = esquerda ? o.midi - corda(alvo.n).midi : 0;
        if (alvo.casa && casa > 0 && casa < 6) { $("#ouvi").textContent = `Não conta, mas saiu uma nota da casa ${casa}, e o ${alvo.nome} é na casa ${alvo.casa}. Vê onde está o dedo.`; return; }
        $("#ouvi").textContent = ++estranhas < 3 ? "Não percebi bem essa. Não conta, toca outra vez."
          : "Continuo a ouvir notas que não são de nenhuma das cordas. O mais certo é a guitarra estar desafinada: passa no afinador.";
        return;
      }
      estranhas = 0;
      vibrar(ouvida.n);
      // apeteceu-lhe repetir a nota que acabou de acertar: não é um erro, só não conta
      if (ouvida !== alvo && ouvida === anterior) {
        sinal("duvida", `Agora ${alvo.nome}`, 2500);
        $("#ouvi").textContent = `Repetiste ${ouvida.nome}. Não conta como erro. Agora é ${s.semDica ? alvo.nome : rotulo(alvo)}.`;
        return;
      }
      if (ouvida !== alvo && anterior?.casa && anterior.n !== alvo.n && ouvida === corda(anterior.n)) {
        $("#ouvi").textContent = `Ouvi ${ouvida.nome}. Se foi o dedo a levantar, não faz mal. Agora é ${rotulo(alvo)}.`;
        return;
      }
      const soltas = !alvo.casa && !ouvida.casa; // o Progresso separa cordas soltas e notas da mão esquerda
      const reg = soltas ? dados.cordas[alvo.n] ||= { certas: 0, erros: {} }
        : alvo.casa ? dados.notas[alvo.n + "-" + alvo.casa] ||= { certas: 0, erros: {} }
        : { certas: 0, erros: {} };
      const certa = ouvida === alvo;
      if (!certa && soltas && [2, 3].includes(alvo.n) && [2, 3].includes(ouvida.n)) trocas++;
      r.push(certa); dedo++;
      anterior = certa ? alvo : null;
      if (certa) { reg.certas++; passo++; $("#ouvi").textContent = `Certo, saiu ${alvo.nome}.`; sinal("certo", "Certo", 1500); }
      else {
        const nome = rotulo(ouvida);
        sinal("errado", `Saiu ${ouvida.nome}`, 4000);
        reg.erros[nome] = (reg.erros[nome] || 0) + 1; falhou(); dados.enganos = Aulas.anotar(dados.enganos, Aulas.engano(alvo, ouvida));
        $("#ouvi").textContent = s.dedo === "p" && ouvida.n === alvo.n - 1
          ? `Saiu ${nome} — o polegar esbarrou na corda de baixo. Pousa primeiro o polegar na ${alvo.n}.ª e faz um gesto curto, sem mexer a mão toda.`
          : `Saiu ${nome}. ${ouvida.n !== alvo.n ? `A que pedi está ${ouvida.n < alvo.n ? "mais acima" : "mais abaixo"}.`
          : !alvo.casa ? "Tira o dedo da corda." : !ouvida.casa ? `A corda não ficou carregada: põe a ponta do dedo ${pertoDe(alvo)}.` : `O ${alvo.nome} é na casa ${alvo.casa}.`}`;
      }
      guardar(); mostrar(r);
      if (aquece ? r.length >= s.minimo : Aulas.passou(r, s.minimo)) return passar(`${r.filter(Boolean).length} certas em ${r.length} toques.`);
      if (trocas >= 3) ajudar("Andas a trocar o Si com o Sol, e é muito comum. Há uma sala para as distinguires de ouvido.", "Ir para a sala Si e Sol", () => { location.hash = "aula-si-sol"; });
      else if (!Aulas.estaACustar(r)) ajudar();
      else if (serie > 1 && !aquece) ajudar("Isto está a custar, e é normal. Volta um passo atrás por um bocado.", `Voltar a "${SERIES[serie - 1].curto}"`, () => ir(serie - 1));
      seguidas = certa ? 0 : seguidas + 1;
      if (aquece && seguidas === 2) { seguidas = 0; passo++; anterior = null; return pedir(); } // a aquecer não se fica preso numa nota
      if (certa) return pedir();
      marcar(alvo, "alvo", ouvida, 0, dedoNoBraco); dizer(`Outra vez: toca ${rotulo(alvo)}`, comDedo());
    };

    botao("A ligar");
    const ligou = await ouvir(sr => {
      let inicio = 0;
      const det = new Som.DetetorDeNotas(sr, o => { if (escuta) nota(o, inicio + o.instante); }, s.dedo === "p");
      aoTocarCorda = c => { if (banda) return; vibrar(c.n); Micro.tocar(c.freq); det.limpar(); };
      // o detetor conta amostras; aqui passa-se isso para o relógio do áudio
      return (x, fim) => { inicio = fim - (det.total + x.length) / sr; det.receber(x, Voz.falava(fim, dados.atraso)); };
    }, () => { somarTreino(); atalho(); aoTocarCorda = null; marcar(0); pronto(); verRecomecar(); });
    if (!ligou || !escuta) return;
    desdeQuando = Date.now();
    if (!dados.dias.includes(hoje())) { dados.dias.push(hoje()); guardar(); }
    botao("Parar"); verRecomecar(); $("#ouvi").textContent = "Estou a ouvir.";
    if (porAfinar.length) pedirAfinacao(); else arrancar();
  }
  desenhar();
  if (aquece?.arranque === "ja") comecar();
  if (aquece?.arranque === "conta") {
    const { i, n, tipo, extra } = aquece, [nome, porque] = PASSOS_AQUECER[tipo];
    seguir(10, `${i + 1} de ${n}: ${nome.toLowerCase()}`, `${extra} A seguir: ${SERIES[serie].titulo}. ${porque}`, () => passoDoAquecer(i - 1, "ja"));
  }
}

/* Chegou por um link com o progresso de outro browser */
function trazer(d) {
  const passadas = x => Object.values(x.feito).reduce((a, n) => a + n, 0), tenho = passadas(dados);
  if (!d) dizer("Este link não está completo", "Volta ao outro browser, abre Progresso e copia o link outra vez.");
  else dizer("Trazer o teu progresso?", `O link traz ${passadas(d)} séries passadas.${tenho ? ` Neste browser tens ${tenho}, e ficam substituídas.` : ""}`);
  vista.innerHTML = `<section class="pilha"><div class="linha">${d ? `<button class="bt" id="simTrazer">Trazer o progresso</button>` : ""}<a class="bt leve" href="#percurso">${d ? "Não, deixar como está" : "Ir para o percurso"}</a></div></section>`;
  if (d) $("#simTrazer").onclick = () => {
    try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch { return dizer("Não consegui guardar", "Este browser não me deixa guardar dados. Vê se estás numa janela privada."); }
    history.replaceState(null, "", "#percurso"); location.reload();
  };
}

function abrir() {
  clearTimeout(relogioDemo); pararDemosAbafar();
  pararEscuta();
  modoTocar(false);
  aoTocarCorda = null; marcar(0); verBraco(false); $("#botoesCordas").classList.remove("mudo");
  const id = ecras[location.hash.slice(1)] ? location.hash.slice(1) : "percurso";
  document.querySelectorAll("nav a").forEach(a => a.hash === "#" + (/^(aula|aquecer)/.test(id) ? "percurso" : id) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (location.hash.startsWith("#trazer=")) trazer(doLink(location.hash)); else ecras[id]();
  if (id === "afinador" && porAbrir) aoTocarCorda(porAbrir);
  porAbrir = null;
  scrollTo(0, 0);
}
addEventListener("hashchange", abrir);
abrir();
