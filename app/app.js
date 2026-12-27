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
const rotulo = c => `${c.nome} (${c.n}.ª)`;

/* ---------- Dados guardados neste browser ---------- */
const CHAVE = "guitar-coach-1";
const VAZIO = () => ({ postura: [], nomes: false, series: 0, cordas: {}, dias: [], micro: "" });
let dados = VAZIO();
try { dados = { ...dados, ...JSON.parse(localStorage.getItem(CHAVE) || "{}") }; } catch {}
const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} };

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
  $("#c" + c.n).setAttribute("d", `M-900 ${c.y} H0 Q600 ${c.y + a * 2} 1200 ${c.y} H2700`);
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
function marcar(n, classe) {
  document.querySelectorAll("#botoesCordas button").forEach(b => b.className = +b.dataset.corda === n ? classe : "");
}
const dizer = (titulo, texto = "") => { fala.innerHTML = `<h1>${titulo}</h1><p>${texto}</p>`; };

let aoTocarCorda = null; // o que fazer quando se clica numa corda; cada ecrã pode mudar
$("#botoesCordas").addEventListener("click", e => {
  const b = e.target.closest("button");
  if (!b) return;
  const c = corda(+b.dataset.corda);
  if (aoTocarCorda) return aoTocarCorda(c);
  vibrar(c.n); Micro.tocar(c.freq);
});

/* ---------- Vídeos ---------- */
const VIDEOS = {
  afinar: { id: "YwQfDX4INDY", de: 118, ate: 290, titulo: "Afinar, corda a corda", quem: "Dirceu Reis, em português do Brasil", nota: "Ele usa uma app no telemóvel. O gesto nas cravelhas é o mesmo com o afinador daqui." },
  postura: { id: "oJjrZRh0LPg", de: 275, ate: 515, titulo: "A postura clássica", quem: "Luciano Morais, em português do Brasil", nota: "Começa na parte do banquinho e explica porque é que a perna esquerda fica mais à frente." },
  apoiado: { id: "gwcfmVZetJk", de: 104, ate: 350, titulo: "Toque apoiado, indicador e médio", quem: "Violão Criativo, em português do Brasil", nota: "É o exercício desta aula: quatro toques em cada corda. Ele pousa o polegar na 3.ª corda. Aqui pousa-o na 6.ª, para deixares o Sol livre." },
  toques: { id: "vVRmE4GipMc", de: 19, ate: 75, titulo: "Com apoio e sem apoio", quem: "Peter Vogel, em inglês", nota: "Um minuto para ver a diferença. Nesta aula usas o toque com apoio, a que ele chama rest stroke." },
};
const emFicheiro = location.protocol === "file:"; // o YouTube não toca dentro de páginas abertas como ficheiro
function video(chave) {
  const v = VIDEOS[chave], fundo = `style="background-image:url(https://i.ytimg.com/vi/${v.id}/hqdefault.jpg)"`;
  const url = `https://www.youtube.com/watch?v=${v.id}&t=${v.de}s`;
  return `<figure><div class="video" data-video="${chave}">${emFicheiro
    ? `<a href="${url}" target="_blank" rel="noopener" ${fundo}><span>Ver no YouTube</span></a>`
    : `<button ${fundo} aria-label="Ver o vídeo: ${v.titulo}"><span>Ver o vídeo</span></button>`}</div>
    <figcaption><b>${v.titulo}</b>${v.nota} <a href="${url}" target="_blank" rel="noopener">${v.quem}</a>.</figcaption></figure>`;
}
document.addEventListener("click", e => {
  const caixa = e.target.closest(".video button")?.parentElement;
  if (!caixa) return;
  pararEscuta(); // senão o micro ouvia o vídeo
  const v = VIDEOS[caixa.dataset.video];
  caixa.innerHTML = `<iframe title="${v.titulo}" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
    src="https://www.youtube-nocookie.com/embed/${v.id}?start=${v.de}&end=${v.ate}&autoplay=1&rel=0&hl=pt-PT&cc_lang_pref=pt"></iframe>`;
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
  pararEscuta(); fecharVideos();
  const meu = ++pedido, caixa = $("#erroMicro");
  caixa.innerHTML = "";
  try {
    let processar = null, visto = 0;
    const sr = await Micro.ligar(x => {
      const n = Som.rms(x), barra = $("#nivel");
      if (barra) barra.style.width = Math.min(100, Math.max(0, 100 + 28 * Math.log10(n + 1e-6))) + "%";
      if (n > 0.002) visto = performance.now();
      const aviso = $("#fraco");
      if (aviso) aviso.hidden = performance.now() - visto < 6000;
      processar?.(x);
    }, dados.micro);
    if (meu !== pedido) return Micro.desligar();
    visto = performance.now();
    escuta = { aoParar };
    document.body.classList.add("a-ouvir");
    manterLuz(true);
    $("#palco").scrollIntoView();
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
    Micro.desligar(); aoParar?.();
    caixa.innerHTML = `<p class="erro" role="alert"></p>`;
    caixa.firstChild.textContent = Micro.explicarErro(e);
  }
}
function pararEscuta() {
  pedido++;
  Micro.desligar();
  document.body.classList.remove("a-ouvir");
  manterLuz(false);
  const e = escuta; escuta = null;
  e?.aoParar?.();
}
/* No telemóvel o ecrã apagava-se a meio do exercício, porque ninguém lhe toca */
let luz = null, querLuz = false;
async function manterLuz(sim) {
  querLuz = sim;
  if (!sim) { luz?.release(); luz = null; return; }
  try {
    const l = await navigator.wakeLock?.request("screen");
    if (querLuz) luz = l; else l?.release();
  } catch {} // com pouca bateria o telemóvel pode recusar; a app funciona na mesma
}
document.addEventListener("visibilitychange", () => { if (document.hidden && escuta) pararEscuta(); });
const barraMicro = `<div id="erroMicro"></div>
  <div class="linha"><span class="nota">Som do microfone</span><div class="nivel"><i id="nivel"></i></div><select id="micros" aria-label="Escolher microfone" hidden></select></div>
  <p class="nota" id="fraco" hidden>Quase não ouço nada. Aproxima a guitarra do microfone ou sobe o volume dele nas definições de som.</p>`;

/* ---------- Percurso ---------- */
const POSTURA = [
  ["Cadeira sem braços", "Senta-te na metade da frente, com as costas direitas. As coxas ficam mais ou menos na horizontal."],
  ["Pé esquerdo mais alto", "Usa um banquinho de guitarra. Se não tiveres, serve uma pilha de livros firme, com uns 15 cm."],
  ["Curva da caixa na coxa esquerda", "Põe a perna esquerda um pouco à frente. A guitarra encosta também à coxa direita e ao peito."],
  ["Braço da guitarra a subir", "A cabeça da guitarra fica mais ou menos à altura dos teus olhos."],
  ["Antebraço direito pousado na caixa", "O ombro fica solto. A mão cai sobre as cordas, perto da boca da guitarra."],
  ["Mão esquerda livre", "Se a guitarra cair quando a largas, volta ao primeiro ponto. É a caixa que se segura, não o braço."],
];
const aula0Feita = () => dados.nomes && dados.postura.length === POSTURA.length;
const aula1Feita = () => dados.series >= SERIES.length;
const ecras = {
  percurso() {
    const passo = !aula0Feita() ? "aula0" : !aula1Feita() ? "aula1" : "progresso";
    dizer("Aprende as cordas, uma de cada vez", "Toca numa corda do ecrã para a ouvires. A de cima é a mais grossa, tal como a vês quando tens a guitarra ao colo.");
    const li = (id, nome, texto, feito, estado) => `<li><h3>${nome}</h3><p>${texto} ${feito ? `<span class="feito">Feita.</span>` : estado || ""}</p>
      <a class="bt ${id === passo ? "" : "leve"}" href="#${id}">${feito ? "Rever" : "Abrir"} ${nome === "Afinador" ? "o afinador" : "a " + nome}</a></li>`;
    vista.innerHTML = `<section class="pilha"><h2>O teu percurso</h2><ol class="passos">
      ${li("aula0", "Aula 0", "Como te sentas, como seguras a guitarra e como se chamam as cordas.", aula0Feita())}
      ${li("afinador", "Afinador", "Afina sempre antes de tocar. Cordas de nylon novas desafinam muito nos primeiros dias.")}
      ${li("aula1", "Aula 1", "Tocar Mi, Si e Sol soltas, só com a mão direita.", aula1Feita(), dados.series ? `Vais na série ${dados.series + 1} de ${SERIES.length}.` : "")}
    </ol></section>`;
  },

  /* ---------- Afinador ---------- */
  afinador() {
    let fixa = null, prontas = new Set();
    const intro = () => dizer("Afinador", "Liga o microfone e toca uma corda solta de cada vez.");
    intro();
    vista.innerHTML = `<div class="duas"><section class="pilha">
      <p class="ordem" id="ordem" aria-live="polite">À espera</p>
      <div class="medidor" id="medidor"><i id="agulha"></i></div>
      <div class="escala"><span>Grave demais, aperta</span><span>Aguda demais, solta</span></div>
      <p id="detalhe">Quando a agulha ficar na zona verde, a corda está afinada.</p>
      <div class="linha"><button class="bt" id="ligar">Ligar microfone</button><button class="bt leve" id="auto" hidden>Voltar a detetar a corda sozinho</button></div>
      ${barraMicro}
      <h3>Se a corda estiver muito longe da nota</h3>
      <p>Carrega na corda, lá em cima, para dizeres qual estás a afinar e ouvires a nota certa. Roda a cravelha devagar e vai tocando. Confirma que rodas a cravelha da corda certa e, se a sentires demasiado esticada, para.</p>
    </section>${video("afinar")}</div>`;
    const botao = $("#ligar"), medidor = $("#medidor");
    aoTocarCorda = c => {
      fixa = c; $("#auto").hidden = false; marcar(c.n, "alvo"); vibrar(c.n); Micro.tocar(c.freq);
      ordem("À espera"); dizer(`A afinar ${rotulo(c)}`, "Ouve a nota e toca a mesma corda na guitarra.");
    };
    $("#auto").onclick = () => { fixa = null; $("#auto").hidden = true; marcar(0); intro(); };
    const ordem = (t, ok) => { const o = $("#ordem"); if (o.textContent !== t) o.textContent = t; o.classList.toggle("ok", !!ok); medidor.classList.toggle("ok", !!ok); };
    botao.onclick = async () => {
      if (escuta) return pararEscuta();
      botao.textContent = "A ligar";
      const ligou = await ouvir(sr => {
        const buf = new Float32Array(6144); let hist = [], certas = 0, ultima = 0, bloco = 0;
        return x => {
          buf.copyWithin(0, x.length); buf.set(x, buf.length - x.length);
          if (++bloco % 3 || Som.rms(buf) < 0.0008) { if (Som.rms(buf) < 0.0008) hist = []; return; }
          const m = Som.medirAltura(buf, sr);
          if (!m) return;
          if (hist.length && Math.abs(Som.cents(m.freq, hist.at(-1))) > 80) { hist = []; certas = 0; }
          hist.push(m.freq); if (hist.length > 5) hist.shift();
          if (hist.length < 3) return;
          const f = [...hist].sort((a, b) => a - b)[hist.length >> 1];
          const c = fixa || CORDAS.reduce((a, b) => Math.abs(Som.cents(f, b.freq)) < Math.abs(Som.cents(f, a.freq)) ? b : a);
          const d = Som.cents(f, c.freq);
          if (ultima !== c.n) { ultima = c.n; certas = 0; vibrar(c.n); if (!fixa) dizer(rotulo(c), "É a corda que estou a ouvir. Se tocaste outra, carrega no nome dela."); }
          const ok = Math.abs(d) <= 5;
          certas = ok ? certas + 1 : 0;
          if (certas > 6) prontas.add(c.n);
          marcar(c.n, prontas.has(c.n) && ok ? "certa" : "alvo");
          $("#agulha").style.left = 50 + Math.max(-49, Math.min(49, d)) + "%";
          ordem(ok ? "Afinada" : d < 0 ? (d < -15 ? "Aperta" : "Aperta só um bocadinho") : d > 15 ? "Solta" : "Solta só um bocadinho", ok);
          const t = [6, 5, 4, 3, 2, 1].filter(n => prontas.has(n)).map(n => rotulo(corda(n)));
          $("#detalhe").textContent = Math.abs(d) > 250
            ? `Ouvi ${Som.nomeDeMidi(Som.midiDeFreq(f))}, que está longe de ${rotulo(c)}. Confirma que tocaste a corda certa.`
            : t.length === 6 ? "As seis cordas já passaram pela nota certa. Volta à primeira que afinaste e confirma, porque mexer numa altera as outras."
            : t.length ? "Já afinadas: " + t.join(", ") + "." : "Quando a agulha ficar na zona verde, a corda está afinada.";
        };
      }, () => { botao.textContent = "Ligar microfone"; });
      if (ligou) botao.textContent = "Desligar microfone";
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
    const META = 8, teste = $("#teste"), botoes = $("#botoesCordas");
    let seguidas, alvo;
    const resumo = () => {
      if (!$("#comecar")) return;
      $("#estado0").innerHTML = aula0Feita() ? `<span class="feito">Aula 0 feita.</span>` : dados.nomes ? "Já sabes os nomes. Falta assinalares todos os pontos da postura." : `Acerta em ${META} seguidas, sem os nomes à vista.`;
      $("#seguir").hidden = !aula0Feita();
    };
    const parado0 = () => {
      botoes.classList.remove("mudo"); aoTocarCorda = null; marcar(0);
      teste.innerHTML = `<p id="estado0"></p><div class="linha"><button class="bt" id="comecar">${dados.nomes ? "Repetir o teste" : "Fazer o teste"}</button><a class="bt" id="seguir" href="#afinador">Seguir para o afinador</a></div>`;
      $("#comecar").onclick = comecar; resumo();
    };
    const perguntar = (extra = "") => {
      let c; do c = CORDAS[Math.random() * 6 | 0]; while (c === alvo);
      alvo = c;
      const nome = c.nome === "Mi" ? (c.n === 1 ? "o Mi agudo" : "o Mi grave") : "o " + c.nome;
      dizer(`Onde está ${nome}?`, extra + ` Tens ${seguidas} de ${META} seguidas.`);
    };
    const comecar = () => {
      seguidas = 0; alvo = null; botoes.classList.add("mudo"); marcar(0);
      teste.innerHTML = `<p>Responde carregando nas cordas, lá em cima.</p><button class="bt leve" id="parar">Parar o teste</button>`;
      $("#parar").onclick = () => { ecras.aula0(); };
      aoTocarCorda = c => {
        vibrar(c.n); Micro.tocar(c.freq);
        if (c === alvo) {
          if (++seguidas === META) {
            dados.nomes = true; guardar(); parado0();
            return dizer("Já sabes os nomes das cordas", aula0Feita() ? "Aula 0 feita. A seguir, afina a guitarra." : "Falta só assinalares os pontos da postura.");
          }
          return perguntar("Certo.");
        }
        seguidas = 0;
        perguntar(`Essa era a ${c.n}.ª, ${c.nome}. A que pedi é a ${alvo.n}.ª. Vamos a outra.`);
      };
      perguntar();
      $("#palco").scrollIntoView();
    };
    parado0();
  },

  /* ---------- Aula 1 ---------- */
  aula1() {
    let serie = Math.min(dados.series, SERIES.length - 1);
    dizer("Aula 1: Mi, Si e Sol", "Três cordas soltas, só com a mão direita. Eu ouço e digo-te que nota saiu.");
    vista.innerHTML = `<div class="duas"><section class="pilha" id="exercicio"></section>
      <section class="pilha"><h2>Como se toca</h2><ol class="pilha">
        <li>Pousa o polegar (p) na 6.ª corda, sem carregar. Serve de âncora.</li>
        <li>Toca com a ponta do indicador (i), a puxar para dentro, na direção da palma.</li>
        <li>O dedo só para quando pousa na corda de cima. É o toque com apoio.</li>
        <li>No toque seguinte usa o médio (m). Depois outra vez o indicador, e assim sempre.</li>
        <li>Devagar. Deixa cada nota soar antes de tocares a seguinte.</li></ol></section></div>
      <section class="duas">${video("apoiado")}${video("toques")}</section>`;
    const caixa = $("#exercicio");
    const desenhar = () => {
      const s = SERIES[serie];
      caixa.innerHTML = `<h2>${s.titulo}</h2>
        <ol class="series">${SERIES.map((x, i) => `<li><button data-s="${i}" ${i > dados.series ? "disabled" : ""} ${i === serie ? "aria-current=true" : ""}>${x.curto}</button></li>`).join("")}</ol>
        ${aula0Feita() ? `<p>${s.texto} Passas quando acertares ${s.meta} seguidas.</p>
          <div class="contas" id="contas"></div><p id="ouvi" class="nota">Afina a guitarra antes de começar.</p>
          <div class="linha"><button class="bt" id="ligar">Começar</button><a href="#afinador">Abrir o afinador</a></div>${barraMicro}
          <p class="nota">Pelo som consigo saber a nota, mas não o dedo que usaste. Alternar i e m é contigo.</p>`
        : `<p>Primeiro acaba a Aula 0: assinala a postura e passa o teste dos nomes das cordas.</p><a class="bt" href="#aula0">Abrir a Aula 0</a>`}`;
      caixa.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { pararEscuta(); serie = +b.dataset.s; desenhar(); });
      if (aula0Feita()) { contas(0); $("#ligar").onclick = comecar; }
    };
    const contas = n => { $("#contas").innerHTML = Array.from({ length: SERIES[serie].meta }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join(""); };
    const comecar = async () => {
      if (escuta) return pararEscuta();
      const s = SERIES[serie]; let seguidas = 0, estranhas = 0, passo = 0, dedo = 0, alvo;
      const pedir = () => {
        alvo = corda(s.proxima(passo, alvo?.n));
        marcar(alvo.n, "alvo");
        dizer(`Toca ${rotulo(alvo)}`, `Com o ${dedo % 2 ? "médio (m)" : "indicador (i)"}. Tens ${seguidas} de ${s.meta} seguidas.`);
        contas(seguidas);
      };
      const nota = o => {
        const ouvida = CORDAS.find(c => Math.abs(Som.cents(o.freq, c.freq)) < 70);
        const d = Som.cents(o.freq, alvo.freq), reg = dados.cordas[alvo.n] ||= { certas: 0, erros: {} };
        // Numa aula de cordas soltas, outra nota qualquer é guitarra desafinada ou erro meu a ouvir: não conta contra ele
        if (!ouvida) {
          $("#ouvi").textContent = ++estranhas < 3 ? "Não percebi bem essa. Não conta, toca outra vez."
            : "Continuo a ouvir notas que não são de nenhuma corda solta. O mais certo é a guitarra estar desafinada: passa no afinador.";
          return;
        }
        estranhas = 0;
        vibrar(ouvida.n);
        if (ouvida === alvo) {
          reg.certas++; seguidas++; passo++; dedo++;
          $("#ouvi").textContent = Math.abs(d) > 20 ? `Certo, é ${alvo.nome}, mas a corda está um pouco desafinada. Passa no afinador quando acabares.` : `Certo, saiu ${alvo.nome}.`;
        } else {
          const nome = rotulo(ouvida);
          reg.erros[nome] = (reg.erros[nome] || 0) + 1; seguidas = 0; dedo++;
          $("#ouvi").textContent = `Saiu ${nome}. A que pedi está ${ouvida.n < alvo.n ? "mais acima" : "mais abaixo"}. A contagem volta a zero.`;
        }
        const hoje = new Date().toLocaleDateString("sv");
        if (!dados.dias.includes(hoje)) dados.dias.push(hoje);
        if (seguidas < s.meta) { guardar(); return pedir(); }
        dados.series = Math.max(dados.series, serie + 1); guardar();
        pararEscuta();
        if (serie + 1 < SERIES.length) { serie++; desenhar(); dizer("Série passada", `A seguir: ${SERIES[serie].titulo}. Descansa a mão um bocado antes de continuares.`); }
        else { desenhar(); contas(s.meta); dizer("Aula 1 feita", `Já encontras Mi, Si e Sol sem te enganares. <a href="#progresso">Vê onde falhaste mais</a>.`); }
      };
      $("#ligar").textContent = "A ligar";
      const ligou = await ouvir(sr => {
        const det = new Som.DetetorDeNotas(sr, o => { if (escuta) nota(o); });
        pedir();
        aoTocarCorda = c => { vibrar(c.n); Micro.tocar(c.freq); det.limpar(); };
        return x => det.receber(x);
      }, () => { aoTocarCorda = null; marcar(0); const b = $("#ligar"); if (b) b.textContent = "Começar"; });
      if (ligou && escuta) { $("#ligar").textContent = "Parar"; $("#ouvi").textContent = "Estou a ouvir."; }
    };
    desenhar();
  },

  /* ---------- Progresso ---------- */
  progresso() {
    const linhas = [1, 2, 3].map(n => {
      const r = dados.cordas[n] || { certas: 0, erros: {} };
      const e = Object.entries(r.erros).sort((a, b) => b[1] - a[1]), erradas = e.reduce((s, x) => s + x[1], 0);
      return { c: corda(n), certas: r.certas, erradas, total: r.certas + erradas, pior: e[0] };
    });
    const comDados = linhas.filter(l => l.total), pior = comDados.filter(l => l.erradas).sort((a, b) => b.erradas / b.total - a.erradas / a.total)[0];
    dizer(pior ? `Onde falhas mais: ${pior.c.nome}` : comDados.length ? "Ainda não falhaste nenhuma" : "Ainda não há nada para mostrar",
      pior ? `Quando te peço ${rotulo(pior.c)}, o engano mais comum é sair ${pior.pior[0]} (${pior.pior[1]} ${pior.pior[1] === 1 ? "vez" : "vezes"}).` : comDados.length ? "" : "Faz a primeira série da Aula 1 e volta cá.");
    vista.innerHTML = `<section class="pilha"><h2>Toques certos em cada corda</h2><div class="barras">${linhas.map(l => {
      const p = l.total ? Math.round(100 * l.certas / l.total) : 0;
      return `<div class="barra"><b>${rotulo(l.c)}</b><div><i style="width:${p}%"></i></div><span>${l.total ? `${l.certas} de ${l.total} (${p}%)` : "Sem toques ainda"}</span></div>`;
    }).join("")}</div>
      <p>Aula 1: ${Math.min(dados.series, SERIES.length)} de ${SERIES.length} séries passadas. ${dados.dias.length ? `Treinaste em ${dados.dias.length} ${dados.dias.length === 1 ? "dia" : "dias"}.` : ""}</p></section>
      <section class="pilha"><h2>Os teus dados</h2><p>Ficam só neste browser, neste aparelho. O som do microfone é analisado na hora e nunca é gravado.</p>
      <div class="linha" id="apagar"><button class="bt leve">Apagar o progresso</button></div></section>`;
    $("#apagar button").onclick = () => {
      $("#apagar").innerHTML = `<span>Apagas tudo e voltas ao início. Não dá para recuperar.</span><button class="bt" id="sim">Apagar o progresso</button><button class="bt leve" id="nao">Cancelar</button>`;
      $("#sim").onclick = () => { const m = dados.micro; dados = VAZIO(); dados.micro = m; guardar(); ecras.progresso(); };
      $("#nao").onclick = ecras.progresso;
    };
  },
};

const sorteio = (_, antes) => { let n; do n = 1 + (Math.random() * 3 | 0); while (n === antes && Math.random() < 0.7); return n; };
const SERIES = [
  { curto: "Mi", titulo: "Só o Mi", texto: "Toca a 1.ª corda, a mais fina.", meta: 4, proxima: () => 1 },
  { curto: "Si", titulo: "Só o Si", texto: "Toca a 2.ª corda.", meta: 4, proxima: () => 2 },
  { curto: "Sol", titulo: "Só o Sol", texto: "Toca a 3.ª corda.", meta: 4, proxima: () => 3 },
  { curto: "Por ordem", titulo: "Mi, Si, Sol, por ordem", texto: "Uma nota em cada corda, sempre pela mesma ordem.", meta: 9, proxima: p => 1 + p % 3 },
  { curto: "Misturadas", titulo: "As três misturadas", texto: "Peço uma corda ao calhas e tu encontra-la.", meta: 10, proxima: sorteio },
];

function abrir() {
  pararEscuta();
  aoTocarCorda = null; marcar(0); $("#botoesCordas").classList.remove("mudo");
  const id = ecras[location.hash.slice(1)] ? location.hash.slice(1) : "percurso";
  document.querySelectorAll("nav a").forEach(a => a.hash === "#" + id ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  ecras[id]();
  scrollTo(0, 0);
}
addEventListener("hashchange", abrir);
abrir();
