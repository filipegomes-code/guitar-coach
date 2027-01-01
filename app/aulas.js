"use strict";
/* As aulas (séries, pautas) e as contas do ritmo. Não depende do browser. */
const Aulas = (() => {
  /* Cada corda da lista, tantas vezes seguidas quantas diz `toques`; depois a volta seguinte. */
  const grupos = (cordas, toques) => toques.flatMap(t => cordas.flatMap(c => Array(t).fill(c)));

  /* Uma nota é a corda, ou corda-casa quando a mão esquerda carrega: 3 é o Sol solto, "3-2" é a 3.ª corda na casa 2 (Lá). */
  const qual = x => { const [n, casa = 0] = String(x).split("-").map(Number); return { n, casa }; };
  /* "1 1 2:2 | 3-2:4" são notas seguidas: nota[:tempos], um tempo quando não se diz. */
  function ler(pauta) {
    let inicio = 0;
    return pauta.replace(/\|/g, " ").trim().split(/\s+/).map(x => {
      const [nota, dur = 1] = x.split(":"), e = { ...qual(nota), inicio, dur: +dur };
      inicio += e.dur;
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
  const sorteioGraves = (_, antes) => { let n; do n = 4 + (Math.random() * 3 | 0); while (n === antes && Math.random() < 0.7); return n; };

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
    { id: "inteira", curto: "Inteira", titulo: "A música inteira", texto: "Um bocadinho mais depressa. A última nota fica a soar quatro batidas.", bpm: 60, depressa: true, pauta: PARTE },
    { id: "melodia", curto: "Com a melodia", titulo: "Tu e a melodia", texto: "Tocas a mesma parte e a app toca a melodia por cima.", bpm: 60, pauta: PARTE, melodia: MELODIA, extra: true },
  ];

  /* ---------- Cordas graves e arpejos (só mão direita) ----------
     Antes da mão esquerda, liberta-se o polegar (p) nas três cordas grossas (com a mesma escada das Aulas 1 e 2:
     sem batida, bater na perna, uma por batida, mudar no 1 e notas longas) e depois junta-se às finas com o anelar (a). */
  const AULA4 = [
    { id: "som-graves", curto: "Primeiro som", titulo: "Primeiro som com o polegar", texto: "Toca as três cordas grossas à vontade, só com o polegar (p). Aqui não há certo nem errado.", livre: true, dedo: "p", minimo: 6, ordem: [6, 5, 4], dicaLivre: "Ré, Lá ou Mi grave, as três de cima. Só com o polegar (p)." },
    { id: "mi-grave", curto: "Mi grave", titulo: "Só o Mi grave", texto: "A 6.ª corda, a mais grossa de todas. Só com o polegar.", dedo: "p", minimo: 10, ordem: [6] },
    { id: "la-grave", curto: "Lá", titulo: "Só o Lá", texto: "A 5.ª corda. Só com o polegar.", dedo: "p", minimo: 10, ordem: [5] },
    { id: "re-grave", curto: "Ré", titulo: "Só o Ré", texto: "A 4.ª corda. Só com o polegar.", dedo: "p", minimo: 10, ordem: [4] },
    { id: "mi-la-graves", curto: "Mi grave e Lá", titulo: "Mi grave e Lá, lado a lado", texto: "Quatro toques em cada corda, depois dois, depois um. Sempre com o polegar.", dedo: "p", minimo: 20, ordem: grupos([6, 5], [4, 2, 2, 1, 1, 1, 1]) },
    { id: "la-re-graves", curto: "Lá e Ré", titulo: "Lá e Ré, lado a lado", texto: "O mesmo, entre a 5.ª e a 4.ª corda.", dedo: "p", minimo: 20, ordem: grupos([5, 4], [4, 2, 2, 1, 1, 1, 1]) },
    { id: "graves-ordem", curto: "As três, sem batida", titulo: "Mi grave, Lá e Ré", texto: "Quatro toques em cada corda, depois dois, depois um. Vais da 6.ª até à 4.ª e voltas.", dedo: "p", minimo: 24, ordem: grupos([6, 5, 4, 5], [4, 2, 1]) },
    { id: "graves-contar", curto: "Sem guitarra", titulo: "Primeiro sem guitarra", texto: "Pousa a guitarra. Conta em voz alta, 1, 2, 3, 4, e bate com a mão na perna em cada número, antes de juntar o polegar à batida.", bpm: 50, contar: 16 },
    { id: "graves-uma", curto: "Uma por batida", titulo: "Uma nota em cada batida", texto: "Só o Lá (5.ª corda), com o polegar, devagar. Pousa o polegar na corda antes de cada batida e faz um gesto curto.", dedo: "p", bpm: 50, pauta: "5 5 5 5 | 5 5 5 5 | 5 5 5 5 | 5 5 5 5" },
    { id: "graves-no1", curto: "Mudar no 1", titulo: "Mudar de corda no 1", texto: "Quatro batidas em cada corda grave, devagar. A corda nova entra sempre no 1.", dedo: "p", bpm: 50, pauta: "6 6 6 6 | 5 5 5 5 | 4 4 4 4 | 5 5 5 5" },
    { id: "graves-batida", curto: "Notas longas", titulo: "Notas longas nas cordas graves", texto: "Cada nota dura duas batidas. Tocas no 1 e no 3; no 2 e no 4 preparas o polegar na corda seguinte. A última dura quatro.", dedo: "p", bpm: 50, pauta: "6:2 6:2 | 5:2 5:2 | 4:2 4:2 | 5:2 5:2 | 6:2 5:2 | 4:2 5:2 | 6:2 5:2 | 6:4" },
    { id: "graves-mistura", curto: "Misturadas", titulo: "As três graves misturadas", texto: "Digo-te o nome e tu encontras a corda grossa certa com o polegar. Só a mostro se te enganares.", dedo: "p", minimo: 12, ordem: [6, 4, 5, 6], proxima: sorteioGraves, semDica: true, extra: true },
  ];
  const AULA5 = [
    { id: "arpejo-pim", curto: "Sem batida", titulo: "Polegar, indicador e médio", texto: "6.ª corda com o polegar (p), depois Sol (i), Si (m), Sol (i). Sem pressa: só os três dedos que já conheces.", dedo: "pim", minimo: 16, ordem: [6, 3, 2, 3] },
    { id: "arpejo-dois-baixos", curto: "Dois baixos", titulo: "Alternar 6.ª e 5.ª", texto: "Com a batida, devagar. O polegar muda entre 6.ª (Mi grave) e 5.ª (Lá); indicador e médio ficam sempre no Sol e no Si.", dedo: "pim", bpm: 50, pauta: "6 3 2 3 | 6 3 2 3 | 5 3 2 3 | 5 3 2 3" },
    { id: "arpejo-baixos", curto: "Três baixos", titulo: "O baixo muda, os dedos ficam", texto: "Agora entra também a 4.ª corda (Ré). Indicador e médio continuam sempre no Sol e no Si.", dedo: "pim", bpm: 50, pauta: "6 3 2 3 | 5 3 2 3 | 4 3 2 3 | 5 3 2 3 | 6 3 2 3 | 5 3 2 3 | 4 3 2 3 | 6:4" },
    { id: "arpejo-contrario", curto: "Ao contrário", titulo: "Primeiro o médio, depois o indicador", texto: "Mesma ideia, mas começas pelo Si (m) e desces para o Sol (i): p, m, i, m.", dedo: "pim", bpm: 50, pauta: "6 2 3 2 | 5 2 3 2 | 4 2 3 2 | 6:4" },
    { id: "estudo-arpejo", curto: "Estudo de arpejo", titulo: "O teu primeiro estudo de arpejo", texto: "Junta os dois desenhos, um bocadinho mais depressa. Deixa cada baixo soar enquanto as cordas finas respondem.", dedo: "pim", bpm: 60, depressa: true, pauta: "6 3 2 3 | 6 2 3 2 | 5 3 2 3 | 5 2 3 2 | 4 3 2 3 | 5 2 3 2 | 6 3 2 3 | 6:4" },
  ];

  /* ---------- Mão esquerda ----------
     Uma coisa nova de cada vez: primeiro experimentar o som, depois a nota sozinha, depois sem batida, depois a tempo, depois numa música.
     As músicas são tradicionais, menos o Hino da Alegria, que é de Beethoven, e estão simplificadas para só usarem notas já aprendidas. */
  const metade = pauta => pauta.split("|").slice(0, 4).join("|");
  const CORDEIRO = "2 3-2 3 3-2 | 2 2 2:2 | 3-2 3-2 3-2:2 | 2 2 2:2 | 2 3-2 3 3-2 | 2 2 2 2 | 3-2 3-2 2 3-2 | 3:4";
  const MUITAS = [4, 4, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1]; // 24 toques em cada nota: a mão só decora com repetição
  const AULA6 = [
    { id: "som-la", curto: "Primeiro som", titulo: "Experimentar a mão esquerda", texto: "Põe a ponta do dedo médio na 3.ª corda, casa 2, perto do 2.º ferro (o do lado do corpo da guitarra), e toca algumas vezes. Aqui não há certo nem errado: procura um som limpo, sem zumbir.", livre: true, minimo: 6, ordem: ["3-2"], dicaLivre: "Carrega na 3.ª corda, casa 2, com o dedo médio, perto do 2.º ferro, o do lado do corpo." },
    { id: "la", curto: "Lá", titulo: "Só o Lá", texto: "Agora a sério: carrega na 3.ª corda, casa 2, e tira o Lá limpo. Tem o mesmo nome da 5.ª corda, mas este é mais agudo.", minimo: 12, ordem: ["3-2"] },
    { id: "sol-la", curto: "Sol e Lá", titulo: "Pôr e tirar o dedo", texto: "Sempre na 3.ª corda. Sem dedo é Sol, com o dedo é Lá.", dedoDepois: "sai", minimo: 24, ordem: grupos([3, "3-2"], [4, 2, 2, 1, 1, 1, 1]) },
    { id: "sol-la-mais", curto: "Sol e Lá, mais vezes", titulo: "Pôr e tirar o dedo, muitas vezes", texto: "O mesmo, durante mais tempo, para a mão decorar o caminho. Acaba a trocar em todos os toques. Vai devagar e levanta pouco o dedo.", dedoDepois: "sai", minimo: 48, ordem: grupos([3, "3-2"], MUITAS) },
    { id: "si-la", curto: "Si e Lá", titulo: "Mudar de corda com o dedo", texto: "Sem batida: alternas entre o Si (2.ª solta) e o Lá (3.ª, casa 2). Dobra bem o dedo, para não tocar na corda do Si.", dedoDepois: "fica", minimo: 16, ordem: grupos([2, "3-2"], [4, 2, 1, 1]) },
    { id: "si-la-mais", curto: "Si e Lá, mais vezes", titulo: "Mudar de corda, muitas vezes", texto: "O mesmo, durante mais tempo. Se o Si sair abafado, dobra mais o dedo.", dedoDepois: "fica", minimo: 48, ordem: grupos([2, "3-2"], MUITAS) },
    { id: "la-batida", curto: "Com a batida", titulo: "Sol e Lá com a batida", texto: "Dois toques em cada nota, devagar. Muda o dedo logo a seguir ao segundo toque.", bpm: 50, pauta: "3 3 3-2 3-2 | 3 3 3-2 3-2 | 3 3 3-2 3-2 | 3-2 3-2 3:2" },
    { id: "si-la-sol", curto: "Si, Lá, Sol", titulo: "Descer do Si ao Sol", texto: "São as três notas da música que vem a seguir.", bpm: 50, pauta: "2 2 3-2 3-2 | 3:4 | 2 2 3-2 3-2 | 3:4 | 2 3-2 3:2 | 3 3-2 2:2" },
    { id: "cordeiro-1", curto: "Primeira metade", titulo: "A Maria tinha um cordeirinho, primeira metade", texto: "É a canção infantil americana \"Mary Had a Little Lamb\", só com Si, Lá e Sol.", bpm: 50, pauta: metade(CORDEIRO) },
    { id: "cordeiro", curto: "Música inteira", titulo: "A Maria tinha um cordeirinho", texto: "Agora do princípio ao fim, um bocadinho mais depressa.", bpm: 60, depressa: true, pauta: CORDEIRO },
  ];
  const ESTRELA = "3 3 2-3 2-3 | 1 1 2-3:2 | 2-1 2-1 2 2 | 3-2 3-2 3:2", MEIO = "2-3 2-3 2-1 2-1 | 2 2 3-2:2";
  /* Os três dedos: primeiro só as notas carregadas, depois entram as cordas soltas pelo meio. 64 toques. */
  const TRES = ["3-2", "2-1", "2-3", "2-1"], TRES_DEDOS = [...grupos(TRES, [4, 2, 1, 1, 1]), ...grupos([3, "3-2", 2, "2-1", "2-3", "2-1", 2, "3-2"], [1, 1, 1]), "2-3", "3-2", "2-1", 3];
  const AULA7 = [
    { id: "do", mao: true, ferro: true, curto: "Dó", titulo: "Só o Dó", texto: "2.ª corda, casa 1, com o indicador da mão esquerda.", minimo: 12, ordem: ["2-1"] },
    { id: "re", mao: true, ferro: true, curto: "Ré", titulo: "Só o Ré", texto: "2.ª corda, casa 3, com o mindinho. É o dedo mais fraco: não apertes mais por isso, chega-o ao 3.º ferro, o do lado do corpo da guitarra. Tem o mesmo nome da 4.ª corda, mas este é mais agudo.", minimo: 12, ordem: ["2-3"] },
    { id: "si-do-re", mao: true, curto: "Si, Dó, Ré", titulo: "Si, Dó e Ré, na mesma corda", texto: "Sem batida: sobes e desces na 2.ª corda.", minimo: 24, ordem: grupos([2, "2-1", "2-3", "2-1"], [4, 2, 1, 1]) },
    { id: "si-do-re-mais", mao: true, curto: "Si, Dó, Ré, mais vezes", titulo: "Si, Dó e Ré, muitas vezes", texto: "O mesmo, durante mais tempo, para a mão decorar o caminho. Acaba a trocar em todos os toques. Vai devagar e levanta pouco os dedos.", minimo: 64, ordem: grupos([2, "2-1", "2-3", "2-1"], [4, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1]) },
    { id: "si-do-re-batida", curto: "Na 2.ª, a tempo", titulo: "Si, Dó e Ré com a batida", texto: "Dois toques em cada nota, devagar, só na 2.ª corda.", bpm: 50, pauta: "2 2 2-1 2-1 | 2-3 2-3 2-1 2-1 | 2 2 2-1 2-1 | 2-3 2-3 2:2" },
    { id: "tres-dedos", mao: true, curto: "Lá, Dó, Ré", titulo: "Os três dedos da mão esquerda", texto: "Sem batida e sem pressa. Primeiro só Lá, Dó e Ré; depois entram o Sol e o Si, com as cordas soltas. Quando já souberes o caminho, tenta não olhar para a mão.", minimo: 64, ordem: TRES_DEDOS },
    { id: "cinco", curto: "Cinco notas", titulo: "Do Sol ao Ré, a subir e a descer", texto: "Sol, Lá, Si, Dó, Ré: já são cinco notas seguidas, entre a 3.ª e a 2.ª corda.", bpm: 50, pauta: "3 3-2 2 2-1 | 2-3:4 | 2-3 2-1 2 3-2 | 3:4" },
    { id: "saltos-estrela", curto: "Saltos da música", titulo: "Preparar o início da música", texto: "Treina o salto do Sol (3.ª) para o Ré (2.ª, casa 3) e para o Mi (1.ª), dois toques em cada nota.", bpm: 50, pauta: "3 3 2-3 2-3 | 1 1 2-3:2 | 3 3 2-3 2-3 | 1 1 2-3:2" },
    { id: "estrela-1", curto: "Primeira parte", titulo: "Brilha, brilha, estrelinha, primeira parte", texto: "Dois toques em cada nota. A última de cada verso é comprida.", bpm: 50, pauta: ESTRELA },
    { id: "estrela", curto: "Música inteira", titulo: "Brilha, brilha, estrelinha", texto: "A primeira parte, o meio e outra vez a primeira parte.", bpm: 60, depressa: true, pauta: [ESTRELA, MEIO, MEIO, ESTRELA].join(" | ") },
  ];
  const HINO = "1 1 1-1 1-3 | 1-3 1-1 1 2-3 | 2-1 2-1 2-3 1 | 1 2-3 2-3:2";
  const AULA8 = [
    { id: "fa", mao: true, ferro: true, curto: "Fá", titulo: "Só o Fá", texto: "1.ª corda, casa 1, com o indicador da mão esquerda.", minimo: 12, ordem: ["1-1"] },
    { id: "sol-agudo", mao: true, ferro: true, curto: "Sol agudo", titulo: "Só o Sol agudo", texto: "1.ª corda, casa 3, com o mindinho. Tem o mesmo nome da 3.ª corda, mas é mais agudo.", minimo: 12, ordem: ["1-3"] },
    { id: "mi-fa-sol", mao: true, curto: "Mi, Fá, Sol", titulo: "Mi, Fá e Sol, na mesma corda", texto: "Sem batida: sobes e desces na 1.ª corda.", minimo: 24, ordem: grupos([1, "1-1", "1-3", "1-1"], [4, 2, 1, 1]) },
    { id: "mi-fa-sol-batida", curto: "Na 1.ª, a tempo", titulo: "Mi, Fá e Sol com a batida", texto: "Dois toques em cada nota, devagar, só na 1.ª corda.", bpm: 50, pauta: "1 1 1-1 1-1 | 1-3 1-3 1-1 1-1 | 1 1 1-1 1-1 | 1-3 1-3 1:2" },
    { id: "do-a-sol", curto: "Do Dó ao Sol", titulo: "Do Dó ao Sol, a subir e a descer", texto: "Dó e Ré na 2.ª corda, Mi, Fá e Sol na 1.ª. São as cinco notas do Hino da Alegria.", bpm: 50, pauta: "2-1 2-3 1 1-1 | 1-3:4 | 1-3 1-1 1 2-3 | 2-1:4" },
    { id: "hino-1", curto: "Primeira metade", titulo: "Hino da Alegria, primeira metade", texto: "De Beethoven. As notas andam quase sempre para a do lado. O fim da frase está simplificado: tocas notas iguais, uma em cada batida, sem apressar.", bpm: 50, pauta: HINO },
    { id: "hino", curto: "Música inteira", titulo: "Hino da Alegria", texto: "A segunda metade é igual à primeira, menos o fim, que acaba no Dó. Mantém o final de cada metade com notas iguais, uma por batida.", bpm: 60, depressa: true, pauta: HINO + " | " + HINO.replace("1 2-3 2-3:2", "2-3 2-1 2-1:2") },
  ];

  /* ---------- Juntar tudo: as oito notas das Aulas 6, 7 e 8 ----------
     Até aqui havia quase sempre uma corda solta entre duas notas carregadas em cordas diferentes. Aqui a mão esquerda passa de uma para a outra.
     O "Parabéns" usa as oito notas; está em quatro tempos e com o ritmo simplificado. */
  const ESCALA = [3, "3-2", 2, "2-1", "2-3", 1, "1-1", "1-3", "1-1", 1, "2-3", "2-1", 2, "3-2"];
  const PARABENS = "3 3 3-2 3 | 2-1:2 2:2 | 3 3 3-2 3 | 2-3:2 2-1:2 | 3 3 1-3 1 | 2-1 2 3-2:2 | 1-1 1-1 1 2-1 | 2-3:2 2-1:2";
  const AULA9 = [
    { id: "oito-notas", mao: true, curto: "As oito notas", titulo: "Do Sol ao Sol agudo", texto: "Sem batida: sobes as três cordas e voltas a descer.", minimo: 43, ordem: [...grupos(ESCALA, [2, 1]), 3] },
    { id: "troca-dedos", mao: true, curto: "2.ª e 3.ª corda", titulo: "Trocar de dedo e de corda", texto: "Ré e Lá, depois Dó e Lá. Um dedo pousa quando o outro alivia.", minimo: 28, ordem: [...grupos(["2-3", "3-2"], [2, 2, 1, 1, 1]), ...grupos(["2-1", "3-2"], [2, 2, 1, 1, 1])] },
    { id: "mesmo-dedo", mao: true, curto: "1.ª e 2.ª corda", titulo: "O mesmo dedo, na corda do lado", texto: "Dó e Fá são os dois com o indicador. Ré e Sol agudo são os dois com o mindinho. O dedo muda de corda, mas fica na mesma casa.", minimo: 28, ordem: [...grupos(["2-1", "1-1"], [2, 2, 1, 1, 1]), ...grupos(["2-3", "1-3"], [2, 2, 1, 1, 1])] },
    { id: "trocas-tempo", curto: "Trocas a tempo", titulo: "As mesmas trocas com a batida", texto: "Dois toques em cada nota, devagar. Prepara o dedo seguinte durante o segundo toque.", bpm: 50, pauta: "2-3 2-3 3-2 3-2 | 2-1 2-1 3-2 3-2 | 2-1 2-1 1-1 1-1 | 2-3 2-3 1-3 1-3" },
    { id: "oito-tempo", curto: "As oito a tempo", titulo: "As oito notas com a batida", texto: "Um toque em cada nota, a subir e a descer.", bpm: 50, pauta: "3 3-2 2 2-1 | 2-3 1 1-1 1-3 | 1-3 1-1 1 2-3 | 2-1 2 3-2 3" },
    { id: "saltos-parabens", curto: "Saltos da música", titulo: "Preparar os saltos da música", texto: "Da 3.ª corda saltas para a 1.ª: do Sol para o Sol agudo, e do Lá para o Fá.", bpm: 50, pauta: "3 3 1-3 1-3 | 1 1 2-1 2-1 | 3-2 3-2 1-1 1-1 | 1 2-1 2-3 2-1" },
    { id: "parabens-1", curto: "Primeira metade", titulo: "Parabéns a você, primeira metade", texto: "Já a conheces de ouvido. Aqui vai em quatro tempos, com o ritmo simplificado.", bpm: 50, pauta: metade(PARABENS) },
    { id: "parabens", curto: "Música inteira", titulo: "Parabéns a você", texto: "Do princípio ao fim, com as oito notas.", bpm: 60, depressa: true, pauta: PARABENS },
  ];

  /* ---------- O dedo anelar (a) e o arpejo clássico p-i-m-a ----------
     O anelar partilha tendões com o médio: primeiro acorda sozinho, depois separa-se do médio, e só no fim entra com o polegar. */
  const AULA10 = [
    { id: "som-anelar", curto: "Primeiro som", titulo: "Acordar o dedo anelar", texto: "Pousa o polegar na 6.ª corda, como na Aula 1, e toca a 1.ª corda (Mi agudo) à vontade só com o anelar (a). Aqui não há certo nem errado.", livre: true, dedo: "a", minimo: 6, ordem: [1], dicaLivre: "Polegar pousado na 6.ª corda. Toca a 1.ª corda (Mi agudo) só com o anelar (a)." },
    { id: "so-anelar", curto: "Só o anelar", titulo: "Só o anelar na 1.ª corda", texto: "Sempre na 1.ª corda (Mi agudo), só com o anelar (a). Devagar, deixando o médio quieto.", dedo: "a", minimo: 12, ordem: [1] },
    { id: "m-e-a", curto: "Médio e anelar", titulo: "Separar o médio do anelar", texto: "Sem batida: médio (m) no Si (2.ª) e anelar (a) no Mi agudo (1.ª). São os dois dedos que tendem a puxar um pelo outro.", dedo: "pima", minimo: 20, ordem: grupos([2, 1], [4, 2, 2, 1, 1, 1, 1]) },
    { id: "i-m-a", curto: "Os três finos", titulo: "Indicador, médio e anelar", texto: "Polegar pousado na 6.ª: sobes pelo Sol (i), Si (m), Mi agudo (a) e voltas pelo Si (m).", dedo: "pima", minimo: 18, ordem: [3, 2, 1, 2] },
    { id: "pima-livre", curto: "Entra o polegar", titulo: "Juntar o polegar: p, i, m, a", texto: "Sem batida: 6.ª corda (p), Sol (i), Si (m), Mi agudo (a).", dedo: "pima", minimo: 16, ordem: [6, 3, 2, 1] },
    { id: "pima-tempo", curto: "Arpejo a tempo", titulo: "O arpejo clássico, a tempo", texto: "Com a batida, devagar. Sempre p, i, m, a enquanto o baixo muda entre 6.ª, 5.ª e 4.ª.", dedo: "pima", bpm: 50, pauta: "6 3 2 1 | 6 3 2 1 | 5 3 2 1 | 5 3 2 1 | 4 3 2 1 | 5 3 2 1 | 6 3 2 1 | 6:4" },
    { id: "estudo-pima", curto: "Estudo p-i-m-a", titulo: "Estudo nas seis cordas", texto: "Um bocadinho mais depressa. Agora usas os quatro dedos da mão direita nas seis cordas.", dedo: "pima", bpm: 60, depressa: true, pauta: "6 3 2 1 | 6 3 2 3 | 5 3 2 1 | 5 3 2 3 | 4 3 2 1 | 5 3 2 3 | 6 3 2 1 | 6:4" },
  ];

  const precisas = series => series.filter(s => !s.extra).length;

  /* As séries mudaram de número nas versões 2 e 3. O que já estava feito continua feito. */
  const daVersao1 = series => [0, 2, 3, 4, 8, 9][Math.min(series || 0, 5)];
  const NOVOS = { aula1: [0, 1, 2, 3, 4, 6, 7, 8, 9, 10], aula2: [0, 2, 3, 4, 4], aula3: [0, 2, 3, 4] };
  const paraVersao2 = feito => Object.fromEntries(Object.entries(NOVOS).map(([id, m]) => [id, m[Math.min(feito[id] || 0, m.length - 1)]]));
  /* Na versão 3 entraram os bordões e arpejos (Aulas 4 e 5) e a mão esquerda passou para 6, 7 e 8 com passos intermédios. */
  const MAPA3 = { aula4: [0, 2, 3, 5, 6, 7, 8], aula5: [0, 1, 2, 3, 5, 7, 8], aula6: [0, 1, 2, 3, 5, 6, 7] };
  const paraVersao3 = feito => ({
    ...feito,
    aula4: 0, aula5: 0,
    aula6: MAPA3.aula4[Math.min(feito.aula4 || 0, MAPA3.aula4.length - 1)],
    aula7: MAPA3.aula5[Math.min(feito.aula5 || 0, MAPA3.aula5.length - 1)],
    aula8: MAPA3.aula6[Math.min(feito.aula6 || 0, MAPA3.aula6.length - 1)],
  });

  /* Na versão 4, a Aula 6 ganhou as versões compridas de Sol e Lá (a 4.ª série) e de Si e Lá (a 6.ª).
     Quem ia a meio encontra-as a seguir; quem já ia mais à frente não volta atrás. */
  const MAPA4 = [0, 1, 2, 3, 5, 7, 8, 9, 10];
  const paraVersao4 = feito => ({ ...feito, aula6: MAPA4[Math.min(feito.aula6 || 0, MAPA4.length - 1)] });
  /* Versão 5: a Aula 7 ganhou o "Si, Dó, Ré, mais vezes", a seguir ao "Si, Dó, Ré". */
  const paraVersao5 = feito => ({ ...feito, aula7: (feito.aula7 || 0) > 3 ? feito.aula7 + 1 : feito.aula7 || 0 });
  /* Versão 6: e o "Lá, Dó, Ré", antes das "Cinco notas". */
  const paraVersao6 = feito => ({ ...feito, aula7: (feito.aula7 || 0) > 5 ? feito.aula7 + 1 : feito.aula7 || 0 });
  /* Versão 7: a Aula 9 passou a ser "Juntar tudo" e o anelar passou para a Aula 10. */
  const paraVersao7 = feito => ({ ...feito, aula9: 0, aula10: feito.aula9 || 0 });

  /* Aquecimento, do mais fácil para o mais difícil, só com séries já passadas:
     "acordar" (cordas soltas das primeiras aulas), "relembrar" (de uma aula anterior, a que não se toca há mais tempo)
     e no fim "custou" (a que teve mais falhas; sem falhas, "ultima", a mais recente). Com poucas séries passadas, dá menos passos. */
  const ACORDAR = ["mi", "si", "sol", "dois", "batida", "no1"];
  function aquecer(aulas, feito, falhas, tocado) {
    const nomes = Object.keys(aulas), agora = nomes.findIndex(a => feito[a] < precisas(aulas[a]));
    const l = nomes.flatMap((aula, k) => aulas[aula].slice(0, feito[aula]).map((s, serie) => ({ aula, k, serie, s, id: s.id })))
      .filter(({ s }) => !s.livre && !s.contar && !s.melodia);
    if (!l.length) return [];
    const n = x => falhas[x.id] || 0, dificil = l.reduce((a, b) => n(b) >= n(a) ? b : a);
    const antigo = c => c.filter(x => x !== dificil).reduce((a, b) => !a || (tocado[b.id] || "") < (tocado[a.id] || "") ? b : a, null);
    const facil = antigo(l.filter(x => ACORDAR.includes(x.id)));
    const deAntes = antigo(l.filter(x => !ACORDAR.includes(x.id) && (agora < 0 || x.k < agora) && !(x.s.minimo > 24)));
    return [[facil, "acordar"], [deAntes, "relembrar"], [dificil, n(dificil) ? "custou" : "ultima"]].filter(([x]) => x)
      .map(([{ aula, serie, id }, tipo]) => ({ aula, serie, id, tipo }));
  }

  /* ---------- Treino à medida ----------
     Cada engano fica numa lista curta, para os antigos irem saindo: "troca:2-3" (uma corda pela outra, seja qual for a pedida),
     "casa:2" (nota errada na corda certa), "correr", "tarde" ou "fora" (da batida). */
  const GUARDA = 60, REPETIDO = 3;
  const troca = (a, b) => a !== b && a >= 1 && a <= 6 && b >= 1 && b <= 6 ? `troca:${Math.min(a, b)}-${Math.max(a, b)}` : null;
  /* Na mesma corda, o engano é da mão esquerda: "casa:2" */
  const engano = (pedida, ouvida) => pedida.n === ouvida.n ? `casa:${pedida.n}` : troca(pedida.n, ouvida.n);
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
  const NOME = ["", "Mi", "Si", "Sol", "Ré", "Lá", "Mi grave"], quatro = c => Array(4).fill(c).join(" | ");
  const nomeCorda = (n, outro) => n === 1 && outro === 6 ? "Mi agudo" : NOME[n];
  function treino(engano) {
    const [tipo, par] = engano.split(":"), uma = (bpm, texto) => ({ id: "m-uma", curto: "Uma corda", titulo: "Uma corda, bem devagar", texto, bpm, pauta: quatro("2 2 2 2") });
    const contar = { ...AULA2[0], id: "m-contar" };
    if (tipo === "troca") {
      const [a, b] = par.split("-").map(Number), A = nomeCorda(a, b), B = nomeCorda(b, a);
      const dedo = a >= 4 ? "p" : b >= 4 ? "pima" : undefined;
      const dist = b - a === 1 ? "logo acima" : b - a === 2 ? `duas acima, com o ${NOME[a + 1]} pelo meio` : `${b - a} cordas acima`;
      const extraPolegar = dedo === "p" ? " Pousa primeiro o polegar na corda certa e faz um gesto curto, para fora, para não esbarrar na corda de baixo." : "";
      return { nome: `trocar o ${A} com o ${B}`, dica: `O ${A} é a ${a}.ª corda e o ${B} é a ${b}.ª, ${dist}. Antes de tocares, põe o dedo na corda certa.${extraPolegar}`, series: [
        { id: "m-troca", curto: "Sem batida", titulo: `${A} e ${B}, sem pressa`, texto: "Quatro toques em cada corda, depois dois, depois um. Procura a corda com o dedo antes de tocares.", dedo, minimo: 20, ordem: grupos([a, b], [4, 2, 2, 1, 1, 1, 1]) },
        { id: "m-pares", curto: "Duas a duas", titulo: `${A} e ${B}, duas a duas`, texto: "Agora com a batida, devagar. Dois toques em cada corda.", dedo, bpm: 50, pauta: quatro(`${a} ${a} ${b} ${b}`) },
        { id: "m-vez", curto: "Uma de cada", titulo: `${A} e ${B}, uma de cada`, texto: "Mudas de corda em todas as batidas. É aqui que se costuma trocar.", dedo, bpm: 50, pauta: `${a} ${b} ${a} ${b} | ${a} ${b} ${a} ${b} | ${b} ${a} ${b} ${a} | ${b} ${a} ${b} ${a}` },
      ] };
    }
    if (tipo === "casa") {
      const [a, b, A, B] = { 1: ["1-1", "1-3", "Fá", "Sol"], 2: ["2-1", "2-3", "Dó", "Ré"], 3: ["3", "3-2", "Sol", "Lá"] }[par], solta = NOME[par];
      return { nome: `falhar as notas da mão esquerda na ${par}.ª corda`, dica: `Se sair ${solta}, a corda não ficou carregada até ao fim. Carrega com a ponta do dedo, perto do ferro do lado do corpo da guitarra${par === "3" || par === 3 ? " (o 2.º)" : ` (${A}: o 1.º, ${B}: o 3.º)`}, e só depois toca.`, series: [
        { id: "m-casa", curto: "Sem batida", titulo: `${A} e ${B}, sem pressa`, texto: "Quatro toques em cada nota, depois dois, depois um. Põe o dedo primeiro e só depois toca.", minimo: 20, ordem: grupos([a, b], [4, 2, 2, 1, 1, 1, 1]) },
        { id: "m-casa-pares", curto: "Duas a duas", titulo: `${A} e ${B}, duas a duas`, texto: "Agora com a batida, devagar.", bpm: 50, pauta: quatro(`${a} ${a} ${b} ${b}`) },
        { id: "m-casa-vez", curto: "Com a corda solta", titulo: `${solta}, ${b === "3-2" ? "Lá" : `${A} e ${B}`}`, texto: "Notas compridas, para teres tempo de pôr o dedo.", bpm: 60, pauta: b === "3-2" ? quatro("3:2 3-2:2") : `${par}:2 ${a}:2 | ${b}:2 ${a}:2 | ${par}:2 ${a}:2 | ${b}:4` },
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

  /* Em que notas da pauta convém parar (abafar) a corda anterior?
     - "graves": sempre que mudas de uma corda grave para outra.
     - "arpejo": dentro do compasso deixa-se soar tudo; só se marca quando entra um baixo diferente.
     - "melodia": quando mudas de corda depois de uma corda solta, que ficaria a soar por cima da nota seguinte. */
  function abafar(lista, modo) {
    let baixo = 0;
    return lista.map((e, i) => {
      if (modo === "graves") return i > 0 && e.n !== lista[i - 1].n;
      if (modo === "arpejo") {
        if (e.n < 4) return false;
        const muda = !!baixo && e.n !== baixo;
        baixo = e.n;
        return muda;
      }
      if (modo === "melodia") return i > 0 && e.n !== lista[i - 1].n && !lista[i - 1].casa;
      return false;
    });
  }

  return { AULA1, AULA2, AULA3, AULA4, AULA5, AULA6, AULA7, AULA8, AULA9, AULA10, qual, JANELA, PRECISA, FOLGA, ler, abafar, passou, estaACustar, certasNaJanela, avaliar, aCorrer, resultado, daVersao1, paraVersao2, paraVersao3, paraVersao4, paraVersao5, paraVersao6, paraVersao7, precisas, aquecer, troca, engano, anotar, enganosAntigos, maisComum, treino };
})();
if (typeof module !== "undefined") module.exports = Aulas;
