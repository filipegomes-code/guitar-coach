"use strict";
/* As aulas (séries, pautas) e as contas do ritmo. Não depende do browser. */
const Aulas = (() => {
  /* Cada corda da lista, tantas vezes seguidas quantas diz `toques`; depois a volta seguinte. */
  const grupos = (cordas, toques) => toques.flatMap(t => cordas.flatMap(c => Array(t).fill(c)));

  /* "1 1 2:2 | 3:4" são cordas soltas: corda[:tempos], um tempo quando não se diz. */
  function ler(pauta) {
    let inicio = 0;
    return pauta.replace(/\|/g, " ").trim().split(/\s+/).map(x => {
      const [n, dur = 1] = x.split(":").map(Number), e = { n, inicio, dur };
      inicio += dur;
      return e;
    });
  }

  /* Passa quem já tocou o mínimo e acertou 8 das últimas 10. Um engano nunca apaga o resto. */
  const JANELA = 10, PRECISA = 8;
  const certasNaJanela = r => r.slice(-JANELA).filter(Boolean).length;
  const passou = (r, minimo) => r.filter(Boolean).length >= minimo && certasNaJanela(r) >= PRECISA;
  const estaACustar = r => r.length >= JANELA && certasNaJanela(r) <= JANELA / 2;

  /* Compara os toques ouvidos com os da pauta.
     eventos: [{t, midi}], toques: [{t, midi}], em segundos no mesmo relógio.
     O atraso do som (colunas, Bluetooth, micro) muda de aparelho para aparelho, por isso mede-se:
     é o desvio que se repete em todos os toques. O que sobra é o ritmo de quem toca. */
  const FOLGA = 0.16;
  function avaliar(eventos, toques, tempo, atrasoInicial, soltas) {
    const perto = tempo * 0.45;
    const desvios = [];
    for (const q of toques) {
      let m = null;
      for (const e of eventos) if (e.midi === q.midi) { const d = q.t - e.t; if (m === null || Math.abs(d - atrasoInicial) < Math.abs(m - atrasoInicial)) m = d; }
      if (m !== null && Math.abs(m - atrasoInicial) < perto) desvios.push(m);
    }
    desvios.sort((a, b) => a - b);
    const atraso = desvios.length >= 4 ? desvios[desvios.length >> 1] : atrasoInicial;
    const usados = new Set();
    const estados = eventos.map(e => {
      let i = -1;
      toques.forEach((q, k) => {
        const d = Math.abs(q.t - atraso - e.t);
        if (!usados.has(k) && d < perto && (i < 0 || d < Math.abs(toques[i].t - atraso - e.t))) i = k;
      });
      if (i < 0) return { tipo: "nada" };
      usados.add(i);
      const q = toques[i], d = q.t - atraso - e.t;
      if (q.midi !== e.midi) return soltas.includes(q.midi) ? { tipo: "corda", midi: q.midi } : { tipo: "estranha" };
      return { tipo: Math.abs(d) <= FOLGA ? "certo" : d < 0 ? "cedo" : "tarde" };
    });
    return { estados, atraso };
  }
  /* Vai a fugir à batida? Vê os últimos toques: as cordas certas, pela ordem certa, mas mais juntas do que na pauta.
     Sem isto, quem corre ouvia "saiu Si e era Mi", quando a corda estava certa e só chegou antes do tempo. */
  function aCorrer(eventos, toques, atraso) {
    const q = toques.slice(-4);
    if (q.length < 3) return false;
    const longe = i => Math.abs(q[0].t - atraso - eventos[i].t);
    let j = -1; // onde na pauta começam estes toques: o sítio mais perto em que as cordas batem certo
    for (let i = 0; i + q.length <= eventos.length; i++) if (q.every((x, k) => x.midi === eventos[i + k].midi) && (j < 0 || longe(i) < longe(j))) j = i;
    if (j < 0) return false;
    const e = eventos.slice(j, j + q.length), razao = (a, b) => (q[b].t - q[a].t) / (e[b].t - e[a].t);
    const curtos = q.slice(1).filter((_, i) => razao(i, i + 1) < 0.9).length;
    const adiantado = e.at(-1).t - (q.at(-1).t - atraso); // tremer um pouco não é correr
    return adiantado > FOLGA && razao(0, q.length - 1) < 0.87 && curtos >= 2;
  }
  /* Uma nota que não é de nenhuma corda solta, ou que não se ouviu, não conta, nem a favor nem contra. */
  function resultado(estados) {
    const conta = t => estados.filter(e => e.tipo === t).length;
    const total = estados.length - conta("estranha") - conta("nada"), certas = conta("certo");
    return { certas, total, cedo: conta("cedo"), tarde: conta("tarde"), corda: conta("corda"), nada: conta("nada"),
      passou: total >= estados.length / 2 && certas >= total * 0.75 };
  }

  const sorteio = (_, antes) => { let n; do n = 1 + (Math.random() * 3 | 0); while (n === antes && Math.random() < 0.7); return n; };

  /* id: nome fixo da série, para guardar onde custou mais. dedo: "i" quando ainda só se usa o indicador.
     extra: não faz falta para acabar a aula. */
  const AULA1 = [
    { id: "som", curto: "Primeiro som", titulo: "Primeiro som", texto: "Toca as três cordas mais finas à vontade, só com o indicador. Aqui não há certo nem errado.", livre: true, dedo: "i", minimo: 6, ordem: [1, 2, 3] },
    { id: "mi", curto: "Mi", titulo: "Só o Mi", texto: "A 1.ª corda, a mais fina. Só com o indicador.", dedo: "i", minimo: 12, ordem: [1] },
    { id: "si", curto: "Si", titulo: "Só o Si", texto: "A 2.ª corda. Só com o indicador.", dedo: "i", minimo: 12, ordem: [2] },
    { id: "sol", curto: "Sol", titulo: "Só o Sol", texto: "A 3.ª corda. Só com o indicador.", dedo: "i", minimo: 12, ordem: [3] },
    { id: "dois", curto: "Dois dedos", titulo: "Entra o segundo dedo", texto: "Sempre no Si: um toque com o indicador, um com o médio, e assim sempre.", minimo: 16, ordem: [2] },
    { id: "mi-si", curto: "Mi e Si", titulo: "Mi e Si, lado a lado", texto: "Quatro toques em cada corda, depois dois, depois um.", minimo: 24, ordem: grupos([1, 2], [4, 2, 2, 1, 1, 1, 1]) },
    { id: "si-sol", curto: "Si e Sol", titulo: "Si e Sol, lado a lado", texto: "O mesmo, uma corda mais acima.", minimo: 24, ordem: grupos([2, 3], [4, 2, 2, 1, 1, 1, 1]) },
    { id: "calma", curto: "As três, com calma", titulo: "As três, com calma", texto: "Quatro toques em cada corda e depois dois. Vais até ao Sol e voltas pelo Si.", minimo: 24, ordem: grupos([1, 2, 3, 2], [4, 2]) },
    { id: "volta", curto: "Ida e volta", titulo: "Mi, Si, Sol, Si", texto: "Um toque em cada corda. A mão vai sempre para a corda do lado.", minimo: 16, ordem: [1, 2, 3, 2] },
    { id: "mistura", curto: "Misturadas", titulo: "As três misturadas", texto: "Digo-te o nome e tu encontras a corda. Só a mostro se te enganares.", minimo: 12, proxima: sorteio, semDica: true, extra: true },
  ];
  const AULA2 = [
    { id: "contar", curto: "Sem guitarra", titulo: "Primeiro sem guitarra", texto: "Pousa a guitarra. Conta em voz alta, 1, 2, 3, 4, e bate com a mão na perna em cada número. São 20 segundos.", bpm: 60, contar: 16 },
    { id: "batida", curto: "Uma por batida", titulo: "Uma nota em cada batida", texto: "Só o Si. Dás um toque de cada vez que ouves a batida, 16 toques seguidos.", bpm: 60, pauta: "2 2 2 2 | 2 2 2 2 | 2 2 2 2 | 2 2 2 2" },
    { id: "no1", curto: "Mudar no 1", titulo: "Mudar de corda no 1", texto: "Quatro batidas em cada corda. A corda nova entra sempre no 1.", bpm: 60, pauta: "1 1 1 1 | 2 2 2 2 | 3 3 3 3 | 2 2 2 2" },
    { id: "longas", curto: "Notas longas", titulo: "Notas de duas batidas", texto: "Cada nota dura duas batidas. Tocas no 1 e no 3. No 2 e no 4 não tocas: contas e deixas a corda soar. A última dura quatro.", bpm: 60, pauta: "1:2 1:2 | 2:2 2:2 | 3:2 3:2 | 2:2 2:2 | 1:2 2:2 | 3:2 2:2 | 1:2 2:2 | 3:4" },
  ];
  /* Peça original, feita para esta app: a parte do aluno só muda para a corda do lado. */
  const PARTE = "1 2 3 2 | 1 2 3 2 | 3 2 1 2 | 2:2 2:2 | 1 2 3 2 | 1 2 3 2 | 3 2 3 2 | 1:4";
  const MELODIA = [[76, 2], [74, 1], [71, 1], [67, 1], [69, 1], [71, 2], [74, 2], [71, 2], [71, 1], [69, 1], [67, 2],
    [76, 2], [74, 1], [71, 1], [67, 1], [69, 1], [71, 2], [74, 1], [71, 1], [69, 1], [67, 1], [76, 4]];
  const AULA3 = [
    { id: "facil", curto: "Versão fácil", titulo: "A versão fácil", texto: "Dois toques em cada corda, devagar.", bpm: 50, pauta: "1 1 2 2 | 3 3 2 2 | 1 1 2 2 | 3:2 2:2" },
    { id: "metade", curto: "Primeira metade", titulo: "A primeira metade", texto: "Agora mudas de corda em quase todas as batidas, sempre para a do lado. Continua devagar.", bpm: 50, pauta: PARTE.split("|").slice(0, 4).join("|") },
    { id: "inteira", curto: "Inteira", titulo: "A música inteira", texto: "Um bocadinho mais depressa. A última nota fica a soar quatro batidas.", bpm: 60, pauta: PARTE },
    { id: "melodia", curto: "Com a melodia", titulo: "Tu e a melodia", texto: "Tocas a mesma parte e a app toca a melodia por cima.", bpm: 60, pauta: PARTE, melodia: MELODIA, extra: true },
  ];

  const precisas = series => series.filter(s => !s.extra).length;

  /* As séries mudaram de número na versão 2. O que já estava feito continua feito. */
  const daVersao1 = series => [0, 2, 3, 4, 8, 9][Math.min(series || 0, 5)];
  const NOVOS = { aula1: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10], aula2: [0, 2, 3, 4, 4], aula3: [0, 2, 3, 4] };
  const paraVersao2 = feito => Object.fromEntries(Object.entries(NOVOS).map(([id, m]) => [id, m[Math.min(feito[id] || 0, m.length - 1)]]));

  /* Aquecimento: das séries já passadas, a que custou mais; sem falhas, a última. */
  function aquecer(aulas, feito, falhas) {
    let melhor = null;
    for (const [aula, series] of Object.entries(aulas)) series.slice(0, feito[aula]).forEach((s, serie) => {
      if (s.livre || s.contar || s.melodia) return;
      const n = falhas[s.id] || 0;
      if (!melhor || n >= melhor.n) melhor = { aula, serie, n };
    });
    return melhor;
  }

  /* ---------- Treino à medida ----------
     Cada engano fica numa lista curta, para os antigos irem saindo: "troca:2-3" (uma corda pela outra, seja qual for a pedida),
     "correr", "tarde" ou "fora" (da batida). */
  const GUARDA = 60, REPETIDO = 3;
  const troca = (a, b) => a !== b && a <= 3 && b <= 3 ? `troca:${Math.min(a, b)}-${Math.max(a, b)}` : null;
  const anotar = (lista, engano) => engano ? [...lista, engano].slice(-GUARDA) : lista;
  /* Quem já usava a app: as trocas da Aula 1 estavam contadas por corda, em nomes como "Si (2.ª)" */
  const enganosAntigos = cordas => Object.entries(cordas).flatMap(([n, r]) => Object.entries(r.erros).flatMap(([nome, vezes]) => {
    const t = troca(+n, +nome.match(/\((\d)/)?.[1]);
    return t ? Array(Math.min(vezes, 20)).fill(t) : [];
  })).slice(-GUARDA);
  /* O que mais se repete; em caso de empate, o mais recente */
  function maisComum(lista) {
    let melhor = null;
    for (const engano of new Set([...lista].reverse())) {
      const n = lista.filter(x => x === engano).length;
      if (n >= REPETIDO && (!melhor || n > melhor.n)) melhor = { engano, n };
    }
    return melhor;
  }
  const NOME = ["", "Mi", "Si", "Sol"], quatro = c => Array(4).fill(c).join(" | ");
  function treino(engano) {
    const [tipo, par] = engano.split(":"), uma = (bpm, texto) => ({ id: "m-uma", curto: "Uma corda", titulo: "Uma corda, bem devagar", texto, bpm, pauta: quatro("2 2 2 2") });
    const contar = { ...AULA2[0], id: "m-contar" };
    if (tipo === "troca") {
      const [a, b] = par.split("-").map(Number), A = NOME[a], B = NOME[b];
      return { nome: `trocar o ${A} com o ${B}`, dica: `O ${A} é a ${a}.ª corda e o ${B} é a ${b}.ª, ${b - a === 1 ? "logo acima" : "duas acima, com o Si pelo meio"}. Antes de tocares, põe a ponta do dedo na corda certa.`, series: [
        { id: "m-troca", curto: "Sem batida", titulo: `${A} e ${B}, sem pressa`, texto: "Quatro toques em cada corda, depois dois, depois um. Procura a corda com o dedo antes de tocares.", minimo: 20, ordem: grupos([a, b], [4, 2, 2, 1, 1, 1, 1]) },
        { id: "m-pares", curto: "Duas a duas", titulo: `${A} e ${B}, duas a duas`, texto: "Agora com a batida, devagar. Dois toques em cada corda.", bpm: 50, pauta: quatro(`${a} ${a} ${b} ${b}`) },
        { id: "m-vez", curto: "Uma de cada", titulo: `${A} e ${B}, uma de cada`, texto: "Mudas de corda em todas as batidas. É aqui que se costuma trocar.", bpm: 50, pauta: `${a} ${b} ${a} ${b} | ${a} ${b} ${a} ${b} | ${b} ${a} ${b} ${a} | ${b} ${a} ${b} ${a}` },
      ] };
    }
    if (tipo === "correr") return { nome: "ir mais depressa do que a batida", dica: "Quem corre costuma tocar assim que se lembra da nota. Ouve primeiro a batida e deixa-a mandar.", series: [
      contar, uma(50, "Só o Si, para não teres de pensar na corda. Espera por cada batida."),
      { id: "m-espera", curto: "Esperar", titulo: "Esperar com a corda a soar", texto: "Tocas e esperas. Conta em voz alta enquanto a corda soa.", bpm: 60, pauta: "2:2 2:2 | 2:4 | 2:2 2:2 | 2:4" },
    ] };
    if (tipo === "tarde") return { nome: "chegar depois da batida", dica: "Quem chega tarde costuma começar a procurar a corda só quando ouve a batida. Põe lá o dedo antes.", series: [
      uma(45, "Só o Si, muito devagar. Deixa o dedo já pousado na corda à espera da batida."),
      { id: "m-prepara", curto: "Preparar", titulo: "Preparar a corda seguinte", texto: "Enquanto uma corda soa, o dedo vai para a próxima.", bpm: 50, pauta: quatro("1:2 2:2") },
      { id: "m-mudar", curto: "Mudar a tempo", titulo: "Mudar de corda a tempo", texto: "Dois toques em cada corda. Prepara a mudança no segundo.", bpm: 50, pauta: "1 1 2 2 | 3 3 2 2 | 1 1 2 2 | 3 3 2 2" },
    ] };
    return { nome: "tocar fora da batida", dica: "Primeiro sente a batida no corpo, sem guitarra. Só depois se junta a corda.", series: [
      contar, uma(50, "Só o Si. Um toque de cada vez que ouves a batida."), { ...AULA2[2], id: "m-no1", bpm: 50 },
    ] };
  }

  return { AULA1, AULA2, AULA3, JANELA, PRECISA, FOLGA, ler, passou, estaACustar, certasNaJanela, avaliar, aCorrer, resultado, daVersao1, paraVersao2, precisas, aquecer, troca, anotar, enganosAntigos, maisComum, treino };
})();
if (typeof module !== "undefined") module.exports = Aulas;
