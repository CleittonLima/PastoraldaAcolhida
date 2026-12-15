/* =====================================================================
   ÁREA DO COORDENADOR
   Login (e-mail e senha de cada coordenador) → menu lateral com:
   Painel · Escala · Membros · Assiduidade · Igrejas · Eventos e festas · Histórico · Configurações
   ===================================================================== */
const { $, $$, esc } = UI;
const C = window.ACOLHIDA;
const sb = API.sb;
const raiz = $("#raiz");
const LOGO_PADRAO = "../icons/brasao.png";

const E = {               // estado (tudo que foi carregado do banco)
  config: null, nome: null,
  membros: [], grupos: [], dependentes: [], pastorais: [], disp: [],
  igrejas: [], excecoes: [], eventos: [], coords: [],
  secao: "painel", filtro: "todos", busca: ""
};

// Executa uma chamada ao banco e traduz o erro
async function q(promessa) {
  const { data, error } = await promessa;
  if (error) {
    let m = API.traduz(error);
    if (/duplicate key.*telefone/i.test(m)) m = "Esse telefone já está cadastrado.";
    else if (/duplicate key/i.test(m)) m = "Esse item já existe.";
    throw new Error(m);
  }
  return data;
}
// Registra no histórico (apaga sozinho depois de 7 dias)
function registrar(acao, detalhes = "") {
  sb.from("historico").insert({ coordenador: E.nome || "Coordenação", acao, detalhes }).then(() => {});
}
const logo = () => E.config?.logo_url || LOGO_PADRAO;
const hojeISO = () => UI.isoData(new Date());

/* ---------------------------------------------------------------------
   INÍCIO
   --------------------------------------------------------------------- */
async function iniciar() {
  try { E.config = await q(sb.from("config").select("*").eq("id", 1).maybeSingle()); } catch (e) { }
  $$(".splash img").forEach((i) => (i.src = logo()));
  const tirarSplash = () => { const s = $(".splash"); s && (s.classList.add("sai"), setTimeout(() => s.remove(), 600)); };

  // Veio do link do e-mail "esqueci minha senha"
  if (window.ACOLHIDA_ERRO_LINK) {
    history.replaceState(null, "", location.pathname);
    telaLogin(); tirarSplash();
    return UI.aviso("O link expirou ou já foi usado. Peça outro em \"Esqueci minha senha\".", "erro");
  }
  if (window.ACOLHIDA_RECUPERACAO) {
    await API.usuario();   // espera o Supabase ler o link
    history.replaceState(null, "", location.pathname);
    telaNovaSenha(); tirarSplash(); return;
  }

  const u = await API.usuario();
  if (u && (await entrarComoCoordenador())) await abrirPainel();
  else { if (u) await API.sair(); telaLogin(); }
  tirarSplash();
}

// Confere se a conta logada é de coordenador e pega o nome dela
async function entrarComoCoordenador() {
  try {
    if (!(await q(sb.rpc("is_coord")))) return false;
    const u = await API.usuario();
    const eu = await q(sb.from("coordenadores").select("*").eq("user_id", u.id).maybeSingle());
    E.nome = eu?.nome || u.email.split("@")[0];
    E.email = u.email;
    E.uid = u.id;
    return true;
  } catch (e) { return false; }
}

/* ---------- Login (e-mail e senha de cada coordenador) ---------- */
function moldeEntrada(titulo, sub, miolo) {
  return `<div class="entrada">
    <div class="entrada-topo"><img src="${esc(logo())}" alt=""><h1>${titulo}</h1><p>${sub}</p></div>
    <div class="entrada-corpo"><div class="miolo">${miolo}</div></div></div>`;
}

function telaLogin() {
  raiz.innerHTML = moldeEntrada("Coordenação", esc(E.config?.nome_sistema || "Pastoral da Acolhida"), `
      <h2 class="passo-titulo">Área do coordenador 🔐</h2>
      <p class="passo-sub">Entre com seu e-mail e sua senha.</p>
      <div class="campo"><label>E-mail</label>
        <div class="entrada-campo"><input id="email" type="email" inputmode="email" autocomplete="username" placeholder="seuemail@gmail.com"></div></div>
      <div class="campo"><label>Senha</label>
        <div class="entrada-campo"><input id="senha" type="password" autocomplete="current-password" placeholder="••••••">
        <button class="olho" id="olho" type="button">${ICONES.olho}</button></div></div>
      <button class="btn btn-primario btn-bloco" id="entrar">Entrar</button>
      <p class="separador"><button class="link-btn" id="esqueci">Esqueci minha senha</button></p>
      <p class="separador"><a href="../index.html" class="link-coord">← Voltar para o app dos membros</a></p>`);
  const em = $("#email"), s = $("#senha");
  em.value = localStorage.getItem("acolhida-coord-email") || "";
  (em.value ? s : em).focus();
  $("#olho").onclick = () => (s.type = s.type === "password" ? "text" : "password");
  const entrar = () => UI.carregando($("#entrar"), async () => {
    const email = em.value.trim().toLowerCase();
    if (!email || !s.value) return UI.aviso("Preencha o e-mail e a senha.", "erro");
    try {
      await q(sb.auth.signInWithPassword({ email, password: s.value }));
      if (!(await entrarComoCoordenador())) { await API.sair(); throw new Error("Essa conta não é de coordenador."); }
      localStorage.setItem("acolhida-coord-email", email);
      await abrirPainel();
    } catch (e) { UI.aviso(/incorretos/.test(e.message) ? "E-mail ou senha incorretos." : e.message, "erro"); s.select(); }
  });
  $("#entrar").onclick = entrar;
  s.onkeydown = (e) => { if (e.key === "Enter") entrar(); };   // chaves {} evitam bloquear as outras teclas
  $("#esqueci").onclick = () => esqueciSenha(em.value.trim());
}

// Manda um e-mail com o link para criar uma senha nova
function esqueciSenha(emailInicial = "") {
  UI.folha(`<h3>Esqueci minha senha</h3><p class="sub">Você vai receber um link no e-mail para criar uma senha nova. Olhe também o spam.</p>
    <div class="campo"><label>Seu e-mail de coordenador</label><div class="entrada-campo"><input id="re" type="email" inputmode="email" value="${esc(emailInicial)}"></div></div>
    <button class="btn btn-primario btn-bloco" id="rs">Enviar link</button>`, {
    aoAbrir: (f, fechar) => {
      setTimeout(() => $("#re", f).focus(), 350);
      $("#rs", f).onclick = () => UI.carregando($("#rs", f), async () => {
        const email = $("#re", f).value.trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) return UI.aviso("Digite um e-mail válido.", "erro");
        try {
          await q(sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
          fechar();
          UI.folha(`<h3>Pronto! 📩</h3><p class="sub">Se esse e-mail for de um coordenador, o link chega em alguns minutos (olhe o spam). Abra o link <b>neste aparelho</b>.</p>
            <button class="btn btn-primario btn-bloco" data-fechar>Entendi</button>`);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

// Tela que abre pelo link do e-mail
function telaNovaSenha() {
  raiz.innerHTML = moldeEntrada("Nova senha", "Coordenação", `
      <h2 class="passo-titulo">Crie sua senha nova 🔑</h2>
      <p class="passo-sub">Mínimo de 6 caracteres.</p>
      <div class="campo"><label>Nova senha</label><div class="entrada-campo"><input id="n1" type="password" autocomplete="new-password"></div></div>
      <div class="campo"><label>Repita</label><div class="entrada-campo"><input id="n2" type="password" autocomplete="new-password"></div></div>
      <button class="btn btn-primario btn-bloco" id="ok">Salvar e entrar</button>`);
  $("#n1").focus();
  $("#ok").onclick = () => UI.carregando($("#ok"), async () => {
    const a = $("#n1").value, b = $("#n2").value;
    if (a.length < 6) return UI.aviso("A senha precisa ter pelo menos 6 caracteres.", "erro");
    if (a !== b) return UI.aviso("As senhas não são iguais.", "erro");
    try {
      if (!(await API.usuario())) throw new Error("O link expirou. Peça outro em \"Esqueci minha senha\".");
      await q(sb.auth.updateUser({ password: a }));
      if (!(await entrarComoCoordenador())) { await API.sair(); throw new Error("Essa conta não é de coordenador."); }
      registrar("Senha redefinida pelo e-mail");
      UI.aviso("Senha nova salva! 🎉", "ok");
      await abrirPainel();
    } catch (e) { UI.aviso(e.message, "erro"); }
  });
}

/* ---------------------------------------------------------------------
   ESTRUTURA (menu lateral)
   --------------------------------------------------------------------- */
const SECOES = [
  ["painel", "📊", "Painel"], ["pedidos", "🆕", "Pedidos de entrada"], ["escala", "🗓️", "Escala"], ["membros", "👥", "Membros"], ["assiduidade", "📈", "Assiduidade"], ["aniversarios", "🎂", "Aniversariantes"],
  ["igrejas", "⛪", "Igrejas"], ["eventos", "🎉", "Eventos e festas"], ["historico", "🕘", "Histórico"], ["config", "⚙️", "Configurações"], ["guia", "❓", "Guia do coordenador"]
];

async function abrirPainel() {
  raiz.innerHTML = `<div class="cortina" id="cortina"></div>
    <aside class="lateral" id="lateral">
      <div class="marca"><img src="${esc(logo())}" alt=""><div><b>Coordenação</b><small>${esc(E.config?.nome_sistema || "")}</small></div></div>
      ${SECOES.map(([id, i, t]) => `<button class="menu-item" data-s="${id}"><span class="i">${i}</span>${t}</button>`).join("")}
      <div class="rodape-lateral">
        <div class="quem">Logado como <b>${esc(E.nome)}</b></div>
        <a class="menu-item" id="ir-perfil" href="../index.html#app"><span class="i">📱</span>Ir para o meu perfil</a>
        <button class="menu-item" id="sair"><span class="i">🚪</span>Sair</button>
      </div>
    </aside>
    <div class="app">
      <header class="topo" id="topo"><button class="hamburguer" id="abrir-menu" aria-label="Menu">☰</button>
        <div class="titulos"><h2 id="titulo"></h2></div></header>
      <main class="conteudo" id="secao"></main>
    </div>`;
  const menu = (on) => { $("#lateral").classList.toggle("aberta", on); $("#cortina").classList.toggle("on", on); };
  $("#abrir-menu").onclick = () => menu(true);
  $("#cortina").onclick = () => menu(false);
  $$(".lateral [data-s]").forEach((b) => (b.onclick = () => { menu(false); ir(b.dataset.s); }));
  $("#sair").onclick = async () => {
    if (!(await UI.confirmar("Sair da coordenação?", "Sai só da área da coordenação. Se você também usa o app como membro, seu perfil continua aberto. Para voltar aqui, vai precisar da senha.", "Sair", "btn-perigo"))) return;
    await API.sair(); telaLogin();
  };
  window.addEventListener("scroll", () => $("#topo")?.classList.toggle("rolou", scrollY > 4), { passive: true });
  $("#secao").innerHTML = `<div class="esqueleto" style="height:120px;margin-top:10px"></div>`;
  await carregar();
  ir(E.secao);
}

async function carregar() {
  try {
    const [cfg, membros, grupos, deps, past, disp, igrejas, exc, evs] = await Promise.all([
      q(sb.from("config").select("*").eq("id", 1).maybeSingle()),
      q(sb.from("membros").select("*").order("nome_completo")),
      q(sb.from("grupos").select("*")),
      q(sb.from("dependentes").select("*").order("criado_em")),
      q(sb.from("membro_pastorais").select("*")),
      q(sb.from("disponibilidade").select("*")),
      q(sb.from("igrejas").select("*, horarios(*)").order("ordem").order("nome")),
      q(sb.from("horario_excecoes").select("*").gte("data", hojeISO()).order("data")),
      q(sb.from("eventos").select("*").order("data").order("hora_inicio"))
    ]);
    // Membros = aprovados. Quem aguarda ou foi bloqueado fica em "Pedidos de entrada".
    const aprov = membros.filter((m) => !m.status || m.status === "aprovado");
    const ids = new Set(aprov.map((m) => m.id));
    E.pedidos = membros.filter((m) => m.status && m.status !== "aprovado");
    Object.assign(E, { config: cfg, membros: aprov, grupos, dependentes: deps.filter((d) => ids.has(d.responsavel_id)), pastorais: past, disp, igrejas, excecoes: exc, eventos: evs });
  } catch (e) { UI.aviso(e.message, "erro"); }
}

function ir(secao) {
  E.secao = secao;
  $$(".lateral [data-s]").forEach((b) => b.classList.toggle("ativo", b.dataset.s === secao));
  $("#titulo").textContent = SECOES.find((s) => s[0] === secao)[2];
  const el = $("#secao");
  el.innerHTML = `<div class="aba" id="sec"></div>`;
  window.scrollTo({ top: 0 });
  atualizarContadorPedidos();
  ({ painel: secPainel, pedidos: secPedidos, membros: secMembros, igrejas: secIgrejas, eventos: secEventos, assiduidade: secAssiduidade, aniversarios: secAniversarios, guia: (el) => { el.innerHTML = `<p class="sub" style="margin:0 0 14px">Tudo o que o coordenador precisa saber. Toque num tema para abrir.</p><div style="max-width:760px">${GUIA.html(GUIA.COORD)}</div>`; },
     escala: secEscala, historico: secHistorico, config: secConfig })[secao]($("#sec"));
}
const recarregarSecao = async () => { await carregar(); ir(E.secao); };

// Textos da tela de espera (vazio ou igual ao padrão → guarda null e usa o padrão)
function textosEspera(el) {
  const v = (id, padrao) => { const t = $(id, el).value.trim(); return t && t !== padrao ? t : null; };
  return { espera_titulo: v("#c-esp-tit", UI.ESPERA.titulo), espera_texto: v("#c-esp-txt", UI.ESPERA.texto),
           espera_rodape: v("#c-esp-rod", UI.ESPERA.rodape), msg_bloqueado: v("#c-bloq", UI.ESPERA.bloqueado) };
}

/* ---------- Ajudantes de membros ---------- */
const membro = (id) => E.membros.find((m) => m.id === id);
function categoria(m) {
  if (m.grupo_id) return E.grupos.find((g) => g.id === m.grupo_id)?.tipo || "casal";
  if (E.dependentes.some((d) => d.responsavel_id === m.id)) return "familia";
  return "jovem";
}
const CAT = { jovem: ["🙋", "Individual"], casal: ["💍", "Casal"], familia: ["👨‍👩‍👧", "Família"] };
function avatar(m, cls = "sm") {
  return `<div class="avatar ${cls}" ${m.foto_url ? `style="background-image:url('${esc(m.foto_url)}')"` : ""}>${m.foto_url ? "" : UI.iniciais(m.apelido)}</div>`;
}

/* =====================================================================
   PAINEL
   ===================================================================== */
function secPainel(el) {
  const ativos = E.membros.filter((m) => m.ativo);
  const semFoto = E.membros.filter((m) => !m.foto_url);
  const comDisp = new Set(E.disp.map((d) => d.membro_id));
  const semDisp = ativos.filter((m) => !comDisp.has(m.id));
  const semApp = E.membros.filter((m) => !m.user_id);
  const casais = E.grupos.filter((g) => g.tipo === "casal").length;
  const igSemHorario = E.igrejas.filter((i) => i.ativa && !(i.horarios || []).some((h) => h.ativo));
  const prox = UI.proximas({ igrejas: E.igrejas, excecoes: E.excecoes, eventos: E.eventos, duracaoMin: E.config?.duracao_padrao_min || 90, qtd: 6 });

  const alerta = (ico, txt, acao, cls = "") => `<div class="alerta ${cls}"><span class="ico">${ico}</span><span>${txt}</span>${acao || ""}</div>`;
  el.innerHTML = `<div class="entra-lista">
    <div class="numeros">
      <div class="numero"><span class="i">👥</span><b>${ativos.length}</b><small>Membros ativos</small></div>
      <div class="numero ouro"><span class="i">💍</span><b>${casais}</b><small>Casais</small></div>
      <div class="numero verde"><span class="i">⛪</span><b>${E.igrejas.filter((i) => i.ativa).length}</b><small>Igrejas ativas</small></div>
      <div class="numero vinho"><span class="i">⏸️</span><b>${E.membros.length - ativos.length}</b><small>Inativos</small></div>
    </div>
    ${pedidosAguardando().length ? alerta("🆕", `<b>${pedidosAguardando().length}</b> pessoa(s) pediram para entrar na Acolhida.`, `<button class="btn btn-ouro btn-sm" data-ir="pedidos">Ver</button>`, "vinho") : ""}
    ${igSemHorario.length ? alerta("⛪", `${igSemHorario.length} igreja(s) sem horário: ${igSemHorario.map((i) => esc(i.nome)).join(", ")}`, `<button class="btn btn-ouro btn-sm" data-ir="igrejas">Ver</button>`, "vinho") : ""}
    ${semDisp.length ? alerta("📍", `${semDisp.length} membro(s) ativo(s) ainda não marcaram onde podem servir.`, `<button class="btn btn-ouro btn-sm" data-f="semdisp">Ver</button>`) : ""}
    ${semFoto.length ? alerta("📸", `${semFoto.length} membro(s) sem foto.`, `<button class="btn btn-ouro btn-sm" data-f="semfoto">Ver</button>`) : ""}
    ${semApp.length ? alerta("📵", `${semApp.length} membro(s) cadastrado(s) sem conta no app.`, `<button class="btn btn-ouro btn-sm" data-f="semapp">Ver</button>`) : ""}
    <div class="grade-2">
      <div class="cartao"><h3>⏰ Próximas celebrações</h3>
        ${prox.length ? prox.map((c) => `<div class="cel"><div class="cel-data ${UI.quando(c.inicio) === "Hoje" ? "hoje" : ""}"><b>${c.inicio.getDate()}</b><small>${UI.MESES_CURTOS[c.inicio.getMonth()]}</small></div>
          <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.quando(c.inicio)} · ${UI.hora(`${c.inicio.getHours()}:${String(c.inicio.getMinutes()).padStart(2, "0")}`)}</small></div></div>`).join("")
          : `<div class="vazio"><div class="ico">⛪</div><b>Nenhuma celebração</b>Cadastre as igrejas e os horários.</div>`}
      </div>
      <div class="cartao"><h3>⚡ Atalhos</h3>
        <button class="item" data-ir="membros"><span class="ico">➕</span><span class="txt"><b>Cadastrar membro</b><small>Para quem não tem celular</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="igrejas"><span class="ico">⛪</span><span class="txt"><b>Igrejas e horários</b><small>Vagas, exceções, reforma</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="eventos"><span class="ico">⭐</span><span class="txt"><b>Novo evento</b><small>Missa extra, datas especiais</small></span><span class="seta">${ICONES.seta}</span></button>
        <button class="item" data-ir="config"><span class="ico">⚙️</span><span class="txt"><b>Configurações</b><small>Logo, frase, grupo, senha</small></span><span class="seta">${ICONES.seta}</span></button>
      </div>
    </div>
  </div>`;
  $$("[data-ir]", el).forEach((b) => (b.onclick = () => ir(b.dataset.ir)));
  $$("[data-f]", el).forEach((b) => (b.onclick = () => { E.filtro = b.dataset.f; ir("membros"); }));
  // Quem não pode ir e ainda não conseguiu troca (carrega em segundo plano)
  q(sb.from("alocacoes").select("*, celebracoes(*)").eq("nao_pode", true)).then((lst) => {
    const hoje = hojeISO();
    const pend = (lst || []).filter((a) => a.celebracoes && a.celebracoes.data >= hoje)
      .sort((x, y) => (x.celebracoes.data + x.celebracoes.hora_inicio).localeCompare(y.celebracoes.data + y.celebracoes.hora_inicio));
    if (!pend.length || E.secao !== "painel") return;
    const box = document.createElement("div");
    box.className = "cartao nao-pode-painel";
    box.innerHTML = `<h3>🙋 Não podem ir e ainda sem troca <span class="chip vinho" style="margin-left:auto">${pend.length}</span></h3>
      ${pend.map((a) => {
        const c = a.celebracoes, u = unidadeDe(a), tel = u?.membros?.[0]?.telefone;
        return `<div class="pessoa">${avatarUnidade(u)}<div class="txt"><b>${esc(nomeUnidade(a))}</b>
          <small>${esc(c.titulo)} · ${dataBonita(c.data)} · ${UI.hora(c.hora_inicio)}</small></div>
          ${tel ? `<a class="icone-btn" href="https://wa.me/${esc(tel)}" target="_blank" rel="noopener" title="WhatsApp">💬</a>` : ""}
          <button class="icone-btn" data-ver="${c.data}" title="Trocar na escala">🔁</button></div>`;
      }).join("")}
      <p class="dica" style="margin:8px 4px 0">Toque em 🔁 para abrir a escala e trocar a pessoa, ou em 💬 para falar com ela.</p>`;
    el.querySelector(".numeros")?.after(box);
    box.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => {
      const [ano, mes] = b.dataset.ver.split("-").map(Number);
      const esc_ = (E.escalas || []).find((x) => x.ano === ano && x.mes === mes);
      ESC.ano = esc_ ? ano : ESC.ano; ESC.mes = esc_ ? mes : ESC.mes;
      ir("escala");
    }));
  }).catch(() => {});
  // Alerta de assiduidade (carrega em segundo plano)
  carregarEtapa5().then(() => {
    const est = estatisticas();
    const ur = est.filter((x) => x.nivel === "urgente").length, at = est.filter((x) => x.nivel === "atencao").length;
    if (!(ur + at) || E.secao !== "painel") return;
    const box = document.createElement("div");
    box.className = `alerta ${ur ? "vinho" : ""}`;
    box.innerHTML = `<span class="ico">${ur ? "🚨" : "⚠️"}</span><span>${ur ? `${ur} em urgente (5+ faltas seguidas)` : ""}${ur && at ? " e " : ""}${at ? `${at} em atenção (3+ faltas seguidas)` : ""}.</span><button class="btn btn-ouro btn-sm">Ver</button>`;
    box.querySelector("button").onclick = () => { ABA_AS = ur ? "urgente" : "atencao"; ir("assiduidade"); };
    el.querySelector(".numeros")?.after(box);
  });
}

/* =====================================================================
   MEMBROS
   ===================================================================== */
const FILTROS = [
  ["todos", "Todos", () => true],
  ["jovem", "🙋 Individuais", (m) => categoria(m) === "jovem"],
  ["casal", "💍 Casais", (m) => categoria(m) === "casal"],
  ["familia", "👨‍👩‍👧 Famílias", (m) => categoria(m) === "familia"],
  ["inativos", "⏸️ Inativos", (m) => !m.ativo],
  ["semfoto", "📸 Sem foto", (m) => !m.foto_url],
  ["semdisp", "📍 Sem disponibilidade", (m) => !E.disp.some((d) => d.membro_id === m.id)],
  ["semapp", "📵 Sem app", (m) => !m.user_id]
];

function secMembros(el) {
  el.innerHTML = `
    <div class="ferramentas">
      <div class="entrada-campo"><input id="busca" placeholder="🔎 Buscar por nome ou telefone" value="${esc(E.busca)}"></div>
      <button class="btn btn-primario" id="novo">+ Novo</button>
    </div>
    <div class="filtros" id="filtros"></div>
    <div class="lista-membros" id="lista"></div>`;
  const desenhar = () => {
    $("#filtros", el).innerHTML = FILTROS.map(([id, t, f]) =>
      `<button class="tag ${E.filtro === id ? "on" : ""}" data-f="${id}">${t}<small>${E.membros.filter(f).length}</small></button>`).join("");
    $$("[data-f]", el).forEach((b) => (b.onclick = () => { E.filtro = b.dataset.f; desenhar(); }));
    const f = FILTROS.find((x) => x[0] === E.filtro)[2];
    const busca = E.busca.toLowerCase(), num = UI.soNumeros(E.busca);
    const lista = E.membros.filter(f).filter((m) => !busca ||
      m.nome_completo.toLowerCase().includes(busca) || m.apelido.toLowerCase().includes(busca) || (num && m.telefone.includes(num)));
    $("#lista", el).innerHTML = lista.length ? lista.map((m) => {
      const [ci, ct] = CAT[categoria(m)];
      const par = m.grupo_id ? E.membros.filter((x) => x.grupo_id === m.grupo_id && x.id !== m.id).map((x) => x.apelido).join(", ") : "";
      return `<button class="membro-card ${m.ativo ? "" : "inativo"}" data-id="${m.id}">${avatar(m)}
        <span class="txt"><b>${esc(m.apelido)}${par ? ` <small style="font-weight:600">+ ${esc(par)}</small>` : ""}</b>
        <small>${esc(m.nome_completo)} · ${esc(UI.telefoneBonito(m.telefone))}</small>
        <span class="chips"><span class="chip">${ci} ${ct}</span>${m.ativo ? "" : `<span class="chip vinho">Inativo</span>`}${m.user_id ? "" : `<span class="chip ouro">Sem app</span>`}</span></span>
        <span class="seta">${ICONES.seta}</span></button>`;
    }).join("") : `<div class="cartao"><div class="vazio"><div class="ico">🔎</div><b>Ninguém encontrado</b>Tente outro filtro ou busca.</div></div>`;
    $$(".membro-card", el).forEach((b) => (b.onclick = () => painelMembro(b.dataset.id)));
  };
  desenhar();
  $("#busca", el).oninput = (e) => { E.busca = e.target.value; desenhar(); };
  $("#novo", el).onclick = novoMembro;
}

function novoMembro() {
  UI.folha(`<h3>Novo membro</h3><p class="sub">Para quem não tem celular ou precisa de ajuda. Se a pessoa criar conta depois com o mesmo telefone, a conta é ligada a este cadastro.</p>
    <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input id="n"></div></div>
    <div class="campo"><label>Como quer ser chamado(a)?</label><div class="entrada-campo"><input id="a" maxlength="30"></div></div>
    <div class="campo"><label>Telefone</label><div class="entrada-campo"><span class="prefixo">+55</span><input id="t" type="tel" inputmode="numeric" placeholder="(87) 9 9999-9999"></div></div>
    <button class="btn btn-primario btn-bloco" id="salvar">Cadastrar</button>`, {
    aoAbrir: (f, fechar) => {
      const n = $("#n", f), a = $("#a", f), t = $("#t", f);
      UI.mascaraTelefone(t);
      let mexeu = false; a.oninput = () => (mexeu = true);
      n.oninput = () => { if (!mexeu) a.value = n.value.trim().split(/\s+/)[0] || ""; };
      setTimeout(() => n.focus(), 350);
      $("#salvar", f).onclick = () => UI.carregando($("#salvar", f), async () => {
        const nome = n.value.trim().replace(/\s+/g, " ");
        if (nome.split(" ").length < 2) return UI.aviso("Escreva nome e sobrenome.", "erro");
        if (!a.value.trim()) return UI.aviso("Escreva como quer ser chamado(a).", "erro");
        if (!UI.telefoneValido(t.value)) return UI.aviso("Telefone inválido. Ex.: (87) 9 9999-9999", "erro");
        try {
          const [novo] = await q(sb.from("membros").insert({ nome_completo: nome, apelido: a.value.trim(), telefone: "55" + UI.soNumeros(t.value) }).select());
          registrar("Membro cadastrado", nome);
          fechar(); UI.aviso("Membro cadastrado!", "ok");
          await recarregarSecao(); painelMembro(novo.id);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

/* ---------- Ficha do membro ---------- */
function painelMembro(id) {
  const m = membro(id);
  if (!m) return;
  UI.painel(m.apelido, `<div id="ficha"></div>`, (p, { salvo, fechar }) => desenharFicha($("#ficha", p), id, salvo, fechar));
}

function desenharFicha(el, id, salvo, fecharPainel) {
  const m = membro(id);
  if (!m) return fecharPainel();
  const doGrupo = m.grupo_id ? E.membros.filter((x) => x.grupo_id === m.grupo_id && x.id !== m.id) : [];
  const idsFamilia = [m.id, ...doGrupo.map((x) => x.id)];
  const filhos = E.dependentes.filter((d) => idsFamilia.includes(d.responsavel_id));
  const past = E.pastorais.filter((x) => x.membro_id === m.id);
  const disp = E.disp.filter((d) => d.membro_id === m.id);
  const nomeHorario = (hid) => {
    for (const ig of E.igrejas) { const h = (ig.horarios || []).find((x) => x.id === hid); if (h) return `${ig.nome} · ${UI.descreverHorario(h, true)}`; }
    const ev = E.eventos.find((x) => x.id === hid); return ev ? ev.titulo : "—";
  };
  const [ci, ct] = CAT[categoria(m)];
  const reabrir = async (msg) => { await carregar(); if (msg) UI.aviso(msg, "ok"); salvo(); desenharFicha(el, id, salvo, fecharPainel); if (E.secao === "membros") ir("membros"); };

  el.innerHTML = `<div class="entra-lista">
    <section class="perfil-capa"><div class="perfil-linha">
      <div class="avatar" id="foto" style="cursor:pointer;${m.foto_url ? `background-image:url('${esc(m.foto_url)}')` : ""}">${m.foto_url ? "" : UI.iniciais(m.apelido)}</div>
      <div style="min-width:0"><h1>${esc(m.apelido)}</h1><p class="ola">${esc(m.nome_completo)}</p>
        <div class="chips"><span class="chip">${ci} ${ct}</span>${m.user_id ? `<span class="chip">📱 Tem app</span>` : `<span class="chip">📵 Sem app</span>`}</div></div>
    </div></section>

    <div class="cartao"><h3>✏️ Dados</h3>
      <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input id="f-nome" value="${esc(m.nome_completo)}"></div></div>
      <div class="campo"><label>Como quer ser chamado(a)</label><div class="entrada-campo"><input id="f-apelido" value="${esc(m.apelido)}" maxlength="30"></div></div>
      <div class="campo"><label>Telefone</label><div class="entrada-campo"><span class="prefixo">+55</span><input id="f-tel" type="tel" inputmode="numeric" value="${esc(UI.formatarTelefone(m.telefone.slice(2)))}"></div>
        ${m.user_id ? `<p class="dica" data-fixa="1">Mudar o telefone muda também o login da pessoa.</p>` : ""}</div>
      <button class="btn btn-primario btn-bloco" id="salvar">Salvar dados</button>
    </div>

    <div class="cartao">
      <div class="item" style="cursor:default"><span class="ico">⏸️</span><span class="txt"><b>Inativo</b><small>Fica fora das próximas escalas</small></span>
        <label class="switch"><input type="checkbox" id="inativo" ${m.ativo ? "" : "checked"}><span></span></label></div>
      <a class="item" href="https://wa.me/${esc(m.telefone)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><span class="ico">💬</span><span class="txt"><b>Chamar no WhatsApp</b><small>${esc(UI.telefoneBonito(m.telefone))}</small></span><span class="seta">${ICONES.seta}</span></a>
      ${m.user_id ? `<button class="item" id="senha"><span class="ico">🔑</span><span class="txt"><b>Redefinir senha</b><small>Para quem esqueceu</small></span><span class="seta">${ICONES.seta}</span></button>` : ""}
    </div>

    <div class="cartao"><h3>🤝 Servem juntos</h3>
      ${doGrupo.length ? doGrupo.map((x) => `<div class="pessoa">${avatar(x)}<div class="txt"><b>${esc(x.apelido)}</b><small>${esc(x.nome_completo)}</small></div>
          <button class="btn btn-perigo btn-sm" data-sair="${x.id}">Tirar</button></div>`).join("")
        : `<p style="color:var(--texto-2);margin:0 0 10px">${m.vinculo === "casal" ? "Disse que é casado(a), mas o esposo(a) ainda não foi vinculado." : "Não está vinculado(a) a ninguém."}</p>`}
      <div class="acoes" style="margin-top:12px;flex-wrap:wrap">
        ${m.grupo_id ? `<button class="btn btn-claro btn-sm" id="sair-grupo">Tirar ${esc(m.apelido)} do grupo</button>
           ${categoria(m) === "familia" ? `<button class="btn btn-claro btn-sm" data-vinc="familia">+ Adicionar à família</button>` : ""}`
        : `<button class="btn btn-claro btn-sm" data-vinc="casal">💍 Vincular casal</button><button class="btn btn-claro btn-sm" data-vinc="familia">👨‍👩‍👧 Vincular família</button>`}
      </div>
    </div>

    <div class="cartao"><h3>🧒 Filhos sem conta</h3>
      ${filhos.map((f) => `<div class="pessoa"><div class="avatar sm">${UI.iniciais(f.apelido)}</div><div class="txt"><b>${esc(f.apelido)}</b><small>${esc(f.nome_completo)}</small></div>
        <button class="btn btn-perigo btn-sm" data-delf="${f.id}">Remover</button></div>`).join("") || `<p style="color:var(--texto-2);margin:0">Nenhum.</p>`}
      <button class="btn btn-claro btn-bloco btn-sm" id="add-filho" style="margin-top:12px">+ ${filhos.length ? "Adicionar outro" : "Adicionar filho(a)"}</button>
    </div>

    <div class="grade-2">
      <div class="cartao"><h3>✝️ Pastorais</h3>
        <div class="chips">${past.map((x) => `<span class="chip">${esc(x.nome)}${x.ano ? ` · ${x.ano}` : ""}</span>`).join("") || `<span style="color:var(--texto-2)">Nenhuma marcada.</span>`}</div></div>
      <div class="cartao"><h3>📍 Disponibilidade</h3>
        ${disp.length ? disp.sort((a, b) => (a.nivel === "prefere" ? -1 : 1)).map((d) => `<div style="padding:4px 0"><span class="chip ${d.nivel === "prefere" ? "ouro" : "verde"}">${d.nivel === "prefere" ? "Prefere" : "Pode"}</span> ${esc(nomeHorario(d.horario_id || d.evento_id))}</div>`).join("")
          : `<span style="color:var(--texto-2)">Ainda não marcou.</span>`}</div>
    </div>

    <button class="btn btn-perigo btn-bloco" id="excluir">🗑️ Excluir membro</button>
  </div>`;

  // Foto
  $("#foto", el).onclick = () => UI.folha(`<h3>Foto de ${esc(m.apelido)}</h3><p class="sub">Tire agora ou escolha da galeria.</p>
    <div class="foto-botoes"><button class="btn btn-claro" data-c="1">📷 Câmera</button><button class="btn btn-claro" data-c="0">🖼️ Galeria</button></div>
    ${m.foto_url ? `<button class="btn btn-perigo btn-bloco btn-sm" id="tirar-foto" style="margin-top:10px">Remover foto</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      $$("[data-c]", f).forEach((b) => (b.onclick = async () => {
        const arq = await UI.escolherFoto(b.dataset.c === "1"); if (!arq) return; fechar();
        try {
          const blob = await UI.recortar(arq, { forma: "circulo", titulo: `Foto de ${m.apelido}` });
          if (!blob) return;
          const caminho = `membros/${m.id}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
          await q(sb.storage.from("fotos").upload(caminho, blob, { upsert: true, contentType: blob.type }));
          const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl + "?v=" + Date.now();
          await q(sb.from("membros").update({ foto_url: url }).eq("id", m.id));
          registrar("Foto alterada", m.apelido); reabrir("Foto atualizada!");
        } catch (e) { UI.aviso(e.message, "erro"); }
      }));
      const t = $("#tirar-foto", f);
      if (t) t.onclick = async () => { fechar(); try { await q(sb.from("membros").update({ foto_url: null }).eq("id", m.id)); registrar("Foto removida", m.apelido); reabrir("Foto removida."); } catch (e) { UI.aviso(e.message, "erro"); } };
    }
  });

  // Dados
  UI.mascaraTelefone($("#f-tel", el));
  $("#salvar", el).onclick = () => UI.carregando($("#salvar", el), async () => {
    const nome = $("#f-nome", el).value.trim().replace(/\s+/g, " ");
    const apelido = $("#f-apelido", el).value.trim();
    const tel = $("#f-tel", el).value;
    if (nome.split(" ").length < 2) return UI.aviso("Escreva nome e sobrenome.", "erro");
    if (!apelido) return UI.aviso("Escreva como quer ser chamado(a).", "erro");
    if (!UI.telefoneValido(tel)) return UI.aviso("Telefone inválido.", "erro");
    const novo = { nome_completo: nome, apelido, telefone: "55" + UI.soNumeros(tel) };
    const mudou = Object.keys(novo).filter((k) => novo[k] !== m[k]);
    if (!mudou.length) return UI.aviso("Nada mudou.");
    try {
      await q(sb.from("membros").update(novo).eq("id", m.id));
      registrar("Dados alterados", `${m.apelido}: ${mudou.map((k) => ({ nome_completo: "nome", apelido: "apelido", telefone: "telefone" }[k])).join(", ")}`);
      reabrir("Dados salvos!");
    } catch (e) { UI.aviso(e.message, "erro"); }
  });

  // Inativo
  $("#inativo", el).onchange = async (e) => {
    const ativo = !e.target.checked;
    try { await q(sb.from("membros").update({ ativo }).eq("id", m.id)); registrar(ativo ? "Membro ativado" : "Membro inativado", m.apelido); reabrir(); }
    catch (err) { e.target.checked = !e.target.checked; UI.aviso(err.message, "erro"); }
  };

  // Senha
  const bs = $("#senha", el);
  if (bs) bs.onclick = () => UI.folha(`<h3>Nova senha de ${esc(m.apelido)}</h3><p class="sub">6 números. Depois avise a pessoa pelo WhatsApp.</p>
      <div class="pin" id="np"></div><div class="acoes"><button class="btn btn-primario btn-bloco" id="ns">Redefinir</button></div>`, {
    aoAbrir: (f, fechar) => {
      const pin = UI.pin($("#np", f)); setTimeout(() => pin.focar(), 350);
      $("#ns", f).onclick = () => UI.carregando($("#ns", f), async () => {
        const s = pin.valor();
        if (s.length !== 6) return UI.aviso("A senha precisa ter 6 números.", "erro");
        try {
          await q(sb.rpc("coord_redefinir_senha", { p_membro: m.id, p_senha: s }));
          registrar("Senha redefinida", m.apelido); fechar();
          UI.folha(`<h3>Senha redefinida ✅</h3><p class="sub">A nova senha de ${esc(m.apelido)} é <b style="font-size:20px;letter-spacing:.2em">${s}</b></p>
            <a class="btn btn-verde btn-bloco" target="_blank" rel="noopener" href="https://wa.me/${esc(m.telefone)}?text=${encodeURIComponent(`Olá, ${m.apelido}! Sua nova senha do app da Acolhida é: ${s}`)}">💬 Enviar pelo WhatsApp</a>`);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });

  // Servem juntos
  $$("[data-sair]", el).forEach((b) => (b.onclick = async () => {
    const x = membro(b.dataset.sair);
    if (!(await UI.confirmar("Tirar do grupo?", `${x.apelido} deixa de ser escalado(a) junto com ${m.apelido}.`, "Tirar", "btn-perigo"))) return;
    try { await q(sb.rpc("coord_desvincular", { p_membro: x.id })); registrar("Vínculo desfeito", `${m.apelido} / ${x.apelido}`); reabrir("Pronto."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  const sg = $("#sair-grupo", el);
  if (sg) sg.onclick = async () => {
    if (!(await UI.confirmar("Tirar do grupo?", `${m.apelido} passa a servir sozinho(a).`, "Tirar", "btn-perigo"))) return;
    try { await q(sb.rpc("coord_desvincular", { p_membro: m.id })); registrar("Vínculo desfeito", m.apelido); reabrir("Pronto."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
  $$("[data-vinc]", el).forEach((b) => (b.onclick = () => escolherParaVincular(m, b.dataset.vinc, reabrir)));

  // Filhos
  $$("[data-delf]", el).forEach((b) => (b.onclick = async () => {
    const f = E.dependentes.find((d) => d.id === b.dataset.delf);
    if (!(await UI.confirmar("Remover?", `${f.apelido} deixa de aparecer na escala.`, "Remover", "btn-perigo"))) return;
    try { await q(sb.from("dependentes").delete().eq("id", f.id)); registrar("Filho removido", `${f.apelido} (${m.apelido})`); reabrir("Removido."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#add-filho", el).onclick = () => UI.folha(`<h3>Adicionar filho(a)</h3><p class="sub">Vai aparecer na escala junto com ${esc(m.apelido)}.</p>
    <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input id="fn"></div></div>
    <div class="campo"><label>Como quer ser chamado(a)?</label><div class="entrada-campo"><input id="fa" maxlength="30"></div></div>
    <button class="btn btn-primario btn-bloco" id="fs">Adicionar</button>`, {
    aoAbrir: (f, fechar) => {
      const n = $("#fn", f), a = $("#fa", f);
      let mexeu = false; a.oninput = () => (mexeu = true);
      n.oninput = () => { if (!mexeu) a.value = n.value.trim().split(/\s+/)[0] || ""; };
      setTimeout(() => n.focus(), 350);
      $("#fs", f).onclick = () => UI.carregando($("#fs", f), async () => {
        if (n.value.trim().split(/\s+/).length < 2) return UI.aviso("Escreva nome e sobrenome.", "erro");
        if (!a.value.trim()) return UI.aviso("Escreva como quer ser chamado(a).", "erro");
        try {
          await q(sb.from("dependentes").insert({ responsavel_id: m.id, nome_completo: n.value.trim().replace(/\s+/g, " "), apelido: a.value.trim() }));
          if (!m.vinculo) await q(sb.from("membros").update({ vinculo: "familia" }).eq("id", m.id));
          registrar("Filho adicionado", `${a.value.trim()} (${m.apelido})`); fechar(); reabrir("Adicionado!");
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });

  // Excluir
  $("#excluir", el).onclick = async () => {
    if (!(await UI.confirmar(`Excluir ${m.apelido}?`, "Apaga o cadastro, a conta do app e as escalas dessa pessoa. Não dá para desfazer.", "Excluir", "btn-perigo"))) return;
    try { await q(sb.from("membros").delete().eq("id", m.id)); registrar("Membro excluído", m.nome_completo); await carregar(); fecharPainel(); ir("membros"); UI.aviso("Membro excluído.", "ok"); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
}

function escolherParaVincular(m, tipo, aoFim) {
  const livres = E.membros.filter((x) => !x.grupo_id && x.id !== m.id);
  UI.folha(`<h3>${tipo === "casal" ? `Esposo(a) de ${esc(m.apelido)}` : `Família de ${esc(m.apelido)}`}</h3>
    <p class="sub">Só aparece quem ainda não está vinculado.</p>
    <div class="entrada-campo busca"><input id="bv" placeholder="🔎 Buscar"></div><div id="lv"></div>`, {
    aoAbrir: (f, fechar) => {
      const desenhar = (t = "") => {
        const s = t.toLowerCase();
        const l = livres.filter((x) => !s || x.nome_completo.toLowerCase().includes(s) || x.apelido.toLowerCase().includes(s))
          .sort((a, b) => (tipo === "casal" && a.vinculo === "casal" ? -1 : 0) - (tipo === "casal" && b.vinculo === "casal" ? -1 : 0));
        $("#lv", f).innerHTML = l.map((x) => `<button class="pessoa-btn" data-id="${x.id}"><div class="pessoa">${avatar(x)}<div class="txt"><b>${esc(x.apelido)}</b>
          <small>${esc(x.nome_completo)} · final ${x.telefone.slice(-4)}${x.vinculo === "casal" ? " · disse que é casado(a)" : ""}</small></div></div></button>`).join("")
          || `<div class="vazio" style="padding:14px"><small>Ninguém disponível.</small></div>`;
        $$("[data-id]", f).forEach((b) => (b.onclick = async () => {
          const x = membro(b.dataset.id);
          try {
            await q(sb.rpc("coord_vincular", { p_a: m.id, p_b: x.id, p_tipo: tipo }));
            registrar("Vínculo criado", `${m.apelido} + ${x.apelido} (${tipo})`); fechar(); aoFim("Vinculados! 💙");
          } catch (e) { UI.aviso(e.message, "erro"); }
        }));
      };
      desenhar();
      $("#bv", f).oninput = (e) => desenhar(e.target.value);
    }
  });
}

/* =====================================================================
   IGREJAS
   ===================================================================== */
function secIgrejas(el) {
  el.innerHTML = `<div class="ferramentas"><span style="flex:1;color:var(--texto-2)">Toque numa igreja para editar horários, vagas e exceções.</span>
      <button class="btn btn-primario" id="nova">+ Nova igreja</button></div>
    <div class="entra-lista grade-2">${E.igrejas.map((ig) => {
      const hs = (ig.horarios || []).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
      return `<div class="cartao" style="cursor:pointer;border-left:6px solid ${UI.corIgreja(ig)};${ig.ativa ? "" : "opacity:.6"}" data-id="${ig.id}">
        <div class="igreja-cabeca">${UI.icoIgreja(ig)}<div class="txt"><b>${esc(ig.nome)}</b><small>${esc(ig.endereco || "Sem endereço")}</small></div>
          ${ig.ativa ? "" : `<span class="chip vinho">Inativa</span>`}</div>
        <div class="horarios">${hs.map((h) => `<span class="chip ${h.ativo ? "" : "vinho"}">${UI.descreverHorario(h, true)} · ${h.vagas_casal}💍 ${h.vagas_jovem}🙋</span>`).join("") || `<span class="chip vinho">Sem horários</span>`}</div>
      </div>`;
    }).join("") || `<div class="cartao"><div class="vazio"><div class="ico">⛪</div><b>Nenhuma igreja</b>Cadastre a primeira.</div></div>`}</div>`;
  $$("[data-id]", el).forEach((c) => (c.onclick = () => painelIgreja(c.dataset.id)));
  $("#nova", el).onclick = () => formIgreja(null);
}

function formIgreja(ig, aoFim) {
  UI.folha(`<h3>${ig ? "Editar igreja" : "Nova igreja"}</h3>
    <div class="campo"><label>Nome</label><div class="entrada-campo"><input id="in" value="${esc(ig?.nome || "")}" placeholder="Ex.: Capela São Cristóvão"></div></div>
    <div class="campo"><label>Endereço / local</label><div class="entrada-campo"><input id="ie" value="${esc(ig?.endereco || "")}" placeholder="Rua, bairro"></div></div>
    <div class="campo"><label>Link do Google Maps</label><div class="entrada-campo"><input id="im" value="${esc(ig?.maps_url || "")}" placeholder="https://maps.app.goo.gl/..."></div>
      <p class="dica" data-fixa="1">No Maps: abra o local → Compartilhar → Copiar link.</p></div>
    <div class="campo"><label>Cor da igreja</label>
      <label class="cor-escolha"><input type="color" id="icor" value="${UI.corIgreja(ig)}"><span class="cor-amostra" id="iamostra" style="background:${UI.corIgreja(ig)}"></span>
        <span><b>Toque para escolher qualquer cor</b><small id="ihex">${UI.corIgreja(ig)}</small></span></label>
      <p class="dica" data-fixa="1">Aparece na aba Igrejas, na escala e no PDF.</p></div>
    <button class="btn btn-primario btn-bloco" id="is">${ig ? "Salvar" : "Cadastrar"}</button>`, {
    aoAbrir: (f, fechar) => {
      setTimeout(() => $("#in", f).focus(), 350);
      $("#icor", f).oninput = (e) => { $("#iamostra", f).style.background = e.target.value; $("#ihex", f).textContent = e.target.value; };
      $("#is", f).onclick = () => UI.carregando($("#is", f), async () => {
        const dados = { nome: $("#in", f).value.trim(), endereco: $("#ie", f).value.trim() || null, maps_url: $("#im", f).value.trim() || null, cor: $("#icor", f).value };
        if (!dados.nome) return UI.aviso("Escreva o nome da igreja.", "erro");
        if (dados.maps_url && !/^https?:\/\//.test(dados.maps_url)) return UI.aviso("O link do Maps precisa começar com https://", "erro");
        try {
          if (ig) { await q(sb.from("igrejas").update(dados).eq("id", ig.id)); registrar("Igreja editada", dados.nome); }
          else { const [n] = await q(sb.from("igrejas").insert(dados).select()); ig = n; registrar("Igreja cadastrada", dados.nome); }
          fechar(); await carregar(); if (E.secao === "igrejas") ir("igrejas");
          aoFim ? aoFim() : painelIgreja(ig.id);
        } catch (e) { UI.aviso(/cor/.test(e.message) ? "Rode o arquivo banco/etapa8_igrejas_aniversarios.sql no Supabase primeiro." : e.message, "erro"); }
      });
    }
  });
}

function painelIgreja(id) {
  const ig = E.igrejas.find((i) => i.id === id);
  UI.painel(ig.nome, `<div id="fi"></div>`, (p, { salvo, fechar }) => desenharIgreja($("#fi", p), id, salvo, fechar));
}

function desenharIgreja(el, id, salvo, fecharPainel) {
  const ig = E.igrejas.find((i) => i.id === id);
  if (!ig) return fecharPainel();
  const hs = (ig.horarios || []).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
  const exc = E.excecoes.filter((x) => hs.some((h) => h.id === x.horario_id));
  const reabrir = async (msg) => { await carregar(); if (msg) UI.aviso(msg, "ok"); salvo(); desenharIgreja(el, id, salvo, fecharPainel); if (E.secao === "igrejas") ir("igrejas"); };

  el.innerHTML = `<div class="entra-lista">
    <div class="cartao" style="border-top:5px solid ${UI.corIgreja(ig)}">
      ${UI.icoIgreja(ig, "grande")}
      <div class="acoes" style="margin:10px 0 14px"><button class="btn btn-claro btn-sm" id="foto-igreja">📷 ${ig.foto_url ? "Trocar foto" : "Colocar foto"}</button>
        ${ig.foto_url ? `<button class="btn btn-fantasma btn-sm" id="tirar-foto-igreja">Tirar foto</button>` : ""}</div>
      <div class="igreja-cabeca"><div class="txt"><b>${esc(ig.nome)}</b><small>${esc(ig.endereco || "Sem endereço")}</small>
        <div class="chips"><span class="chip" style="background:${UI.tom(UI.corIgreja(ig), .13)};color:${UI.corIgreja(ig)}">● Cor da igreja</span></div></div>
        <button class="icone-btn" id="editar">✏️</button></div>
      ${ig.maps_url ? `<a class="btn btn-claro btn-bloco btn-sm" style="margin-top:12px" href="${esc(ig.maps_url)}" target="_blank" rel="noopener">📍 Testar link do Maps</a>` : `<p class="dica" style="margin:10px 0 0">Sem link do Maps.</p>`}
      <div class="item" style="cursor:default;margin-top:8px"><span class="ico">🔧</span><span class="txt"><b>Igreja ativa</b><small>Desligue se estiver em reforma — sai das escalas</small></span>
        <label class="switch"><input type="checkbox" id="ativa" ${ig.ativa ? "checked" : ""}><span></span></label></div>
    </div>

    <div class="cartao"><h3>🕐 Horários fixos <button class="btn btn-claro btn-sm mais" id="add-h">+ Horário</button></h3>
      ${hs.map((h) => `<div class="hor-item" style="${h.ativo ? "" : "opacity:.55"}"><div class="txt"><b>${UI.descreverHorario(h)}${h.hora_fim ? ` às ${UI.hora(h.hora_fim)}` : ""}</b>
          <small>${h.vagas_casal} casal(is) · ${h.vagas_jovem} jovem(ns)${h.ativo ? "" : " · pausado"}</small></div>
          <button class="icone-btn" data-eh="${h.id}">✏️</button><button class="icone-btn perigo" data-dh="${h.id}">🗑️</button></div>`).join("")
        || `<p style="color:var(--texto-2);margin:0">Nenhum horário. Adicione as missas que se repetem toda semana.</p>`}
    </div>

    <div class="cartao"><h3>🚫 Dias sem missa <button class="btn btn-claro btn-sm mais" id="add-x" ${hs.length ? "" : "disabled"}>+ Exceção</button></h3>
      ${exc.map((x) => { const h = hs.find((y) => y.id === x.horario_id); const d = new Date(x.data + "T12:00");
        return `<div class="hor-item"><div class="txt"><b>${d.getDate()} de ${UI.MESES[d.getMonth()]} · ${UI.hora(h.hora_inicio)}</b><small>${esc(x.motivo || "Sem motivo")}</small></div>
          <button class="icone-btn perigo" data-dx="${x.id}">🗑️</button></div>`; }).join("")
        || `<p style="color:var(--texto-2);margin:0">Nenhuma. Use quando uma missa fixa não for acontecer num dia.</p>`}
    </div>

    <button class="btn btn-perigo btn-bloco" id="excluir">🗑️ Excluir igreja</button>
  </div>`;

  $("#editar", el).onclick = () => formIgreja(ig, () => reabrir("Salvo!"));
  $("#foto-igreja", el).onclick = async () => {
    const arq = await UI.escolherFoto(false); if (!arq) return;
    const blob = await UI.recortar(arq, { forma: "capa", largura: 960, titulo: `Foto: ${ig.nome}` });
    if (!blob) return;
    try {
      UI.aviso("Enviando foto...");
      const caminho = `igrejas/${ig.id}-${Date.now()}.${blob.type === "image/webp" ? "webp" : "jpg"}`;
      await q(sb.storage.from("fotos").upload(caminho, blob, { contentType: blob.type }));
      const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
      await q(sb.from("igrejas").update({ foto_url: url }).eq("id", ig.id));
      registrar("Foto da igreja alterada", ig.nome); reabrir("Foto salva!");
    } catch (e) { UI.aviso(/foto_url/.test(e.message) ? "Rode o arquivo banco/etapa8_igrejas_aniversarios.sql no Supabase primeiro." : e.message, "erro"); }
  };
  const tf = $("#tirar-foto-igreja", el);
  if (tf) tf.onclick = async () => { try { await q(sb.from("igrejas").update({ foto_url: null }).eq("id", ig.id)); registrar("Foto da igreja removida", ig.nome); reabrir("Foto removida."); } catch (e) { UI.aviso(e.message, "erro"); } };
  $("#ativa", el).onchange = async (e) => {
    try { await q(sb.from("igrejas").update({ ativa: e.target.checked }).eq("id", ig.id)); registrar(e.target.checked ? "Igreja ativada" : "Igreja inativada", ig.nome); reabrir(); }
    catch (err) { e.target.checked = !e.target.checked; UI.aviso(err.message, "erro"); }
  };
  $("#add-h", el).onclick = () => formHorario(ig, null, reabrir);
  $$("[data-eh]", el).forEach((b) => (b.onclick = () => formHorario(ig, hs.find((h) => h.id === b.dataset.eh), reabrir)));
  $$("[data-dh]", el).forEach((b) => (b.onclick = async () => {
    const h = hs.find((x) => x.id === b.dataset.dh);
    if (!(await UI.confirmar("Excluir horário?", `${UI.descreverHorario(h)} — as preferências dos membros para esse horário também somem. Para só pausar, edite e desligue.`, "Excluir", "btn-perigo"))) return;
    try { await q(sb.from("horarios").delete().eq("id", h.id)); registrar("Horário excluído", `${ig.nome} · ${UI.descreverHorario(h, true)}`); reabrir("Excluído."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#add-x", el).onclick = () => formExcecao(ig, hs, reabrir);
  $$("[data-dx]", el).forEach((b) => (b.onclick = async () => {
    try { await q(sb.from("horario_excecoes").delete().eq("id", b.dataset.dx)); registrar("Exceção removida", ig.nome); reabrir("Removida."); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#excluir", el).onclick = async () => {
    if (!(await UI.confirmar(`Excluir ${ig.nome}?`, "Apaga a igreja, os horários e as preferências dos membros. Se for só reforma, prefira desligar 'Igreja ativa'.", "Excluir", "btn-perigo"))) return;
    try { await q(sb.from("igrejas").delete().eq("id", ig.id)); registrar("Igreja excluída", ig.nome); await carregar(); fecharPainel(); ir("igrejas"); UI.aviso("Igreja excluída.", "ok"); }
    catch (e) { UI.aviso(e.message, "erro"); }
  };
}

function formHorario(ig, h, aoFim) {
  const hhmm = (t) => (t ? t.slice(0, 5) : "");
  UI.folha(`<h3>${h ? "Editar horário" : "Novo horário"}</h3><p class="sub">${esc(ig.nome)}</p>
    <div class="campo"><label>Dia da semana</label><div class="entrada-campo"><select id="hd" class="sel">
      ${UI.DIAS.map((d, i) => `<option value="${i}" ${(h ? h.dia_semana : 0) === i ? "selected" : ""}>${d}</option>`).join("")}</select></div></div>
    <div class="campo"><label>Repete</label>
      <div class="seg" id="rep" style="display:flex;width:100%">
        <button type="button" data-r="semana" style="flex:1" class="${h?.semanas?.length ? "" : "on"}">Toda semana</button>
        <button type="button" data-r="mes" style="flex:1" class="${h?.semanas?.length ? "on" : ""}">Algumas no mês</button></div></div>
    <div class="campo" id="sem-campo" ${h?.semanas?.length ? "" : "hidden"}><label>Em quais semanas do mês?</label>
      <div class="tags" id="sems">${[1, 2, 3, 4, 5, -1].map((n) => `<button type="button" class="tag ${(h?.semanas || []).includes(n) ? "on" : ""}" data-s="${n}">${UI.ORDINAIS[n]}</button>`).join("")}</div>
      <p class="dica" data-fixa="1" id="sem-prev"></p></div>
    <div class="linha-2">
      <div class="campo"><label>Início</label><div class="entrada-campo"><input id="hi" type="text" inputmode="numeric" maxlength="5" data-hora placeholder="18:00" value="${hhmm(h?.hora_inicio) || "18:00"}"></div></div>
      <div class="campo"><label>Término (opcional)</label><div class="entrada-campo"><input id="hf" type="text" inputmode="numeric" maxlength="5" data-hora placeholder="opcional" value="${hhmm(h?.hora_fim)}"></div></div>
    </div>
    <div class="linha-2">
      <div class="campo"><label>💍 Vagas de casal</label><div class="entrada-campo"><input id="vc" type="number" min="0" max="20" inputmode="numeric" value="${h ? h.vagas_casal : 1}"></div></div>
      <div class="campo"><label>🙋 Vagas de jovem</label><div class="entrada-campo"><input id="vj" type="number" min="0" max="20" inputmode="numeric" value="${h ? h.vagas_jovem : 2}"></div></div>
    </div>
    <p class="dica" style="margin:-4px 4px 12px">Família (mãe/pai com filhos) ocupa uma vaga de casal.</p>
    ${h ? `<div class="item" style="cursor:default"><span class="ico">⏯️</span><span class="txt"><b>Horário ativo</b><small>Desligue para pausar sem apagar</small></span>
      <label class="switch"><input type="checkbox" id="ha" ${h.ativo ? "checked" : ""}><span></span></label></div>` : ""}
    <button class="btn btn-primario btn-bloco" id="hs" style="margin-top:10px">Salvar</button>`, {
    aoAbrir: (f, fechar) => {
      // Toda semana / algumas semanas do mês
      const semanas = () => $$("#sems .tag.on", f).map((b) => +b.dataset.s);
      const previa = () => { $("#sem-prev", f).textContent = semanas().length ? "Fica: " + UI.descreverDia({ dia_semana: +$("#hd", f).value, semanas: semanas() }) : "Escolha pelo menos uma semana."; };
      $$("#rep button", f).forEach((b) => (b.onclick = () => {
        $$("#rep button", f).forEach((x) => x.classList.toggle("on", x === b));
        $("#sem-campo", f).hidden = b.dataset.r !== "mes"; previa();
      }));
      $$("#sems .tag", f).forEach((b) => (b.onclick = () => { b.classList.toggle("on"); previa(); }));
      $("#hd", f).onchange = previa; previa();
      $$("[data-hora]", f).forEach(UI.mascaraHora); $("#hs", f).onclick = () => UI.carregando($("#hs", f), async () => {
      const ini = UI.lerHora($("#hi", f).value), fim = UI.lerHora($("#hf", f).value);
      if (ini === null || fim === null) return UI.aviso("Horário inválido. Use o formato 18:00.", "erro");
      if (ini && fim && fim <= ini) return UI.aviso("O término precisa ser depois do início.", "erro");
      const dados = {
        igreja_id: ig.id, dia_semana: +$("#hd", f).value, hora_inicio: ini, hora_fim: fim || null,
        vagas_casal: Math.max(0, parseInt($("#vc", f).value, 10) || 0), vagas_jovem: Math.max(0, parseInt($("#vj", f).value, 10) || 0)
      };
      if (!dados.hora_inicio) return UI.aviso("Escolha o horário de início.", "erro");
      if (!dados.vagas_casal && !dados.vagas_jovem) return UI.aviso("Coloque pelo menos uma vaga.", "erro");
      const mensal = $("#rep .on", f).dataset.r === "mes";
      if (mensal && !semanas().length) return UI.aviso("Escolha em quais semanas do mês tem essa missa.", "erro");
      dados.semanas = mensal ? semanas() : null;
      if (h) dados.ativo = $("#ha", f).checked;
      const rot = `${ig.nome} · ${UI.descreverHorario(dados, true)}`;
      try {
        if (h) { await q(sb.from("horarios").update(dados).eq("id", h.id)); registrar("Horário editado", rot); }
        else { await q(sb.from("horarios").insert(dados)); registrar("Horário criado", rot); }
        fechar(); aoFim("Horário salvo!");
      } catch (e) { UI.aviso(/semanas/.test(e.message) ? "Rode o arquivo banco/etapa4d_repeticao_mensal.sql no Supabase primeiro." : e.message, "erro"); }
    }); }
  });
}

function formExcecao(ig, hs, aoFim) {
  UI.folha(`<h3>Dia sem missa</h3><p class="sub">Essa missa não entra na escala nesse dia.</p>
    <div class="campo"><label>Qual missa?</label><div class="entrada-campo"><select id="xh" class="sel">
      ${hs.map((h) => `<option value="${h.id}">${UI.descreverHorario(h)}</option>`).join("")}</select></div></div>
    <div class="campo"><label>Data</label><div class="entrada-campo"><input id="xd" type="date" min="${hojeISO()}"></div><p class="dica" hidden id="xdica"></p></div>
    <div class="campo"><label>Motivo (opcional)</label><div class="entrada-campo"><input id="xm" placeholder="Ex.: missa transferida para a Matriz"></div></div>
    <button class="btn btn-primario btn-bloco" id="xs">Salvar</button>`, {
    aoAbrir: (f, fechar) => $("#xs", f).onclick = () => UI.carregando($("#xs", f), async () => {
      const h = hs.find((x) => x.id === $("#xh", f).value);
      const data = $("#xd", f).value;
      if (!data) return UI.aviso("Escolha a data.", "erro");
      if (!UI.horarioNoDia(h, new Date(data + "T12:00"))) return UI.aviso(`Nessa data não tem essa missa (${UI.descreverDia(h).toLowerCase()}).`, "erro");
      try {
        await q(sb.from("horario_excecoes").insert({ horario_id: h.id, data, motivo: $("#xm", f).value.trim() || null }));
        registrar("Exceção criada", `${ig.nome} · ${data.split("-").reverse().join("/")}`); fechar(); aoFim("Exceção salva!");
      } catch (e) { UI.aviso(e.message, "erro"); }
    })
  });
}

/* EVENTOS, FESTIVIDADES, ESCALA e ASSIDUIDADE ficam em coordenador/escala.js */

/* =====================================================================
   HISTÓRICO (últimos 7 dias)
   ===================================================================== */
async function secHistorico(el) {
  el.innerHTML = `<div class="esqueleto" style="height:200px"></div>`;
  let h = [];
  try { h = await q(sb.from("historico").select("*").order("criado_em", { ascending: false }).limit(400)); }
  catch (e) { return UI.aviso(e.message, "erro"); }
  const icone = (a) => /exclu|remov/i.test(a) ? "🗑️" : /troca/i.test(a) ? "🔁" : /vínculo|vincul/i.test(a) ? "🤝" : /senha/i.test(a) ? "🔑"
    : /igreja|horário|exceção/i.test(a) ? "⛪" : /evento/i.test(a) ? "⭐" : /config|logo/i.test(a) ? "⚙️" : /escala/i.test(a) ? "🗓️" : "✏️";
  const porDia = {};
  h.forEach((x) => { const d = UI.isoData(new Date(x.criado_em)); (porDia[d] = porDia[d] || []).push(x); });
  el.innerHTML = `<div class="alerta" style="background:var(--azul-50);color:var(--azul-800)"><span class="ico">🕘</span><span>Mostra o que aconteceu nos últimos 7 dias. Depois disso apaga sozinho.</span></div>
    ${Object.keys(porDia).length ? Object.entries(porDia).map(([d, itens]) => `<div class="hist-dia">${UI.quando(new Date(d + "T12:00"))}</div>
      <div class="cartao" style="padding:6px 16px">${itens.map((x) => { const t = new Date(x.criado_em);
        return `<div class="hist"><div class="bola">${icone(x.acao)}</div><div class="txt"><b>${esc(x.acao)}</b>${x.detalhes ? ` — ${esc(x.detalhes)}` : ""}<br>
          <small>${esc(x.coordenador || "—")} · ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}</small></div></div>`; }).join("")}</div>`).join("")
    : `<div class="cartao"><div class="vazio"><div class="ico">🕘</div><b>Nada nos últimos 7 dias</b></div></div>`}`;
}

/* =====================================================================
   CONFIGURAÇÕES
   ===================================================================== */
async function secConfig(el) {
  const c = E.config || {};
  try { E.coords = await q(sb.from("coordenadores").select("*").order("nome")); E.uid = (await API.usuario())?.id; } catch (e) { E.coords = []; }
  el.innerHTML = `<div class="entra-lista">
    <div class="grade-2">
      <div class="cartao"><h3>🎨 Identidade</h3>
        <div class="logo-previa" id="lp" style="background-image:url('${esc(logo())}')"></div>
        <div class="acoes" style="margin:0 0 16px"><button class="btn btn-claro btn-sm" id="trocar-logo">Trocar logo</button>
          ${c.logo_url ? `<button class="btn btn-fantasma btn-sm" id="logo-padrao">Usar brasão padrão</button>` : ""}</div>
        <div class="campo"><label>Nome do sistema</label><div class="entrada-campo"><input id="c-nome" value="${esc(c.nome_sistema || "")}" maxlength="40"></div></div>
        <div class="campo"><label>Subtítulo</label><div class="entrada-campo"><input id="c-sub" value="${esc(c.subtitulo || "")}" maxlength="60"></div></div>
        <div class="campo"><label>Frase fixa do rodapé</label><div class="entrada-campo"><input id="c-frase" value="${esc(c.frase_rodape || "")}" maxlength="120"></div></div>
        <h3 style="margin-top:20px">⛪ Paróquia (tela de boas-vindas)</h3>
        <div class="pessoa" style="border:0">
          <div class="logo-previa" style="width:64px;height:64px;margin:0;border-radius:16px;display:grid;place-items:center;font-size:30px;${c.paroquia_logo_url ? `background-image:url('${esc(c.paroquia_logo_url)}')` : ""}">${c.paroquia_logo_url ? "" : "⛪"}</div>
          <div class="txt"><button class="btn btn-claro btn-sm" id="trocar-paroquia">Trocar logo</button>
            ${c.paroquia_logo_url ? `<button class="btn btn-fantasma btn-sm" id="paroquia-padrao">Usar ⛪</button>` : ""}</div>
        </div>
        <div class="campo"><label>Nome da paróquia</label><div class="entrada-campo"><input id="c-paroquia" value="${esc(c.paroquia_nome || "Paróquia Nossa Senhora do Rosário")}" maxlength="80"></div></div>
      </div>
      <div class="cartao"><h3>💬 Contatos</h3>
        <div class="campo"><label>Link do grupo do WhatsApp</label><div class="entrada-campo"><input id="c-grupo" value="${esc(c.link_grupo || "")}" placeholder="https://chat.whatsapp.com/..."></div>
          <p class="dica" data-fixa="1">Aparece para os membros no botão "Grupo da Pastoral".</p></div>
        <label style="display:block;font-weight:600;font-size:13px;color:var(--texto-2);margin:0 0 6px 4px">Contatos da coordenação</label>
        <div id="contatos"></div>
        <button class="btn btn-claro btn-bloco btn-sm" id="add-contato" type="button">+ Adicionar contato</button>
        <p class="dica" style="margin:8px 4px 0">Quando o membro pede ajuda (corrigir nome/telefone, esqueceu a senha), ele escolhe com quem falar nessa lista.</p>
      </div>
      <div class="cartao regras"><h3>📏 Regras do gerador de escala</h3>
        <p class="dica" style="margin:-6px 4px 14px">Esses números só mudam como a <b>escala</b> é montada. Não têm nada a ver com os contatos.</p>
        <div class="campo"><label>Quantas vezes cada pessoa serve por mês (no máximo)</label>
          <div class="entrada-campo"><input id="c-lim" type="number" min="1" max="10" inputmode="numeric" value="${c.limite_mensal || 2}"><span class="prefixo">vezes</span></div>
          <div class="exemplo">💡 <b>Exemplo:</b> com <b>2</b>, ao gerar a escala, ninguém (pessoa ou casal) é escalado mais de 2 vezes no mesmo mês. Assim o serviço é dividido entre todos. Só passa disso se faltar gente, e o sistema avisa. <b>Recomendado: 2 ou 3.</b></div></div>
        <div class="campo"><label>Quanto tempo dura a missa (quando não tem horário de término)</label>
          <div class="entrada-campo"><input id="c-dur" type="number" min="30" max="300" step="15" inputmode="numeric" value="${c.duracao_padrao_min || 90}"><span class="prefixo">minutos</span></div>
          <div class="exemplo">💡 <b>Exemplo:</b> missa às 19h com <b>60</b> minutos → o app entende que ela acaba às 20h. Nessa hora: o dia vai para "Já passaram", libera o "Você foi?" e a próxima data daquela igreja avança. Missas com término cadastrado usam o próprio término.</div></div>
      </div>
    </div>
    <div class="cartao"><h3>🆕 Tela de quem está aguardando aprovação</h3>
      <p class="dica" style="margin:-6px 4px 14px">Quem cria a conta vê essa tela até você aceitar em <b>Pedidos de entrada</b>. Para destacar, use <b>*negrito*</b>; linha começando com <b>-</b> vira item da lista; linha em branco separa parágrafos.</p>
      <div class="campo"><label>Título</label><div class="entrada-campo"><input id="c-esp-tit" maxlength="60" value="${esc(c.espera_titulo || UI.ESPERA.titulo)}"></div></div>
      <div class="campo"><label>Texto sobre o que é ser Acolhida</label><div class="entrada-campo" style="padding:8px 12px"><textarea id="c-esp-txt" rows="11" style="width:100%;border:0;outline:0;resize:vertical;font:inherit;background:transparent">${esc(c.espera_texto || UI.ESPERA.texto)}</textarea></div></div>
      <div class="campo"><label>Aviso de aguardando</label><div class="entrada-campo" style="padding:8px 12px"><textarea id="c-esp-rod" rows="3" style="width:100%;border:0;outline:0;resize:vertical;font:inherit;background:transparent">${esc(c.espera_rodape || UI.ESPERA.rodape)}</textarea></div></div>
      <div class="campo"><label>Mensagem para quem foi bloqueado</label><div class="entrada-campo" style="padding:8px 12px"><textarea id="c-bloq" rows="2" style="width:100%;border:0;outline:0;resize:vertical;font:inherit;background:transparent">${esc(c.msg_bloqueado || UI.ESPERA.bloqueado)}</textarea></div></div>
      <div class="acoes" style="flex-wrap:wrap"><button class="btn btn-claro btn-sm" id="ver-espera" type="button">👀 Ver como fica</button><button class="btn btn-fantasma btn-sm" id="padrao-espera" type="button">Voltar ao texto padrão</button></div>
    </div>
    <button class="btn btn-primario btn-bloco" id="salvar" style="margin-bottom:14px">Salvar configurações</button>

    <div class="grade-2" id="minha">
      <div class="cartao"><h3>👤 Minha conta</h3>
        <div class="campo"><label>E-mail</label><div class="entrada-campo"><input value="${esc(E.email || "")}" disabled></div></div>
        <div class="campo"><label>Meu nome (aparece no histórico)</label><div class="entrada-campo"><input id="meu-nome" value="${esc(E.nome || "")}" maxlength="30"></div></div>
        <button class="btn btn-claro btn-bloco" id="salvar-nome">Salvar nome</button>
        <h3 style="margin-top:22px">👥 Coordenadores</h3>
        ${!E.coords.length ? `<p class="dica">Nenhum coordenador listado. Rode o arquivo <b>banco/etapa4b_coordenadores.sql</b> no Supabase.</p>` : ""}
        ${E.coords.map((c) => `<div class="pessoa"><div class="avatar sm">${UI.iniciais(c.nome || c.email || "?")}</div><div class="txt"><b>${esc(c.nome || "Sem nome")}</b><small>${esc(c.email || "")}${c.user_id === E.uid ? " · você" : ""}</small></div></div>`).join("")}
        <p class="dica" style="margin-top:10px">Para adicionar ou tirar um coordenador, siga o guia (é feito no Supabase).</p>
      </div>
      <div class="cartao"><h3>🔐 Trocar minha senha</h3>
        <div class="campo"><label>Senha atual</label><div class="entrada-campo"><input id="s0" type="password" autocomplete="current-password"></div></div>
        <div class="campo"><label>Nova senha</label><div class="entrada-campo"><input id="s1" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres"></div></div>
        <div class="campo"><label>Repita a nova senha</label><div class="entrada-campo"><input id="s2" type="password" autocomplete="new-password"></div></div>
        <button class="btn btn-primario btn-bloco" id="ts">Trocar senha</button>
        <p class="separador"><button class="link-btn" id="esq">Esqueci minha senha atual</button></p>
      </div>
    </div>
  </div>`;

  // ----- Lista de contatos da coordenação -----
  let contatos = Array.isArray(c.contatos) && c.contatos.length ? c.contatos.map((x) => ({ ...x }))
    : c.whatsapp_coordenador ? [{ nome: "Coordenação", telefone: c.whatsapp_coordenador }] : [];
  const desenharContatos = () => {
    $("#contatos", el).innerHTML = contatos.map((k, i) => `<div class="contato-linha">
      <div class="entrada-campo"><input data-i="${i}" data-c="nome" value="${esc(k.nome || "")}" placeholder="Nome" maxlength="30"></div>
      <div class="entrada-campo"><span class="prefixo">+55</span><input data-i="${i}" data-c="telefone" type="tel" inputmode="numeric" value="${esc(k.telefone ? UI.formatarTelefone(String(k.telefone).replace(/^55/, "")) : "")}" placeholder="(87) 9 9999-9999"></div>
      <button class="icone-btn perigo" data-del="${i}" type="button" title="Remover">🗑️</button></div>`).join("")
      || `<p class="dica" style="margin:0 4px 10px">Nenhum contato ainda.</p>`;
    $$("#contatos input", el).forEach((inp) => {
      if (inp.dataset.c === "telefone") UI.mascaraTelefone(inp);
      inp.addEventListener("input", () => (contatos[+inp.dataset.i][inp.dataset.c] = inp.value));
    });
    $$("#contatos [data-del]", el).forEach((b) => (b.onclick = () => { contatos.splice(+b.dataset.del, 1); desenharContatos(); }));
  };
  desenharContatos();
  $("#add-contato", el).onclick = () => { contatos.push({ nome: "", telefone: "" }); desenharContatos(); $$("#contatos input[data-c='nome']", el).pop()?.focus(); };

  $("#salvar", el).onclick = () => UI.carregando($("#salvar", el), async () => {
    const lista = [];
    for (const k of contatos) {
      const nome = (k.nome || "").trim(), tel = UI.soNumeros(String(k.telefone || "")).replace(/^55(?=\d{11}$)/, "");
      if (!nome && !tel) continue;
      if (!nome) return UI.aviso("Coloque o nome de cada contato.", "erro");
      if (!UI.telefoneValido(tel)) return UI.aviso(`Telefone de ${nome} inválido.`, "erro");
      lista.push({ nome, telefone: "55" + tel });
    }
    const wpp = lista[0] ? lista[0].telefone.slice(2) : "";
    const grupo = $("#c-grupo", el).value.trim();
    if (grupo && !/^https?:\/\//.test(grupo)) return UI.aviso("O link do grupo precisa começar com https://", "erro");
    const dados = {
      nome_sistema: $("#c-nome", el).value.trim() || "Pastoral da Acolhida", subtitulo: $("#c-sub", el).value.trim() || null,
      frase_rodape: $("#c-frase", el).value.trim() || null,
      paroquia_nome: $("#c-paroquia", el).value.trim() || "Paróquia Nossa Senhora do Rosário", link_grupo: grupo || null, whatsapp_coordenador: wpp ? "55" + wpp : null, contatos: lista,
      limite_mensal: Math.max(1, parseInt($("#c-lim", el).value, 10) || 2), duracao_padrao_min: Math.max(30, parseInt($("#c-dur", el).value, 10) || 90),
      ...textosEspera(el),
      atualizado_em: new Date().toISOString()
    };
    try { await q(sb.from("config").update(dados).eq("id", 1)); registrar("Configurações alteradas"); UI.aviso("Configurações salvas!", "ok"); await carregar(); abrirPainel(); }
    catch (e) { UI.aviso(/espera|bloqueado/.test(e.message) ? "Rode o arquivo banco/etapa10_aprovacao.sql no Supabase primeiro." : /contatos/.test(e.message) ? "Rode o arquivo banco/etapa7b_contatos.sql no Supabase primeiro." : /paroquia/.test(e.message) ? "Rode o arquivo banco/etapa4c_paroquia.sql no Supabase primeiro." : e.message, "erro"); }
  });
  $("#ver-espera", el).onclick = () => previaTelaEspera({ ...E.config, ...textosEspera(el) });
  $("#padrao-espera", el).onclick = () => {
    $("#c-esp-tit", el).value = UI.ESPERA.titulo; $("#c-esp-txt", el).value = UI.ESPERA.texto;
    $("#c-esp-rod", el).value = UI.ESPERA.rodape; $("#c-bloq", el).value = UI.ESPERA.bloqueado;
    UI.aviso("Textos padrão colocados. Toque em Salvar configurações para guardar.");
  };
  $("#trocar-logo", el).onclick = async () => {
    const arq = await UI.escolherFoto(false); if (!arq) return;
    try {
      const blob = await UI.recortar(arq, { forma: "arredondado", largura: 512, titulo: "Logo" });
      if (!blob) return;
      UI.aviso("Enviando logo...");
      const caminho = `sistema/logo-${Date.now()}.${blob.type === "image/webp" ? "webp" : "png"}`;
      await q(sb.storage.from("fotos").upload(caminho, blob, { contentType: blob.type }));
      const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
      await q(sb.from("config").update({ logo_url: url }).eq("id", 1));
      registrar("Logo alterado"); UI.aviso("Logo atualizado!", "ok"); await carregar(); abrirPainel();
    } catch (e) { UI.aviso(e.message, "erro"); }
  };
  $("#trocar-paroquia", el).onclick = async () => {
    const arq = await UI.escolherFoto(false); if (!arq) return;
    try {
      const blob = await UI.recortar(arq, { forma: "arredondado", largura: 256, titulo: "Logo da paróquia" });
      if (!blob) return;
      UI.aviso("Enviando logo da paróquia...");
      const caminho = `sistema/paroquia-${Date.now()}.${blob.type === "image/webp" ? "webp" : "png"}`;
      await q(sb.storage.from("fotos").upload(caminho, blob, { contentType: blob.type }));
      const url = sb.storage.from("fotos").getPublicUrl(caminho).data.publicUrl;
      await q(sb.from("config").update({ paroquia_logo_url: url }).eq("id", 1));
      registrar("Logo da paróquia alterado"); UI.aviso("Logo da paróquia atualizado!", "ok"); await carregar(); ir("config");
    } catch (e) { UI.aviso(/paroquia/.test(e.message) ? "Rode o arquivo banco/etapa4c_paroquia.sql no Supabase primeiro." : e.message, "erro"); }
  };
  const pp = $("#paroquia-padrao", el);
  if (pp) pp.onclick = async () => { try { await q(sb.from("config").update({ paroquia_logo_url: null }).eq("id", 1)); registrar("Logo da paróquia voltou ao ⛪"); await carregar(); ir("config"); } catch (e) { UI.aviso(e.message, "erro"); } };
  const lp = $("#logo-padrao", el);
  if (lp) lp.onclick = async () => { try { await q(sb.from("config").update({ logo_url: null }).eq("id", 1)); registrar("Logo voltou ao padrão"); await carregar(); abrirPainel(); } catch (e) { UI.aviso(e.message, "erro"); } };

  $("#salvar-nome", el).onclick = () => UI.carregando($("#salvar-nome", el), async () => {
    const n = $("#meu-nome", el).value.trim();
    if (!n) return UI.aviso("Escreva seu nome.", "erro");
    try { await q(sb.from("coordenadores").update({ nome: n }).eq("user_id", E.uid)); E.nome = n; UI.aviso("Nome salvo!", "ok"); abrirPainel(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  });
  $("#esq", el).onclick = () => esqueciSenha(E.email);
  $("#ts", el).onclick = () => UI.carregando($("#ts", el), async () => {
    const atual = $("#s0", el).value, a = $("#s1", el).value, b = $("#s2", el).value;
    if (!atual) return UI.aviso("Digite sua senha atual.", "erro");
    if (a.length < 6) return UI.aviso("A senha nova precisa ter pelo menos 6 caracteres.", "erro");
    if (a !== b) return UI.aviso("As senhas novas não são iguais.", "erro");
    if (a === atual) return UI.aviso("A senha nova é igual à atual.", "erro");
    try {
      // confere a senha atual antes de trocar
      const { error } = await sb.auth.signInWithPassword({ email: E.email, password: atual });
      if (error) throw new Error("A senha atual está errada.");
      await q(sb.auth.updateUser({ password: a }));
      registrar("Trocou a própria senha");
      $("#s0", el).value = $("#s1", el).value = $("#s2", el).value = "";
      UI.aviso("Senha trocada! 🔐", "ok");
    } catch (e) { UI.aviso(e.message, "erro"); }
  });
}

iniciar();
