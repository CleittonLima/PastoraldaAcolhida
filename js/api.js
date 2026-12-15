/* =====================================================================
   API — toda conversa com o Supabase passa por aqui.
   Se algo der erro, a mensagem é traduzida para português.
   ===================================================================== */
const API = (() => {
  const C = window.ACOLHIDA;
  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: window.ACOLHIDA_SESSAO || "acolhida-sessao" }
  });

  // Traduz os erros mais comuns
  function traduz(erro) {
    const m = (erro && (erro.message || erro.error_description || String(erro))) || "Erro desconhecido";
    if (/Invalid login credentials/i.test(m)) return "Telefone ou senha incorretos.";
    if (/already registered|already been registered|User already/i.test(m)) return "Esse telefone já tem conta. Tente entrar.";
    if (/Password should be at least/i.test(m)) return "A senha precisa ter 6 números.";
    if (/Email not confirmed/i.test(m)) return "Conta ainda não confirmada. Avise o coordenador (a confirmação por e-mail precisa estar desligada no Supabase).";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão com a internet. Tente de novo.";
    if (/rate limit/i.test(m)) return "Muitas tentativas. Espere um minuto e tente de novo.";
    if (/Could not find the (function|table)|schema cache|does not exist/i.test(m))
      return "O banco ainda não foi atualizado. Rode o arquivo banco/ATUALIZAR_etapas_4_e_5.sql no SQL Editor do Supabase.";
    return m;
  }
  async function ok(promessa) {
    const { data, error } = await promessa;
    if (error) throw new Error(traduz(error));
    return data;
  }

  const emailDoTelefone = (tel) => `${tel}@${C.DOMINIO_LOGIN}`;

  // ---------- Conta ----------
  async function entrar(telefone, senha) {
    return ok(sb.auth.signInWithPassword({ email: emailDoTelefone(telefone), password: senha }));
  }
  async function cadastrar({ telefone, senha, nome_completo, apelido }) {
    const data = await ok(sb.auth.signUp({
      email: emailDoTelefone(telefone), password: senha,
      options: { data: { telefone, nome_completo, apelido } }
    }));
    if (!data.session) {
      // Se a confirmação por e-mail estiver ligada, não volta sessão
      const s = await sb.auth.signInWithPassword({ email: emailDoTelefone(telefone), password: senha });
      if (s.error) throw new Error(traduz(s.error));
    }
    return data;
  }
  const sair = () => sb.auth.signOut({ scope: "local" });   // sai só neste aparelho e só desta conta
  async function usuario() {
    const { data } = await sb.auth.getSession();
    return data.session?.user || null;
  }

  // ---------- Sistema ----------
  const config = () => ok(sb.from("config").select("*").eq("id", 1).maybeSingle());

  // ---------- Eu ----------
  async function eu() {
    const u = await usuario();
    if (!u) return null;
    return ok(sb.from("membros").select("*").eq("user_id", u.id).maybeSingle());
  }
  const meuPublico = (id) => ok(sb.from("membros_publico").select("*").eq("id", id).maybeSingle());
  const atualizarEu = (id, campos) => ok(sb.from("membros").update(campos).eq("id", id));

  async function enviarFoto(blob) {
    const u = await usuario();
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const caminho = `${u.id}/perfil.${ext}`;
    await ok(sb.storage.from("fotos").upload(caminho, blob, { upsert: true, contentType: blob.type, cacheControl: "3600" }));
    const { data } = sb.storage.from("fotos").getPublicUrl(caminho);
    return `${data.publicUrl}?v=${Date.now()}`;   // ?v= força o celular a mostrar a foto nova
  }

  // ---------- Servem juntos ----------
  // Pessoas que se declararam casadas e ainda não estão vinculadas
  const candidatosCasal = (meuId) => ok(sb.from("membros_publico").select("*")
    .eq("vinculo", "casal").is("grupo_id", null).neq("id", meuId).order("nome_completo"));
  // Qualquer pessoa sem vínculo (para família: filho/filha com conta)
  const candidatosFamilia = (meuId) => ok(sb.from("membros_publico").select("*")
    .is("grupo_id", null).neq("id", meuId).order("nome_completo"));
  const doGrupo = (grupoId) => ok(sb.from("membros_publico").select("*").eq("grupo_id", grupoId));
  const vincular = (outroId, tipo) => ok(sb.rpc("vincular", { p_outro: outroId, p_tipo: tipo }));
  const desvincular = () => ok(sb.rpc("desvincular"));

  // ---------- Filhos ----------
  const meusFilhos = (ids) => ok(sb.from("dependentes").select("*").in("responsavel_id", ids).order("criado_em"));
  const addFilho = (responsavel_id, nome_completo, apelido, aniversario = null) => ok(sb.from("dependentes").insert({ responsavel_id, nome_completo, apelido, ...(aniversario ? { aniversario } : {}) }));
  const atualizarFilho = (id, campos) => ok(sb.from("dependentes").update(campos).eq("id", id));
  const delFilho = (id) => ok(sb.from("dependentes").delete().eq("id", id));

  // ---------- Pastorais ----------
  const minhasPastorais = (membroId) => ok(sb.from("membro_pastorais").select("*").eq("membro_id", membroId));
  const addPastoral = (membro_id, nome, ano = null) => ok(sb.from("membro_pastorais").upsert({ membro_id, nome, ano }, { onConflict: "membro_id,nome" }));
  const delPastoral = (membroId, nome) => ok(sb.from("membro_pastorais").delete().eq("membro_id", membroId).eq("nome", nome));

  // ---------- Igrejas e celebrações ----------
  const igrejas = () => ok(sb.from("igrejas").select("*, horarios(*)").order("ordem").order("nome"));
  const excecoes = (desde) => ok(sb.from("horario_excecoes").select("*").gte("data", desde));
  const eventos = (desde) => ok(sb.from("eventos").select("*, igrejas(nome, maps_url)").gte("data", desde).order("data").order("hora_inicio"));

  // ---------- Disponibilidade ----------
  const minhaDisp = (membroId) => ok(sb.from("disponibilidade").select("*").eq("membro_id", membroId));
  async function salvarDisp(membroId, { horario_id = null, evento_id = null }, nivel) {
    const col = horario_id ? "horario_id" : "evento_id";
    const val = horario_id || evento_id;
    await ok(sb.from("disponibilidade").delete().eq("membro_id", membroId).eq(col, val));
    if (nivel === "pode" || nivel === "prefere") {
      await ok(sb.from("disponibilidade").insert({ membro_id: membroId, [col]: val, nivel }));
    }
  }

  // ---------- Escala (Etapa 5) ----------
  // Celebrações publicadas do 1º dia do mês atual em diante (as regras do banco filtram o resto)
  async function escala() {
    const d = new Date(); const inicio = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
    return ok(sb.from("celebracoes").select("*, alocacoes(*)").gte("data", inicio).order("data").order("hora_inicio"));
  }
  const todosPublicos = () => ok(sb.from("membros_publico").select("*"));
  const todosFilhos = () => ok(sb.from("dependentes").select("*"));
  const marcarPresenca = (alocacaoId, fui) => ok(sb.rpc("marcar_presenca", { p_alocacao: alocacaoId, p_fui: fui }));

  // ---------- Festividades ----------
  const festas = (desde) => ok(sb.from("festividades").select("*, igrejas(nome)").gte("data_fim", desde).order("data_inicio"));
  const minhasFestasFora = (membroId) => ok(sb.from("festividade_indisponivel").select("festividade_id").eq("membro_id", membroId));
  async function festaNaoPosso(membroId, festaId, naoPosso) {
    if (naoPosso) return ok(sb.from("festividade_indisponivel").upsert({ membro_id: membroId, festividade_id: festaId }, { onConflict: "membro_id,festividade_id" }));
    return ok(sb.from("festividade_indisponivel").delete().eq("membro_id", membroId).eq("festividade_id", festaId));
  }

  // ---------- Trocas (Etapa 7) ----------
  const trocasPendentes = () => ok(sb.from("trocas").select("*").eq("status", "pendente").order("criada_em"));
  const naoPosso = (alocacaoId, valor) => ok(sb.rpc("marcar_nao_posso", { p_alocacao: alocacaoId, p_valor: valor }));
  const pedirTroca = (alocacaoId, destinatarioId) => ok(sb.rpc("pedir_troca", { p_alocacao: alocacaoId, p_destinatario: destinatarioId }));
  const aceitarTroca = (trocaId, destinoId) => ok(sb.rpc("aceitar_troca", { p_troca: trocaId, p_destino: destinoId || null }));
  const responderTroca = (trocaId, status) => ok(sb.rpc("responder_troca", { p_troca: trocaId, p_status: status }));

  return { trocasPendentes, naoPosso, pedirTroca, aceitarTroca, responderTroca, escala, todosPublicos, todosFilhos, marcarPresenca, festas, minhasFestasFora, festaNaoPosso, sb, traduz, entrar, cadastrar, sair, usuario, config, eu, meuPublico, atualizarEu, enviarFoto,
    candidatosCasal, candidatosFamilia, doGrupo, vincular, desvincular,
    meusFilhos, addFilho, atualizarFilho, delFilho, minhasPastorais, addPastoral, delPastoral,
    igrejas, excecoes, eventos, minhaDisp, salvarDisp };
})();
