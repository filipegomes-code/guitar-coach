"use strict";
/* Sala Si e Sol: distinguir as duas de ouvido, sem guitarra. Alternar entre elas a tocar já se treina na Aula 1. Usa o palco do app.js. */
function salaSiSol() {
  const DE = 10, PRECISA = 8;
  const SI = corda(2), SOL = corda(3), outra = c => c === SI ? SOL : SI;
  const botoes = $("#botoesCordas");
  const OUVIDO = 2; // o lugar desta parte em dados.siSol; as duas primeiras, com guitarra, já não existem
  const feitas = dados.siSol ||= [];

  dizer("Sala Si e Sol", "Só de ouvido: eu toco uma das duas e tu dizes qual foi. Não precisas da guitarra.");
  vista.innerHTML = `<div class="duas"><section class="pilha" id="exercicio"></section>
    <section class="pilha"><h2>Como não as trocar</h2><ol class="pilha">
      <li><b>Conta as letras.</b> S-i tem 2 letras e é a 2.ª corda. S-o-l tem 3 letras e é a 3.ª.</li>
      <li><b>Conta a partir de baixo.</b> Com a guitarra ao colo, a de baixo é a 1.ª. Sobes uma e estás no Si. Sobes outra e estás no Sol.</li>
      <li><b>Ouve a diferença.</b> O Si é mais agudo. O Sol é mais grave e a corda é mais grossa.</li></ol>
      <p>Para treinares a mudar de uma para a outra com a guitarra, tens o exercício "Si e Sol" na <a href="#aula1">Aula 1</a>.</p>
      <div class="linha"><button class="bt leve" data-ouvir="2">Ouvir o Si</button><button class="bt leve" data-ouvir="3">Ouvir o Sol</button></div></section></div>`;
  const caixa = $("#exercicio");
  const botao = t => { const b = $("#ligar"); if (b) { b.textContent = t; b.classList.toggle("leve", t === "Parar"); b.parentNode.classList.toggle("fixos", t === "Parar"); } };
  const mostrar = r => {
    $("#contas").innerHTML = Array.from({ length: DE }, (_, i) => { const u = r.slice(-DE)[i]; return `<i class="${u === undefined ? "" : u ? "on" : "mau"}"></i>`; }).join("");
  };
  const desenhar = () => {
    caixa.innerHTML = `<h2>Distinguir de ouvido${feitas[OUVIDO] ? " ✓" : ""}</h2>
      <p>Eu toco Si ou Sol e tu dizes qual foi. Passas com ${PRECISA} certas nas últimas ${DE}.</p>
      <div class="escolha"><button class="bt" data-resposta="2" disabled>Si</button><button class="bt" data-resposta="3" disabled>Sol</button></div>
      <div class="contas" id="contas"></div><p id="ouvi" class="nota"></p>
      <div class="linha"><button class="bt" id="ligar">Começar</button><button class="bt leve" id="recomecar" hidden>Voltar ao início</button><button class="bt leve" id="outravez" hidden>Ouvir outra vez</button></div>`;
    $("#ligar").onclick = () => banda ? pararEscuta() : comecar();
    $("#recomecar").onclick = () => { pararEscuta(); comecar(); };
    mostrar([]);
  };
  const pronto = () => {
    $("#recomecar").hidden = true;
    botoes.classList.remove("mudo"); aoTocarCorda = null; marcar(0); botao("Começar"); $("#ouvi").textContent = "";
    dizer("Distinguir de ouvido", "Carrega em Começar quando quiseres.");
  };
  vista.querySelectorAll("[data-ouvir]").forEach(b => b.onclick = () => {
    if (banda) pararEscuta(); // a meio do treino era uma resposta dada
    sinal();
    const c = corda(+b.dataset.ouvir); vibrar(c.n); Micro.tocar(c.freq);
  });

  /* À sorte, mas nunca mais de três vezes seguidas a mesma */
  const sortear = () => {
    let antes = null, seguidas = 0;
    return () => {
      const c = seguidas >= 3 ? outra(antes) : Math.random() < 0.5 ? SI : SOL;
      seguidas = c === antes ? seguidas + 1 : 1;
      return antes = c;
    };
  };
  const passou = r => r.length >= DE && r.slice(-DE).filter(Boolean).length >= PRECISA;
  const passar = () => {
    feitas[OUVIDO] = true; guardar();
    pararEscuta(); desenhar(); pronto();
    dizer("Já distingues o Si do Sol", `Volta cá sempre que os começares a trocar. <a href="#percurso">Voltar ao percurso</a>.`);
    sinal("certo", "Passaste");
  };

  async function comecar() {
    pararEscuta(); fecharVideos(); mostrar([]);
    const meu = ++pedido, proxima = sortear(), r = [], respostas = [...caixa.querySelectorAll("[data-resposta]")], denovo = $("#outravez");
    let alvo, relogios = [];
    const limpar = () => { relogios.forEach(clearTimeout); relogios = []; Micro.calar(); };
    const depois = (ms, f) => relogios.push(setTimeout(f, ms));
    const deixar = sim => { respostas.forEach(b => b.disabled = !sim); denovo.hidden = !sim; aoTocarCorda = sim ? c => { if (c === SI || c === SOL) responder(c); } : () => {}; };
    banda = { parar: () => { limpar(); deixar(false); caixa.classList.remove("a-jogar"); pronto(); } };
    caixa.classList.add("a-jogar"); // só ficam as respostas, para caberem no ecrã
    botao("Parar"); $("#recomecar").hidden = false; $("#palco").scrollIntoView();
    await Micro.preparar();
    if (meu !== pedido) return;
    const som = c => { limpar(); Micro.nota(c.freq, Micro.agora() + 0.05, 1.8, 0.9); };
    /* As duas seguidas, com o nome à vista */
    const comparar = aoFim => {
      deixar(false); botoes.classList.remove("mudo"); marcar(0);
      const t = Micro.agora() + 0.1;
      [SI, SOL].forEach((c, i) => { Micro.nota(c.freq, t + i * 1.5, 1.4, 0.9); depois(100 + i * 1500, () => { vibrar(c.n); marcar(c.n, "alvo"); sinal("certo", c.nome, 1300); }); });
      depois(3300, aoFim);
    };
    const perguntar = () => {
      alvo = proxima(); marcar(0); botoes.classList.add("mudo"); deixar(true);
      dizer("Que corda é esta?", "O Si é mais agudo. O Sol é mais grave.");
      som(alvo);
    };
    const responder = c => {
      const certa = c === alvo;
      limpar(); r.push(certa); mostrar(r); deixar(false); botoes.classList.remove("mudo"); marcar(alvo.n, "alvo", certa ? 0 : c.n);
      if (certa) {
        sinal("certo", alvo.nome, 1100); $("#ouvi").textContent = `Certo, era o ${alvo.nome}.`;
        return depois(1200, passou(r) ? passar : perguntar);
      }
      sinal("errado", `Era ${alvo.nome}`, 1600); $("#ouvi").textContent = `Era o ${alvo.nome}.`;
      dizer(`Era o ${alvo.nome}`, "Ouve as duas seguidas: primeiro o Si, depois o Sol.");
      depois(1700, () => comparar(perguntar));
    };
    respostas.forEach(b => b.onclick = () => responder(corda(+b.dataset.resposta)));
    denovo.onclick = () => som(alvo);
    $("#ouvi").textContent = "";
    dizer("Ouve as duas primeiro", "Primeiro o Si, depois o Sol.");
    comparar(perguntar);
  }

  desenhar();
}

/* ---------- Sala do ×: aprender a parar (abafar) uma corda passo a passo ----------
   Mede em tempo real a vibração da própria corda (Som.energia) para o iniciante VER e SENTIR
   quando encostou bem o polegar e a corda parou de vibrar. */
function salaAbafar() {
  const PASSOS = [
    {
      id: "calar6", curto: "1. Tocar e calar (6.ª)",
      titulo: "Tocar e calar a 6.ª corda",
      texto: "Sem pressa e sem batida: tocas a 6.ª corda (Mi grave), deixas soar 1 segundo e depois encostas a polpa do polegar NA PRÓPRIA 6.ª até ela parar de vibrar.",
      alvo: [6, 6, 6, 6], modo: "calar",
    },
    {
      id: "calar54", curto: "2. Na 5.ª e na 4.ª",
      titulo: "O mesmo na 5.ª (Lá) e na 4.ª (Ré)",
      texto: "O truque é sempre igual: voltar à MESMA corda que acabaste de tocar e pousar lá a polpa do polegar até sentir o zumbido parar.",
      alvo: [5, 5, 4, 4], modo: "calar",
    },
    {
      id: "trocar", curto: "3. O × a sério",
      titulo: "Calar uma corda e tocar a seguinte",
      texto: "É exatamente o que o × pede nas aulas: 1) tocas a primeira corda, 2) pousas o polegar nela até calar, 3) só depois tocas a próxima.",
      alvo: [[6, 5], [5, 4], [5, 6], [6, 5]], modo: "trocar",
    },
  ];
  const feitas = dados.abafar ||= {};
  let passoIdx = 0;

  /* Desenho em 3 painéis: os 2 enganos mais comuns de quem tenta calar vs. a forma certa */
  const desenhoErros = `<svg class="esquema" viewBox="0 0 420 210" role="img" aria-label="Três casos ao tentar parar a 6.ª corda: encostar na 5.ª deixa a 6.ª a vibrar; raspar ao de leve ou tirar depressa também deixa vibrar; pousar a polpa do polegar na própria 6.ª cala a corda logo.">
    <rect x="4" y="4" width="412" height="202" rx="12" fill="#fff"/>
    <g transform="translate(14 14)">
      <rect width="392" height="54" rx="9" fill="#fdf2f3" stroke="#f0c8ce"/>
      <text x="12" y="19" font-size="12.5" font-weight="700" fill="#c4243b">✕ Engano 1: encostar na corda de baixo (5.ª)</text>
      <path d="M14 33Q70 28 126 33T238 33" fill="none" stroke="#c4243b" stroke-width="3.2"/>
      <line x1="14" y1="45" x2="238" y2="45" stroke="#8b7a72" stroke-width="2.5"/>
      <circle cx="150" cy="45" r="9" fill="#c4243b"/><text x="150" y="49" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">p</text>
      <text x="250" y="37" font-size="12" fill="#2b0f1c">A 6.ª continua livre</text>
      <text x="250" y="50" font-size="11.5" fill="#c4243b" font-weight="600">e vibra na mesma!</text>
    </g>
    <g transform="translate(14 78)">
      <rect width="392" height="54" rx="9" fill="#fdf2f3" stroke="#f0c8ce"/>
      <text x="12" y="19" font-size="12.5" font-weight="700" fill="#c4243b">✕ Engano 2: tocar ao de leve / tirar depressa</text>
      <path d="M14 36Q70 32 126 36T238 36" fill="none" stroke="#c4243b" stroke-width="3.2"/>
      <circle cx="150" cy="27" r="9" fill="none" stroke="#c4243b" stroke-width="2" stroke-dasharray="3 2"/><text x="150" y="31" text-anchor="middle" font-size="11" font-weight="700" fill="#c4243b">p</text>
      <text x="250" y="37" font-size="12" fill="#2b0f1c">Só raspou na corda:</text>
      <text x="250" y="50" font-size="11.5" fill="#c4243b" font-weight="600">zumbi e continua!</text>
    </g>
    <g transform="translate(14 142)">
      <rect width="392" height="54" rx="9" fill="#eef7f5" stroke="#bfe0d8"/>
      <text x="12" y="19" font-size="12.5" font-weight="700" fill="#0b6b5d">✓ Certo: polpa do polegar NA PRÓPRIA 6.ª</text>
      <line x1="14" y1="38" x2="238" y2="38" stroke="#0b6b5d" stroke-width="3.2"/>
      <circle cx="150" cy="38" r="10" fill="#0b6b5d"/><text x="150" y="42" text-anchor="middle" font-size="11" font-weight="700" fill="#fff">p</text>
      <text x="250" y="37" font-size="12" fill="#2b0f1c">Pousas e ficas 0,2 s:</text>
      <text x="250" y="50" font-size="11.5" fill="#0b6b5d" font-weight="700">cala na hora!</text>
    </g></svg>`;

  /* Linha do tempo visual: sem texto comprido — vê-se num segundo quando entra o × */
  const desenhoTempo = `<svg class="esquema" viewBox="0 0 420 112" role="img" aria-label="Linha do tempo do ×: primeiro tocas a 6.ª e deixas soar a batida toda; mesmo antes de entrar a 5.ª (onde está o ×), encostas o polegar na 6.ª para a calar; depois tocas a 5.ª limpa.">
    <rect x="4" y="4" width="412" height="104" rx="12" fill="#fff"/>
    <rect x="14" y="20" width="124" height="58" rx="10" fill="#f7eff1" stroke="#dccfd3"/>
    <text x="76" y="41" text-anchor="middle" font-size="13" font-weight="700" fill="#2b0f1c">1. Tocas a 6.ª</text>
    <text x="76" y="59" text-anchor="middle" font-size="12" fill="#6b4d59">deixas soar toda!</text>
    <path d="M142 49H156M151 44L156 49L151 54" fill="none" stroke="#2b0f1c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="160" y="14" width="106" height="70" rx="10" fill="#2b0f1c"/>
    <circle cx="177" cy="31" r="9" fill="#f2b23e"/><text x="177" y="35" text-anchor="middle" font-size="12" font-weight="700" fill="#2b0f1c">×</text>
    <text x="220" y="35" text-anchor="middle" font-size="12.5" font-weight="700" fill="#fff">Cala a 6.ª</text>
    <text x="213" y="54" text-anchor="middle" font-size="11.5" fill="#fff3d6">encosta na 6.ª</text>
    <text x="213" y="69" text-anchor="middle" font-size="11.5" fill="#fff3d6">antes da 5.ª</text>
    <path d="M270 49H284M279 44L284 49L279 54" fill="none" stroke="#2b0f1c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="288" y="20" width="118" height="58" rx="10" fill="#eef7f5" stroke="#0b6b5d" stroke-width="2"/>
    <text x="347" y="41" text-anchor="middle" font-size="13" font-weight="700" fill="#0b6b5d">2. Tocas a 5.ª</text>
    <text x="347" y="59" text-anchor="middle" font-size="12" fill="#0b6b5d">entra limpa!</text>
    <text x="210" y="100" text-anchor="middle" font-size="11.5" font-weight="600" fill="#6b4d59">O × fica à entrada da nota nova: significa "cala a que ficou atrás".</text>
  </svg>`;

  dizer("Sala do ×: parar uma corda", "O × à entrada de uma nota quer dizer: cala a corda anterior antes de tocar esta. Treina aqui com a barra de vibração ao vivo.");
  vista.innerHTML = `<div class="duas"><section class="pilha" id="exercicio"></section>
    <section class="pilha">
      <h2>O que faz o × (num olhar)</h2>
      ${desenhoTempo}
      <div class="explica"><h3>Vê e ouve a diferença</h3>
        ${demoAbafar("grave")}
      </div>
      <h2>Continua a vibrar? Vê porquê:</h2>
      ${desenhoErros}
      <ul class="pilha">
        <li><b>Mesma corda:</b> tocaste a 6.ª → voltas à 6.ª (não à 5.ª).</li>
        <li><b>Polpa do polegar:</b> encosta a parte mole até sentir parar; levanta para fora sem arrastar.</li>
        <li><b>Na Aula 5 é opcional:</b> primeiro ganha o ritmo; só depois junta o × quando muda o baixo.</li>
      </ul>
    </section></div>`;
  iniciarDemosAbafar();
  const caixa = $("#exercicio");
  const botao = t => { const b = $("#ligar"); if (b) { b.textContent = t; b.parentNode.classList.toggle("fixos", t === "Parar"); } };

  const desenhar = () => {
    const p = PASSOS[passoIdx];
    caixa.innerHTML = `<h2>${p.titulo}${feitas[p.id] ? " ✓" : ""}</h2>
      <ol class="series">${PASSOS.map((x, i) => `<li><button data-s="${i}" ${i === passoIdx ? "aria-current=true" : ""}>${x.curto}${feitas[x.id] ? " ✓" : ""}</button></li>`).join("")}</ol>
      <p>${p.texto}</p>
      <div class="vibra-box">
        <div class="vibra-topo"><b id="vibraNome">Vibração da corda</b><span id="vibraEstado">Carrega em Começar</span></div>
        <div class="vibra-barra"><i id="vibraNivel"></i></div>
      </div>
      <div class="contas" id="contas"></div>
      <p id="ouvi" class="nota"></p>
      <div class="linha"><button class="bt" id="ligar">Começar</button><a class="bt leve" href="#percurso">Voltar ao percurso</a></div>
      ${barraMicro}
      <p class="nota">A barra acima mede só a corda que acabaste de tocar. Vais vê-la cheia enquanto ela vibra — e a cair a zero no instante em que encostas bem o polegar.</p>`;
    caixa.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { pararEscuta(); passoIdx = +b.dataset.s; desenhar(); pronto(); });
    $("#ligar").onclick = comecar;
    mostrarContas([]);
  };
  const mostrarContas = r => {
    const n = PASSOS[passoIdx].alvo.length;
    if ($("#contas")) $("#contas").innerHTML = Array.from({ length: n }, (_, i) => `<i class="${r[i] ? "on" : ""}"></i>`).join("");
  };
  const meter = (pct, estado, cor = "") => {
    const b = $("#vibraNivel"), e = $("#vibraEstado");
    if (b) { b.style.width = Math.max(0, Math.min(100, pct)) + "%"; b.className = cor; }
    if (e) e.textContent = estado;
  };
  const pronto = () => {
    botao("Começar"); marcar(0); meter(0, "Pronto para começar");
    dizer(PASSOS[passoIdx].titulo, "Carrega em Começar quando tiveres a guitarra ao colo.");
    if (!demoRaf) iniciarDemosAbafar();
  };

  async function comecar() {
    if (escuta || banda) return pararEscuta();
    const p = PASSOS[passoIdx], r = [];
    let idx = 0, fase = "tocar"; // "tocar" | "soar" | "calar" | "proxima" | "pausa"
    let cordaA = null, cordaB = null, tFase = 0, refE = 0, calouDesde = 0, bloco = 0;
    const buf = new Float32Array(4096);

    const prepararPasso = () => {
      const item = p.alvo[idx];
      cordaA = corda(Array.isArray(item) ? item[0] : item);
      cordaB = Array.isArray(item) ? corda(item[1]) : null;
      fase = "tocar"; tFase = performance.now(); refE = 0; calouDesde = 0;
      const vn = $("#vibraNome"); if (vn) vn.textContent = `Vibração da ${cordaA.n}.ª corda (${cordaA.nome})`;
      marcar(cordaA, "alvo");
      meter(0, "À espera do toque...");
      if (cordaB) dizer(`Passo 1 de 3: toca ${rotulo(cordaA)}`, `Depois vais calar a ${cordaA.n}.ª e só a seguir tocar a ${cordaB.n}.ª (${cordaB.nome}).`);
      else dizer(`Toca ${rotulo(cordaA)}`, "Dá um toque normal com o polegar e deixa-a vibrar.");
    };

    const concluirRep = msg => {
      fase = "pausa";
      r.push(true); mostrarContas(r);
      sinal("certo", "Calou!", 1300);
      meter(0, "Calada!", "calou");
      $("#ouvi").textContent = msg;
      idx++;
      setTimeout(() => {
        if (!escuta) return;
        if (idx >= p.alvo.length) {
          feitas[p.id] = true; guardar();
          const prox = PASSOS[passoIdx + 1];
          pararEscuta(); desenhar();
          if (prox) {
            dizer("Passo feito!", `${msg} Queres seguir para "${prox.curto}"? <button class="bt" id="proxAbafar">Seguir para ${prox.curto}</button>`);
            $("#proxAbafar").onclick = () => { passoIdx++; desenhar(); comecar(); };
          } else {
            dizer("Já dominas o ×!", `Sentiste a corda parar e a seguinte entrou limpa. Podes voltar às aulas! <a class="bt" href="#aula5">Ir para a Aula 5</a>`);
          }
          sinal("certo", "Feito");
          return;
        }
        prepararPasso();
      }, 1500);
    };

    botao("A ligar");
    const ligou = await ouvir(sr => {
      const det = new Som.DetetorDeNotas(sr, o => {
        if (!escuta || fase === "pausa") return;
        const perto = CORDAS.reduce((a, b) => Math.abs(Som.cents(o.freq, b.freq)) < Math.abs(Som.cents(o.freq, a.freq)) ? b : a);
        const ouvida = Math.abs(Som.cents(o.freq, perto.freq)) < 75 ? perto : null;
        if (!ouvida) return;
        vibrar(ouvida.n);

        if (fase === "tocar") {
          if (ouvida !== cordaA) {
            sinal("duvida", `Era ${cordaA.n}.ª`, 1500);
            $("#ouvi").textContent = `Ouvi ${rotulo(ouvida)}. Toca a ${cordaA.n}.ª (${cordaA.nome}) para começares.`;
            return;
          }
          fase = "soar"; tFase = performance.now(); refE = 0;
          sinal("certo", "A vibrar", 700);
          $("#ouvi").textContent = `Boa, a ${cordaA.n}.ª está a soar. Espera um instante...`;
          return;
        }
        if (fase === "calar") {
          // Voltou a puxar a corda A em vez de só encostar, ou saltou já para a corda B sem calar a A!
          if (ouvida === cordaA && performance.now() - tFase > 180) {
            sinal("errado", "Puxaste!", 1600);
            $("#ouvi").textContent = `Puxaste a ${cordaA.n}.ª sem querer! Pousa a polpa do polegar em cima dela e levanta-o para fora, sem arrastar.`;
            fase = "soar"; tFase = performance.now(); refE = 0;
            return;
          }
          if (cordaB && ouvida === cordaB && refE > 0) {
            const eA = Som.energia(buf, sr, cordaA.freq);
            if (eA > refE * 0.22) {
              sinal("errado", "Ainda vibrava!", 2200);
              $("#ouvi").textContent = `Tocaste a ${cordaB.n}.ª mas a ${cordaA.n}.ª ainda estava a vibrar por baixo! Primeiro pousa o polegar na ${cordaA.n}.ª até a barra cair a zero.`;
              prepararPasso();
              return;
            }
            concluirRep(`Perfeito! Calaste a ${cordaA.n}.ª e a ${cordaB.n}.ª entrou completamente limpa.`);
            return;
          }
        }
        if (fase === "proxima") {
          if (ouvida === cordaB) {
            concluirRep(`Perfeito! A ${cordaA.n}.ª calou-se e a ${cordaB.n}.ª entrou limpa.`);
          } else {
            sinal("duvida", `Agora ${cordaB.n}.ª`, 1400);
            $("#ouvi").textContent = `Ouvi ${rotulo(ouvida)}. Agora toca a ${cordaB.n}.ª (${cordaB.nome}) limpa!`;
          }
        }
      });

      return x => {
        buf.copyWithin(0, x.length);
        buf.set(x, buf.length - x.length);
        det.receber(x);
        if (++bloco % 2 !== 0 || !cordaA || fase === "pausa") return;
        const agora = performance.now(), e = Som.energia(buf, sr, cordaA.freq);

        if (fase === "soar") {
          refE = Math.max(refE, e);
          meter(Math.min(100, (e / (refE || 0.002)) * 100), "A vibrar...", "vibra");
          if (agora - tFase >= 650) {
            // Usa o nível estável neste instante como 100%, para a barra cair claramente quando o dedo encosta
            refE = Math.max(e, refE * 0.45, 0.002);
            fase = "calar"; tFase = agora; calouDesde = 0;
            marcar(cordaA, "prepara");
            sinal("espera", "encosta!", 0, "×");
            dizer(cordaB ? `Passo 2 de 3: CALA a ${cordaA.n}.ª agora!` : `Agora CALA a ${cordaA.n}.ª!`,
              `Pousa a polpa do polegar em cima da PRÓPRIA ${cordaA.n}.ª corda (sem puxar!) e fica lá até sentir parar.`);
            $("#ouvi").textContent = `Encosta a polpa do polegar na ${cordaA.n}.ª e vê a barra cair a zero.`;
          }
          return;
        }

        if (fase === "calar") {
          const pct = Math.min(100, (e / (refE || 0.002)) * 100);
          meter(pct, pct < 18 ? "A calar..." : "Ainda a vibrar...", pct < 18 ? "calou" : "vibra");
          if (pct < 18) {
            if (!calouDesde) calouDesde = agora;
            if (agora - calouDesde >= 180) {
              if (!cordaB) {
                concluirRep(`Calou-se na hora! Sentiste a ${cordaA.n}.ª parar de tremer debaixo do polegar?`);
              } else {
                fase = "proxima"; tFase = agora;
                marcar(cordaB, "alvo");
                sinal("toca", "", 1000, `${cordaB.n}.ª!`);
                meter(0, `${cordaA.n}.ª calada! Toca a ${cordaB.n}.ª`, "calou");
                dizer(`Passo 3 de 3: agora toca ${rotulo(cordaB)}!`, `A ${cordaA.n}.ª já calou — a ${cordaB.n}.ª vai sair limpa.`);
                $("#ouvi").textContent = `Boa! A ${cordaA.n}.ª calou-se. Agora toca a ${cordaB.n}.ª (${cordaB.nome})!`;
              }
            }
          } else {
            calouDesde = 0;
            if (agora - tFase > 3000) {
              sinal("duvida", "Ainda vibra", 2000);
              $("#ouvi").textContent = `A ${cordaA.n}.ª continuou a vibrar! Confirma que encostaste NA PRÓPRIA ${cordaA.n}.ª (e não na de baixo), com a parte mole do polegar, sem medo de pousar bem.`;
              tFase = agora; // dá mais tempo sem interromper
            }
          }
        }
      };
    }, () => { marcar(0); pronto(); });
    if (!ligou || !escuta) return;
    botao("Parar");
    prepararPasso();
  }

  desenhar();
}

/* ---------- Sala do som limpo: a nota da mão esquerda saiu bem? ----------
   Uma nota de cada vez e sem pressa. A app diz como saiu e devolve o som, para a pessoa o ouvir sem estar a tocar.
   Nada obriga a repetir: fica aberta até carregar em Parar. */
function salaSomLimpo() {
  const DE = 10, PRECISA = 8;
  const feitas = dados.limpo ||= {};
  let nota = tom(aulaFeita("aula6") ? "2-3" : "3-2");
  let minha = null, melhor = null; // { x, sr, soou }
  const DIZ = {
    limpa: ["Limpa", "certo"], curta: ["Quase", "duvida"], abafada: ["Abafada", "errado"], solta: ["Corda solta", "errado"], outra: ["Outra nota", "duvida"], duvida: ["Não percebi", "duvida"],
  };
  /* Uma coisa de cada vez: a cada nota abafada seguida, experimenta-se outra */
  const TENTA = () => [
    `Estás do lado certo? O ${dedoDe(nota)} vai para ${pertoDe(nota)}${nota.casa > 1 ? `, e não do ${nota.casa - 1}.º` : ""}.`,
    `Vê se o dedo está em cima do ${ferroDe(nota)}. Se estiver, recua um bocadinho.`,
    "Carrega um bocadinho mais, com a pontinha do dedo, e não largues enquanto soa.",
  ];

  vista.innerHTML = `<div class="duas"><section class="pilha" id="exercicio"></section>
    <section class="pilha"><h2>Porque é que soa mal</h2>
      <div class="pilha" id="qualFerro"></div>
      <ol class="pilha"><li><b>Abafada, morre logo:</b> o dedo está perto do ferro errado, em cima do certo, ou falta força.</li>
      <li><b>Zumbe:</b> chega o dedo ao ferro certo antes de carregares mais.</li>
      <li><b>Sai a corda solta:</b> o dedo não chegou a carregar.</li></ol>
      ${comoMao}</section></div>`;
  const caixa = $("#exercicio");
  const solta = () => corda(nota.n);
  const pct = s => Math.min(100, s / 1.5 * 100);
  const segundos = s => s.toFixed(1).replace(".", ",") + " s";
  const mostrarContas = r => { $("#contas").innerHTML = Array.from({ length: DE }, (_, i) => { const u = r.slice(-DE)[i]; return `<i class="${u === undefined ? "" : u ? "on" : "mau"}"></i>`; }).join(""); };
  const desenhar = () => {
    $("#qualFerro").innerHTML = desenhoCasa(nota);
    caixa.innerHTML = `<h2>${nota.nome} com o ${dedoDe(nota)}${feitas[nota.n + "-" + nota.casa] ? " ✓" : ""}</h2>
      <ol class="series">${NOTAS_ESQ.map(tom).map(c => `<li><button data-nota="${c.n}-${c.casa}" ${c === nota ? "aria-current=true" : ""}>${c.nome}<small> ${c.n}.ª, casa ${c.casa}</small></button></li>`).join("")}</ol>
      <p>Toca uma vez, deixa soar e espera pela resposta. Sem batida e sem pressa.</p>
      <div class="saiu" id="saiu" aria-live="polite"></div><p id="ouvi" class="nota"></p>
      <div class="vibra-box"><div class="vibra-topo"><b>Quanto tempo soou</b><small id="legenda" hidden>o risco é a tua melhor</small><span id="soou"></span></div>
        <div class="vibra-barra"><i id="barraSoou"></i><b id="marcaMelhor" hidden></b></div></div>
      <div class="linha"><button class="bt leve" id="ouvirMinha" disabled>Ouvir esta</button><button class="bt leve" id="ouvirMelhor" disabled>Ouvir a melhor</button></div>
      <div class="contas miudas" id="contas"></div>
      <div class="linha"><button class="bt" id="ligar">Começar</button></div>${barraMicro}`;
    caixa.querySelectorAll("[data-nota]").forEach(b => b.onclick = () => { pararEscuta(); nota = tom(b.dataset.nota); minha = melhor = null; desenhar(); pronto(); });
    $("#ouvirMinha").onclick = () => tocarMinha(minha);
    $("#ouvirMelhor").onclick = () => tocarMinha(melhor);
    $("#ligar").onclick = comecar;
    mostrarContas([]);
  };
  const tocarMinha = g => { if (g) { Micro.calar(); vibrar(nota.n); Micro.repetir(g.x, g.sr); } };
  const pronto = () => {
    const b = $("#ligar"); if (!b) return;
    modoTocar(false); b.textContent = "Começar"; b.classList.remove("leve"); b.parentNode.classList.remove("fixos"); marcar(nota, "prepara");
    dizer("Sala do som limpo", `Vês se o ${nota.nome} sai bem e ouves como ele soou.`);
  };
  const pedir = () => dizer(`Toca o ${nota.nome}`, `${nota.n}.ª corda, casa ${nota.casa}, com o ${dedoDe(nota)}. Deixa soar.`);

  async function comecar() {
    if (escuta || banda) return pararEscuta();
    const r = [], limpas = []; // limpas: a aspereza das que saíram limpas
    let mas = 0;
    minha = melhor = null; mostrarContas([]);
    const ligou = await ouvir(sr => { const c = new Som.ColetorDeToques(sr, () => { sinal("espera", "a ouvir", 0, "…"); vibrar(nota.n); }, (x, ini) => {
      if (!escuta) return;
      const a = Som.avaliarNota(x, sr, ini, nota, solta()), conta = a.saiu !== "duvida" && a.saiu !== "outra";
      let titulo = DIZ[a.saiu][0], dica = "";
      if (a.saiu === "limpa") {
        const tipica = [...limpas].sort((p, q) => p - q)[limpas.length >> 1];
        const aspera = limpas.length >= 3 && a.aspero > tipica + 7;
        limpas.push(a.aspero); mas = 0;
        dica = aspera ? "Aguentou bem, mas veio mais áspera do que as outras. Carrega em Ouvir esta: se zumbe, chega o dedo ao " + ferroDe(nota) + "." : "Está boa. Repara no som e tenta fazer outra igual.";
        if (aspera) titulo = "Limpa, mas áspera";
      } else if (a.saiu === "curta") dica = "Soou, mas calou-se cedo. Mantém o dedo a carregar até ao fim.";
      else if (a.saiu === "abafada") dica = TENTA()[mas++ % 3];
      else if (a.saiu === "solta") dica = `Ouvi o ${solta().nome}: o dedo não carregou a corda. ${TENTA()[2]}`;
      else if (a.saiu === "outra") dica = `Vê se estás na ${nota.n}.ª corda, casa ${nota.casa}. Não conta.`;
      else dica = "Pode ter sido um barulho. Não conta, toca outra vez.";
      sinal(DIZ[a.saiu][1], DIZ[a.saiu][0], 1500);
      $("#saiu").textContent = titulo; $("#saiu").className = "saiu " + (a.saiu === "limpa" ? "limpa" : conta && a.saiu !== "curta" ? "mal" : "");
      $("#ouvi").textContent = dica;
      if (!conta) return;
      minha = { x, sr, soou: a.saiu === "solta" ? 0 : a.soou };
      if (a.saiu === "limpa" && (!melhor || a.soou > melhor.soou)) melhor = minha;
      $("#soou").textContent = a.saiu === "solta" ? "" : segundos(a.soou);
      $("#barraSoou").style.width = pct(minha.soou) + "%"; $("#barraSoou").className = a.saiu === "limpa" ? "calou" : "vibra";
      $("#marcaMelhor").hidden = $("#legenda").hidden = !melhor; if (melhor) $("#marcaMelhor").style.left = `calc(${pct(melhor.soou)}% - 3px)`;
      $("#ouvirMinha").disabled = false; $("#ouvirMelhor").disabled = !melhor || melhor === minha;
      r.push(a.saiu === "limpa"); mostrarContas(r);
      const chave = nota.n + "-" + nota.casa;
      if (r.length >= DE && r.slice(-DE).filter(Boolean).length >= PRECISA && !feitas[chave]) {
        feitas[chave] = true; guardar();
        dizer(`O ${nota.nome} já te sai limpo`, `${PRECISA} ou mais limpas nas últimas ${DE}. Podes continuar, ou parar e escolher outra nota.`);
      }
    }); return b => c.receber(b); }, pronto);
    if (!ligou || !escuta) return;
    const b = $("#ligar"); b.textContent = "Parar"; b.classList.add("leve"); b.parentNode.classList.add("fixos");
    modoTocar(true); marcar(nota, "alvo"); pedir(); $("#ouvi").textContent = "";
  }

  verBraco(true); desenhar(); pronto();
}
