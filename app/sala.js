"use strict";
/* Sala Si e Sol: um treino à parte, só para deixar de trocar estas duas cordas. Usa o palco e a escuta do app.js. */
function salaSiSol() {
  const DE = 10, PRECISA = 8; // conta se cada pergunta saiu certa à primeira
  const PARTES = [
    { curto: "Com ajuda", titulo: "Tocar com ajuda", texto: "Eu peço Si ou Sol e mostro-te a corda. Tu tocas na guitarra." },
    { curto: "Sem ajuda", titulo: "Tocar sem ajuda", texto: "Agora só digo o nome. A corda só aparece se te enganares." },
    { curto: "De ouvido", titulo: "Distinguir de ouvido", texto: "Aqui não precisas da guitarra. Eu toco uma das duas e tu dizes qual foi.", ouvido: true },
  ];
  const SI = corda(2), SOL = corda(3), outra = c => c === SI ? SOL : SI;
  const pista = c => c === SI ? "S-i tem 2 letras: é a 2.ª corda." : "S-o-l tem 3 letras: é a 3.ª corda.";
  const botoes = $("#botoesCordas");
  const feitas = dados.siSol ||= [];
  let parte = Math.max(0, PARTES.findIndex((_, i) => !feitas[i]));

  dizer("Sala Si e Sol", "Um treino só para estas duas cordas, para quem as troca.");
  vista.innerHTML = `<div class="duas"><section class="pilha" id="exercicio"></section>
    <section class="pilha"><h2>Como não as trocar</h2><ol class="pilha">
      <li><b>Conta as letras.</b> S-i tem 2 letras e é a 2.ª corda. S-o-l tem 3 letras e é a 3.ª.</li>
      <li><b>Conta a partir de baixo.</b> Com a guitarra ao colo, a de baixo é a 1.ª. Sobes uma e estás no Si. Sobes outra e estás no Sol.</li>
      <li><b>Ouve a diferença.</b> O Si é mais agudo. O Sol é mais grave e a corda é mais grossa.</li></ol>
      <div class="linha"><button class="bt leve" data-ouvir="2">Ouvir o Si</button><button class="bt leve" data-ouvir="3">Ouvir o Sol</button></div></section></div>`;
  const caixa = $("#exercicio");
  const botao = t => { const b = $("#ligar"); if (b) { b.textContent = t; b.parentNode.classList.toggle("fixos", t === "Parar"); } };
  const mostrar = r => {
    $("#contas").innerHTML = Array.from({ length: DE }, (_, i) => { const u = r.slice(-DE)[i]; return `<i class="${u === undefined ? "" : u ? "on" : "mau"}"></i>`; }).join("");
  };
  const desenhar = () => {
    const p = PARTES[parte];
    caixa.innerHTML = `<h2>${p.titulo}</h2>
      <ol class="series">${PARTES.map((x, i) => `<li><button data-p="${i}" ${i === parte ? "aria-current=true" : ""}>${x.curto}${feitas[i] ? " ✓" : ""}</button></li>`).join("")}</ol>
      <p>${p.texto} Passas com ${PRECISA} certas à primeira, nas últimas ${DE}.</p>
      ${p.ouvido ? `<div class="escolha"><button class="bt" data-resposta="2" disabled>Si</button><button class="bt" data-resposta="3" disabled>Sol</button></div>` : ""}
      <div class="contas" id="contas"></div><p id="ouvi" class="nota"></p>
      <div class="linha"><button class="bt ${p.ouvido ? "leve" : ""}" id="ligar">Começar</button><button class="bt leve" id="recomecar" hidden>Voltar ao início</button>${p.ouvido ? `<button class="bt leve" id="outravez" hidden>Ouvir outra vez</button>` : `<a href="#afinador">Abrir o afinador</a>`}</div>
      ${p.ouvido ? "" : barraMicro}`;
    caixa.querySelectorAll("[data-p]").forEach(b => b.onclick = () => ir(+b.dataset.p));
    $("#ligar").onclick = () => escuta || banda ? pararEscuta() : comecar();
    $("#recomecar").onclick = () => { pararEscuta(!p.ouvido); comecar(); };
    mostrar([]);
  };
  const pronto = () => {
    $("#recomecar").hidden = true;
    botoes.classList.remove("mudo"); aoTocarCorda = null; marcar(0); botao("Começar"); $("#ouvi").textContent = "";
    dizer(PARTES[parte].titulo, "Carrega em Começar quando quiseres.");
  };
  const ir = (n, emEspera) => { pararEscuta(emEspera); parte = n; desenhar(); pronto(); };
  vista.querySelectorAll("[data-ouvir]").forEach(b => b.onclick = () => {
    if (escuta || banda) pararEscuta(); // a meio do treino era uma resposta dada
    pararDescanso(); sinal();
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
    feitas[parte] = true; dados.siSol = feitas; guardar();
    const seguinte = PARTES[parte + 1];
    if (!seguinte) {
      pararEscuta(); desenhar(); pronto();
      dizer("Já distingues o Si do Sol", `Volta cá sempre que os começares a trocar. <a href="#percurso">Voltar ao percurso</a>.`);
      return sinal("certo", "Passaste");
    }
    ir(parte + 1, !seguinte.ouvido);
    if (seguinte.ouvido) { dizer("Passaste", "A seguir é de ouvido. Podes pousar a guitarra."); return sinal("certo", "Passaste"); }
    dizer("Passaste", "A seguir é o mesmo, sem te mostrar a corda. Descansa a mão."); // tem a guitarra nas mãos: segue sozinho
    fala.insertAdjacentHTML("beforeend", `<button class="bt" id="ficar">Parar aqui</button>`);
    $("#ficar").onclick = () => { pararEscuta(); pronto(); };
    descansar(8, comecar);
  };
  const comecar = () => { pararDescanso(); sinal(); mostrar([]); return PARTES[parte].ouvido ? deOuvido() : aTocar(); };

  /* ---------- Com a guitarra ---------- */
  async function aTocar() {
    const comAjuda = parte === 0, proxima = sortear(), r = [];
    let alvo, antes = null, errou = false, estranhas = 0, desde = 0;
    const pedir = () => {
      antes = alvo; alvo = proxima(); errou = false; desde = performance.now();
      marcar(comAjuda ? alvo.n : 0, "alvo");
      dizer(`Toca o ${comAjuda ? rotulo(alvo) : alvo.nome}`, comAjuda ? pista(alvo) : "");
    };
    const nota = o => {
      const ouvida = CORDAS.find(c => Math.abs(Som.cents(o.freq, c.freq)) < 70);
      // a corda de há pouco ainda a soar não é uma resposta
      if (ouvida && ouvida === antes && ouvida !== alvo && performance.now() - desde < 500) return;
      if (ouvida !== SI && ouvida !== SOL) {
        if (ouvida) vibrar(ouvida.n);
        sinal("duvida", ouvida ? `Saiu ${ouvida.nome}` : "Outra vez", 2500);
        $("#ouvi").innerHTML = ouvida ? `Saiu ${rotulo(ouvida)}. Não conta. Aqui são só o Si e o Sol.`
          : ++estranhas < 3 ? "Não percebi bem essa. Não conta, toca outra vez."
          : `Continuo a ouvir notas que não são de nenhuma corda. Se calhar é a guitarra que está desafinada: passa no <a href="#afinador">afinador</a>.`;
        return;
      }
      estranhas = 0; vibrar(ouvida.n);
      const certa = ouvida === alvo, reg = dados.cordas[alvo.n] ||= { certas: 0, erros: {} }, hoje = new Date().toLocaleDateString("sv");
      if (!dados.dias.includes(hoje)) dados.dias.push(hoje);
      if (!certa) {
        const nome = rotulo(ouvida);
        reg.erros[nome] = (reg.erros[nome] || 0) + 1; guardar();
        errou = true;
        sinal("errado", `Saiu ${ouvida.nome}`, 4000); marcar(alvo.n, "alvo", ouvida.n);
        dizer(`Outra vez: toca o ${rotulo(alvo)}`, pista(alvo));
        $("#ouvi").textContent = `Saiu ${ouvida.nome}. O ${alvo.nome} é a corda logo ${alvo === SOL ? "acima" : "abaixo"}.`;
        return;
      }
      reg.certas++; guardar(); r.push(!errou); mostrar(r);
      sinal("certo", alvo.nome, 1500); $("#ouvi").textContent = `Certo, saiu ${alvo.nome}.`;
      if (passou(r)) return passar();
      pedir();
    };
    botao("A ligar");
    const ligou = await ouvir(sr => {
      const det = new Som.DetetorDeNotas(sr, o => { if (escuta) nota(o); });
      aoTocarCorda = c => { vibrar(c.n); Micro.tocar(c.freq); det.limpar(); };
      return x => det.receber(x);
    }, pronto);
    if (!ligou || !escuta) return;
    botoes.classList.toggle("mudo", !comAjuda);
    botao("Parar"); $("#recomecar").hidden = false; $("#ouvi").textContent = "Estou a ouvir.";
    pedir();
  }

  /* ---------- De ouvido ---------- */
  async function deOuvido() {
    pararEscuta(); fecharVideos();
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
