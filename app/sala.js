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
