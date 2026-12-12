/* =====================================================================
   COORDENADOR — ESCALA, EVENTOS, FESTIVIDADES E ASSIDUIDADE
   (usa E, q, sb, registrar, avatar... definidos em coord.js)
   ===================================================================== */

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const MESES_NOME = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const ESC = { ano: null, mes: null, escala: null, cels: [], alocs: [] };   // escala aberta no editor

/* ---------- Dados extras da Etapa 5 ---------- */
async function carregarEtapa5() {
  try {
    const [festas, ajustes, festaInd, escalas, servicos] = await Promise.all([
      q(sb.from("festividades").select("*").order("data_inicio")),
      q(sb.from("festividade_ajustes").select("*").order("data").order("hora_inicio")),
      q(sb.from("festividade_indisponivel").select("*")),
      q(sb.from("escalas").select("*").order("ano").order("mes")),
      q(sb.from("servicos_membros").select("*"))
    ]);
    Object.assign(E, { festas, ajustes, festaInd, escalas, servicos });
    return true;
  } catch (e) {
    UI.aviso(/festividades|servicos_membros|escalas/.test(e.message) ? "Rode o arquivo banco/etapa5_escala.sql no Supabase primeiro." : e.message, "erro");
    Object.assign(E, { festas: [], ajustes: [], festaInd: [], escalas: [], servicos: [] });
    return false;
  }
}

/* ---------- Unidades (quem serve junto) e nomes ---------- */
const unidades = () => Gerador.montarUnidades({ membros: E.membros, grupos: E.grupos, dependentes: E.dependentes });
const chaveAloc = (a) => (a.grupo_id ? "g:" + a.grupo_id : "m:" + a.membro_id);
function unidadeDe(a) { return unidades().find((u) => u.chave === chaveAloc(a)); }
function nomeUnidade(a) { return unidadeDe(a)?.nome || "(removido)"; }
function avatarUnidade(u) {
  const m = u?.membros?.[0];
  return m ? avatar(m) : `<div class="avatar sm">?</div>`;
}
const dataBonita = (iso) => { const d = new Date(iso + "T12:00"); return `${UI.DIAS_CURTOS[d.getDay()]}, ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, "0")}`; };
const hojeIso = () => UI.isoData(new Date());
const doisDiasAtras = () => { const d = new Date(); d.setDate(d.getDate() - 2); return UI.isoData(d); };
function terminou(c) {
  const fim = new Date(c.data + "T" + (c.hora_fim || c.hora_inicio).slice(0, 5) + ":00");
  if (!c.hora_fim) fim.setMinutes(fim.getMinutes() + (E.config?.duracao_padrao_min || 90));
  return fim < new Date();
}
function chaveCelebracao(c) {
  if (c.horario_id) return `h|${c.horario_id}|${c.data}`;
  if (c.festividade_id) return `f|${c.festividade_id}|${c.data}|${String(c.hora_inicio).slice(0, 5)}`;
  return `x|${c.id}`;
}

/* =====================================================================
   CARTÃO DE UMA CELEBRAÇÃO (usado na escala e nos eventos)
   ===================================================================== */
function cartaoCelebracao(c, alocs, { editavel = true, mostrarTrava = true } = {}) {
  const minhas = alocs.filter((a) => a.celebracao_id === c.id);
  const tipo = c.festividade_id ? "festa" : c.evento_id ? "evento" : "missa";
  const selo = tipo === "festa" ? `<span class="selo-festa">🎉 Festa</span>` : tipo === "evento" ? `<span class="selo-evento">⭐ Evento</span>` : "";
  const passou = terminou(c);
  const linha = (vaga) => {
    const total = vaga === "casal" ? c.vagas_casal : c.vagas_jovem;
    const ocupadas = minhas.filter((a) => a.tipo_vaga === vaga);
    const linhas = ocupadas.map((a) => {
      const u = unidadeDe(a);
      const pres = a.presenca === true ? "sim" : a.presenca === false ? "nao" : "";
      return `<div class="vaga">
        ${avatarUnidade(u)}
        <button class="vaga-nome" data-trocar="${a.id}" ${editavel ? "" : "disabled"}><b>${esc(u?.nome || "(removido)")}</b>${a.nao_pode ? `<small class="nao-pode">não pode ir</small>` : ""}</button>
        ${passou ? `<div class="pres" data-pres="${a.id}">
            <button class="${pres === "sim" ? "on sim" : ""}" data-v="true" title="Foi">✓</button>
            <button class="${pres === "nao" ? "on nao" : ""}" data-v="false" title="Não foi">✕</button></div>` : ""}
        ${mostrarTrava && editavel && !passou ? `<button class="trava ${a.travado ? "on" : ""}" data-travar="${a.id}" title="Travar">${a.travado ? "🔒" : "🔓"}</button>` : ""}
      </div>`;
    }).join("");
    const vazias = Math.max(0, total - ocupadas.length);
    const botoes = Array.from({ length: vazias }, () =>
      `<button class="vaga vazia" data-add="${c.id}" data-vaga="${vaga}" ${editavel ? "" : "disabled"}>+ Escolher ${vaga === "casal" ? "casal/família" : "jovem"}</button>`).join("");
    return total ? `<div class="vagas-tipo"><small>${vaga === "casal" ? "💍 Casais/famílias" : "🙋 Jovens"} · ${ocupadas.length}/${total}</small>${linhas}${botoes}</div>` : "";
  };
  return `<div class="cel-card ${tipo}" data-cel="${c.id}" style="${UI.estiloIgreja(E.igrejas.find((i) => i.id === c.igreja_id))}">
    <div class="cel-cab">
      <div class="cel-data ${tipo === "festa" ? "hoje" : ""}"><b>${+c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+c.data.slice(5, 7) - 1]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${dataBonita(c.data)} · ${UI.hora(c.hora_inicio)}${c.local ? " · " + esc(c.local) : ""}</small></div>
      ${selo}
    </div>
    ${linha("casal")}${linha("jovem")}
    ${!passou && c.data === UI.isoData(new Date()) && minhas.length && ESC.escala?.status === "publicada"
      ? `<button class="btn ${c.presenca_liberada ? "btn-fantasma" : "btn-claro"} btn-sm btn-bloco" data-liberar="${c.id}" style="margin-top:8px">
          ${c.presenca_liberada ? "✅ Presença liberada · desfazer" : "🔓 Liberar presença agora"}</button>` : ""}
  </div>`;
}

// Liga os botões de um conjunto de cartões
function ligarCartoes(el, aoMudar) {
  const achar = (id) => ESC.alocs.find((a) => a.id === id);
  $$("[data-travar]", el).forEach((b) => (b.onclick = async () => {
    const a = achar(b.dataset.travar);
    try { await q(sb.from("alocacoes").update({ travado: !a.travado }).eq("id", a.id)); a.travado = !a.travado; b.classList.toggle("on", a.travado); b.textContent = a.travado ? "🔒" : "🔓"; }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-pres]", el).forEach((box) => $$("button", box).forEach((b) => (b.onclick = async () => {
    const a = achar(box.dataset.pres);
    const v = b.dataset.v === "true";
    const novo = a.presenca === v ? null : v;          // toca de novo = desmarca
    try {
      await q(sb.from("alocacoes").update({ presenca: novo, presenca_marcada_em: new Date().toISOString() }).eq("id", a.id));
      a.presenca = novo;
      $$("button", box).forEach((x) => { x.className = ""; });
      if (novo !== null) b.className = "on " + (novo ? "sim" : "nao");
      registrar("Presença alterada", `${nomeUnidade(a)}: ${novo === null ? "sem marcação" : novo ? "foi" : "não foi"}`);
    } catch (e) { UI.aviso(e.message, "erro"); }
  })));
  // Libera o "Você foi?" antes do fim da celebração (ex.: missa terminou mais cedo)
  $$("[data-liberar]", el).forEach((b) => (b.onclick = async () => {
    const c = ESC.cels.find((x) => x.id === b.dataset.liberar);
    b.disabled = true;
    try {
      await q(sb.from("celebracoes").update({ presenca_liberada: !c.presenca_liberada }).eq("id", c.id));
      c.presenca_liberada = !c.presenca_liberada;
      b.className = `btn ${c.presenca_liberada ? "btn-fantasma" : "btn-claro"} btn-sm btn-bloco`;
      b.textContent = c.presenca_liberada ? "✅ Presença liberada · desfazer" : "🔓 Liberar presença agora";
      if (c.presenca_liberada) UI.aviso("Pronto! Quem está escalado já pode confirmar se foi.", "ok");
      registrar(c.presenca_liberada ? "Presença liberada" : "Liberação de presença desfeita", `${c.titulo} · ${dataBonita(c.data)}`);
    } catch (e) { UI.aviso(e.message, "erro"); }
    b.disabled = false;
  }));
  $$("[data-trocar]", el).forEach((b) => (b.onclick = () => {
    const a = achar(b.dataset.trocar);
    const c = ESC.cels.find((x) => x.id === a.celebracao_id);
    escolherUnidade(c, a.tipo_vaga, a, aoMudar);
  }));
  $$("[data-add]", el).forEach((b) => (b.onclick = () => {
    const c = ESC.cels.find((x) => x.id === b.dataset.add);
    escolherUnidade(c, b.dataset.vaga, null, aoMudar);
  }));
}

// Lista para escolher quem vai numa vaga (troca, adiciona ou remove)
function escolherUnidade(c, vaga, atual, aoMudar) {
  const us = unidades().filter((u) => u.vaga === vaga);
  // Vezes no mês: o que está aberto aqui + o que já está publicado/escolhido em outros lugares
  const idsAbertos = new Set(ESC.cels.map((x) => x.id));
  const noMes = (u) => {
    const ym = c.data.slice(0, 7), ids = u.membros.map((m) => m.id);
    const aqui = ESC.alocs.filter((a) => chaveAloc(a) === u.chave && ESC.cels.find((x) => x.id === a.celebracao_id)?.data.slice(0, 7) === ym).length;
    const fora = Math.max(0, ...ids.map((id) => (E.servicos || []).filter((sv) => sv.membro_id === id && sv.data.slice(0, 7) === ym && !idsAbertos.has(sv.celebracao_id)).length));
    return aqui + fora;
  };
  const noDia = (u) => ESC.alocs.some((a) => chaveAloc(a) === u.chave && a.celebracao_id !== c.id && ESC.cels.find((x) => x.id === a.celebracao_id)?.data === c.data)
    || ESC.alocs.some((a) => chaveAloc(a) === u.chave && a.celebracao_id === c.id && (!atual || a.id !== atual.id));
  const ids = (u) => u.membros.map((m) => m.id);
  const nivel = (u) => {
    if (c.festividade_id) return E.festaInd.some((x) => x.festividade_id === c.festividade_id && ids(u).includes(x.membro_id)) ? "fora" : "festa";
    if (!c.horario_id) return "";
    const ds = E.disp.filter((d) => ids(u).includes(d.membro_id));
    const d = ds.find((x) => x.horario_id === c.horario_id && x.nivel === "prefere") || ds.find((x) => x.horario_id === c.horario_id);
    return d ? d.nivel : ds.length ? "naomarcou" : "";
  };
  const ordem = { prefere: 0, pode: 1, festa: 1, "": 2, naomarcou: 3, fora: 4 };
  const lista = us.map((u) => ({ u, n: nivel(u), mes: noMes(u), dia: noDia(u) }))
    .sort((a, b) => (a.u.ativo ? 0 : 1) - (b.u.ativo ? 0 : 1) || (a.dia ? 1 : 0) - (b.dia ? 1 : 0) || ordem[a.n] - ordem[b.n] || a.mes - b.mes || a.u.nome.localeCompare(b.u.nome));
  const chipN = { prefere: `<span class="chip ouro">Prefere</span>`, pode: `<span class="chip verde">Pode</span>`, naomarcou: `<span class="chip vinho">Não marcou este horário</span>`, fora: `<span class="chip vinho">Não pode nesta festa</span>`, festa: "", "": "" };

  UI.folha(`<h3>${atual ? "Trocar" : "Escolher"} ${vaga === "casal" ? "casal/família" : "jovem"}</h3>
    <p class="sub">${esc(c.titulo)} · ${dataBonita(c.data)} · ${UI.hora(c.hora_inicio)}</p>
    ${atual ? `<button class="btn btn-perigo btn-bloco btn-sm" id="tirar" style="margin-bottom:12px">Tirar ${esc(nomeUnidade(atual))} e deixar a vaga vazia</button>` : ""}
    <div class="entrada-campo busca"><input id="bu" placeholder="🔎 Buscar"></div><div id="lu"></div>`, {
    aoAbrir: (f, fechar) => {
      const desenhar = (t = "") => {
        const s = t.toLowerCase();
        $("#lu", f).innerHTML = lista.filter((x) => !s || x.u.nome.toLowerCase().includes(s)).map((x) => {
          const bloqueado = !x.u.ativo || x.dia || x.n === "fora";
          return `<button class="pessoa-btn" data-k="${x.u.chave}" ${bloqueado ? "disabled style='opacity:.45'" : ""}>
            <div class="pessoa">${avatarUnidade(x.u)}<div class="txt"><b>${esc(x.u.nome)}</b>
            <small>${x.mes} vez(es) neste mês${!x.u.ativo ? " · inativo" : ""}${x.dia ? " · já está neste dia" : ""}</small>
            <div class="chips">${chipN[x.n] || ""}</div></div></div></button>`;
        }).join("") || `<div class="vazio" style="padding:14px"><small>Ninguém nessa categoria.</small></div>`;
        $$("[data-k]", f).forEach((b) => (b.onclick = async () => {
          const u = lista.find((x) => x.u.chave === b.dataset.k).u;
          const campos = { membro_id: u.membro_id, grupo_id: u.grupo_id };
          try {
            if (atual) {
              await q(sb.from("alocacoes").update({ ...campos, nao_pode: false }).eq("id", atual.id));
              registrar("Escala alterada", `${c.titulo} ${dataBonita(c.data)}: ${nomeUnidade(atual)} → ${u.nome}`);
            } else {
              await q(sb.from("alocacoes").insert({ celebracao_id: c.id, tipo_vaga: vaga, ...campos, travado: true }));
              registrar("Pessoa escalada", `${c.titulo} ${dataBonita(c.data)}: ${u.nome}`);
            }
            fechar(); aoMudar();
          } catch (e) { UI.aviso(e.message, "erro"); }
        }));
      };
      desenhar();
      $("#bu", f).oninput = (e) => desenhar(e.target.value);
      const t = $("#tirar", f);
      if (t) t.onclick = async () => {
        try { await q(sb.from("alocacoes").delete().eq("id", atual.id)); registrar("Removido da escala", `${c.titulo} ${dataBonita(c.data)}: ${nomeUnidade(atual)}`); fechar(); aoMudar(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

/* =====================================================================
   ESCALA DO MÊS
   ===================================================================== */
async function secEscala(el) {
  el.innerHTML = `<div class="esqueleto" style="height:160px"></div>`;
  await carregarEtapa5();
  const agora = new Date();
  if (!ESC.ano) { const p = new Date(agora.getFullYear(), agora.getMonth() + 1, 1); ESC.ano = p.getFullYear(); ESC.mes = p.getMonth() + 1; }
  const opcoes = [-1, 0, 1, 2].map((k) => { const d = new Date(agora.getFullYear(), agora.getMonth() + k, 1); return { ano: d.getFullYear(), mes: d.getMonth() + 1, k }; });
  el.innerHTML = `<div class="filtros" id="meses">${opcoes.map((o) => {
      const esc_ = E.escalas.find((x) => x.ano === o.ano && x.mes === o.mes);
      const st = esc_ ? (esc_.status === "publicada" ? " ✅" : " ✏️") : "";
      return `<button class="tag ${o.ano === ESC.ano && o.mes === ESC.mes ? "on" : ""}" data-a="${o.ano}" data-m="${o.mes}">${cap(MESES_NOME[o.mes - 1])}${o.k === -1 ? " (anterior)" : o.k === 0 ? " (atual)" : ""}${st}</button>`;
    }).join("")}</div>
    <div id="editor"></div>`;
  $$("#meses [data-a]", el).forEach((b) => (b.onclick = () => { ESC.ano = +b.dataset.a; ESC.mes = +b.dataset.m; secEscala(el); }));
  await abrirEditor($("#editor", el));
}

async function carregarEscalaAberta() {
  ESC.escala = E.escalas.find((x) => x.ano === ESC.ano && x.mes === ESC.mes) || null;
  ESC.cels = []; ESC.alocs = [];
  if (!ESC.escala) return;
  ESC.cels = await q(sb.from("celebracoes").select("*").eq("escala_id", ESC.escala.id).order("data").order("hora_inicio"));
  const ids = ESC.cels.map((c) => c.id);
  ESC.alocs = ids.length ? await q(sb.from("alocacoes").select("*").in("celebracao_id", ids)) : [];
}

async function abrirEditor(el) {
  try { await carregarEscalaAberta(); } catch (e) { return UI.aviso(e.message, "erro"); }
  const nomeMes = `${MESES_NOME[ESC.mes - 1]} de ${ESC.ano}`;
  const agora = new Date();
  const idx = ESC.ano * 12 + ESC.mes, idxAtual = agora.getFullYear() * 12 + agora.getMonth() + 1;

  if (!ESC.escala) {
    if (idx < idxAtual) { el.innerHTML = `<div class="cartao"><div class="vazio"><div class="ico">🗓️</div><b>Sem escala de ${cap(nomeMes)}</b>Escalas antigas são apagadas automaticamente (o histórico de presença fica guardado).</div></div>`; return; }
    const festasNoMes = E.festas.filter((f) => f.data_inicio.slice(0, 7) === `${ESC.ano}-${String(ESC.mes).padStart(2, "0")}`);
    el.innerHTML = `<div class="cartao gerar">
      <div class="vazio"><div class="ico">✨</div><b>Escala de ${cap(nomeMes)}</b>O sistema monta as celebrações do mês e escolhe as pessoas com rodízio. Sai como <strong>rascunho</strong>: você ajusta e depois publica.</div>
      ${festasNoMes.length ? `<div class="alerta" style="margin:0 0 14px"><span class="ico">🎉</span><span>${festasNoMes.map((f) => `<b>${esc(f.titulo)}</b> (${dataBonita(f.data_inicio)} a ${dataBonita(f.data_fim)})`).join(", ")} entra inteira nesta escala.</span></div>` : ""}
      <button class="btn btn-ouro btn-bloco" id="gerar">✨ Gerar escala de ${MESES_NOME[ESC.mes - 1]}</button></div>`;
    $("#gerar", el).onclick = () => UI.carregando($("#gerar", el), () => gerar(el));
    return;
  }

  const anterior = idx < idxAtual;
  const vagasTot = ESC.cels.reduce((s, c) => s + c.vagas_casal + c.vagas_jovem, 0);
  const vagasOk = ESC.alocs.length;
  const pub = ESC.escala.status === "publicada";
  const us = unidades().filter((u) => u.ativo);
  const semServir = us.filter((u) => !ESC.alocs.some((a) => chaveAloc(a) === u.chave && ESC.cels.find((c) => c.id === a.celebracao_id)?.data.slice(0, 7) === `${ESC.ano}-${String(ESC.mes).padStart(2, "0")}`));
  const naoPode = ESC.alocs.filter((a) => a.nao_pode);

  el.innerHTML = `
    <div class="escala-topo cartao">
      <div class="escala-status"><span class="chip ${pub ? "verde" : "ouro"}">${pub ? "✅ Publicada" : "✏️ Rascunho"}</span>
        <b>${cap(nomeMes)}</b><small>${ESC.cels.length} celebrações · ${vagasOk}/${vagasTot} vagas preenchidas</small></div>
      <div class="acoes" style="margin-top:12px;flex-wrap:wrap"><button class="btn btn-ouro btn-sm" id="baixar">📄 PDF ou imagem</button>
        <button class="btn btn-claro btn-sm" id="texto">📋 Copiar como texto</button></div>
      ${anterior ? `<p class="dica" style="margin:8px 0 0">Mês anterior: só o coordenador vê. Dá para corrigir a presença.</p>` : `
      <div class="acoes" style="flex-wrap:wrap;margin-top:12px">
        <button class="btn btn-claro btn-sm" id="regerar">🔄 Gerar de novo</button>
        ${pub ? `<button class="btn btn-claro btn-sm" id="despublicar">↩️ Despublicar</button>` : `<button class="btn btn-verde btn-sm" id="publicar">✅ Publicar</button>`}
        <button class="btn btn-perigo btn-sm" id="apagar">🗑️ Apagar</button>
      </div>
      <p class="dica" style="margin:10px 0 0">🔒 = travado: fica igual quando gerar de novo. Quem você escolhe à mão já entra travado.</p>`}
    </div>
    ${naoPode.length ? `<div class="alerta vinho"><span class="ico">🙋</span><span>${naoPode.length} pessoa(s) marcaram que não podem ir. Toque no nome para trocar.</span></div>` : ""}
    ${!anterior && semServir.length ? `<details class="cartao detalhes"><summary>👥 ${semServir.length} ativo(s) sem escala neste mês</summary><p>${semServir.map((u) => esc(u.nome)).join(" · ")}</p></details>` : ""}
    <div id="cards" class="lista-cels"></div>`;

  const cards = $("#cards", el);
  cards.innerHTML = ESC.cels.length ? ESC.cels.map((c) => cartaoCelebracao(c, ESC.alocs, { editavel: true, mostrarTrava: !anterior })).join("")
    : `<div class="cartao"><div class="vazio"><b>Nenhuma celebração</b>Cadastre igrejas e horários e gere de novo.</div></div>`;
  ligarCartoes(cards, () => abrirEditor(el));

  const b = (id) => $("#" + id, el);
  b("baixar").onclick = () => UI.carregando(b("baixar"), () => baixarEscala(nomeMes, !pub));
  b("texto").onclick = () => UI.carregando(b("texto"), () => escalaEmTexto());
  if (b("regerar")) b("regerar").onclick = async () => {
    if (!(await UI.confirmar("Gerar de novo?", "Quem está 🔒 travado fica. O resto é escolhido de novo.", "Gerar de novo"))) return;
    UI.carregando(b("regerar"), () => gerar(el));
  };
  if (b("publicar")) b("publicar").onclick = async () => {
    if (!(await UI.confirmar("Publicar a escala?", "Todos os membros vão ver a escala no app.", "Publicar", "btn-verde"))) return;
    try { await q(sb.from("escalas").update({ status: "publicada", publicada_em: new Date().toISOString() }).eq("id", ESC.escala.id)); registrar("Escala publicada", nomeMes); UI.aviso("Escala publicada! 🎉", "ok"); secEscala($("#sec")); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
  if (b("despublicar")) b("despublicar").onclick = async () => {
    if (!(await UI.confirmar("Voltar para rascunho?", "Os membros deixam de ver essa escala até você publicar de novo.", "Voltar"))) return;
    try { await q(sb.from("escalas").update({ status: "rascunho" }).eq("id", ESC.escala.id)); registrar("Escala voltou para rascunho", nomeMes); secEscala($("#sec")); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
  if (b("apagar")) b("apagar").onclick = async () => {
    if (!(await UI.confirmar(`Apagar a escala de ${nomeMes}?`, "Apaga todas as celebrações, as pessoas escaladas e as presenças/faltas marcadas deste mês. Não dá para desfazer.", "Apagar", "btn-perigo"))) return;
    try { await q(sb.from("escalas").delete().eq("id", ESC.escala.id)); registrar("Escala apagada", nomeMes); await carregarEtapa5(); secEscala($("#sec")); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
}

/* ---------- PDF / imagem da escala aberta ---------- */
async function baixarEscala(nomeMes, rascunho) {
  const ym = `${ESC.ano}-${String(ESC.mes).padStart(2, "0")}`;
  try {
    // esta escala + eventos e dias de festa de outra escala que caem neste mês
    const outras = await q(sb.from("celebracoes").select("*, alocacoes(*)").or(`escala_id.is.null,escala_id.neq.${ESC.escala.id}`)
      .gte("data", `${ym}-01`).lte("data", UI.isoData(new Date(ESC.ano, ESC.mes, 0))));
    const todas = [...ESC.cels.map((c) => ({ ...c, alocacoes: ESC.alocs.filter((a) => a.celebracao_id === c.id) })), ...outras]
      .sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio));
    const cels = todas.map((c) => ({
      data: c.data, hora_inicio: c.hora_inicio, titulo: c.titulo, local: c.local,
      tipo: c.festividade_id ? "festa" : c.evento_id ? "evento" : "missa", vagas_casal: c.vagas_casal, vagas_jovem: c.vagas_jovem,
      cor: UI.corIgreja(E.igrejas.find((i) => i.id === c.igreja_id)),
      casais: (c.alocacoes || []).filter((a) => a.tipo_vaga === "casal").map((a) => ({ nome: nomeUnidade(a) })),
      jovens: (c.alocacoes || []).filter((a) => a.tipo_vaga === "jovem").map((a) => ({ nome: nomeUnidade(a) }))
    }));
    PDFEscala.abrir({ titulo: `${cap(MESES_NOME[ESC.mes - 1])}|${ESC.ano}`, cels, config: E.config, rascunho, arquivo: `Escala ${cap(MESES_NOME[ESC.mes - 1])} ${ESC.ano}` });
  } catch (e) { UI.aviso(e.message, "erro"); }
}

/* ---------- Escala em texto (para colar no grupo) ---------- */
async function escalaEmTexto() {
  const ym = `${ESC.ano}-${String(ESC.mes).padStart(2, "0")}`;
  try {
    const outras = await q(sb.from("celebracoes").select("*, alocacoes(*)").or(`escala_id.is.null,escala_id.neq.${ESC.escala.id}`)
      .gte("data", `${ym}-01`).lte("data", UI.isoData(new Date(ESC.ano, ESC.mes, 0))));
    const todas = [...ESC.cels.map((c) => ({ ...c, alocacoes: ESC.alocs.filter((a) => a.celebracao_id === c.id) })), ...outras]
      .sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio));
    const linhas = [`🗓️ *ESCALA DE ${MESES_NOME[ESC.mes - 1].toUpperCase()} ${ESC.ano}*`, `_${E.config?.nome_sistema || "Pastoral da Acolhida"}_`, ""];
    for (const c of todas) {
      const d = new Date(c.data + "T12:00");
      const selo = c.festividade_id ? "🎉 " : c.evento_id ? "⭐ " : "";
      linhas.push(`${selo}*${UI.DIAS_CURTOS[d.getDay()]}, ${c.data.slice(8)}/${c.data.slice(5, 7)} · ${UI.hora(c.hora_inicio)} — ${c.titulo}*`);
      const cas = (c.alocacoes || []).filter((a) => a.tipo_vaga === "casal").map(nomeUnidade);
      const jov = (c.alocacoes || []).filter((a) => a.tipo_vaga === "jovem").map(nomeUnidade);
      if (cas.length) linhas.push(`💍 ${cas.join(" | ")}`);
      if (jov.length) linhas.push(`🙋 ${jov.join(", ")}`);
      if (!cas.length && !jov.length) linhas.push("_(a definir)_");
      linhas.push("");
    }
    if (E.config?.frase_rodape) linhas.push(`✦ ${E.config.frase_rodape}`);
    const texto = linhas.join("\n").trim();
    UI.folha(`<h3>Escala em texto 📋</h3><p class="sub">Pronto para colar no grupo. No WhatsApp, os *asteriscos* viram negrito.</p>
      <textarea class="texto-escala" id="tx" readonly>${esc(texto)}</textarea>
      <div class="acoes"><button class="btn btn-claro" id="cp">📋 Copiar</button><button class="btn btn-verde" id="wa">💬 Mandar no WhatsApp</button></div>`, {
      aoAbrir: (f) => {
        $("#cp", f).onclick = async () => { try { await navigator.clipboard.writeText(texto); UI.aviso("Copiado! Cole no grupo.", "ok"); } catch (e) { $("#tx", f).select(); UI.aviso("Segure no texto e copie.", "erro"); } };
        $("#wa", f).onclick = async () => {
          if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (e) { if (e.name === "AbortError") return; } }
          window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
        };
      }
    });
  } catch (e) { UI.aviso(e.message, "erro"); }
}

/* ---------- Gerar / gerar de novo ---------- */
async function gerar(el) {
  const ano = ESC.ano, mes = ESC.mes;
  const ym = `${ano}-${String(mes).padStart(2, "0")}`;
  const nomeMes = `${MESES_NOME[mes - 1]} de ${ano}`;
  try {
    await carregarEtapa5();
    // Avisa se criar este mês vai apagar uma escala antiga
    let escala = E.escalas.find((x) => x.ano === ano && x.mes === mes);
    if (!escala) {
      const velhas = E.escalas.filter((x) => x.ano * 12 + x.mes < ano * 12 + mes - 1);
      if (velhas.length && !(await UI.confirmar("Escala antiga será apagada",
        `Ao criar ${nomeMes}, a escala de ${velhas.map((v) => MESES_NOME[v.mes - 1]).join(", ")} é apagada (o histórico de presença fica guardado).`, "Continuar"))) return;
      [escala] = await q(sb.from("escalas").insert({ ano, mes }).select());
      await carregarEtapa5();
    }
    ESC.escala = escala;
    await carregarEscalaAberta();

    // Dias de festa já gerados em outra escala, e o que já está escolhido neste mês fora desta escala
    const outras = await q(sb.from("celebracoes").select("*, alocacoes(*)").or(`escala_id.is.null,escala_id.neq.${escala.id}`)
      .gte("data", `${ym}-01`).lte("data", UI.isoData(new Date(ano, mes, 0))));   // último dia real do mês
    const festasOutras = await q(sb.from("celebracoes").select("festividade_id,data").not("festividade_id", "is", null).neq("escala_id", escala.id));
    const festaDiasJaGerados = new Set(festasOutras.map((c) => `${c.festividade_id}|${c.data}`));
    const extras = outras.flatMap((c) => (c.alocacoes || []).map((a) => ({ data: c.data, membro_id: a.membro_id, grupo_id: a.grupo_id })));

    // Histórico para o rodízio (sem contar esta própria escala)
    const idsEsta = new Set(ESC.cels.map((c) => c.id));
    const limite2 = doisDiasAtras();
    const historico = E.servicos.filter((s) => !idsEsta.has(s.celebracao_id))
      .map((s) => ({ ...s, naoConfirmado: s.presenca == null && s.data <= limite2 }));

    // Travadas (ficam iguais)
    const travadas = {};
    for (const c of ESC.cels) {
      const t = ESC.alocs.filter((a) => a.celebracao_id === c.id && a.travado);
      if (t.length) travadas[chaveCelebracao(c)] = t;
    }

    // Quem foi substituído(a) numa troca nos últimos 75 dias ganha prioridade
    let prioridade = new Set();
    try {
      const desde = new Date(); desde.setDate(desde.getDate() - 75);
      const subs = await q(sb.from("trocas").select("solicitante_id, respondida_em").eq("status", "aceita").is("alocacao_destino", null).gte("respondida_em", desde.toISOString()));
      prioridade = new Set(subs.map((t) => t.solicitante_id));
    } catch (e) { }

    const plano = Gerador.celebracoesDoMes(ano, mes, { igrejas: E.igrejas, excecoes: E.excecoes, festividades: E.festas, ajustes: E.ajustes, festaDiasJaGerados });
    const r = Gerador.escalar(plano, {
      membros: E.membros, grupos: E.grupos, dependentes: E.dependentes, disp: E.disp, festaInd: E.festaInd,
      historico, igrejas: E.igrejas, limite: E.config?.limite_mensal || 2, travadas, extras, prioridade
    });

    // Salva: celebrações que sumiram saem; as que ficam perdem só as alocações não travadas
    const novasChaves = new Set(r.celebracoes.map((c) => c.chave));
    const existentes = Object.fromEntries(ESC.cels.map((c) => [chaveCelebracao(c), c]));
    const sair = ESC.cels.filter((c) => !novasChaves.has(chaveCelebracao(c))).map((c) => c.id);
    if (sair.length) await q(sb.from("celebracoes").delete().in("id", sair));
    const manter = ESC.cels.filter((c) => novasChaves.has(chaveCelebracao(c))).map((c) => c.id);
    if (manter.length) await q(sb.from("alocacoes").delete().in("celebracao_id", manter).eq("travado", false));

    const criar = r.celebracoes.filter((c) => !existentes[c.chave]);
    let criadas = [];
    if (criar.length) {
      criadas = await q(sb.from("celebracoes").insert(criar.map((c) => ({
        escala_id: escala.id, data: c.data, hora_inicio: c.hora_inicio, hora_fim: c.hora_fim, titulo: c.titulo, local: c.local,
        igreja_id: c.igreja_id, horario_id: c.horario_id, festividade_id: c.festividade_id, vagas_casal: c.vagas_casal, vagas_jovem: c.vagas_jovem
      }))).select());
    }
    const idPorChave = { ...Object.fromEntries(Object.entries(existentes).map(([k, c]) => [k, c.id])) };
    criadas.forEach((c) => (idPorChave[chaveCelebracao(c)] = c.id));
    const novasAlocs = r.celebracoes.flatMap((c) => c.alocacoes.filter((a) => !a.travado).map((a) => ({
      celebracao_id: idPorChave[c.chave], tipo_vaga: a.tipo_vaga, membro_id: a.membro_id, grupo_id: a.grupo_id, travado: false
    })));
    for (let i = 0; i < novasAlocs.length; i += 200) await q(sb.from("alocacoes").insert(novasAlocs.slice(i, i + 200)));

    registrar("Escala gerada", nomeMes);
    await abrirEditor(el);
    if (r.avisos.length) {
      UI.folha(`<h3>Escala gerada ✨</h3><p class="sub">Veja os pontos de atenção antes de publicar:</p>
        <div class="avisos-lista">${r.avisos.map((a) => `<div class="aviso-item ${a.tipo}">${a.tipo === "vaga" ? "⚠️" : "🔁"} ${esc(a.texto)}</div>`).join("")}</div>
        <button class="btn btn-primario btn-bloco" data-fechar style="margin-top:14px">Entendi</button>`);
    } else UI.aviso("Escala gerada! Confira e publique. ✨", "ok");
  } catch (e) { UI.aviso(/festividade|etapa5/.test(e.message) ? "Rode o arquivo banco/etapa5_escala.sql no Supabase primeiro." : e.message, "erro"); }
}

/* =====================================================================
   EVENTOS E FESTIVIDADES
   ===================================================================== */
let ABA_EV = "eventos";
async function secEventos(el) {
  el.innerHTML = `<div class="esqueleto" style="height:120px"></div>`;
  await carregarEtapa5();
  el.innerHTML = `<div class="abas"><button data-t="eventos" class="${ABA_EV === "eventos" ? "on" : ""}">⭐ Eventos</button>
      <button data-t="festas" class="${ABA_EV === "festas" ? "on" : ""}">🎉 Festividades</button></div><div id="ev"></div>`;
  $$(".abas button", el).forEach((b) => (b.onclick = () => { ABA_EV = b.dataset.t; secEventos(el); }));
  (ABA_EV === "eventos" ? abaEventos : abaFestas)($("#ev", el));
}

/* ---------- Eventos (pessoas escolhidas à mão) ---------- */
async function abaEventos(el) {
  const hoje = hojeIso();
  let cels = [], alocs = [];
  try {
    cels = await q(sb.from("celebracoes").select("*").not("evento_id", "is", null));
    alocs = cels.length ? await q(sb.from("alocacoes").select("*").in("celebracao_id", cels.map((c) => c.id))) : [];
  } catch (e) { }
  const futuros = E.eventos.filter((e) => e.data >= hoje);
  const passados = E.eventos.filter((e) => e.data < hoje).reverse().slice(0, 10);
  const card = (ev, passado) => {
    const c = cels.find((x) => x.evento_id === ev.id);
    const ocup = c ? alocs.filter((a) => a.celebracao_id === c.id).length : 0;
    const total = ev.vagas_casal + ev.vagas_jovem;
    const ig = E.igrejas.find((i) => i.id === ev.igreja_id);
    const d = new Date(ev.data + "T12:00");
    return `<div class="cel-card evento ${passado ? "passado" : ""}">
      <div class="cel-cab"><div class="cel-data"><b>${d.getDate()}</b><small>${UI.MESES_CURTOS[d.getMonth()]}</small></div>
        <div class="cel-info"><b>${esc(ev.titulo)}</b><small>${UI.DIAS[d.getDay()]} · ${UI.hora(ev.hora_inicio)} · ${esc(ig?.nome || ev.local || "")}</small></div>
        <button class="icone-btn" data-editar="${ev.id}">✏️</button></div>
      <button class="btn ${ocup >= total ? "btn-claro" : "btn-ouro"} btn-bloco btn-sm" data-pessoas="${ev.id}" style="margin-top:10px">👥 ${ocup ? `Pessoas escolhidas: ${ocup}/${total}` : `Escolher pessoas (0/${total})`}</button>
    </div>`;
  };
  el.innerHTML = `<div class="ferramentas"><span style="flex:1;color:var(--texto-2);font-size:14px">Missas extras e datas especiais. Você escolhe quem vai.</span>
      <button class="btn btn-primario" id="novo">+ Novo evento</button></div>
    <div class="lista-cels">${futuros.map((e) => card(e)).join("") || `<div class="cartao"><div class="vazio"><div class="ico">⭐</div><b>Nenhum evento</b>Ex.: Missa de Natal, Crisma, Primeira Eucaristia.</div></div>`}</div>
    ${passados.length ? `<h3 class="hist-dia">Já passaram</h3><div class="lista-cels">${passados.map((e) => card(e, true)).join("")}</div>` : ""}`;
  $("#novo", el).onclick = () => formEvento(null);
  $$("[data-editar]", el).forEach((b) => (b.onclick = () => formEvento(E.eventos.find((e) => e.id === b.dataset.editar))));
  $$("[data-pessoas]", el).forEach((b) => (b.onclick = () => painelPessoasEvento(E.eventos.find((e) => e.id === b.dataset.pessoas))));
}

// Garante a celebração do evento e abre a escolha de pessoas
async function painelPessoasEvento(ev) {
  try {
    let [c] = await q(sb.from("celebracoes").select("*").eq("evento_id", ev.id));
    if (!c) {
      [c] = await q(sb.from("celebracoes").insert({
        evento_id: ev.id, data: ev.data, hora_inicio: ev.hora_inicio, hora_fim: ev.hora_fim, titulo: ev.titulo,
        igreja_id: ev.igreja_id, local: ev.local, vagas_casal: ev.vagas_casal, vagas_jovem: ev.vagas_jovem
      }).select());
    }
    UI.painel(ev.titulo, `<div id="pe"></div>`, (p) => {
      const desenhar = async () => {
        ESC.cels = [c];
        ESC.alocs = await q(sb.from("alocacoes").select("*").eq("celebracao_id", c.id));
        $("#pe", p).innerHTML = `<div class="alerta" style="background:var(--azul-50);color:var(--azul-800)"><span class="ico">💡</span>
          <span>Veja no grupo quem pode ir e escolha aqui. Aparece na escala de todos assim que salvar, e conta no rodízio.</span></div>
          ${cartaoCelebracao(c, ESC.alocs, { editavel: true, mostrarTrava: false })}`;
        ligarCartoes(p, desenhar);
      };
      desenhar();
    });
  } catch (e) { UI.aviso(/escala_id|etapa5/.test(e.message) ? "Rode o arquivo banco/etapa5_escala.sql no Supabase primeiro." : e.message, "erro"); }
}

function formEvento(ev) {
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  const T = 'type="text" inputmode="numeric" maxlength="5" data-hora';
  UI.folha(`<h3>${ev ? "Editar evento" : "Novo evento"}</h3>
    <div class="campo"><label>Nome do evento</label><div class="entrada-campo"><input id="et" value="${esc(ev?.titulo || "")}" placeholder="Ex.: Missa de Natal"></div></div>
    <div class="campo"><label>Onde?</label><div class="entrada-campo"><select id="ei" class="sel">
      ${E.igrejas.map((i) => `<option value="${i.id}" ${ev?.igreja_id === i.id ? "selected" : ""}>${esc(i.nome)}</option>`).join("")}
      <option value="" ${ev && !ev.igreja_id ? "selected" : ""}>Outro local...</option></select></div></div>
    <div id="outro" ${ev && !ev.igreja_id ? "" : "hidden"}>
      <div class="campo"><label>Local</label><div class="entrada-campo"><input id="el" value="${esc(ev?.local || "")}"></div></div>
      <div class="campo"><label>Link do Maps (opcional)</label><div class="entrada-campo"><input id="em" value="${esc(ev?.maps_url || "")}" placeholder="https://..."></div></div>
    </div>
    <div class="campo"><label>Data</label><div class="entrada-campo"><input id="ed" type="date" value="${ev?.data || ""}"></div></div>
    <div class="linha-2">
      <div class="campo"><label>Início</label><div class="entrada-campo"><input id="eh" ${T} placeholder="19:00" value="${hhmm(ev?.hora_inicio)}"></div></div>
      <div class="campo"><label>Término (opcional)</label><div class="entrada-campo"><input id="ef" ${T} placeholder="opcional" value="${hhmm(ev?.hora_fim)}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>💍 Vagas de casal</label><div class="entrada-campo"><input id="evc" type="number" min="0" inputmode="numeric" value="${ev ? ev.vagas_casal : 2}"></div></div>
      <div class="campo"><label>🙋 Vagas de jovem</label><div class="entrada-campo"><input id="evj" type="number" min="0" inputmode="numeric" value="${ev ? ev.vagas_jovem : 4}"></div></div>
    </div>
    <div class="campo"><label>Observação (opcional)</label><div class="entrada-campo"><input id="eo" value="${esc(ev?.observacao || "")}" placeholder="Ex.: chegar 30 min antes"></div></div>
    <button class="btn btn-primario btn-bloco" id="es">Salvar</button>
    ${ev ? `<button class="btn btn-perigo btn-bloco" id="ex" style="margin-top:10px">🗑️ Excluir evento</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      const sel = $("#ei", f);
      $$("[data-hora]", f).forEach(UI.mascaraHora);
      sel.onchange = () => ($("#outro", f).hidden = !!sel.value);
      $("#es", f).onclick = () => UI.carregando($("#es", f), async () => {
        const ini = UI.lerHora($("#eh", f).value), fim = UI.lerHora($("#ef", f).value);
        const dados = {
          titulo: $("#et", f).value.trim(), igreja_id: sel.value || null,
          local: sel.value ? null : $("#el", f).value.trim() || null, maps_url: sel.value ? null : $("#em", f).value.trim() || null,
          data: $("#ed", f).value, hora_inicio: ini, hora_fim: fim || null,
          vagas_casal: Math.max(0, parseInt($("#evc", f).value, 10) || 0), vagas_jovem: Math.max(0, parseInt($("#evj", f).value, 10) || 0),
          observacao: $("#eo", f).value.trim() || null
        };
        if (!dados.titulo) return UI.aviso("Dê um nome ao evento.", "erro");
        if (!dados.data || !ini) return UI.aviso("Preencha a data e o horário (ex.: 19:00).", "erro");
        if (ini === null || fim === null) return UI.aviso("Horário inválido. Use o formato 19:00.", "erro");
        if (fim && fim <= ini) return UI.aviso("O término precisa ser depois do início.", "erro");
        if (!dados.igreja_id && !dados.local) return UI.aviso("Escreva o local.", "erro");
        try {
          if (ev) {
            await q(sb.from("eventos").update(dados).eq("id", ev.id));
            // mantém a celebração do evento igual ao evento
            const ig = E.igrejas.find((i) => i.id === dados.igreja_id);
            await q(sb.from("celebracoes").update({ data: dados.data, hora_inicio: dados.hora_inicio, hora_fim: dados.hora_fim, titulo: dados.titulo,
              igreja_id: dados.igreja_id, local: dados.local || ig?.endereco || null, vagas_casal: dados.vagas_casal, vagas_jovem: dados.vagas_jovem }).eq("evento_id", ev.id));
            registrar("Evento editado", dados.titulo);
          } else { await q(sb.from("eventos").insert(dados)); registrar("Evento criado", `${dados.titulo} · ${dados.data.split("-").reverse().join("/")}`); }
          fechar(); UI.aviso("Evento salvo!", "ok"); await carregar(); ir("eventos");
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const x = $("#ex", f);
      if (x) x.onclick = async () => {
        fechar();
        if (!(await UI.confirmar("Excluir evento?", `${ev.titulo} — as pessoas escolhidas também saem.`, "Excluir", "btn-perigo"))) return;
        try { await q(sb.from("eventos").delete().eq("id", ev.id)); registrar("Evento excluído", ev.titulo); UI.aviso("Excluído.", "ok"); await carregar(); ir("eventos"); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

/* ---------- Festividades ---------- */
function abaFestas(el) {
  const hoje = hojeIso();
  const futuras = E.festas.filter((f) => f.data_fim >= hoje);
  const passadas = E.festas.filter((f) => f.data_fim < hoje).reverse().slice(0, 6);
  const card = (f, passada) => {
    const ig = E.igrejas.find((i) => i.id === f.igreja_id);
    const dias = Math.round((new Date(f.data_fim) - new Date(f.data_inicio)) / 864e5) + 1;
    const fora = E.festaInd.filter((x) => x.festividade_id === f.id).length;
    return `<div class="cel-card festa ${passada ? "passado" : ""}" data-festa="${f.id}" style="cursor:pointer">
      <div class="cel-cab"><div class="cel-data hoje"><b>${dias}</b><small>dias</small></div>
        <div class="cel-info"><b>${esc(f.titulo)}</b><small>${dataBonita(f.data_inicio)} a ${dataBonita(f.data_fim)} · ${UI.hora(f.hora_inicio)} · ${esc(ig?.nome || "")}</small>
          <div class="chips"><span class="chip">${f.vagas_casal}💍 ${f.vagas_jovem}🙋 por dia</span>${fora ? `<span class="chip vinho">${fora} não pode(m)</span>` : ""}</div></div>
        <span class="selo-festa">🎉</span></div></div>`;
  };
  el.innerHTML = `<div class="ferramentas"><span style="flex:1;color:var(--texto-2);font-size:14px">Festas das capelas. A escala da festa é gerada junto com a do mês em que ela começa.</span>
      <button class="btn btn-primario" id="nova">+ Nova festa</button></div>
    <div class="lista-cels">${futuras.map((f) => card(f)).join("") || `<div class="cartao"><div class="vazio"><div class="ico">🎉</div><b>Nenhuma festividade</b>Ex.: Festa de São Cristóvão, 9 dias.</div></div>`}</div>
    ${passadas.length ? `<h3 class="hist-dia">Já passaram</h3><div class="lista-cels">${passadas.map((f) => card(f, true)).join("")}</div>` : ""}`;
  $("#nova", el).onclick = () => formFesta(null);
  $$("[data-festa]", el).forEach((c) => (c.onclick = () => painelFesta(c.dataset.festa)));
}

function formFesta(f, aoFim) {
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  const T = 'type="text" inputmode="numeric" maxlength="5" data-hora';
  UI.folha(`<h3>${f ? "Editar festividade" : "Nova festividade"}</h3>
    <div class="campo"><label>Nome</label><div class="entrada-campo"><input id="ft" value="${esc(f?.titulo || "")}" placeholder="Ex.: Festa de São Cristóvão"></div></div>
    <div class="campo"><label>Capela / igreja da festa</label><div class="entrada-campo"><select id="fi" class="sel">
      ${E.igrejas.map((i) => `<option value="${i.id}" ${f?.igreja_id === i.id ? "selected" : ""}>${esc(i.nome)}</option>`).join("")}</select></div></div>
    <div class="linha-2">
      <div class="campo"><label>Primeiro dia</label><div class="entrada-campo"><input id="fd1" type="date" value="${f?.data_inicio || ""}"></div></div>
      <div class="campo"><label>Último dia</label><div class="entrada-campo"><input id="fd2" type="date" value="${f?.data_fim || ""}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>Horário (todo dia)</label><div class="entrada-campo"><input id="fh" ${T} placeholder="19:00" value="${hhmm(f?.hora_inicio)}"></div></div>
      <div class="campo"><label>Término (opcional)</label><div class="entrada-campo"><input id="fhf" ${T} placeholder="opcional" value="${hhmm(f?.hora_fim)}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>💍 Casais por dia</label><div class="entrada-campo"><input id="fvc" type="number" min="0" inputmode="numeric" value="${f ? f.vagas_casal : 2}"></div></div>
      <div class="campo"><label>🙋 Jovens por dia</label><div class="entrada-campo"><input id="fvj" type="number" min="0" inputmode="numeric" value="${f ? f.vagas_jovem : 3}"></div></div>
    </div>
    <div class="campo"><label>Missas fixas que CONTINUAM durante a festa</label>
      <p class="dica" data-fixa="1" style="margin:0 4px 8px">Normalmente nenhuma. Marque só se alguma igreja mantiver missa.</p>
      <div class="tags" id="mant">${E.igrejas.map((i) => `<button type="button" class="tag ${(f?.igrejas_mantidas || []).includes(i.id) ? "on" : ""}" data-i="${i.id}">${esc(i.nome)}</button>`).join("")}</div></div>
    <div class="campo"><label>Observação (opcional)</label><div class="entrada-campo"><input id="fo" value="${esc(f?.observacao || "")}"></div></div>
    <button class="btn btn-primario btn-bloco" id="fs">Salvar</button>
    ${f ? `<button class="btn btn-perigo btn-bloco" id="fx" style="margin-top:10px">🗑️ Excluir festividade</button>` : ""}`, {
    aoAbrir: (fl, fechar) => {
      $$("[data-hora]", fl).forEach(UI.mascaraHora);
      $$("#mant .tag", fl).forEach((b) => (b.onclick = () => b.classList.toggle("on")));
      $("#fs", fl).onclick = () => UI.carregando($("#fs", fl), async () => {
        const ini = UI.lerHora($("#fh", fl).value), fim = UI.lerHora($("#fhf", fl).value);
        const dados = {
          titulo: $("#ft", fl).value.trim(), igreja_id: $("#fi", fl).value || null,
          data_inicio: $("#fd1", fl).value, data_fim: $("#fd2", fl).value, hora_inicio: ini, hora_fim: fim || null,
          vagas_casal: Math.max(0, parseInt($("#fvc", fl).value, 10) || 0), vagas_jovem: Math.max(0, parseInt($("#fvj", fl).value, 10) || 0),
          igrejas_mantidas: $$("#mant .tag.on", fl).map((b) => b.dataset.i), observacao: $("#fo", fl).value.trim() || null
        };
        if (!dados.titulo) return UI.aviso("Dê um nome à festa.", "erro");
        if (!dados.data_inicio || !dados.data_fim) return UI.aviso("Preencha o primeiro e o último dia.", "erro");
        if (dados.data_fim < dados.data_inicio) return UI.aviso("O último dia precisa ser depois do primeiro.", "erro");
        if (!ini || fim === null) return UI.aviso("Preencha o horário (ex.: 19:00).", "erro");
        if (fim && fim <= ini) return UI.aviso("O término precisa ser depois do início.", "erro");
        try {
          if (f) { await q(sb.from("festividades").update(dados).eq("id", f.id)); registrar("Festividade editada", dados.titulo); }
          else { const [n] = await q(sb.from("festividades").insert(dados).select()); f = n; registrar("Festividade criada", `${dados.titulo} (${dataBonita(dados.data_inicio)} a ${dataBonita(dados.data_fim)})`); }
          fechar(); UI.aviso("Festividade salva! 🎉", "ok"); await carregarEtapa5();
          if (aoFim) aoFim(); else { ir("eventos"); painelFesta(f.id); }
        } catch (e) { UI.aviso(/festividades/.test(e.message) ? "Rode o arquivo banco/etapa5_escala.sql no Supabase primeiro." : e.message, "erro"); }
      });
      const x = $("#fx", fl);
      if (x) x.onclick = async () => {
        fechar();
        if (!(await UI.confirmar("Excluir festividade?", `${f.titulo} — os dias dela que já estão numa escala também saem.`, "Excluir", "btn-perigo"))) return;
        try { await q(sb.from("festividades").delete().eq("id", f.id)); registrar("Festividade excluída", f.titulo); await carregarEtapa5(); ir("eventos"); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

function painelFesta(id) {
  const f = E.festas.find((x) => x.id === id);
  UI.painel(f.titulo, `<div id="pf"></div>`, (p, { salvo, fechar }) => {
    const desenhar = () => {
      const f = E.festas.find((x) => x.id === id);
      if (!f) return fechar();
      const ig = E.igrejas.find((i) => i.id === f.igreja_id);
      const mant = E.igrejas.filter((i) => (f.igrejas_mantidas || []).includes(i.id));
      const fora = E.festaInd.filter((x) => x.festividade_id === f.id).map((x) => membro(x.membro_id)).filter(Boolean);
      const dias = [];
      for (let d = new Date(f.data_inicio + "T12:00"); UI.isoData(d) <= f.data_fim; d.setDate(d.getDate() + 1)) dias.push(UI.isoData(d));
      $("#pf", p).innerHTML = `<div class="entra-lista">
        <div class="cel-card festa"><div class="cel-cab"><div class="cel-data hoje"><b>${dias.length}</b><small>dias</small></div>
          <div class="cel-info"><b>${esc(f.titulo)}</b><small>${esc(ig?.nome || "")} · ${dataBonita(f.data_inicio)} a ${dataBonita(f.data_fim)}</small>
          <div class="chips"><span class="chip">${UI.hora(f.hora_inicio)} todo dia</span><span class="chip">${f.vagas_casal}💍 ${f.vagas_jovem}🙋 por dia</span></div></div>
          <button class="icone-btn" id="editar">✏️</button></div></div>
        <div class="cartao"><h3>⛪ Durante a festa</h3>
          <p style="margin:0;color:var(--texto-2);font-size:14px">${mant.length ? `Continuam as missas fixas de: <b>${mant.map((i) => esc(i.nome)).join(", ")}</b>. As outras não entram na escala.` : "Nenhuma missa fixa das outras igrejas entra na escala nesses dias."}</p></div>
        <div class="cartao"><h3>📅 Dias da festa</h3>
          <p class="dica" style="margin:-6px 0 8px">Toque num dia para mudar o horário ou colocar 2 celebrações.</p>
          ${dias.map((d) => {
            const aj = E.ajustes.filter((a) => a.festividade_id === f.id && a.data === d);
            return `<button class="item" data-dia="${d}"><span class="ico">${aj.length ? "✏️" : "🎉"}</span><span class="txt"><b>${dataBonita(d)}</b>
              <small>${aj.length ? aj.map((a) => UI.hora(a.hora_inicio) + (a.nota ? " · " + esc(a.nota) : "")).join("  +  ") : UI.hora(f.hora_inicio) + " (padrão)"}</small></span><span class="seta">${ICONES.seta}</span></button>`;
          }).join("")}
        </div>
        <div class="cartao"><h3>🙅 Não podem servir nesta festa</h3>
          ${fora.length ? fora.map((m) => `<div class="pessoa">${avatar(m)}<div class="txt"><b>${esc(m.apelido)}</b><small>${esc(m.nome_completo)}</small></div></div>`).join("") : `<p style="margin:0;color:var(--texto-2)">Ninguém marcou.</p>`}
        </div></div>`;
      $("#editar", p).onclick = () => formFesta(f, () => { salvo(); desenhar(); });
      $$("[data-dia]", p).forEach((b) => (b.onclick = () => ajustarDia(f, b.dataset.dia, () => { salvo(); desenhar(); })));
    };
    desenhar();
  });
}

// Mudar o horário de um dia da festa (ou colocar 2 celebrações)
function ajustarDia(f, dia, aoFim) {
  const atuais = E.ajustes.filter((a) => a.festividade_id === f.id && a.data === dia);
  const linhas = atuais.length ? atuais.map((a) => ({ ini: a.hora_inicio.slice(0, 5), nota: a.nota || "" })) : [{ ini: f.hora_inicio.slice(0, 5), nota: "" }];
  const T = 'type="text" inputmode="numeric" maxlength="5" data-hora';
  UI.folha(`<h3>${dataBonita(dia)}</h3><p class="sub">${esc(f.titulo)} — horários deste dia.</p>
    <div id="lin"></div>
    <button class="btn btn-claro btn-bloco btn-sm" id="mais">+ Outra celebração neste dia</button>
    <button class="btn btn-primario btn-bloco" id="ok" style="margin-top:12px">Salvar</button>
    ${atuais.length ? `<button class="btn btn-fantasma btn-bloco btn-sm" id="padrao" style="margin-top:6px">Voltar ao horário padrão (${UI.hora(f.hora_inicio)})</button>` : ""}`, {
    aoAbrir: (fl, fechar) => {
      const desenhar = () => {
        $("#lin", fl).innerHTML = linhas.map((l, i) => `<div class="linha-2" style="align-items:end">
          <div class="campo"><label>Horário</label><div class="entrada-campo"><input ${T} data-i="${i}" data-c="ini" value="${l.ini}"></div></div>
          <div class="campo"><label>Nota (opcional)</label><div class="entrada-campo"><input data-i="${i}" data-c="nota" value="${esc(l.nota)}" placeholder="Ex.: Procissão">
            ${linhas.length > 1 ? `<button class="olho" data-del="${i}" type="button">🗑️</button>` : ""}</div></div></div>`).join("");
        $$("[data-hora]", fl).forEach(UI.mascaraHora);
        $$("#lin input", fl).forEach((inp) => (inp.oninput = () => (linhas[+inp.dataset.i][inp.dataset.c] = inp.value)));
        $$("[data-del]", fl).forEach((b) => (b.onclick = () => { linhas.splice(+b.dataset.del, 1); desenhar(); }));
      };
      desenhar();
      $("#mais", fl).onclick = () => { linhas.push({ ini: "", nota: "" }); desenhar(); };
      $("#ok", fl).onclick = () => UI.carregando($("#ok", fl), async () => {
        $$("#lin input[data-c='ini']", fl).forEach((inp) => (linhas[+inp.dataset.i].ini = inp.value));
        const lidas = linhas.map((l) => ({ ini: UI.lerHora(l.ini), nota: l.nota.trim() }));
        if (lidas.some((l) => !l.ini)) return UI.aviso("Preencha todos os horários (ex.: 17:00).", "erro");
        try {
          await q(sb.from("festividade_ajustes").delete().eq("festividade_id", f.id).eq("data", dia));
          const igualPadrao = lidas.length === 1 && lidas[0].ini === f.hora_inicio.slice(0, 5) && !lidas[0].nota;
          if (!igualPadrao) await q(sb.from("festividade_ajustes").insert(lidas.map((l) => ({ festividade_id: f.id, data: dia, hora_inicio: l.ini, nota: l.nota || null }))));
          registrar("Dia da festa ajustado", `${f.titulo} · ${dataBonita(dia)}`);
          await carregarEtapa5(); fechar(); aoFim();
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
      const pd = $("#padrao", fl);
      if (pd) pd.onclick = async () => {
        try { await q(sb.from("festividade_ajustes").delete().eq("festividade_id", f.id).eq("data", dia)); await carregarEtapa5(); fechar(); aoFim(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

/* =====================================================================
   ASSIDUIDADE (quem está servindo de verdade)
   ===================================================================== */
let ABA_AS = "todos", ORDEM_AS = "az";
function estatisticas() {
  const hoje = hojeIso(), lim = doisDiasAtras();
  return E.membros.map((m) => {
    const lst = E.servicos.filter((s) => s.membro_id === m.id && s.data < hoje).sort((a, b) => b.data.localeCompare(a.data));
    const foi = lst.filter((s) => s.presenca === true).length;
    const faltou = lst.filter((s) => s.presenca === false).length;
    const semConf = lst.filter((s) => s.presenca == null && s.data <= lim).length;
    let seguidas = 0;
    for (const s of lst) {
      if (s.presenca === true) break;
      if (s.presenca === false || (s.presenca == null && s.data <= lim)) seguidas++;
    }
    const ultimaFoi = lst.find((s) => s.presenca === true)?.data || null;
    return { m, lst, escalado: lst.length, foi, faltou, semConf, seguidas, ultimaFoi, nivel: seguidas >= 5 ? "urgente" : seguidas >= 3 ? "atencao" : "" };
  });
}

async function secAssiduidade(el) {
  el.innerHTML = `<div class="esqueleto" style="height:200px"></div>`;
  await carregarEtapa5();
  const est = estatisticas();
  const at = est.filter((x) => x.nivel === "atencao"), ur = est.filter((x) => x.nivel === "urgente");
  el.innerHTML = `
    <div class="numeros">
      <div class="numero verde"><span class="i">✅</span><b>${est.reduce((s, x) => s + x.foi, 0)}</b><small>Presenças</small></div>
      <div class="numero vinho"><span class="i">❌</span><b>${est.reduce((s, x) => s + x.faltou, 0)}</b><small>Faltas</small></div>
      <div class="numero ouro"><span class="i">⚠️</span><b>${at.length}</b><small>Em atenção</small></div>
      <div class="numero vinho"><span class="i">🚨</span><b>${ur.length}</b><small>Urgente</small></div>
    </div>
    <div class="abas">
      <button data-t="todos" class="${ABA_AS === "todos" ? "on" : ""}">👥 Todos</button>
      <button data-t="atencao" class="${ABA_AS === "atencao" ? "on" : ""}">⚠️ Atenção <small>${at.length}</small></button>
      <button data-t="urgente" class="${ABA_AS === "urgente" ? "on" : ""}">🚨 Urgente <small>${ur.length}</small></button>
    </div>
    ${ABA_AS === "todos" ? `<div class="ferramentas"><div class="entrada-campo"><select id="ordem" class="sel">
        <option value="az" ${ORDEM_AS === "az" ? "selected" : ""}>Ordem alfabética</option>
        <option value="mais" ${ORDEM_AS === "mais" ? "selected" : ""}>Quem mais serviu</option>
        <option value="menos" ${ORDEM_AS === "menos" ? "selected" : ""}>Quem menos serviu</option></select></div></div>`
      : `<p class="dica" style="margin:0 4px 12px">${ABA_AS === "atencao" ? "Escalados 3 ou 4 vezes seguidas sem ir." : "Escalados 5 vezes ou mais seguidas sem ir."} "Sem confirmação" (ninguém marcou em 2 dias) conta como falta — confira e corrija tocando na pessoa.</p>`}
    <div class="tabela-ass" id="tab"></div>`;
  $$(".abas button", el).forEach((b) => (b.onclick = () => { ABA_AS = b.dataset.t; secAssiduidade(el); }));
  const o = $("#ordem", el); if (o) o.onchange = () => { ORDEM_AS = o.value; secAssiduidade(el); };

  let lista = ABA_AS === "todos" ? est : ABA_AS === "atencao" ? at : ur;
  if (ABA_AS !== "todos") lista = lista.slice().sort((a, b) => b.seguidas - a.seguidas);
  else if (ORDEM_AS === "az") lista = lista.slice().sort((a, b) => a.m.apelido.localeCompare(b.m.apelido));
  else if (ORDEM_AS === "mais") lista = lista.slice().sort((a, b) => b.foi - a.foi || a.faltou - b.faltou);
  else lista = lista.slice().sort((a, b) => a.foi - b.foi || b.faltou - a.faltou || b.escalado - a.escalado);

  $("#tab", el).innerHTML = lista.length ? `<div class="linha-ass cab"><span>Membro</span><span>✅</span><span>❌</span><span>❔</span></div>` + lista.map((x) => `
    <button class="linha-ass ${x.nivel}" data-m="${x.m.id}">
      <span class="quem">${avatar(x.m)}<span class="txt"><b>${esc(x.m.apelido)}</b>
        <small>${x.escalado ? `${x.escalado} escala(s)` : "Nunca escalado"}${x.seguidas ? ` · <b>${x.seguidas} seguida(s) sem ir</b>` : ""}${x.ultimaFoi ? ` · foi por último ${dataBonita(x.ultimaFoi)}` : ""}</small></span></span>
      <span class="num verde">${x.foi}</span><span class="num vinho">${x.faltou}</span><span class="num">${x.semConf}</span>
    </button>`).join("")
    : `<div class="cartao"><div class="vazio"><div class="ico">${ABA_AS === "todos" ? "👥" : "🙌"}</div><b>${ABA_AS === "todos" ? "Ninguém cadastrado" : "Ninguém aqui"}</b>${ABA_AS === "todos" ? "" : "Que bom! Todo mundo está indo."}</div></div>`;
  $$("[data-m]", el).forEach((b) => (b.onclick = () => painelAssiduidade(b.dataset.m, () => secAssiduidade(el))));
}

function painelAssiduidade(id, aoMudar) {
  const x = estatisticas().find((s) => s.m.id === id);
  UI.painel(x.m.apelido, `<div id="pa"></div>`, (p, { salvo }) => {
    const desenhar = () => {
      const x = estatisticas().find((s) => s.m.id === id);
      const lim = doisDiasAtras();
      $("#pa", p).innerHTML = `<div class="entra-lista">
        <div class="numeros" style="grid-template-columns:repeat(3,1fr)">
          <div class="numero verde"><b>${x.foi}</b><small>Foi</small></div>
          <div class="numero vinho"><b>${x.faltou}</b><small>Faltou</small></div>
          <div class="numero"><b>${x.semConf}</b><small>Sem confirmação</small></div></div>
        ${x.nivel ? `<div class="alerta ${x.nivel === "urgente" ? "vinho" : ""}"><span class="ico">${x.nivel === "urgente" ? "🚨" : "⚠️"}</span><span>${x.seguidas} vezes seguidas escalado(a) sem ir.</span>
          <a class="btn btn-verde btn-sm" target="_blank" rel="noopener" href="https://wa.me/${esc(x.m.telefone)}?text=${encodeURIComponent(`Olá, ${x.m.apelido}! Sentimos sua falta na Acolhida 💙 Está tudo bem? Podemos contar com você nas próximas escalas?`)}">💬 Conversar</a></div>` : ""}
        <div class="cartao"><h3>📋 Escalas (já passaram)</h3>
          ${x.lst.length ? x.lst.map((s) => `<div class="hor-item"><div class="txt"><b>${esc(s.titulo || "")}</b><small>${dataBonita(s.data)}${s.hora_inicio ? " · " + UI.hora(s.hora_inicio) : ""}${s.tipo !== "missa" ? ` · ${s.tipo === "festa" ? "🎉 festa" : "⭐ evento"}` : ""}${s.presenca == null ? (s.data <= lim ? " · ❔ sem confirmação" : " · aguardando") : ""}</small></div>
            <div class="pres" data-a="${s.alocacao_id || ""}" data-r="${s.arquivo_id || ""}">
              <button class="${s.presenca === true ? "on sim" : ""}" data-v="true">✓</button><button class="${s.presenca === false ? "on nao" : ""}" data-v="false">✕</button></div></div>`).join("")
            : `<p style="margin:0;color:var(--texto-2)">Ainda não foi escalado(a).</p>`}
        </div></div>`;
      $$(".pres", p).forEach((box) => $$("button", box).forEach((b) => (b.onclick = async () => {
        const v = b.dataset.v === "true";
        const s = x.lst.find((y) => (box.dataset.a && y.alocacao_id === box.dataset.a) || (box.dataset.r && String(y.arquivo_id) === box.dataset.r));
        const novo = s.presenca === v ? null : v;
        try {
          if (box.dataset.a) await q(sb.from("alocacoes").update({ presenca: novo, presenca_marcada_em: new Date().toISOString() }).eq("id", box.dataset.a));
          else await q(sb.from("servicos_arquivo").update({ presenca: novo }).eq("id", box.dataset.r));
          registrar("Presença alterada", `${x.m.apelido} · ${s.titulo} ${dataBonita(s.data)}: ${novo === null ? "sem marcação" : novo ? "foi" : "não foi"}`);
          await carregarEtapa5(); salvo(); desenhar(); aoMudar && aoMudar();
        } catch (e) { UI.aviso(e.message, "erro"); }
      })));
    };
    desenhar();
  });
}


/* =====================================================================
   ANIVERSARIANTES
   ===================================================================== */
let MES_ANIV = null;
function listaAniversariantes(mes) {        // mes = "MM"
  const lst = [];
  for (const m of E.membros) if (m.aniversario && m.aniversario.slice(0, 2) === mes && m.ativo)
    lst.push({ id: "m:" + m.id, nome: m.apelido, completo: m.nome_completo, foto: m.foto_url, dia: m.aniversario, tel: m.telefone, membro: m });
  for (const f of E.dependentes) if (f.aniversario && f.aniversario.slice(0, 2) === mes) {
    const pai = membro(f.responsavel_id);
    lst.push({ id: "d:" + f.id, nome: f.apelido, completo: f.nome_completo, foto: null, dia: f.aniversario, de: pai ? `filho(a) de ${pai.apelido}` : "", tel: pai?.telefone });
  }
  return lst.sort((a, b) => a.dia.localeCompare(b.dia) || a.nome.localeCompare(b.nome));
}

function secAniversarios(el) {
  const hoje = UI.hojeMMDD();
  const atual = hoje.slice(0, 2), prox = String(+atual % 12 + 1).padStart(2, "0");
  if (!MES_ANIV) MES_ANIV = atual;
  const lst = listaAniversariantes(MES_ANIV);
  const nomeMes = (m) => cap(MESES_NOME[+m - 1]);
  el.innerHTML = `<div class="filtros">
      <button class="tag ${MES_ANIV === atual ? "on" : ""}" data-m="${atual}">${nomeMes(atual)} (este mês)</button>
      <button class="tag ${MES_ANIV === prox ? "on" : ""}" data-m="${prox}">${nomeMes(prox)}</button></div>
    <div class="alerta" style="background:var(--azul-50);color:var(--azul-800)"><span class="ico">💡</span><span>Os membros colocam o aniversário (só dia e mês) no perfil, e o dos filhos também. Toque em <b>Enviar no grupo</b> para gerar a imagem de parabéns.</span></div>
    <div class="cartao">${lst.length ? lst.map((p) => `<div class="pessoa ${p.dia === hoje ? "aniv-hoje" : ""}">
        <div class="avatar sm" ${p.foto ? `style="background-image:url('${esc(p.foto)}')"` : ""}>${p.foto ? "" : UI.iniciais(p.nome)}</div>
        <div class="txt"><b>${esc(p.nome)}${p.dia === hoje ? " 🎉" : ""}</b><small>${esc(UI.aniversarioBonito(p.dia))}${p.de ? " · " + esc(p.de) : ""}${p.dia === hoje ? " · <b>hoje!</b>" : ""}</small></div>
        <button class="btn ${p.dia === hoje ? "btn-ouro" : "btn-claro"} btn-sm" data-p="${p.id}">📤 Enviar</button></div>`).join("")
      : `<div class="vazio"><div class="ico">🎂</div><b>Nenhum aniversariante em ${nomeMes(MES_ANIV).toLowerCase()}</b>Quando os membros colocarem as datas, eles aparecem aqui.</div>`}</div>`;
  $$("[data-m]", el).forEach((b) => (b.onclick = () => { MES_ANIV = b.dataset.m; secAniversarios(el); }));
  $$("[data-p]", el).forEach((b) => (b.onclick = () => enviarParabens(lst.find((x) => x.id === b.dataset.p))));
}

function enviarParabens(p) {
  const modelo = E.config?.frase_aniversario || "Feliz aniversário, {nome}! 🎉 Que Deus abençoe sua vida com paz, saúde e muita alegria. Obrigado por fazer parte da Pastoral da Acolhida! 💙";
  UI.folha(`<h3>🎂 Parabéns para ${esc(p.nome)}</h3><p class="sub">A imagem vai com a frase abaixo como mensagem — ajuste a frase se quiser.</p>
    <div class="previa-aniv" id="prev"><div class="esqueleto" style="width:100%;aspect-ratio:1"></div></div>
    <div class="campo" style="margin-top:12px"><label>Mensagem (vai como texto junto da imagem)</label><div class="entrada-campo" style="padding:8px 12px"><textarea id="fr" rows="4" style="width:100%;border:0;outline:0;resize:vertical;font-size:15px;background:transparent">${esc(modelo.replace(/\{nome\}/g, p.nome))}</textarea></div></div>
    <div class="acoes" style="flex-wrap:wrap"><button class="btn btn-claro btn-sm" id="copiar">📋 Copiar mensagem</button><button class="btn btn-fantasma btn-sm" id="padrao">Salvar como padrão</button></div>
    <button class="btn btn-verde btn-bloco" id="env" style="margin-top:10px">💬 Enviar no grupo</button>`, {
    aoAbrir: (f, fechar) => {
      let blob = null;
      const gerarImg = async () => {
        $("#prev", f).innerHTML = `<div class="esqueleto" style="width:100%;aspect-ratio:1"></div>`;
        try {
          blob = await PDFEscala.cartaoAniversario({ nome: p.nome, foto: p.foto, config: E.config });
          $("#prev", f).innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="Cartão de aniversário">`;
        } catch (e) { $("#prev", f).innerHTML = `<p class="dica">Não deu para gerar a prévia: ${esc(e.message)}</p>`; }
      };
      gerarImg();
      $("#copiar", f).onclick = async () => {
        try { await navigator.clipboard.writeText($("#fr", f).value.trim()); UI.aviso("Mensagem copiada!", "ok"); }
        catch (e) { $("#fr", f).select(); document.execCommand("copy"); UI.aviso("Mensagem copiada!", "ok"); }
      };
      $("#padrao", f).onclick = () => UI.carregando($("#padrao", f), async () => {
        const t = $("#fr", f).value.trim().split(p.nome).join("{nome}");
        if (!t.includes("{nome}")) return UI.aviso("A frase precisa ter o nome da pessoa para virar padrão.", "erro");
        try { await q(sb.from("config").update({ frase_aniversario: t }).eq("id", 1)); E.config.frase_aniversario = t; registrar("Frase de aniversário alterada"); UI.aviso("Frase salva como padrão!", "ok"); }
        catch (e) { UI.aviso(/frase_aniversario/.test(e.message) ? "Rode o arquivo banco/etapa8_igrejas_aniversarios.sql no Supabase primeiro." : e.message, "erro"); }
      });
      $("#env", f).onclick = () => UI.carregando($("#env", f), async () => {
        if (!blob) await gerarImg();
        if (!blob) return;
        const texto = $("#fr", f).value.trim();
        const arquivo = new File([blob], `Parabens ${p.nome}.png`, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
          try { await navigator.share({ files: [arquivo], text: texto }); registrar("Parabéns enviado", p.nome); fechar(); return; } catch (e) { if (e.name === "AbortError") return; }
        }
        // computador: baixa a imagem e abre o WhatsApp com a frase
        await PDFEscala.entregar(blob, `Parabens ${p.nome}.png`, false);
        window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank");
        UI.aviso("Imagem baixada. Anexe ela na conversa do grupo.", "ok");
        registrar("Parabéns enviado", p.nome);
      });
    }
  });
}
