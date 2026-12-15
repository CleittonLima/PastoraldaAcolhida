/* =====================================================================
   APP DO MEMBRO
   Telas: entrar → cadastro (passo a passo) → app com 4 abas
   (Início, Escala, Igrejas, Perfil). Ajustes abrem em painéis.
   ===================================================================== */
const { $, $$, esc } = UI;
const C = window.ACOLHIDA;

const estado = {
  config: null,   // nome, logo, frase do rodapé, link do grupo...
  eu: null,       // minha linha em "membros"
  pub: null,      // meus dados públicos (com a categoria)
  igrejas: [],
  excecoes: [],
  eventos: [],
  aba: "inicio"
};

const raiz = $("#raiz");
const LOGO_PADRAO = "icons/brasao.png";
const logo = () => estado.config?.logo_url || LOGO_PADRAO;
const nomeSistema = () => estado.config?.nome_sistema || "Pastoral da Acolhida";

/* ---------------------------------------------------------------------
   INÍCIO DO APP
   --------------------------------------------------------------------- */
async function iniciar() {
  try { estado.config = await API.config(); } catch (e) { /* sem internet: segue com o padrão */ }
  aplicarMarca();
  const u = await API.usuario();
  if (u) {
    try {
      estado.eu = await API.eu();
      if (estado.eu) {
        const direto = location.hash === "#app";          // veio do painel do coordenador
        if (direto) history.replaceState(null, "", location.pathname + location.search);
        if (!portaria()) { if (direto) await abrirApp(); else telaBoasVindas(); }
        tirarSplash(); return;
      }
      // logado mas sem cadastro de membro (ex.: conta do coordenador)
      await API.sair();
    } catch (e) { UI.aviso(e.message, "erro"); }
  }
  telaEntrar();
  tirarSplash();
}
function tirarSplash() { const s = $(".splash"); s && (s.classList.add("sai"), setTimeout(() => s.remove(), 600)); }
function aplicarMarca() {
  document.title = nomeSistema();
  $$(".splash img").forEach((i) => (i.src = logo()));
}

/* ---------------------------------------------------------------------
   TELA: BEM-VINDO DE VOLTA (quando já estava logado)
   --------------------------------------------------------------------- */
function paroquiaHTML() {
  const c = estado.config || {};
  const nome = c.paroquia_nome || "Paróquia Nossa Senhora do Rosário";
  const marca = c.paroquia_logo_url ? `<img src="${esc(c.paroquia_logo_url)}" alt="">` : `<span class="emoji">⛪</span>`;
  return `<div class="bv-paroquia">${marca}<span>${esc(nome)}</span></div>`;
}

function telaBoasVindas() {
  const eu = estado.eu;
  const hora = new Date().getHours();
  const saud = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  raiz.innerHTML = `<div class="bv">
    <div class="bv-brilho"></div>
    <div class="bv-centro">
      <img class="bv-logo" src="${esc(logo())}" alt="">
      <p class="bv-saud">${saud}! 🙏</p>
      <h1 class="bv-titulo">Bem-vindo(a) de volta,<br><span>${esc(eu.apelido)}!</span></h1>
      <p class="bv-sub">${esc(nomeSistema())}</p>
      <button class="btn btn-ouro bv-btn" id="bv-entrar">Entrar no meu perfil →</button>
      <button class="link-coord bv-sair" id="bv-sair">Não é você? Sair</button>
      ${ehAparelhoDeCoordenador() ? `<a class="btn bv-coord" href="coordenador/index.html">🔐 Painel do coordenador</a>` : ""}
    </div>
    ${paroquiaHTML()}
  </div>`;
  $("#bv-entrar").onclick = () => UI.carregando($("#bv-entrar"), () => abrirApp());
  $("#bv-sair").onclick = async () => { await API.sair(); estado.eu = null; telaEntrar(); };
}

// Atalho para o painel: só no aparelho onde alguém já entrou como coordenador.
// As contas e sessões continuam separadas (membro = telefone, coordenador = e-mail).
function ehAparelhoDeCoordenador() {
  try { return !!(localStorage.getItem("acolhida-coord-sessao") || localStorage.getItem("acolhida-coord-email")); }
  catch (e) { return false; }
}

/* ---------------------------------------------------------------------
   TELA: ENTRAR
   --------------------------------------------------------------------- */
function moldeEntrada(miolo) {
  return `<div class="entrada">
    <div class="entrada-topo">
      <img src="${esc(logo())}" alt="">
      <h1>${esc(nomeSistema())}</h1>
      <p>${esc(estado.config?.subtitulo || "Paróquia Nossa Senhora do Rosário")}</p>
    </div>
    <div class="entrada-corpo"><div class="miolo">${miolo}</div></div>
  </div>`;
}

function telaEntrar() {
  raiz.innerHTML = moldeEntrada(`
    <h2 class="passo-titulo">Que bom te ver! 👋</h2>
    <p class="passo-sub">Entre com seu telefone e sua senha de 6 números.</p>
    <div class="campo" id="c-tel">
      <label>Telefone (WhatsApp)</label>
      <div class="entrada-campo"><span class="prefixo">+55</span>
        <input id="tel" type="tel" inputmode="numeric" placeholder="(87) 9 9999-9999" autocomplete="tel-national"></div>
      <p class="dica" hidden></p>
    </div>
    <div class="campo" id="c-pin">
      <label>Senha</label>
      <div class="pin" id="pin"></div>
      <p class="dica" hidden></p>
    </div>
    <button class="btn btn-primario btn-bloco" id="entrar">Entrar</button>
    <p class="separador">Ainda não tem conta?</p>
    <button class="btn btn-ouro btn-bloco" id="criar">Criar minha conta</button>
    <p class="separador"><button class="link-btn" id="esqueci">Esqueci minha senha</button></p>
    <p class="separador" style="margin-top:28px"><a href="coordenador/index.html" class="link-coord">Sou coordenador</a></p>
  `);
  const tel = $("#tel");
  UI.mascaraTelefone(tel);
  const pin = UI.pin($("#pin"));
  tel.focus();
  tel.addEventListener("input", () => { if (UI.telefoneValido(tel.value)) pin.focar(); });

  const fazerLogin = () => UI.carregando($("#entrar"), async () => {
    limparErros();
    if (!UI.telefoneValido(tel.value)) return erroCampo("c-tel", "Digite o DDD e os 9 números do celular.");
    if (pin.valor().length !== 6) return erroCampo("c-pin", "A senha tem 6 números.");
    try {
      await API.entrar("55" + UI.soNumeros(tel.value), pin.valor());
      estado.eu = await API.eu();
      if (!estado.eu) { await API.sair(); throw new Error("Essa conta não é de membro. Coordenador entra pelo link do coordenador."); }
      if (!portaria()) await abrirApp();
    } catch (e) { UI.aviso(e.message, "erro"); pin.limpar(); }
  });
  $("#entrar").onclick = fazerLogin;
  $("#pin").addEventListener("mudou", () => { if (pin.valor().length === 6 && UI.telefoneValido(tel.value)) fazerLogin(); });
  $("#criar").onclick = () => telaCadastro();
  $("#esqueci").onclick = () => pedirAoCoordenador("Olá! Esqueci a senha do app da Acolhida. Pode me ajudar a redefinir?");
}

function erroCampo(id, msg) {
  const c = $("#" + id);
  c.classList.add("erro");
  const d = $(".dica", c);
  d.textContent = msg; d.hidden = false;
}
function limparErros() { $$(".campo.erro").forEach((c) => { c.classList.remove("erro"); const d = $(".dica", c); if (d && !d.dataset.fixa) d.hidden = true; }); }

/* ---------------------------------------------------------------------
   TELA: CADASTRO (passo a passo)
   1 Nome  2 Telefone  3 Senha  4 Foto  5 Servem juntos
   --------------------------------------------------------------------- */
function telaCadastro() {
  const dados = { nome_completo: "", apelido: "", telefone: "", senha: "", foto: null };
  const TOTAL = 5;
  let passo = 1;
  let voltando = false;

  raiz.innerHTML = moldeEntrada(`<div class="passos">${"<span></span>".repeat(TOTAL)}</div><div id="passo"></div>`);
  const area = $("#passo");

  function barra() { $$(".passos span").forEach((s, i) => s.classList.toggle("feito", i < passo)); }

  function render() {
    barra();
    const cls = `passo${voltando ? " volta" : ""}`;
    voltando = false;

    if (passo === 1) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Vamos começar 🙂</h2>
        <p class="passo-sub">Como você se chama?</p>
        <div class="campo" id="c-nome"><label>Nome completo</label>
          <div class="entrada-campo"><input id="nome" autocomplete="name" placeholder="Ex.: Maria Laura da Silva" value="${esc(dados.nome_completo)}"></div>
          <p class="dica" hidden></p></div>
        <div class="campo" id="c-apelido"><label>Como quer ser chamado(a)?</label>
          <div class="entrada-campo"><input id="apelido" placeholder="Ex.: Maria Laura" value="${esc(dados.apelido)}" maxlength="30"></div>
          <p class="dica" data-fixa="1">É esse nome que aparece no seu perfil e na escala.</p></div>
        <div class="acoes"><button class="btn btn-claro" id="voltar">Voltar</button><button class="btn btn-primario" id="seguir">Continuar</button></div>
      </div>`;
      const nome = $("#nome"), ap = $("#apelido");
      nome.focus();
      let mexeuApelido = !!dados.apelido;
      ap.addEventListener("input", () => (mexeuApelido = true));
      nome.addEventListener("input", () => { if (!mexeuApelido) ap.value = nome.value.trim().split(/\s+/)[0] || ""; });
      $("#voltar").onclick = () => telaEntrar();
      $("#seguir").onclick = () => {
        limparErros();
        const n = nome.value.trim().replace(/\s+/g, " ");
        if (n.split(" ").length < 2) return erroCampo("c-nome", "Escreva nome e sobrenome.");
        if (!ap.value.trim()) return erroCampo("c-apelido", "Diga como quer ser chamado(a).");
        dados.nome_completo = n; dados.apelido = ap.value.trim();
        avancar();
      };
    }

    if (passo === 2) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Seu WhatsApp 📱</h2>
        <p class="passo-sub">Ele será seu login e o contato da coordenação com você.</p>
        <div class="campo" id="c-tel"><label>Telefone</label>
          <div class="entrada-campo"><span class="prefixo">+55</span>
          <input id="tel" type="tel" inputmode="numeric" placeholder="(87) 9 9999-9999" value="${esc(UI.formatarTelefone(dados.telefone.slice(2)))}"></div>
          <p class="dica" hidden></p></div>
        <div class="acoes"><button class="btn btn-claro" id="voltar">Voltar</button><button class="btn btn-primario" id="seguir">Continuar</button></div>
      </div>`;
      const tel = $("#tel");
      UI.mascaraTelefone(tel);
      tel.focus();
      $("#voltar").onclick = voltar;
      $("#seguir").onclick = () => {
        limparErros();
        if (!UI.telefoneValido(tel.value)) return erroCampo("c-tel", "Digite o DDD e os 9 números. Ex.: (87) 9 9999-9999");
        dados.telefone = "55" + UI.soNumeros(tel.value);
        avancar();
      };
    }

    if (passo === 3) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Crie sua senha 🔒</h2>
        <p class="passo-sub">Use 6 números fáceis de lembrar (evite 123456).</p>
        <div class="campo" id="c-p1"><label>Senha</label><div class="pin" id="p1"></div><p class="dica" hidden></p></div>
        <div class="campo" id="c-p2"><label>Repita a senha</label><div class="pin" id="p2"></div><p class="dica" hidden></p></div>
        <div class="acoes"><button class="btn btn-claro" id="voltar">Voltar</button><button class="btn btn-primario" id="seguir">Criar conta</button></div>
      </div>`;
      const p1 = UI.pin($("#p1")), p2 = UI.pin($("#p2"));
      p1.focar();
      $("#p1").addEventListener("mudou", () => { if (p1.valor().length === 6) p2.focar(); });
      $("#voltar").onclick = voltar;
      $("#seguir").onclick = () => UI.carregando($("#seguir"), async () => {
        limparErros();
        const s = p1.valor();
        if (s.length !== 6) return erroCampo("c-p1", "A senha precisa ter 6 números.");
        if (/^(\d)\1{5}$/.test(s) || s === "123456" || s === "654321") return erroCampo("c-p1", "Essa é fácil demais. Escolha outra.");
        if (s !== p2.valor()) { p2.limpar(); return erroCampo("c-p2", "As senhas não são iguais."); }
        dados.senha = s;
        try {
          await API.cadastrar(dados);
          estado.eu = await API.eu();
          UI.aviso("Conta criada! Bem-vindo(a) 🎉", "ok");
          avancar();
        } catch (e) {
          UI.aviso(e.message, "erro");
          if (/já tem conta/.test(e.message)) { passo = 2; voltando = true; render(); }
        }
      });
    }

    if (passo === 4) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Sua foto 📸</h2>
        <p class="passo-sub">Ajuda a coordenação e os irmãos a te reconhecerem.</p>
        <div class="foto-escolha">
          <div class="foto-circulo" id="previa">${UI.iniciais(dados.apelido)}</div>
          <div class="foto-botoes">
            <button class="btn btn-claro" id="camera">📷 Tirar foto</button>
            <button class="btn btn-claro" id="galeria">🖼️ Galeria</button>
          </div>
        </div>
        <div class="acoes"><button class="btn btn-fantasma" id="depois">Deixar para depois</button><button class="btn btn-primario" id="seguir" disabled>Continuar</button></div>
      </div>`;
      const pegar = async (camera) => {
        const arq = await UI.escolherFoto(camera);
        if (!arq) return;
        const recortada = await UI.recortar(arq, { forma: "circulo", titulo: "Sua foto" });
        if (!recortada) return;
        dados.foto = recortada;
        const prev = $("#previa");
        prev.style.backgroundImage = `url(${URL.createObjectURL(dados.foto)})`;
        prev.textContent = ""; prev.classList.remove("tem"); void prev.offsetWidth; prev.classList.add("tem");
        $("#seguir").disabled = false;
      };
      $("#camera").onclick = () => pegar(true);
      $("#galeria").onclick = () => pegar(false);
      $("#depois").onclick = depoisDaFoto;
      $("#seguir").onclick = () => UI.carregando($("#seguir"), async () => {
        try {
          const url = await API.enviarFoto(dados.foto);
          await API.atualizarEu(estado.eu.id, { foto_url: url });
          estado.eu.foto_url = url;
          depoisDaFoto();
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }

    if (passo === 5) {
      area.innerHTML = `<div class="${cls}">
        <h2 class="passo-titulo">Você serve junto com alguém? 🤝</h2>
        <p class="passo-sub">Na acolhida, casais e famílias são escalados juntos.</p>
        <div id="sj"></div>
        <div class="acoes"><button class="btn btn-primario btn-bloco" id="fim">Concluir</button></div>
      </div>`;
      montarServemJuntos($("#sj"), { noCadastro: true });
      $("#fim").onclick = () => abrirApp();
    }
  }

  function avancar() { passo++; render(); }
  function voltar() { passo--; voltando = true; render(); }
  // Quem ainda vai ser aprovado vê a tela de espera; o "servem juntos" fica para depois
  function depoisDaFoto() { if (!portaria()) avancar(); }
  render();
}

/* ---------------------------------------------------------------------
   PORTARIA: só usa o app quem a coordenação aprovou
   (a trava de verdade está no banco; isto só mostra a tela certa)
   --------------------------------------------------------------------- */
function portaria() {
  const st = estado.eu?.status || "aprovado";
  if (st === "pendente") { telaEspera(); return true; }
  if (st === "bloqueado") { telaBloqueado(); return true; }
  return false;
}
function telaEspera() {
  raiz.innerHTML = UI.esperaHTML({ config: estado.config, nome: estado.eu?.apelido, logo: logo() });
  window.scrollTo({ top: 0 });
  $("#esp-ver").onclick = () => UI.carregando($("#esp-ver"), async () => {
    try {
      estado.config = (await API.config()) || estado.config;
      estado.eu = await API.eu();
      if (!estado.eu) { await API.sair(); UI.aviso("Seu cadastro não foi aceito. Fale com a coordenação se tiver dúvida."); return telaEntrar(); }
      if (estado.eu.status === "aprovado") { UI.aviso(`Seu cadastro foi aprovado! Bem-vindo(a) à ${nomeSistema()} 🎉`, "ok"); return abrirApp(); }
      if (estado.eu.status === "bloqueado") return telaBloqueado();
      UI.aviso("Ainda aguardando a aprovação da coordenação.");
    } catch (e) { UI.aviso(e.message, "erro"); }
  });
  $("#esp-sair").onclick = sairDaConta;
}
function telaBloqueado() {
  raiz.innerHTML = UI.esperaHTML({ config: estado.config, logo: logo(), bloqueado: true });
  window.scrollTo({ top: 0 });
  $("#esp-sair").onclick = sairDaConta;
}
async function sairDaConta() {
  try { await API.sair(); } catch (e) { }
  estado.eu = null; telaEntrar();
}

/* ---------------------------------------------------------------------
   SERVEM JUNTOS (usado no cadastro e nos ajustes)
   --------------------------------------------------------------------- */
async function montarServemJuntos(el, { noCadastro = false, aoMudar } = {}) {
  const eu = estado.eu = await API.eu();

  // Já está vinculado a alguém
  if (eu.grupo_id) {
    const membros = (await API.doGrupo(eu.grupo_id)).filter((m) => m.id !== eu.id);
    const tipo = eu.vinculo === "casal" ? "Casal" : "Família";
    el.innerHTML = `<div class="cartao entra-lista">
      <h3>${tipo === "Casal" ? "💍" : "👨‍👩‍👧"} ${tipo}</h3>
      ${membros.map((m) => pessoaHTML(m)).join("")}
      <div class="acoes"><button class="btn btn-perigo btn-sm" id="desfazer">Desfazer vínculo</button>
      ${eu.vinculo === "familia" ? `<button class="btn btn-claro btn-sm" id="maisfam">+ Adicionar alguém com conta</button>` : ""}</div>
    </div>`;
    $("#desfazer", el).onclick = async () => {
      if (!(await UI.confirmar("Desfazer vínculo?", "Vocês deixam de ser escalados juntos.", "Desfazer", "btn-perigo"))) return;
      try { await API.desvincular(); UI.aviso("Vínculo desfeito.", "ok"); montarServemJuntos(el, { noCadastro, aoMudar }); aoMudar && aoMudar(); }
      catch (e) { UI.aviso(e.message, "erro"); }
    };
    const mf = $("#maisfam", el);
    if (mf) mf.onclick = () => escolherPessoa("familia", () => { montarServemJuntos(el, { noCadastro, aoMudar }); aoMudar && aoMudar(); });
    el.insertAdjacentHTML("beforeend", `<div id="filhos" style="margin-top:14px"></div>`);
    montarFilhos($("#filhos", el));
    return;
  }

  const sel = eu.vinculo || "nao";
  el.innerHTML = `<div class="opcoes">
      <button class="opcao ${sel === "nao" ? "ativa" : ""}" data-v="nao"><span class="ico">🙋</span><span><b>Não, sirvo sozinho(a)</b><small>Você entra na escala como jovem/individual</small></span></button>
      <button class="opcao ${sel === "casal" ? "ativa" : ""}" data-v="casal"><span class="ico">💍</span><span><b>Sou casado(a)</b><small>Vocês são escalados juntos como casal</small></span></button>
      <button class="opcao ${sel === "familia" ? "ativa" : ""}" data-v="familia"><span class="ico">👨‍👩‍👧</span><span><b>Sirvo com meu(s) filho(s)</b><small>Mãe ou pai que serve junto com os filhos</small></span></button>
    </div>
    <div id="sj-extra" style="margin-top:16px"></div>`;

  const extra = $("#sj-extra", el);
  const marcar = async (v) => {
    $$(".opcao", el).forEach((o) => o.classList.toggle("ativa", o.dataset.v === v));
    const novo = v === "nao" ? null : v;
    if (eu.vinculo !== novo) {
      try { await API.atualizarEu(eu.id, { vinculo: novo }); eu.vinculo = novo; aoMudar && aoMudar(); }
      catch (e) { return UI.aviso(e.message, "erro"); }
    }
    if (v === "nao") { extra.innerHTML = ""; return; }
    if (v === "casal") {
      extra.innerHTML = `<div class="cartao"><h3>Quem é seu esposo(a)?</h3><div id="lista-casal"></div></div><div id="filhos"></div>`;
      montarFilhos($("#filhos", extra));
      listaCandidatos($("#lista-casal", extra), "casal", () => montarServemJuntos(el, { noCadastro, aoMudar }));
    }
    if (v === "familia") {
      extra.innerHTML = `<div id="filhos"></div>
        <button class="btn btn-claro btn-bloco btn-sm" id="filho-conta" style="margin-top:4px">Meu filho(a) já tem conta no app</button>`;
      montarFilhos($("#filhos", extra));
      $("#filho-conta", extra).onclick = () => escolherPessoa("familia", () => montarServemJuntos(el, { noCadastro, aoMudar }));
    }
  };
  $$(".opcao", el).forEach((o) => (o.onclick = () => marcar(o.dataset.v)));
  if (sel !== "nao") marcar(sel);
}

function pessoaHTML(m, extra = "") {
  const foto = m.foto_url ? `style="background-image:url('${esc(m.foto_url)}')"` : "";
  return `<div class="pessoa"><div class="avatar sm" ${foto}>${m.foto_url ? "" : UI.iniciais(m.apelido)}</div>
    <div class="txt"><b>${esc(m.apelido)}</b><small>${esc(m.nome_completo)}${m.tel_final ? ` · final ${esc(m.tel_final)}` : ""}</small></div>${extra}</div>`;
}

// Lista de quem pode ser vinculado, com busca
async function listaCandidatos(el, tipo, aoVincular) {
  el.innerHTML = `<div class="esqueleto" style="height:56px"></div>`;
  let lista = [];
  try { lista = tipo === "casal" ? await API.candidatosCasal(estado.eu.id) : await API.candidatosFamilia(estado.eu.id); }
  catch (e) { el.innerHTML = ""; return UI.aviso(e.message, "erro"); }

  el.innerHTML = `
    ${lista.length > 5 ? `<div class="entrada-campo busca"><input placeholder="🔎 Buscar pelo nome" id="busca"></div>` : ""}
    <div id="itens" class="entra-lista"></div>
    ${tipo === "casal" ? `<div class="alerta" style="margin-top:12px"><span class="ico">⏳</span><span>Não achou? Tudo bem! Quando seu esposo(a) criar a conta, ele(a) vai encontrar você aqui e vincular.</span></div>` : ""}`;
  const desenhar = (filtro = "") => {
    const f = filtro.toLowerCase();
    const itens = lista.filter((m) => !f || m.nome_completo.toLowerCase().includes(f) || m.apelido.toLowerCase().includes(f));
    $("#itens", el).innerHTML = itens.length
      ? itens.map((m) => `<button class="pessoa-btn" data-id="${m.id}">${pessoaHTML(m, `<span class="seta">${ICONES.seta}</span>`)}</button>`).join("")
      : `<div class="vazio" style="padding:14px"><small>Ninguém disponível por enquanto.</small></div>`;
    $$(".pessoa-btn", el).forEach((b) => (b.onclick = async () => {
      const m = lista.find((x) => x.id === b.dataset.id);
      const ok = await UI.confirmar(tipo === "casal" ? "Vincular casal?" : "Adicionar à família?",
        `${m.nome_completo} (final ${m.tel_final}) vai ser escalado(a) junto com você.`, "Vincular");
      if (!ok) return;
      try { await API.vincular(m.id, tipo); UI.aviso("Vinculados! 💙", "ok"); aoVincular && aoVincular(); }
      catch (e) { UI.aviso(e.message, "erro"); }
    }));
  };
  desenhar();
  const b = $("#busca", el);
  if (b) b.oninput = () => desenhar(b.value);
}

function escolherPessoa(tipo, aoVincular) {
  UI.folha(`<h3>${tipo === "casal" ? "Quem é seu esposo(a)?" : "Quem serve com você?"}</h3>
    <p class="sub">Aparecem só pessoas que já têm conta e ainda não estão vinculadas.</p><div id="cand"></div>`, {
    aoAbrir: (f, fechar) => listaCandidatos($("#cand", f), tipo, () => { fechar(); aoVincular && aoVincular(); })
  });
}

// Filhos sem conta (com "+ adicionar outro")
async function montarFilhos(el) {
  const eu = estado.eu;
  const ids = [eu.id];
  if (eu.grupo_id) (await API.doGrupo(eu.grupo_id)).forEach((m) => m.id !== eu.id && ids.push(m.id));
  let filhos = [];
  try { filhos = await API.meusFilhos(ids); } catch (e) { UI.aviso(e.message, "erro"); }

  el.innerHTML = `<div class="cartao">
    <h3>🧒 Filhos que servem com ${eu.grupo_id && eu.vinculo === "casal" ? "vocês" : "você"}</h3>
    <p class="passo-sub" style="margin:-6px 0 10px;font-size:13px">Só para quem ainda não tem conta no app.</p>
    <div class="entra-lista">${filhos.map((f) => pessoaHTML({ ...f, nome_completo: f.nome_completo + (f.aniversario ? ` · 🎂 ${UI.aniversarioBonito(f.aniversario)}` : "") },
      `<button class="icone-btn" data-aniv-filho="${f.id}" title="Aniversário">🎂</button><button class="btn btn-perigo btn-sm" data-del="${f.id}">Remover</button>`)).join("")}</div>
    <button class="btn btn-claro btn-bloco btn-sm" id="add-filho" style="margin-top:10px">+ ${filhos.length ? "Adicionar outro" : "Adicionar filho(a)"}</button>
  </div>`;
  $$("[data-aniv-filho]", el).forEach((b) => (b.onclick = () => {
    const fl = filhos.find((x) => x.id === b.dataset.anivFilho);
    editarAniversario(`Aniversário de ${fl.apelido}`, fl.aniversario, async (v) => { await API.atualizarFilho(fl.id, { aniversario: v || null }); montarFilhos(el); });
  }));
  $$("[data-del]", el).forEach((b) => (b.onclick = async () => {
    if (!(await UI.confirmar("Remover?", "Ele(a) deixa de aparecer junto com você na escala.", "Remover", "btn-perigo"))) return;
    try { await API.delFilho(b.dataset.del); montarFilhos(el); } catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#add-filho", el).onclick = () => UI.folha(`<h3>Adicionar filho(a)</h3><p class="sub">Ele(a) vai aparecer na escala junto com você.</p>
      <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input id="fn"></div></div>
      <div class="campo"><label>Como quer ser chamado(a)?</label><div class="entrada-campo"><input id="fa" maxlength="30"></div></div>
      <div class="campo" id="fan"><label>🎂 Aniversário (opcional)</label>${UI.seletorAniversario("")}</div>
      <button class="btn btn-primario btn-bloco" id="fs">Adicionar</button>`, {
    aoAbrir: (f, fechar) => {
      const n = $("#fn", f), a = $("#fa", f);
      let mexeu = false;
      a.oninput = () => (mexeu = true);
      n.oninput = () => { if (!mexeu) a.value = n.value.trim().split(/\s+/)[0] || ""; };
      setTimeout(() => n.focus(), 350);
      $("#fs", f).onclick = () => UI.carregando($("#fs", f), async () => {
        if (n.value.trim().split(/\s+/).length < 2) return UI.aviso("Escreva nome e sobrenome.", "erro");
        if (!a.value.trim()) return UI.aviso("Diga como quer ser chamado(a).", "erro");
        try {
          const aniv = UI.lerAniversario($("#fan", f));
          if (aniv === null) return UI.aviso("Escolha o dia e o mês do aniversário (ou deixe os dois em branco).", "erro");
          await API.addFilho(eu.id, n.value.trim().replace(/\s+/g, " "), a.value.trim(), aniv || null);
          if (eu.vinculo !== "casal" && eu.vinculo !== "familia") { await API.atualizarEu(eu.id, { vinculo: "familia" }); eu.vinculo = "familia"; }
          fechar(); UI.aviso("Adicionado(a)! 💙", "ok"); montarFilhos(el);
        } catch (e) { UI.aviso(e.message, "erro"); }
      });
    }
  });
}

/* ---------------------------------------------------------------------
   APP (depois de entrar)
   --------------------------------------------------------------------- */
async function abrirApp() {
  raiz.innerHTML = `<div class="app">
    <header class="topo" id="topo"><img src="${esc(logo())}" alt="">
      <div class="titulos"><h2 id="topo-titulo"></h2><small>${esc(nomeSistema())}</small></div></header>
    <main class="conteudo" id="aba"></main>
    <nav class="nav" data-nome="${esc(nomeSistema())}">
      <button data-aba="inicio">${ICONES.inicio}<span>Início</span></button>
      <button data-aba="escala">${ICONES.escala}<span>Escala</span></button>
      <button data-aba="igrejas">${ICONES.igrejas}<span>Igrejas</span></button>
      <button data-aba="perfil">${ICONES.perfil}<span>Perfil</span></button>
    </nav></div>`;
  $$(".nav button").forEach((b) => (b.onclick = () => irPara(b.dataset.aba)));
  window.addEventListener("scroll", () => $("#topo")?.classList.toggle("rolou", scrollY > 4), { passive: true });
  await carregarDados();
  irPara(estado.aba);
}

async function carregarDados() {
  const hoje = UI.isoData(new Date());
  try {
    const [pub, igrejas, exc, evs] = await Promise.all([
      API.meuPublico(estado.eu.id), API.igrejas(), API.excecoes(hoje), API.eventos(hoje)
    ]);
    estado.pub = pub; estado.igrejas = igrejas || []; estado.excecoes = exc || []; estado.eventos = evs || [];
  } catch (e) { UI.aviso(e.message, "erro"); }
  // Escala publicada (se a Etapa 5 ainda não foi instalada no banco, só fica vazia)
  try {
    const [cels, pubs, filhos, festas] = await Promise.all([API.escala(), API.todosPublicos(), API.todosFilhos(), API.festas(hoje)]);
    estado.cels = cels || []; estado.pubs = pubs || []; estado.filhos = filhos || []; estado.festas = festas || [];
  } catch (e) { estado.cels = []; estado.pubs = []; estado.filhos = []; estado.festas = []; }
  try { estado.trocas = await API.trocasPendentes(); } catch (e) { estado.trocas = []; }
  const bi = $('.nav [data-aba="inicio"]');
  bi && bi.querySelector(".bolinha")?.remove();
  if (bi && trocasRecebidas().length) bi.insertAdjacentHTML("beforeend", `<span class="bolinha"></span>`);
  const alerta = !estado.eu.foto_url;
  const bt = $('.nav [data-aba="perfil"]');
  bt && bt.querySelector(".bolinha")?.remove();
  if (alerta && bt) bt.insertAdjacentHTML("beforeend", `<span class="bolinha"></span>`);
}

const TITULOS = { inicio: "Início", escala: "Escala do mês", igrejas: "Igrejas e horários", perfil: "Meu perfil" };
function irPara(aba) {
  estado.aba = aba;
  $$(".nav button").forEach((b) => b.classList.toggle("ativo", b.dataset.aba === aba));
  $("#topo-titulo").textContent = TITULOS[aba];
  const el = $("#aba");
  el.innerHTML = `<div class="aba" id="aba-in"></div>`;
  window.scrollTo({ top: 0 });
  ({ inicio: abaInicio, escala: abaEscala, igrejas: abaIgrejas, perfil: abaPerfil })[aba]($("#aba-in"));
}

function rodape() { return `<div class="rodape">${esc(estado.config?.frase_rodape || "Servir com alegria é acolher como Cristo acolhe.")}</div>`; }

/* ---------- Próximas celebrações (as datas andam sozinhas) ---------- */
function proximasCelebracoes(qtd = 6) {
  return UI.proximas({ igrejas: estado.igrejas, excecoes: estado.excecoes, eventos: estado.eventos,
    duracaoMin: estado.config?.duracao_padrao_min || 90, qtd });
}

function celHTML(c) {
  const hoje = UI.quando(c.inicio) === "Hoje";
  const agora = new Date();
  const acontecendo = c.inicio <= agora && agora < c.fim;
  const local = c.evento ? (c.igreja?.nome || "") : "";
  return `<div class="cel">
    <div class="cel-data ${hoje ? "hoje" : ""}"><b>${c.inicio.getDate()}</b><small>${UI.MESES_CURTOS[c.inicio.getMonth()]}</small></div>
    <div class="cel-info"><b>${esc(c.titulo)}</b>
      <small>${UI.quando(c.inicio)} · ${UI.hora(`${c.inicio.getHours()}:${String(c.inicio.getMinutes()).padStart(2, "0")}`)}${local ? " · " + esc(local) : ""}</small>
      ${acontecendo ? `<div class="chips"><span class="chip verde">● Acontecendo agora</span></div>` : c.evento ? `<div class="chips"><span class="chip ouro">Evento</span></div>` : ""}
    </div>
    ${c.igreja?.maps_url ? `<a class="btn btn-claro btn-sm" href="${esc(c.igreja.maps_url)}" target="_blank" rel="noopener">📍</a>` : ""}
  </div>`;
}

/* ---------- ABA: INÍCIO ---------- */
function abaInicio(el) {
  const eu = estado.eu;
  const cat = estado.pub?.categoria || "jovem";
  const catTxt = { jovem: "🙋 Individual", casal: "💍 Casal", familia: "👨‍👩‍👧 Família" }[cat];
  const hora = new Date().getHours();
  const saud = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
  const prox = proximasCelebracoes();

  el.innerHTML = `<div class="entra-lista">
    <section class="perfil-capa ${ehMeuAniversario() ? "aniversario" : ""}"><div class="perfil-linha">
      <div class="avatar" ${eu.foto_url ? `style="background-image:url('${esc(eu.foto_url)}')"` : ""}>${eu.foto_url ? "" : UI.iniciais(eu.apelido)}</div>
      <div><p class="ola">${ehMeuAniversario() ? "🎉 Parabéns," : saud + ","}</p><h1>${esc(eu.apelido)}</h1>
        <div class="chips"><span class="chip">${catTxt}</span>${eu.ativo ? "" : `<span class="chip">⏸️ Inativo</span>`}</div></div>
    </div>${ehMeuAniversario() ? `<p class="frase-aniv">${esc(fraseAniversario(eu.apelido))}</p>` : ""}</section>
    ${aniversariantesHojeHTML()}

    ${!eu.foto_url ? `<div class="alerta"><span class="ico">📸</span><span>Falta sua foto no perfil.</span><button class="btn btn-ouro btn-sm" id="por-foto">Adicionar</button></div>` : ""}
    ${!eu.ativo ? `<div class="alerta vinho"><span class="ico">⏸️</span><span>Você está inativo e não entra nas próximas escalas.</span></div>` : ""}

    ${semConfirmar().length ? `<div class="alerta" style="background:var(--verde-100);color:var(--verde)"><span class="ico">✅</span><span>Você tem <b>${semConfirmar().length}</b> dia(s) para confirmar se foi.</span><button class="btn btn-verde btn-sm" id="ir-confirmar">Confirmar</button></div>` : ""}
    ${trocasRecebidas().map((t) => {
      const o = acharAloc(t.alocacao_origem);
      return o ? `<div class="alerta troca-alerta">${fotoPorId(t.solicitante_id)}<span><b>${esc(nomePorId(t.solicitante_id))}</b> pediu para trocar com você: <b>${esc(o.c.titulo)}</b> · ${UI.quando(inicioCel(o.c))}, ${UI.hora(o.c.hora_inicio)}</span>
        <button class="btn btn-ouro btn-sm" data-responder="${t.id}">Responder</button></div>` : "";
    }).join("")}
    <div class="grade-2">
      <div class="cartao"><h3>⏰ Próximas celebrações</h3>
        ${prox.length ? prox.map(celHTML).join("") : `<div class="vazio"><div class="ico">⛪</div><b>Nada cadastrado ainda</b>A coordenação vai cadastrar as igrejas e horários.</div>`}
      </div>
      <div>
        <div class="cartao"><h3>📅 Minha escala <button class="btn btn-claro btn-sm mais" id="ver-escala">Ver tudo</button></h3>${minhaEscalaHTML()}</div>
        ${estado.config?.link_grupo ? `<a class="btn btn-verde btn-bloco" href="${esc(estado.config.link_grupo)}" target="_blank" rel="noopener">💬 Abrir grupo da Pastoral</a>` : ""}
      </div>
    </div>
    ${rodape()}
  </div>`;
  const pf = $("#por-foto", el);
  if (pf) pf.onclick = () => trocarFoto();
  $("#ver-escala", el).onclick = () => irPara("escala");
  const ic = $("#ir-confirmar", el);
  if (ic) ic.onclick = () => { abaEsc = "passados"; irPara("escala"); };
  ligarPresenca(el);
  ligarTrocas(el);
}

/* ---------- Escala: ajudantes ---------- */
const ehMinha = (a) => a.membro_id === estado.eu.id || (a.grupo_id && a.grupo_id === estado.eu.grupo_id);
function nomeAloc(a) {
  const ms = a.grupo_id ? estado.pubs.filter((m) => m.grupo_id === a.grupo_id) : estado.pubs.filter((m) => m.id === a.membro_id);
  const ids = ms.map((m) => m.id);
  const filhos = estado.filhos.filter((f) => ids.includes(f.responsavel_id)).map((f) => f.apelido);
  return (ms.map((m) => m.apelido).join(" e ") || "—") + (filhos.length ? ` (+ ${filhos.join(", ")})` : "");
}
function fotoAloc(a) {
  const m = a.grupo_id ? estado.pubs.find((x) => x.grupo_id === a.grupo_id) : estado.pubs.find((x) => x.id === a.membro_id);
  return m?.foto_url ? `<div class="avatar sm" style="background-image:url('${esc(m.foto_url)}')"></div>` : `<div class="avatar sm">${UI.iniciais(m?.apelido || "?")}</div>`;
}
const tipoCel = (c) => (c.festividade_id ? "festa" : c.evento_id ? "evento" : "missa");
function fimCel(c) {
  const f = new Date(`${c.data}T${(c.hora_fim || c.hora_inicio).slice(0, 5)}:00`);
  if (!c.hora_fim) f.setMinutes(f.getMinutes() + (estado.config?.duracao_padrao_min || 90));
  return f;
}
const inicioCel = (c) => new Date(`${c.data}T${c.hora_inicio.slice(0, 5)}:00`);
const minhasCels = () => (estado.cels || []).filter((c) => (c.alocacoes || []).some(ehMinha));

// Card de uma celebração na escala do membro
function celMembroHTML(c) {
  const t = tipoCel(c);
  const minha = (c.alocacoes || []).some(ehMinha);
  const ig = estado.igrejas.find((i) => i.id === c.igreja_id);
  const d = new Date(c.data + "T12:00");
  const grupoVaga = (vaga, rot) => {
    const as = (c.alocacoes || []).filter((a) => a.tipo_vaga === vaga);
    return as.length ? `<div class="vagas-tipo"><small>${rot}</small>${as.map((a) => `<div class="vaga ${ehMinha(a) ? "eu" : ""}">${fotoAloc(a)}<span class="vaga-nome"><b>${esc(nomeAloc(a))}</b></span></div>`).join("")}</div>` : "";
  };
  const minhaAloc = (c.alocacoes || []).find(ehMinha);
  let presenca = "";
  if (minhaAloc && (fimCel(c) <= new Date() || c.presenca_liberada)) {
    presenca = `<div class="presenca-box"><span>Você foi?</span><div class="pres" data-minha="${minhaAloc.id}">
      <button class="${minhaAloc.presenca === true ? "on sim" : ""}" data-v="true">✓</button><button class="${minhaAloc.presenca === false ? "on nao" : ""}" data-v="false">✕</button></div></div>`;
  }
  return `<div class="cel-card ${t} ${minha ? "minha" : ""}" style="${UI.estiloIgreja(ig)}">
    ${minha ? `<span class="fita-voce">VOCÊ</span>` : ""}
    <div class="cel-cab">
      <div class="cel-data ${UI.quando(d) === "Hoje" ? "hoje" : ""}"><b>${d.getDate()}</b><small>${UI.MESES_CURTOS[d.getMonth()]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.DIAS[d.getDay()]} · ${UI.hora(c.hora_inicio)}${c.local ? " · " + esc(c.local) : ""}</small></div>
      ${t === "festa" ? `<span class="selo-festa">🎉 Festa</span>` : t === "evento" ? `<span class="selo-evento">⭐ Evento</span>` : ""}
    </div>
    ${grupoVaga("casal", "💍 Casais/famílias")}${grupoVaga("jovem", "🙋 Jovens")}
    ${ig?.maps_url && fimCel(c) > new Date() ? `<a class="btn btn-claro btn-sm btn-bloco" style="margin-top:8px" href="${esc(ig.maps_url)}" target="_blank" rel="noopener">📍 Como chegar</a>` : ""}
    ${presenca}
    ${minhaAloc && inicioCel(c) > new Date() ? acoesTrocaHTML(minhaAloc) : ""}
  </div>`;
}

// Bloco "Minha escala" do Início
function minhaEscalaHTML() {
  const agora = new Date();
  const futuras = minhasCels().filter((c) => fimCel(c) > agora);
  if (!futuras.length) return `<div class="vazio" style="padding:14px 6px"><div class="ico">🗓️</div><b>Nenhum dia marcado</b>${(estado.cels || []).length ? "Você não está escalado(a) nos próximos dias." : "Quando a escala for publicada, seus dias aparecem aqui."}</div>`;
  const [p, ...resto] = futuras;
  const dias = Math.round((new Date(p.data + "T12:00") - new Date(UI.isoData(agora) + "T12:00")) / 864e5);
  const igP = estado.igrejas.find((i) => i.id === p.igreja_id);
  const corP = tipoCel(p) !== "festa" && igP?.cor ? `style="${UI.estiloIgreja(igP)}"` : "";
  const clara = corP && UI.corClara(igP.cor);          // cor muito clara → texto escuro para dar leitura
  return `<div class="minha-prox ${tipoCel(p) === "festa" ? "festa" : ""} ${corP ? "com-cor" : ""} ${clara ? "clara" : ""}" ${corP}>
      <small>${tipoCel(p) === "festa" ? "🎉 " : tipoCel(p) === "evento" ? "⭐ " : ""}Próximo serviço</small>
      <b>${esc(p.titulo)}</b><small>${UI.quando(inicioCel(p))} · ${UI.hora(p.hora_inicio)}</small>
      <div class="contagem"><b>${dias <= 0 ? "Hoje" : dias}</b><small>${dias <= 0 ? "" : dias === 1 ? "dia" : "dias"}</small></div>
    </div>
    ${resto.slice(0, 3).map((c) => `<div class="cel"><div class="cel-data"><b>${+c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+c.data.slice(5, 7) - 1]}</small></div>
      <div class="cel-info"><b>${esc(c.titulo)}</b><small>${UI.quando(inicioCel(c))} · ${UI.hora(c.hora_inicio)}</small></div></div>`).join("")}`;
}

// Botões "Você foi?" (só depois do término)
function ligarPresenca(el) {
  $$("[data-minha]", el).forEach((box) => $$("button", box).forEach((b) => (b.onclick = async () => {
    const v = b.dataset.v === "true";
    try {
      await API.marcarPresenca(box.dataset.minha, v);
      $$("button", box).forEach((x) => (x.className = ""));
      b.className = "on " + (v ? "sim" : "nao");
      for (const c of estado.cels) for (const a of c.alocacoes || []) if (a.id === box.dataset.minha) a.presenca = v;
      UI.aviso(v ? "Obrigado por servir! 💙" : "Tudo bem, anotado.", "ok");
    } catch (e) { UI.aviso(e.message, "erro"); }
  })));
}

/* ---------- Trocas (Etapa 7) ---------- */
const nomePorId = (id) => {
  const m = estado.pubs.find((x) => x.id === id);
  if (!m) return "Alguém";
  if (!m.grupo_id) return m.apelido;
  return estado.pubs.filter((x) => x.grupo_id === m.grupo_id).map((x) => x.apelido).join(" e ");
};
function fotoPorId(id, cls = "sm") {
  const m = estado.pubs.find((x) => x.id === id);
  const ms = m?.grupo_id ? estado.pubs.filter((x) => x.grupo_id === m.grupo_id) : m ? [m] : [];
  const f = ms.find((x) => x.foto_url)?.foto_url;
  return `<div class="avatar ${cls}" ${f ? `style="background-image:url('${esc(f)}')"` : ""}>${f ? "" : UI.iniciais(nomePorId(id))}</div>`;
}
const doMeuLado = (membroId) => membroId === estado.eu.id || (!!estado.eu.grupo_id && estado.pubs.find((x) => x.id === membroId)?.grupo_id === estado.eu.grupo_id);
const trocasRecebidas = () => (estado.trocas || []).filter((t) => doMeuLado(t.destinatario_id));
const trocasEnviadas = (alocId) => (estado.trocas || []).filter((t) => t.alocacao_origem === alocId && doMeuLado(t.solicitante_id));
function acharAloc(id) {
  for (const c of estado.cels || []) { const a = (c.alocacoes || []).find((x) => x.id === id); if (a) return { a, c }; }
  return null;
}
const dataCurta = (c) => `${UI.DIAS_CURTOS[new Date(c.data + "T12:00").getDay()]}, ${c.data.slice(8)}/${c.data.slice(5, 7)}`;

// Botões no meu card (só para dia que ainda não chegou)
function acoesTrocaHTML(a) {
  if (!a.nao_pode) return `<button class="btn btn-fantasma btn-sm btn-bloco nao-posso-btn" data-naoposso="${a.id}">🙋 Não posso ir nesse dia</button>`;
  const env = trocasEnviadas(a.id);
  return `<div class="troca-box">
    <p><b>Você marcou que não pode ir.</b> Avise no grupo e, quando alguém puder, peça a troca com essa pessoa.</p>
    ${env.map((t) => `<div class="troca-pend">${fotoPorId(t.destinatario_id)}<span style="flex:1">⏳ Aguardando <b>${esc(nomePorId(t.destinatario_id))}</b> responder</span>
      <button class="link-btn" data-cancelar="${t.id}">Cancelar</button></div>`).join("")}
    <div class="acoes" style="margin-top:8px;flex-wrap:wrap">
      <button class="btn btn-verde btn-sm" data-avisar="${a.id}">📤 Avisar grupo</button>
      <button class="btn btn-primario btn-sm" data-pedir="${a.id}">🔁 Pedir troca</button>
    </div>
    <button class="link-btn" data-possosim="${a.id}" style="margin-top:6px">Consigo ir sim (desmarcar)</button>
  </div>`;
}

function ligarTrocas(el) {
  const recarregar = async () => { await carregarDados(); irPara(estado.aba); };
  $$("[data-naoposso]", el).forEach((b) => (b.onclick = async () => {
    const o = acharAloc(b.dataset.naoposso);
    if (!(await UI.confirmar("Não vai poder ir?", `${o.c.titulo} · ${UI.quando(inicioCel(o.c))}, ${UI.hora(o.c.hora_inicio)}. A coordenação é avisada e você pode pedir troca.`, "Não posso ir", "btn-perigo"))) return;
    try { await API.naoPosso(o.a.id, true); o.a.nao_pode = true; avisarGrupo(o); await recarregar(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-possosim]", el).forEach((b) => (b.onclick = async () => {
    try { await API.naoPosso(b.dataset.possosim, false); UI.aviso("Que bom! Você continua na escala 💙", "ok"); await recarregar(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-avisar]", el).forEach((b) => (b.onclick = () => avisarGrupo(acharAloc(b.dataset.avisar))));
  $$("[data-pedir]", el).forEach((b) => (b.onclick = () => pedirTroca(acharAloc(b.dataset.pedir), recarregar)));
  $$("[data-cancelar]", el).forEach((b) => (b.onclick = async () => {
    try { await API.responderTroca(b.dataset.cancelar, "cancelada"); UI.aviso("Pedido cancelado.", "ok"); await recarregar(); }
    catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $$("[data-responder]", el).forEach((b) => (b.onclick = () => responderTroca((estado.trocas || []).find((t) => t.id === b.dataset.responder), recarregar)));
}

// Mensagem pronta para o grupo da Pastoral
function avisarGrupo(o) {
  const d = new Date(o.c.data + "T12:00");
  const msg = `🙏 Olá, pessoal da Acolhida!\nNão vou conseguir servir na *${o.c.titulo}*, ${UI.DIAS[d.getDay()].toLowerCase()} (${o.c.data.slice(8)}/${o.c.data.slice(5, 7)}) às ${UI.hora(o.c.hora_inicio)}.\nAlguém pode trocar comigo? Se puder, me avisa aqui que eu faço a troca pelo app. 💙\n— ${estado.eu.apelido}`;
  UI.folha(`<h3>Avise no grupo 📤</h3><p class="sub">Mande esta mensagem no grupo da Pastoral. Quando alguém puder, toque em <b>Pedir troca</b> e escolha a pessoa.</p>
    <div class="msg-pronta">${esc(msg).replace(/\n/g, "<br>").replace(/\*(.+?)\*/g, "<b>$1</b>")}</div>
    <button class="btn btn-verde btn-bloco" id="mandar">💬 Mandar no WhatsApp</button>
    <div class="acoes" style="margin-top:8px"><button class="btn btn-claro btn-sm" id="copiar">📋 Copiar</button>
      ${estado.config?.link_grupo ? `<a class="btn btn-claro btn-sm" href="${esc(estado.config.link_grupo)}" target="_blank" rel="noopener">Abrir o grupo</a>` : ""}</div>`, {
    aoAbrir: (f) => {
      $("#mandar", f).onclick = async () => {
        if (navigator.share) { try { await navigator.share({ text: msg }); return; } catch (e) { if (e.name === "AbortError") return; } }
        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
      };
      $("#copiar", f).onclick = async () => {
        try { await navigator.clipboard.writeText(msg); UI.aviso("Mensagem copiada! Cole no grupo.", "ok"); }
        catch (e) { UI.aviso("Não deu para copiar. Segure no texto para copiar.", "erro"); }
      };
    }
  });
}

// Escolher com quem trocar (abas Jovem | Casal | Família)
function pedirTroca(o, aoFim) {
  const meuTipo = o.a.tipo_vaga === "jovem" ? "jovem" : (estado.pub?.categoria === "familia" ? "familia" : "casal");
  let aba = meuTipo;
  // pessoas/unidades (um card por casal/família)
  const unidades = [];
  const vistos = new Set();
  for (const m of estado.pubs) {
    if (!m.ativo || doMeuLado(m.id)) continue;
    const chave = m.grupo_id ? "g:" + m.grupo_id : "m:" + m.id;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const ms = m.grupo_id ? estado.pubs.filter((x) => x.grupo_id === m.grupo_id) : [m];
    const comApp = ms.find((x) => x.tem_app);
    const cat = m.categoria || "jovem";
    const dele = (c) => (c.alocacoes || []).some((a) => (m.grupo_id ? a.grupo_id === m.grupo_id : a.membro_id === m.id));
    const datas = (estado.cels || []).filter((c) => dele(c) && fimCel(c) > new Date());   // só as que ainda vão acontecer
    unidades.push({ chave, nome: nomePorId(m.id), cat, alvo: comApp?.id || null, foto: ms.find((x) => x.foto_url)?.foto_url, datas,
      mesmoDia: (estado.cels || []).some((c) => c.data === o.c.data && dele(c)) });
  }
  const tipoVaga = (cat) => (cat === "jovem" ? "jovem" : "casal");
  UI.folha(`<h3>Pedir troca 🔁</h3><p class="sub">${esc(o.c.titulo)} · ${UI.quando(inicioCel(o.c))}, ${UI.hora(o.c.hora_inicio)}. Escolha quem combinou com você no grupo.</p>
    <div class="abas" id="abas-t">${[["jovem", "🙋 Jovem"], ["casal", "💍 Casal"], ["familia", "👨‍👩‍👧 Família"]].map(([k, t]) =>
      `<button data-t="${k}" class="${k === aba ? "on" : ""}" ${tipoVaga(k) !== o.a.tipo_vaga ? "disabled style='opacity:.4'" : ""}>${t}</button>`).join("")}</div>
    <p class="dica" style="margin:-6px 4px 10px">A troca é sempre ${o.a.tipo_vaga === "jovem" ? "entre jovens" : "entre casais/famílias"}.</p>
    <div class="entrada-campo busca"><input id="bt" placeholder="🔎 Buscar"></div><div id="lt"></div>`, {
    aoAbrir: (f, fechar) => {
      const desenhar = (txt = "") => {
        const s = txt.toLowerCase();
        const lst = unidades.filter((u) => u.cat === aba && (!s || u.nome.toLowerCase().includes(s)))
          .sort((a, b) => (a.alvo ? 0 : 1) - (b.alvo ? 0 : 1) || (a.mesmoDia ? 1 : 0) - (b.mesmoDia ? 1 : 0) || a.nome.localeCompare(b.nome));
        $("#lt", f).innerHTML = lst.map((u) => {
          const bloq = !u.alvo || u.mesmoDia;
          return `<button class="pessoa-btn" data-u="${u.chave}" ${bloq ? "disabled style='opacity:.45'" : ""}><div class="pessoa">
            <div class="avatar sm" ${u.foto ? `style="background-image:url('${esc(u.foto)}')"` : ""}>${u.foto ? "" : UI.iniciais(u.nome)}</div>
            <div class="txt"><b>${esc(u.nome)}</b><small>${!u.alvo ? "Sem o app — peça ao coordenador" : u.mesmoDia ? "Já está escalado(a) nesse dia" : u.datas.length ? "Próximos dias: " + u.datas.slice(0, 3).map(dataCurta).join(" · ") + (u.datas.length > 3 ? ` <b>+${u.datas.length - 3}</b>` : "") : "Sem dias marcados"}</small></div></div></button>`;
        }).join("") || `<div class="vazio" style="padding:14px"><small>Ninguém nesta aba.</small></div>`;
        $$("[data-u]", f).forEach((b) => (b.onclick = async () => {
          const u = unidades.find((x) => x.chave === b.dataset.u);
          if (!(await UI.confirmar(`Pedir troca a ${u.nome}?`, "A pessoa recebe o pedido no app e escolhe qual data dela passa para você. A escala só muda quando ela aceitar.", "Enviar pedido"))) return;
          try { await API.pedirTroca(o.a.id, u.alvo); fechar(); UI.aviso(`Pedido enviado para ${u.nome}! ⏳`, "ok"); aoFim(); }
          catch (e) { UI.aviso(e.message, "erro"); }
        }));
      };
      desenhar();
      $("#bt", f).oninput = (e) => desenhar(e.target.value);
      $$("#abas-t button:not([disabled])", f).forEach((b) => (b.onclick = () => {
        aba = b.dataset.t; $$("#abas-t button", f).forEach((x) => x.classList.toggle("on", x === b)); desenhar($("#bt", f).value);
      }));
    }
  });
}

// Responder um pedido (aceitar escolhendo a data que passo, ou recusar)
function responderTroca(t, aoFim) {
  const o = acharAloc(t.alocacao_origem);
  if (!o) return UI.aviso("Essa escala mudou e o pedido não vale mais.", "erro");
  const agora = new Date();
  const ehDoSolicitante = (a) => {
    const m = estado.pubs.find((x) => x.id === t.solicitante_id);
    return m?.grupo_id ? a.grupo_id === m.grupo_id : a.membro_id === t.solicitante_id;
  };
  const diasDele = new Set((estado.cels || []).filter((c) => (c.alocacoes || []).some(ehDoSolicitante)).map((c) => c.data));
  const minhas = (estado.cels || []).flatMap((c) => (c.alocacoes || []).filter((a) => ehMinha(a) && a.tipo_vaga === o.a.tipo_vaga).map((a) => ({ a, c })))
    .filter((x) => inicioCel(x.c) > agora && x.a.id !== o.a.id);
  const jaNoDia = minhas.some((x) => x.c.data === o.c.data);
  const opcoes = minhas.filter((x) => !diasDele.has(x.c.data) || x.c.data === o.c.data);
  UI.folha(`<h3>Pedido de troca 🔁</h3>
    <div class="quem-pediu">${fotoPorId(t.solicitante_id, "")}<p class="sub" style="margin:0"><b>${esc(nomePorId(t.solicitante_id))}</b> não pode ir e pediu para você assumir:</p></div>
    <div class="cel-card ${tipoCel(o.c)}" style="margin-bottom:14px"><div class="cel-cab">
      <div class="cel-data"><b>${+o.c.data.slice(8)}</b><small>${UI.MESES_CURTOS[+o.c.data.slice(5, 7) - 1]}</small></div>
      <div class="cel-info"><b>${esc(o.c.titulo)}</b><small>${UI.quando(inicioCel(o.c))} · ${UI.hora(o.c.hora_inicio)}</small></div></div></div>
    ${jaNoDia ? `<div class="alerta vinho"><span class="ico">⚠️</span><span>Você já está escalado(a) nesse dia, então não dá para aceitar.</span></div>` : `
    <p style="font-weight:700;margin:0 0 8px">${opcoes.length ? "Qual data sua você passa para essa pessoa?" : "Você não tem outra data para trocar."}</p>
    ${opcoes.length ? `<p class="dica" style="margin:-4px 2px 10px">Toque no dia que você quer passar. ${opcoes.length === 1 ? "Você só tem esse dia pela frente." : ""}</p>` : `<p class="dica" style="margin:-4px 2px 10px">Você vai no lugar da pessoa, e ela ganha prioridade na escala do próximo mês.</p>`}
    <div class="opcoes" id="ops">${opcoes.map((x) => `<button class="opcao" data-d="${x.a.id}"><span class="ico">📅</span>
      <span><b>${esc(x.c.titulo)}</b><small>${UI.quando(inicioCel(x.c))} · ${UI.hora(x.c.hora_inicio)}</small></span></button>`).join("")}
      ${!opcoes.length ? `<button class="opcao ativa" data-d=""><span class="ico">🤝</span><span><b>Só substituir</b><small>Eu vou no lugar, sem passar data</small></span></button>` : ""}</div>`}
    <div class="acoes"><button class="btn btn-perigo" id="recusar">Recusar</button>${jaNoDia ? "" : `<button class="btn btn-verde" id="aceitar" ${opcoes.length ? "disabled" : ""}>✅ Aceitar troca</button>`}</div>`, {
    aoAbrir: (f, fechar) => {
      $$("#ops .opcao", f).forEach((b) => (b.onclick = () => {
        $$("#ops .opcao", f).forEach((x) => x.classList.toggle("ativa", x === b));
        const ac = $("#aceitar", f); if (ac) ac.disabled = false;
      }));
      const ac = $("#aceitar", f);
      if (ac) ac.onclick = () => UI.carregando(ac, async () => {
        const destino = $("#ops .opcao.ativa", f)?.dataset.d || null;
        try { await API.aceitarTroca(t.id, destino); fechar(); UI.aviso("Troca feita! A escala já foi atualizada 💙", "ok"); aoFim(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      });
      $("#recusar", f).onclick = async () => {
        try { await API.responderTroca(t.id, "recusada"); fechar(); UI.aviso("Pedido recusado.", "ok"); aoFim(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      };
    }
  });
}

/* ---------- ABA: ESCALA ---------- */
// Abas da escala: próximas (todas) · meus dias (próximos) · já passaram (confirmar presença)
let abaEsc = "proximas";
let relogioEscala = null;
const jaPassou = (c) => fimCel(c) <= new Date();        // muda de aba quando a celebração TERMINA
const minhaAlocEm = (c) => (c.alocacoes || []).find(ehMinha);
const meusPassados = () => minhasCels().filter(jaPassou).sort((a, b) => (b.data + b.hora_inicio).localeCompare(a.data + a.hora_inicio));
const semConfirmar = () => meusPassados().filter((c) => minhaAlocEm(c)?.presenca == null);

function abaEscala(el) {
  const proximas = (estado.cels || []).filter((c) => !jaPassou(c));
  const meusProx = proximas.filter((c) => (c.alocacoes || []).some(ehMinha));
  const passados = meusPassados();
  const pend = semConfirmar().length;
  const lista = abaEsc === "proximas" ? proximas : abaEsc === "meus" ? meusProx : passados;

  const vazio = {
    proximas: ["🗓️", "Nenhuma celebração pela frente", "Quando a coordenação publicar a escala, ela aparece aqui."],
    meus: ["🙋", "Você não tem dias marcados", "Quando você for escalado(a), seus próximos dias aparecem aqui."],
    passados: ["✅", "Nada por aqui ainda", "Depois que um dia seu terminar, ele vem para cá para você confirmar se foi."]
  }[abaEsc];

  let corpo;
  if (!lista.length) corpo = `<div class="cartao"><div class="vazio"><div class="ico">${vazio[0]}</div><b>${vazio[1]}</b>${vazio[2]}</div></div>`;
  else if (abaEsc === "passados") {
    corpo = `${pend ? `<div class="alerta"><span class="ico">✅</span><span>Você tem <b>${pend}</b> dia(s) para confirmar se foi. Isso ajuda a coordenação no rodízio.</span></div>` : ""}
      <div class="lista-cels">${lista.map(celMembroHTML).join("")}</div>`;
  } else {
    const porMes = {};
    for (const c of lista) (porMes[c.data.slice(0, 7)] = porMes[c.data.slice(0, 7)] || []).push(c);
    corpo = Object.entries(porMes).map(([ym, lst]) => `<div class="mes-linha"><div class="mes-titulo">${UI.MESES[+ym.slice(5) - 1]} de ${ym.slice(0, 4)}</div>
      <button class="btn btn-claro btn-sm" data-pdf="${ym}">📄 Baixar</button></div>
      <div class="lista-cels">${lst.map(celMembroHTML).join("")}</div>`).join("");
  }

  el.innerHTML = `<div class="abas abas-escala">
      <button data-t="proximas" class="${abaEsc === "proximas" ? "on" : ""}">📅 Próximas</button>
      <button data-t="meus" class="${abaEsc === "meus" ? "on" : ""}">🙋 Meus dias${meusProx.length ? ` <small class="cont">${meusProx.length}</small>` : ""}</button>
      <button data-t="passados" class="${abaEsc === "passados" ? "on" : ""}">✅ Já passaram${pend ? ` <small>${pend}</small>` : ""}</button>
    </div>${corpo}${rodape()}`;
  $$(".abas button", el).forEach((b) => (b.onclick = () => { abaEsc = b.dataset.t; abaEscala(el); window.scrollTo({ top: 0 }); }));
  $$("[data-pdf]", el).forEach((b) => (b.onclick = () => baixarMes(b.dataset.pdf)));
  ligarPresenca(el);
  ligarTrocas(el);

  // Com o app aberto: quando uma celebração termina, ela muda de aba sozinha
  clearInterval(relogioEscala);
  const assinatura = () => (estado.cels || []).filter(jaPassou).length;
  const atual = assinatura();
  relogioEscala = setInterval(() => {
    if (estado.aba !== "escala" || !document.body.contains(el)) return clearInterval(relogioEscala);
    if (assinatura() !== atual) abaEscala(el);
  }, 30000);
}

// PDF/imagem do mês (sempre a escala completa, com o meu nome em destaque)
function baixarMes(ym) {
  const nomeMes = UI.MESES[+ym.slice(5) - 1];
  const cels = (estado.cels || []).filter((c) => c.data.slice(0, 7) === ym).map((c) => ({
    data: c.data, hora_inicio: c.hora_inicio, titulo: c.titulo, local: c.local, tipo: tipoCel(c),
    vagas_casal: c.vagas_casal, vagas_jovem: c.vagas_jovem, cor: UI.corIgreja(estado.igrejas.find((i) => i.id === c.igreja_id)),
    casais: (c.alocacoes || []).filter((a) => a.tipo_vaga === "casal").map((a) => ({ nome: nomeAloc(a), eu: ehMinha(a) })),
    jovens: (c.alocacoes || []).filter((a) => a.tipo_vaga === "jovem").map((a) => ({ nome: nomeAloc(a), eu: ehMinha(a) }))
  }));
  const titulo = nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1);
  PDFEscala.abrir({ titulo: `${titulo}|${ym.slice(0, 4)}`, cels, config: estado.config, destaque: `${estado.eu.apelido} (você)`, arquivo: `Escala ${titulo} ${ym.slice(0, 4)}` });
}

/* ---------- ABA: IGREJAS ---------- */
function abaIgrejas(el) {
  const prox = proximasCelebracoes(50);
  const igs = estado.igrejas.filter((i) => i.ativa);
  el.innerHTML = `<div class="grade-2">
    ${igs.length ? igs.map((ig) => {
      const hs = (ig.horarios || []).filter((h) => h.ativo).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
      const p = prox.find((c) => c.igreja?.id === ig.id);
      const cor = UI.corIgreja(ig);
      return `<div class="cartao igreja-card" data-igreja="${ig.id}" style="${UI.estiloIgreja(ig)}">
        <div class="capa" style="${ig.foto_url ? `background-image:url('${esc(ig.foto_url)}')` : `background:linear-gradient(135deg, ${cor}, ${UI.tom(cor, .7)})`}">${ig.foto_url ? "" : "⛪"}</div>
        <div class="corpo"><b>${esc(ig.nome)}</b>${ig.endereco ? `<small>${esc(ig.endereco)}</small>` : ""}
          <div class="horarios">${hs.map((h) => `<span class="chip cor">${UI.descreverHorario(h, true)}</span>`).join("") || `<span class="chip vinho">Sem horários</span>`}</div>
          ${p ? `<p style="margin:0;font-size:14px">Próxima: <b>${UI.quando(p.inicio)}, ${UI.hora(p.horario.hora_inicio)}</b></p>` : ""}
          <div class="ver">Ver detalhes ›</div></div>
      </div>`;
    }).join("") : `<div class="cartao"><div class="vazio"><div class="ico">⛪</div><b>Nenhuma igreja ainda</b>A coordenação vai cadastrar em breve.</div></div>`}
  </div>${rodape()}`;
  $$("[data-igreja]", el).forEach((c) => (c.onclick = () => paginaIgreja(c.dataset.igreja)));
}

// Página com tudo sobre a igreja
function paginaIgreja(id) {
  const ig = estado.igrejas.find((i) => i.id === id);
  if (!ig) return;
  const cor = UI.corIgreja(ig);
  const hs = (ig.horarios || []).filter((h) => h.ativo).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio));
  // Próximas datas: missas fixas (próximas 6 semanas) + eventos e festas desta igreja
  const agora = new Date(), dur = (estado.config?.duracao_padrao_min || 90) * 60000;
  const exc = new Set((estado.excecoes || []).map((x) => `${x.horario_id}|${x.data}`));
  const datas = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(agora); d.setDate(d.getDate() + i);
    for (const h of hs) {
      if (!UI.horarioNoDia(h, d) || exc.has(`${h.id}|${UI.isoData(d)}`)) continue;
      const [hh, mm] = h.hora_inicio.split(":"); const ini = new Date(d); ini.setHours(+hh, +mm, 0, 0);
      if (ini.getTime() + dur > agora.getTime()) datas.push({ ini, titulo: "Missa", tipo: "missa" });
    }
  }
  for (const ev of estado.eventos || []) if (ev.igreja_id === ig.id) { const [hh, mm] = ev.hora_inicio.split(":"); const ini = new Date(ev.data + "T00:00"); ini.setHours(+hh, +mm); if (ini > agora) datas.push({ ini, titulo: ev.titulo, tipo: "evento" }); }
  for (const f of estado.festas || []) if (f.igreja_id === ig.id && f.data_fim >= UI.isoData(agora)) datas.push({ ini: new Date(f.data_inicio + "T" + f.hora_inicio.slice(0, 5)), titulo: `${f.titulo} (até ${f.data_fim.slice(8)}/${f.data_fim.slice(5, 7)})`, tipo: "festa" });
  datas.sort((a, b) => a.ini - b.ini);
  // Quem está escalado na próxima celebração desta igreja
  const proxCel = (estado.cels || []).filter((c) => c.igreja_id === ig.id && fimCel(c) > agora).sort((a, b) => (a.data + a.hora_inicio).localeCompare(b.data + b.hora_inicio))[0];

  UI.painel(ig.nome, `<div style="${UI.estiloIgreja(ig)}">
    <div class="cartao" style="padding:0;overflow:hidden">
      <div class="igreja-card"><div class="capa" style="height:180px;${ig.foto_url ? `background-image:url('${esc(ig.foto_url)}')` : `background:linear-gradient(135deg, ${cor}, ${UI.tom(cor, .7)})`}">${ig.foto_url ? "" : "⛪"}</div></div>
      <div style="padding:16px;border-top:5px solid ${cor}">
        <h2 style="margin:0;font-size:20px">${esc(ig.nome)}</h2>
        ${ig.endereco ? `<p style="margin:4px 0 0;color:var(--texto-2)">📍 ${esc(ig.endereco)}</p>` : ""}
        ${ig.maps_url ? `<a class="btn btn-bloco" style="margin-top:14px;background:${cor};color:#fff" href="${esc(ig.maps_url)}" target="_blank" rel="noopener">📍 Abrir no Maps</a>` : ""}
      </div>
    </div>
    <div class="cartao"><h3>🕐 Horários</h3>
      ${hs.map((h) => `<div class="det-horario"><span class="dia"></span><span style="flex:1"><b>${UI.descreverDia(h)}</b><br><small style="color:var(--texto-2)">${UI.hora(h.hora_inicio)}${h.hora_fim ? ` às ${UI.hora(h.hora_fim)}` : ""}</small></span></div>`).join("") || `<p style="margin:0;color:var(--texto-2)">Sem horários cadastrados.</p>`}
    </div>
    <div class="cartao"><h3>📅 Próximas datas</h3>
      ${datas.slice(0, 6).map((d) => `<div class="cel"><div class="cel-data" style="background:var(--cor-claro);color:var(--cor)"><b>${d.ini.getDate()}</b><small>${UI.MESES_CURTOS[d.ini.getMonth()]}</small></div>
        <div class="cel-info"><b>${esc(d.titulo)}</b><small>${UI.quando(d.ini)} · ${UI.hora(`${d.ini.getHours()}:${String(d.ini.getMinutes()).padStart(2, "0")}`)}</small>
        ${d.tipo === "festa" ? `<div class="chips"><span class="chip ouro">🎉 Festa</span></div>` : d.tipo === "evento" ? `<div class="chips"><span class="chip" style="background:#ece4ff;color:#5b3fa8">⭐ Evento</span></div>` : ""}</div></div>`).join("") || `<p style="margin:0;color:var(--texto-2)">Nenhuma data nas próximas semanas.</p>`}
    </div>
    ${proxCel ? `<div class="cartao"><h3>🙋 Escalados na próxima (${UI.quando(inicioCel(proxCel))}, ${UI.hora(proxCel.hora_inicio)})</h3>
      ${(proxCel.alocacoes || []).map((a) => `<div class="vaga ${ehMinha(a) ? "eu" : ""}">${fotoAloc(a)}<span class="vaga-nome"><b>${esc(nomeAloc(a))}</b></span></div>`).join("") || `<p style="margin:0;color:var(--texto-2)">Ainda sem pessoas escaladas.</p>`}
    </div>` : ""}
  </div>`);
}

/* ---------- Aniversários ---------- */
const ehMeuAniversario = () => estado.eu?.aniversario === UI.hojeMMDD();
const fraseAniversario = (nome) => (estado.config?.frase_aniversario || "Feliz aniversário, {nome}! 🎉 Que Deus abençoe sua vida com paz, saúde e muita alegria. Obrigado por fazer parte da Pastoral da Acolhida! 💙").replace(/\{nome\}/g, nome);
function aniversariantesHoje() {
  const hoje = UI.hojeMMDD(), lista = [];
  for (const m of estado.pubs || []) if (m.aniversario === hoje && m.ativo && m.id !== estado.eu.id) lista.push({ nome: m.apelido, foto: m.foto_url });
  for (const f of estado.filhos || []) if (f.aniversario === hoje) {
    const pai = (estado.pubs || []).find((m) => m.id === f.responsavel_id);
    lista.push({ nome: f.apelido, foto: null, de: pai ? `filho(a) de ${pai.apelido}` : "" });
  }
  return lista;
}
// Cardzinho no Início: "Hoje é aniversário de..."
function aniversariantesHojeHTML() {
  return aniversariantesHoje().map((p) => `<div class="aniv-card">
    <div class="avatar sm" ${p.foto ? `style="background-image:url('${esc(p.foto)}')"` : ""}>${p.foto ? "" : UI.iniciais(p.nome)}</div>
    <span>🎂 Hoje é aniversário de <b>${esc(p.nome)}</b>${p.de ? ` <small>(${esc(p.de)})</small>` : ""}! Mande seus parabéns no grupo 🎉</span></div>`).join("");
}
function editarAniversario(titulo, valor, salvar) {
  UI.folha(`<h3>🎂 ${esc(titulo)}</h3><p class="sub">Só o dia e o mês. Aparece para a Pastoral no dia, para todos mandarem os parabéns.</p>
    <div id="an">${UI.seletorAniversario(valor)}</div>
    <button class="btn btn-primario btn-bloco" id="ok" style="margin-top:14px">Salvar</button>
    ${valor ? `<button class="btn btn-fantasma btn-bloco btn-sm" id="tirar" style="margin-top:6px">Tirar aniversário</button>` : ""}`, {
    aoAbrir: (f, fechar) => {
      $("#ok", f).onclick = () => UI.carregando($("#ok", f), async () => {
        const v = UI.lerAniversario($("#an", f));
        if (v === null) return UI.aviso("Escolha o dia e o mês (ou deixe os dois em branco).", "erro");
        try { await salvar(v); fechar(); UI.aviso("Aniversário salvo! 🎂", "ok"); }
        catch (e) { UI.aviso(/aniversario/.test(e.message) ? "A coordenação ainda precisa atualizar o banco (etapa 8)." : e.message, "erro"); }
      });
      const t = $("#tirar", f);
      if (t) t.onclick = async () => { try { await salvar(""); fechar(); } catch (e) { UI.aviso(e.message, "erro"); } };
    }
  });
}

/* ---------- ABA: PERFIL ---------- */
function abaPerfil(el) {
  const eu = estado.eu;
  const item = (id, ico, t, s) => `<button class="item" id="${id}"><span class="ico">${ico}</span><span class="txt"><b>${t}</b><small>${s}</small></span><span class="seta">${ICONES.seta}</span></button>`;
  el.innerHTML = `<div class="entra-lista">
    <section class="perfil-capa ${ehMeuAniversario() ? "aniversario" : ""}"><div class="perfil-linha">
      <div class="avatar" id="av" ${eu.foto_url ? `style="background-image:url('${esc(eu.foto_url)}')"` : ""}>${eu.foto_url ? "" : UI.iniciais(eu.apelido)}</div>
      <div style="min-width:0"><h1>${esc(eu.apelido)}</h1>${ehMeuAniversario() ? `<p class="ola">🎂 Hoje é seu aniversário!</p>` : ""}
        <p class="ola" style="margin-top:2px">${esc(eu.nome_completo)}</p>
        <p class="ola">${esc(UI.telefoneBonito(eu.telefone))}</p></div>
    </div>${ehMeuAniversario() ? `<p class="frase-aniv">${esc(fraseAniversario(eu.apelido))}</p>` : ""}</section>
    ${!eu.foto_url ? `<div class="alerta"><span class="ico">📸</span><span>Adicione sua foto para completar o perfil.</span><button class="btn btn-ouro btn-sm" id="por-foto">Adicionar</button></div>` : ""}

    <div class="cartao">
      ${item("aj-dados", "✏️", "Meus dados", "Apelido e foto")}
      ${item("aj-juntos", "🤝", "Servem juntos", eu.vinculo === "casal" ? "Casal" : eu.vinculo === "familia" ? "Família" : "Sirvo sozinho(a)")}
      ${item("aj-pastorais", "✝️", "Pastorais e movimentos", "EJC, ECC, JMV...")}
      ${item("aj-aniv", "🎂", "Meu aniversário", eu.aniversario ? UI.aniversarioBonito(eu.aniversario) : "Opcional — para receber os parabéns")}
      ${item("aj-disp", "📍", "Onde e quando posso servir", "Igrejas, dias e preferências")}
    </div>

    <div class="cartao">
      <div class="item" style="cursor:default"><span class="ico">⏸️</span><span class="txt"><b>Ficar inativo</b><small>Não entra nas próximas escalas</small></span>
        <label class="switch"><input type="checkbox" id="inativo" ${eu.ativo ? "" : "checked"}><span></span></label></div>
      ${item("aj-corrigir", "📝", "Corrigir nome ou telefone", "Pede ao coordenador pelo WhatsApp")}
      ${item("aj-guia", "❓", "Como usar o app", "Dúvidas? Está tudo explicado aqui")}
      ${estado.config?.link_grupo ? `<a class="item" href="${esc(estado.config.link_grupo)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><span class="ico">💬</span><span class="txt"><b>Grupo da Pastoral</b><small>Abrir no WhatsApp</small></span><span class="seta">${ICONES.seta}</span></a>` : ""}
      <button class="item" id="sair"><span class="ico" style="background:var(--vinho-100);color:var(--vinho)">${ICONES.sair}</span><span class="txt"><b style="color:var(--vinho)">Sair</b></span></button>
      ${ehAparelhoDeCoordenador() ? `<a class="item" href="coordenador/index.html" style="text-decoration:none;color:inherit"><span class="ico">🔐</span><span class="txt"><b>Painel do coordenador</b><small>Entra na área da coordenação</small></span><span class="seta">${ICONES.seta}</span></a>` : ""}
    </div>
    ${rodape()}
  </div>`;

  const pf = $("#por-foto", el);
  if (pf) pf.onclick = () => trocarFoto();
  $("#av", el).onclick = () => trocarFoto();
  $("#aj-dados", el).onclick = painelDados;
  $("#aj-juntos", el).onclick = () => UI.painel("Servem juntos", `<div id="sj"></div>`, (p) =>
    montarServemJuntos($("#sj", p), { aoMudar: () => carregarDados().then(() => estado.aba === "perfil" && irPara("perfil")) }));
  $("#aj-pastorais", el).onclick = painelPastorais;
  $("#aj-guia", el).onclick = () => UI.painel("Como usar o app", `<p class="sub" style="margin:0 0 14px">Toque numa dúvida para ver a resposta.</p>${GUIA.html(GUIA.MEMBRO)}`);
  $("#aj-aniv", el).onclick = () => editarAniversario("Meu aniversário", eu.aniversario, async (v) => {
    await API.atualizarEu(eu.id, { aniversario: v || null }); eu.aniversario = v || null; irPara("perfil");
  });
  $("#aj-disp", el).onclick = painelDisponibilidade;
  $("#aj-corrigir", el).onclick = () => pedirAoCoordenador(
    `Olá! Sou ${eu.nome_completo} (${UI.telefoneBonito(eu.telefone)}) e preciso corrigir meus dados no app da Acolhida.\n\nO que precisa mudar: `);
  $("#inativo", el).onchange = async (e) => {
    const ativo = !e.target.checked;
    try {
      await API.atualizarEu(eu.id, { ativo });
      eu.ativo = ativo;
      UI.aviso(ativo ? "Você voltou a entrar nas escalas 💙" : "Pronto. Você fica fora das próximas escalas.", "ok");
    } catch (err) { e.target.checked = !e.target.checked; UI.aviso(err.message, "erro"); }
  };
  $("#sair", el).onclick = async () => {
    if (!(await UI.confirmar("Sair da conta?", "Você vai precisar do telefone e da senha para entrar de novo.", "Sair", "btn-perigo"))) return;
    await API.sair(); estado.eu = null; estado.aba = "inicio"; telaEntrar();
  };
}

// Fala com a coordenação: se houver mais de um contato, a pessoa escolhe com quem
function pedirAoCoordenador(msg) {
  const cfg = estado.config || {};
  const contatos = (Array.isArray(cfg.contatos) && cfg.contatos.length ? cfg.contatos
    : cfg.whatsapp_coordenador ? [{ nome: "Coordenação", telefone: cfg.whatsapp_coordenador }] : [])
    .filter((k) => UI.soNumeros(k.telefone));
  const abrir = (k) => window.open(`https://wa.me/${UI.soNumeros(k.telefone)}?text=${encodeURIComponent(msg)}`, "_blank");
  if (!contatos.length) return UI.aviso("A coordenação ainda não cadastrou os contatos.", "erro");
  if (contatos.length === 1) return abrir(contatos[0]);
  UI.folha(`<h3>Falar com a coordenação 💬</h3><p class="sub">Escolha com quem você quer falar. A mensagem já vai pronta.</p>
    <div class="opcoes">${contatos.map((k, i) => `<button class="opcao" data-k="${i}"><span class="ico">${UI.iniciais(k.nome)}</span>
      <span style="flex:1"><b>${esc(k.nome)}</b><small>${esc(UI.telefoneBonito(k.telefone))}</small></span><span style="color:var(--verde);font-weight:800">WhatsApp ›</span></button>`).join("")}</div>`, {
    aoAbrir: (f, fechar) => $$("[data-k]", f).forEach((b) => (b.onclick = () => { fechar(); abrir(contatos[+b.dataset.k]); }))
  });
}

/* ---------- Foto ---------- */
function trocarFoto() {
  UI.folha(`<h3>Foto do perfil</h3><p class="sub">Tire uma agora ou escolha da galeria.</p>
    <div class="foto-botoes"><button class="btn btn-claro" data-c="1">📷 Tirar foto</button><button class="btn btn-claro" data-c="0">🖼️ Galeria</button></div>`, {
    aoAbrir: (f, fechar) => $$("[data-c]", f).forEach((b) => (b.onclick = async () => {
      const arq = await UI.escolherFoto(b.dataset.c === "1");
      if (!arq) return;
      fechar();
      try {
        const blob = await UI.recortar(arq, { forma: "circulo", titulo: "Sua foto" });
        if (!blob) return;
        UI.aviso("Enviando foto...");
        const url = await API.enviarFoto(blob);
        await API.atualizarEu(estado.eu.id, { foto_url: url });
        estado.eu.foto_url = url;
        UI.aviso("Foto atualizada! ✨", "ok");
        await carregarDados(); irPara(estado.aba);
      } catch (e) { UI.aviso(e.message, "erro"); }
    }))
  });
}

/* ---------- Painel: meus dados ---------- */
function painelDados() {
  const eu = estado.eu;
  UI.painel("Meus dados", `
    <div class="cartao">
      <div class="campo"><label>Nome completo</label><div class="entrada-campo"><input value="${esc(eu.nome_completo)}" disabled></div>
        <p class="dica" data-fixa="1">🔒 Só o coordenador altera. Use "Corrigir nome ou telefone".</p></div>
      <div class="campo"><label>Telefone</label><div class="entrada-campo"><input value="${esc(UI.telefoneBonito(eu.telefone))}" disabled></div></div>
      <div class="campo"><label>Como quer ser chamado(a)?</label><div class="entrada-campo"><input id="ap" value="${esc(eu.apelido)}" maxlength="30"></div>
        <p class="dica" data-fixa="1">Salva sozinho enquanto você digita.</p></div>
    </div>
    <button class="btn btn-claro btn-bloco" id="foto">📸 Trocar foto</button>`, (p, { salvo }) => {
    let t;
    $("#ap", p).oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(async () => {
        const v = e.target.value.trim();
        if (!v) return;
        try { await API.atualizarEu(eu.id, { apelido: v }); eu.apelido = v; salvo(); } catch (err) { UI.aviso(err.message, "erro"); }
      }, 700);
    };
    $("#foto", p).onclick = trocarFoto;
  });
}

/* ---------- Painel: pastorais ---------- */
async function painelPastorais() {
  const eu = estado.eu;
  UI.painel("Pastorais e movimentos", `<div class="cartao"><h3>Do que você faz parte?</h3><div class="tags" id="tags"></div></div>
    <div class="cartao" id="anos" hidden><h3>Em que ano você fez?</h3><div id="anos-lista"></div></div>`, async (p, { salvo }) => {
    let minhas = [];
    try { minhas = await API.minhasPastorais(eu.id); } catch (e) { UI.aviso(e.message, "erro"); }
    const nomes = () => minhas.map((m) => m.nome);

    const desenhar = () => {
      const extras = nomes().filter((n) => !C.PASTORAIS.includes(n) && n !== "Pastoral da Acolhida");
      $("#tags", p).innerHTML = [...C.PASTORAIS, ...extras].map((n) =>
        `<button class="tag ${nomes().includes(n) ? "on" : ""}" data-n="${esc(n)}">${esc(n)}</button>`).join("")
        + `<button class="tag mais" id="outra">+ Outra</button>`;
      $$(".tag[data-n]", p).forEach((b) => (b.onclick = async () => {
        const n = b.dataset.n;
        try {
          if (nomes().includes(n)) { await API.delPastoral(eu.id, n); minhas = minhas.filter((m) => m.nome !== n); }
          else { await API.addPastoral(eu.id, n); minhas.push({ nome: n, ano: null }); }
          salvo(); desenhar();
        } catch (e) { UI.aviso(e.message, "erro"); }
      }));
      $("#outra", p).onclick = () => UI.folha(`<h3>Outra pastoral ou movimento</h3><p class="sub">Escreva o nome. Dá para adicionar quantas quiser.</p>
        <div class="campo"><div class="entrada-campo"><input id="on" maxlength="40" placeholder="Ex.: Terço dos Homens"></div></div>
        <button class="btn btn-primario btn-bloco" id="os">Adicionar</button>`, {
        aoAbrir: (f, fechar) => {
          setTimeout(() => $("#on", f).focus(), 350);
          $("#os", f).onclick = async () => {
            const n = $("#on", f).value.trim();
            if (!n || nomes().includes(n)) return fechar();
            try { await API.addPastoral(eu.id, n); minhas.push({ nome: n, ano: null }); salvo(); fechar(); desenhar(); }
            catch (e) { UI.aviso(e.message, "erro"); }
          };
        }
      });
      // Ano para EJC / ECC
      const comAno = minhas.filter((m) => C.PASTORAIS_COM_ANO.includes(m.nome));
      $("#anos", p).hidden = !comAno.length;
      $("#anos-lista", p).innerHTML = comAno.map((m) => `<div class="ano-linha"><b>${esc(m.nome)}</b>
        <input type="number" inputmode="numeric" min="1950" max="${new Date().getFullYear()}" placeholder="Ano" data-ano="${esc(m.nome)}" value="${m.ano || ""}"></div>`).join("");
      $$("[data-ano]", p).forEach((i) => (i.onchange = async () => {
        const ano = parseInt(i.value, 10);
        if (i.value && (ano < 1950 || ano > new Date().getFullYear())) return UI.aviso("Ano inválido.", "erro");
        try { await API.addPastoral(eu.id, i.dataset.ano, ano || null); minhas.find((m) => m.nome === i.dataset.ano).ano = ano || null; salvo(); }
        catch (e) { UI.aviso(e.message, "erro"); }
      }));
    };
    desenhar();
  });
}

/* ---------- Painel: disponibilidade ---------- */
function painelDisponibilidade() {
  const eu = estado.eu;
  UI.painel("Onde e quando posso servir", `
    <div class="alerta" style="background:var(--azul-50);color:var(--azul-800)"><span class="ico">💡</span>
      <span><b>Posso</b> = consigo servir. <b>Prefiro</b> = é onde eu mais gosto. Salva sozinho.</span></div>
    <div id="disp"><div class="esqueleto" style="height:120px"></div></div>`, async (p, { salvo }) => {
    let minha = [];
    try { minha = await API.minhaDisp(eu.id); } catch (e) { UI.aviso(e.message, "erro"); }
    const nivelH = (id) => minha.find((d) => d.horario_id === id)?.nivel || "nao";
    const nivelE = (id) => minha.find((d) => d.evento_id === id)?.nivel || "nao";
    const seg = (tipo, id, v) => `<div class="seg" data-tipo="${tipo}" data-id="${id}">
      ${[["nao", "Não posso"], ["pode", "Posso"], ["prefere", "Prefiro"]].map(([k, t]) => `<button data-v="${k}" class="${v === k ? "on" : ""}">${t}</button>`).join("")}</div>`;

    const igs = estado.igrejas.filter((i) => i.ativa && (i.horarios || []).some((h) => h.ativo));
    const festas = estado.festas || [];
    let fora = new Set();
    try { fora = new Set((await API.minhasFestasFora(eu.id)).map((x) => x.festividade_id)); } catch (e) { }
    $("#disp", p).innerHTML = (igs.length || festas.length) ? `
      ${igs.map((ig) => `<div class="cartao disp-igreja"><h3>⛪ ${esc(ig.nome)}</h3>
        ${(ig.horarios || []).filter((h) => h.ativo).sort((a, b) => a.dia_semana - b.dia_semana || a.hora_inicio.localeCompare(b.hora_inicio))
          .map((h) => `<div class="disp-linha"><b>${UI.descreverHorario(h)}</b>${seg("h", h.id, nivelH(h.id))}</div>`).join("")}
      </div>`).join("")}
      ${festas.length ? `<div class="cartao festas-disp"><h3>🎉 Festividades</h3>
        <p style="margin:-4px 0 6px;color:var(--texto-2);font-size:14px">Você <b>NÃO</b> pode servir em alguma das festividades abaixo? Toque em "Não posso" e você fica fora da escala dela.</p>
        ${festas.map((f) => `<div class="festa-linha"><span class="txt"><b>${esc(f.titulo)}</b><small>${esc(f.igrejas?.nome || "")} · ${new Date(f.data_inicio + "T12:00").getDate()}/${f.data_inicio.slice(5, 7)} a ${new Date(f.data_fim + "T12:00").getDate()}/${f.data_fim.slice(5, 7)}</small></span>
          <button class="btn-nao-posso ${fora.has(f.id) ? "on" : ""}" data-festa="${f.id}">${fora.has(f.id) ? "🚫 Não posso" : "Não posso"}</button></div>`).join("")}</div>` : ""}`
      : `<div class="cartao"><div class="vazio"><div class="ico">⛪</div><b>Nada para escolher ainda</b>Quando a coordenação cadastrar as igrejas e horários, eles aparecem aqui.</div></div>`;

    $$("[data-festa]", p).forEach((b) => (b.onclick = async () => {
      const marcar = !b.classList.contains("on");
      try {
        await API.festaNaoPosso(eu.id, b.dataset.festa, marcar);
        b.classList.toggle("on", marcar); b.textContent = marcar ? "🚫 Não posso" : "Não posso"; salvo();
      } catch (e) { UI.aviso(e.message, "erro"); }
    }));
    $$(".seg", p).forEach((s) => $$("button", s).forEach((b) => (b.onclick = async () => {
      if (b.classList.contains("on")) return;
      const antes = $(".on", s);
      $$("button", s).forEach((x) => x.classList.toggle("on", x === b));
      const alvo = s.dataset.tipo === "h" ? { horario_id: s.dataset.id } : { evento_id: s.dataset.id };
      try {
        await API.salvarDisp(eu.id, alvo, b.dataset.v);
        minha = minha.filter((d) => (s.dataset.tipo === "h" ? d.horario_id : d.evento_id) !== s.dataset.id);
        if (b.dataset.v !== "nao") minha.push({ ...alvo, nivel: b.dataset.v });
        salvo();
      } catch (e) {
        $$("button", s).forEach((x) => x.classList.toggle("on", x === antes));
        UI.aviso(e.message, "erro");
      }
    })));
  });
}

/* ---------------------------------------------------------------------
   PWA: instalar e funcionar offline (casca do app)
   --------------------------------------------------------------------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

iniciar();
