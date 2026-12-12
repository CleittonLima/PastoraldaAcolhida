/* =====================================================================
   GERADOR DE ESCALA
   Monta as celebrações do mês e escolhe quem serve em cada uma,
   com rodízio. Não fala com o banco: recebe os dados e devolve o plano.

   Regras:
   • Missas fixas do mês (toda semana ou "1ª sexta do mês" etc.), menos as exceções.
   • Festa que COMEÇA no mês entra inteira (mesmo os dias do mês seguinte).
     Os dias de festa já gerados num mês anterior não são gerados de novo.
   • Durante a festa, as missas fixas das outras igrejas não entram
     (a não ser as marcadas como "continuam durante a festa").
   • Casal e família ocupam vaga de casal; jovem/individual ocupa vaga de jovem.
   • Pontuação: quem está há mais tempo sem servir vem primeiro; "prefiro" e "posso"
     ganham pontos; quem já serviu no mês perde muito; evita a mesma igreja seguida;
     quem vem faltando perde um pouco.
   • Ninguém duas vezes no mesmo dia. Respeita o limite por mês (só passa do
     limite se não houver mais ninguém, e avisa).
   • Quem marcou "não posso" numa festa não entra nela. Inativo não entra.
   • Alocações TRAVADAS são mantidas.
   ===================================================================== */
const Gerador = (() => {
  const DIA = 864e5;
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dataLocal = (s) => new Date(s + "T12:00:00");
  const hhmm = (t) => (t ? String(t).slice(0, 5) : null);

  // A mesma regra de repetição usada no app (toda semana / semanas do mês)
  function horarioNoDia(h, d) {
    if (d.getDay() !== h.dia_semana) return false;
    const s = h.semanas;
    if (!s || !s.length) return true;
    const semana = Math.ceil(d.getDate() / 7);
    const x = new Date(d); x.setDate(d.getDate() + 7);
    return s.includes(semana) || (s.includes(-1) && x.getMonth() !== d.getMonth());
  }

  /* ------------------------------------------------------------------
     1) CELEBRAÇÕES DO MÊS
     dados: { igrejas (com horarios), excecoes, festividades, ajustes,
              festaDiasJaGerados: Set("festaId|aaaa-mm-dd") }
     ------------------------------------------------------------------ */
  function celebracoesDoMes(ano, mes, dados) {
    const ini = new Date(ano, mes - 1, 1, 12), fim = new Date(ano, mes, 0, 12);
    const inicioISO = iso(ini), fimISO = iso(fim);
    const exc = new Set((dados.excecoes || []).map((x) => `${x.horario_id}|${x.data}`));
    const festas = dados.festividades || [];
    const jaGerados = dados.festaDiasJaGerados || new Set();
    const ajustes = dados.ajustes || [];
    const lista = [];

    // Festas ativas num dia
    const festasNoDia = (dISO) => festas.filter((f) => f.data_inicio <= dISO && dISO <= f.data_fim);

    // --- Missas fixas
    for (let d = new Date(ini); d <= fim; d = new Date(d.getTime() + DIA)) {
      const dISO = iso(d);
      const ativas = festasNoDia(dISO);
      for (const ig of dados.igrejas || []) {
        if (!ig.ativa) continue;
        // durante festa: só entra se TODAS as festas do dia mantêm essa igreja
        if (ativas.length && !ativas.every((f) => (f.igrejas_mantidas || []).includes(ig.id))) continue;
        for (const h of ig.horarios || []) {
          if (!h.ativo || !horarioNoDia(h, d) || exc.has(`${h.id}|${dISO}`)) continue;
          lista.push({
            chave: `h|${h.id}|${dISO}`, data: dISO, hora_inicio: hhmm(h.hora_inicio), hora_fim: hhmm(h.hora_fim),
            titulo: ig.nome, local: ig.endereco || null, igreja_id: ig.id, horario_id: h.id, festividade_id: null,
            vagas_casal: h.vagas_casal, vagas_jovem: h.vagas_jovem
          });
        }
      }
    }

    // --- Festas
    for (const f of festas) {
      const comecaNoMes = f.data_inicio >= inicioISO && f.data_inicio <= fimISO;
      const continuaNoMes = f.data_inicio < inicioISO && f.data_fim >= inicioISO;
      if (!comecaNoMes && !continuaNoMes) continue;
      for (let d = dataLocal(f.data_inicio); iso(d) <= f.data_fim; d = new Date(d.getTime() + DIA)) {
        const dISO = iso(d);
        if (continuaNoMes && (dISO < inicioISO || dISO > fimISO)) continue;  // só o que cai neste mês
        if (jaGerados.has(`${f.id}|${dISO}`)) continue;                         // já gerado no mês anterior
        const doDia = ajustes.filter((a) => a.festividade_id === f.id && a.data === dISO);
        const horarios = doDia.length ? doDia.map((a) => ({ ini: a.hora_inicio, fim: a.hora_fim, nota: a.nota }))
                                      : [{ ini: f.hora_inicio, fim: f.hora_fim, nota: null }];
        horarios.forEach((hr, i) => lista.push({
          chave: `f|${f.id}|${dISO}|${hhmm(hr.ini)}`, data: dISO, hora_inicio: hhmm(hr.ini), hora_fim: hhmm(hr.fim),
          titulo: f.titulo, local: hr.nota || null, igreja_id: f.igreja_id, horario_id: null, festividade_id: f.id,
          vagas_casal: f.vagas_casal, vagas_jovem: f.vagas_jovem
        }));
      }
    }
    return lista.sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio));
  }

  /* ------------------------------------------------------------------
     2) UNIDADES (quem é escalado junto)
     ------------------------------------------------------------------ */
  function montarUnidades({ membros, grupos, dependentes }) {
    const unidades = [];
    const porGrupo = {};
    for (const m of membros) if (m.grupo_id) (porGrupo[m.grupo_id] = porGrupo[m.grupo_id] || []).push(m);
    for (const g of grupos) {
      const ms = porGrupo[g.id] || [];
      if (!ms.length) continue;
      unidades.push({ chave: "g:" + g.id, grupo_id: g.id, membro_id: null, vaga: "casal", tipo: g.tipo, membros: ms });
    }
    for (const m of membros) {
      if (m.grupo_id && porGrupo[m.grupo_id]) continue;
      const temFilhos = dependentes.some((d) => d.responsavel_id === m.id);
      unidades.push({ chave: "m:" + m.id, grupo_id: null, membro_id: m.id, vaga: temFilhos ? "casal" : "jovem", tipo: temFilhos ? "familia" : "jovem", membros: [m] });
    }
    for (const u of unidades) {
      const ids = u.membros.map((m) => m.id);
      const filhos = dependentes.filter((d) => ids.includes(d.responsavel_id));
      u.ativo = u.membros.every((m) => m.ativo);
      u.nome = u.membros.map((m) => m.apelido).join(" e ") + (filhos.length ? ` (+ ${filhos.map((f) => f.apelido).join(", ")})` : "");
    }
    return unidades;
  }
  const somar = (u, data) => { const k = data.slice(0, 7); u.porMes[k] = (u.porMes[k] || 0) + 1; };
  const vezesNoMes = (u, data) => u.porMes[data.slice(0, 7)] || 0;
  const chaveDe = (a) => (a.grupo_id ? "g:" + a.grupo_id : "m:" + a.membro_id);

  /* ------------------------------------------------------------------
     3) ESCOLHER AS PESSOAS
     dados: { membros, grupos, dependentes, disp, festaInd, historico, igrejas,
              limite, travadas: { [chaveCelebracao]: [ {tipo_vaga, membro_id, grupo_id} ] },
              extras: [ {data, membro_id|grupo_id} ]  (eventos do mês já escolhidos) }
     ------------------------------------------------------------------ */
  function escalar(celebracoes, dados, { aleatorio = Math.random } = {}) {
    const unidades = montarUnidades(dados);
    const porChave = Object.fromEntries(unidades.map((u) => [u.chave, u]));
    const limite = dados.limite || 2;

    // Disponibilidade: o melhor nível entre os membros da unidade
    const nivelVal = { prefere: 2, pode: 1 };
    for (const u of unidades) {
      u.disp = {}; u.marcou = false; u.prefereIgreja = new Set();
      const ids = new Set(u.membros.map((m) => m.id));
      for (const d of dados.disp || []) {
        if (!ids.has(d.membro_id) || !d.horario_id) continue;
        u.marcou = true;
        if ((nivelVal[d.nivel] || 0) > (nivelVal[u.disp[d.horario_id]] || 0)) u.disp[d.horario_id] = d.nivel;
        if (d.nivel === "prefere") {
          const ig = (dados.igrejas || []).find((i) => (i.horarios || []).some((h) => h.id === d.horario_id));
          if (ig) u.prefereIgreja.add(ig.id);
        }
      }
      u.foraDaFesta = new Set((dados.festaInd || []).filter((x) => ids.has(x.membro_id)).map((x) => x.festividade_id));

      // Histórico: última vez que serviu e faltas seguidas
      const hist = (dados.historico || []).filter((s) => ids.has(s.membro_id)).sort((a, b) => b.data.localeCompare(a.data));
      u.ultima = hist.length ? hist[0].data : null;
      u.ultimaIgreja = hist.length ? hist[0].igreja_id : null;
      const porMembro = {};
      for (const s of hist) (porMembro[s.membro_id] = porMembro[s.membro_id] || []).push(s);
      u.faltasSeguidas = Math.max(0, ...Object.values(porMembro).map((lst) => {
        let n = 0; for (const s of lst) { if (s.presenca === true) break; if (s.presenca === false || s.naoConfirmado) n++; } return n;
      }));
      u.porMes = {}; u.dias = new Set();   // vezes por mês (aaaa-mm) e dias já escalados
      u.prioridade = u.membros.some((m) => (dados.prioridade || new Set()).has(m.id));
    }

    // Eventos do mês escolhidos à mão contam para o limite e para o "mesmo dia"
    for (const e of dados.extras || []) {
      const u = porChave[chaveDe(e)];
      if (u) { somar(u, e.data); u.dias.add(e.data); if (!u.ultima || e.data > u.ultima) u.ultima = e.data; }
    }

    const resultado = celebracoes.map((c) => ({ ...c, alocacoes: [] }));
    // Mantém as travadas
    for (const c of resultado) {
      for (const t of (dados.travadas || {})[c.chave] || []) {
        c.alocacoes.push({ tipo_vaga: t.tipo_vaga, membro_id: t.membro_id || null, grupo_id: t.grupo_id || null, travado: true });
        const u = porChave[chaveDe(t)];
        if (u) { somar(u, c.data); u.dias.add(c.data); if (!u.ultima || c.data > u.ultima) { u.ultima = c.data; u.ultimaIgreja = c.igreja_id; } }
      }
    }

    const dias = (a, b) => Math.round((dataLocal(a) - dataLocal(b)) / DIA);
    const avisos = [];
    const passaram = new Set();   // "unidade|aaaa-mm" que passaram do limite

    for (const c of resultado) {
      for (const vaga of ["casal", "jovem"]) {
        const total = vaga === "casal" ? c.vagas_casal : c.vagas_jovem;
        let falta = total - c.alocacoes.filter((a) => a.tipo_vaga === vaga).length;
        while (falta > 0) {
          const pontos = (u, relaxar) => {
            if (!u.ativo || u.vaga !== vaga || u.dias.has(c.data)) return null;
            if (c.festividade_id && u.foraDaFesta.has(c.festividade_id)) return null;
            let nivel = null;
            if (c.horario_id) {
              nivel = u.disp[c.horario_id] || null;
              if (u.marcou && !nivel) return null;                 // marcou outras e não esta: não pode
            } else if (c.festividade_id) {
              nivel = c.igreja_id && u.prefereIgreja.has(c.igreja_id) ? "prefere" : "pode";
            }
            const vezes = vezesNoMes(u, c.data);
            if (!relaxar && vezes >= limite) return null;
            let p = u.ultima ? Math.min(120, Math.max(0, dias(c.data, u.ultima))) : 150;
            if (nivel === "prefere") p += 25; else if (nivel === "pode") p += 10;
            p -= 60 * vezes;
            if (u.ultimaIgreja && u.ultimaIgreja === c.igreja_id) p -= 15;
            p -= 4 * Math.min(u.faltasSeguidas, 5);
            if (relaxar && vezes >= limite) p -= 200;
            if (u.prioridade) p += 80;                   // foi substituído(a) numa troca: entra primeiro
            return p + aleatorio() * 3;
          };
          let melhor = null, melhorP = -Infinity, passouLimite = false;
          for (const relaxar of [false, true]) {
            for (const u of unidades) {
              const p = pontos(u, relaxar);
              if (p !== null && p > melhorP) { melhor = u; melhorP = p; }
            }
            if (melhor) { passouLimite = relaxar && vezesNoMes(melhor, c.data) >= limite; break; }
          }
          if (!melhor) {
            avisos.push({ tipo: "vaga", texto: `${c.titulo} · ${c.data.split("-").reverse().slice(0, 2).join("/")} ${c.hora_inicio}: falta ${falta} ${vaga === "casal" ? "casal/família" : "jovem"}` });
            break;
          }
          if (passouLimite) passaram.add(melhor.chave + "|" + c.data.slice(0, 7));
          c.alocacoes.push({ tipo_vaga: vaga, membro_id: melhor.membro_id, grupo_id: melhor.grupo_id, travado: false });
          somar(melhor, c.data); melhor.dias.add(c.data); melhor.ultima = c.data; melhor.ultimaIgreja = c.igreja_id;
          falta--;
        }
      }
    }
    // Um aviso por pessoa que passou do limite (faltou gente disponível)
    const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
    for (const k of passaram) {
      const [ch, ym] = k.split("|"); const u = porChave[ch];
      avisos.push({ tipo: "limite", texto: `${u.nome}: ${u.porMes[ym]} vezes em ${MES[+ym.slice(5) - 1]} (limite ${limite}) — faltou gente disponível` });
    }
    const mesGerado = celebracoes.length ? celebracoes[0].data.slice(0, 7) : "";
    const semServir = unidades.filter((u) => u.ativo && !u.porMes[mesGerado]).map((u) => u.nome);
    return { celebracoes: resultado, avisos, semServir, unidades };
  }

  return { celebracoesDoMes, montarUnidades, escalar, horarioNoDia, iso };
})();
if (typeof module !== "undefined") module.exports = Gerador;
