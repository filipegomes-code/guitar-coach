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
  /* Uma nota que não é de nenhuma corda solta não conta, nem a favor nem contra. */
  function resultado(estados) {
    const conta = t => estados.filter(e => e.tipo === t).length;
    const total = estados.length - conta("estranha"), certas = conta("certo");
    return { certas, total, cedo: conta("cedo"), tarde: conta("tarde"), corda: conta("corda"), nada: conta("nada"),
      passou: total >= estados.length / 2 && certas >= total * 0.75 };
  }

  const sorteio = (_, antes) => { let n; do n = 1 + (Math.random() * 3 | 0); while (n === antes && Math.random() < 0.7); return n; };

  const AULA1 = [
    { curto: "Primeiro som", titulo: "Primeiro som", texto: "Toca as três cordas mais finas à vontade, pela ordem que quiseres. Aqui não há certo nem errado.", livre: true, minimo: 6, ordem: [1, 2, 3] },
    { curto: "Mi", titulo: "Só o Mi", texto: "Toca a 1.ª corda, a mais fina.", minimo: 16, ordem: [1] },
    { curto: "Si", titulo: "Só o Si", texto: "Toca a 2.ª corda.", minimo: 16, ordem: [2] },
    { curto: "Sol", titulo: "Só o Sol", texto: "Toca a 3.ª corda.", minimo: 16, ordem: [3] },
    { curto: "Mi e Si", titulo: "Mi e Si, lado a lado", texto: "Quatro toques em cada corda, depois dois, depois um.", minimo: 24, ordem: grupos([1, 2], [4, 2, 2, 1, 1, 1, 1]) },
    { curto: "Si e Sol", titulo: "Si e Sol, lado a lado", texto: "O mesmo, uma corda mais acima.", minimo: 24, ordem: grupos([2, 3], [4, 2, 2, 1, 1, 1, 1]) },
    { curto: "As três, com calma", titulo: "As três, com calma", texto: "Quatro toques em cada corda e depois dois.", minimo: 24, ordem: grupos([1, 2, 3], [4, 2, 2]) },
    { curto: "Um toque em cada", titulo: "Mi, Si, Sol, um toque em cada", texto: "O dedo que toca cada corda muda de volta para volta. É normal parecer estranho.", minimo: 12, ordem: [1, 2, 3] },
    { curto: "Misturadas", titulo: "As três misturadas", texto: "Digo-te o nome e tu encontras a corda. Só a mostro se te enganares.", minimo: 12, proxima: sorteio, semDica: true },
  ];
  const AULA2 = [
    { curto: "Uma por batida", titulo: "Uma nota em cada batida", texto: "Só o Si. Dás um toque de cada vez que ouves a batida, 16 toques seguidos.", bpm: 60, pauta: "2 2 2 2 | 2 2 2 2 | 2 2 2 2 | 2 2 2 2" },
    { curto: "Mudar no 1", titulo: "Mudar de corda no 1", texto: "Quatro batidas em cada corda. A corda nova entra sempre no 1.", bpm: 60, pauta: "1 1 1 1 | 2 2 2 2 | 3 3 3 3 | 2 2 2 2" },
    { curto: "Notas longas", titulo: "Notas de duas batidas", texto: "Toca no 1 e no 3. No 2 e no 4 deixas a corda soar.", bpm: 60, pauta: "1:2 1:2 | 2:2 2:2 | 3:2 3:2 | 2:2 2:2 | 1:2 2:2 | 3:2 2:2 | 1:2 2:2 | 3:4" },
    { curto: "Curtas e longas", titulo: "Curtas e longas", texto: "Duas notas de uma batida e uma de duas. Conta sempre até 4.", bpm: 60, pauta: "1 1 1:2 | 2 2 2:2 | 3 3 3:2 | 2 2 2:2 | 1 2 3:2 | 3 2 1:2" },
  ];
  /* Peça original, feita para esta app: a parte do aluno só muda para a corda do lado. */
  const PARTE = "1 2 3 2 | 1 2 3 2 | 3 2 1 2 | 2:2 2:2 | 1 2 3 2 | 1 2 3 2 | 3 2 3 2 | 1:4";
  const MELODIA = [[76, 2], [74, 1], [71, 1], [67, 1], [69, 1], [71, 2], [74, 2], [71, 2], [71, 1], [69, 1], [67, 2],
    [76, 2], [74, 1], [71, 1], [67, 1], [69, 1], [71, 2], [74, 1], [71, 1], [69, 1], [67, 1], [76, 4]];
  const AULA3 = [
    { curto: "Primeira metade", titulo: "A primeira metade", texto: "Quatro compassos. A mão anda sempre para a corda do lado.", bpm: 60, pauta: PARTE.split("|").slice(0, 4).join("|") },
    { curto: "Inteira", titulo: "A música inteira", texto: "Oito compassos. A última nota fica a soar quatro batidas.", bpm: 60, pauta: PARTE },
    { curto: "Com a melodia", titulo: "Tu e a melodia", texto: "Tocas a mesma parte e a app toca a melodia por cima.", bpm: 66, pauta: PARTE, melodia: MELODIA },
  ];

  /* Quem já tinha feito séries na primeira versão não as perde. */
  const daVersao1 = series => [0, 2, 3, 4, 8, 9][Math.min(series || 0, 5)];

  return { AULA1, AULA2, AULA3, JANELA, PRECISA, FOLGA, ler, passou, estaACustar, certasNaJanela, avaliar, resultado, daVersao1 };
})();
if (typeof module !== "undefined") module.exports = Aulas;
