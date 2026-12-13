/* =====================================================================
   ACOLHIDA · Coordenação — PEDIDOS DE ENTRADA
   Quem cria a conta pelo app fica aguardando aqui.
   Aceitar → usa o app · Recusar → a conta é apagada · Bloquear → não entra mais
   ===================================================================== */

const pedidosAguardando = () => (E.pedidos || []).filter((m) => m.status === "pendente");
const pedidosBloqueados = () => (E.pedidos || []).filter((m) => m.status === "bloqueado");

// Bolinha no ☰ e número no menu
function atualizarContadorPedidos() {
  const n = pedidosAguardando().length;
  const item = $('.lateral [data-s="pedidos"]');
  if (item) { item.querySelector(".contador")?.remove(); if (n) item.insertAdjacentHTML("beforeend", `<span class="contador">${n}</span>`); }
  const ham = $("#abrir-menu");
  if (ham) { ham.querySelector(".bolinha")?.remove(); if (n) ham.insertAdjacentHTML("beforeend", `<span class="bolinha"></span>`); }
}

function haQuanto(iso) {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 2) return "agora há pouco";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} hora${h > 1 ? "s" : ""}`;
  const d = Math.round(h / 24);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

function secPedidos(el) {
  const ag = pedidosAguardando().sort((a, b) => String(a.pedido_em || a.criado_em).localeCompare(String(b.pedido_em || b.criado_em)));
  const bl = pedidosBloqueados().sort((a, b) => a.apelido.localeCompare(b.apelido));
  const cartao = (m, bloqueado) => `<div class="pedido-card ${bloqueado ? "bloqueado" : ""}">
      <div class="pedido-topo">${avatar(m)}
        <div class="txt"><b>${esc(m.nome_completo)}</b>
          <small>${m.apelido && m.apelido !== m.nome_completo ? `“${esc(m.apelido)}” · ` : ""}${bloqueado ? "🔒 Bloqueado" : `Pediu ${haQuanto(m.pedido_em || m.criado_em)}`}</small></div></div>
      <a class="pedido-tel" href="https://wa.me/${esc(m.telefone)}" target="_blank" rel="noopener">💬 ${esc(UI.telefoneBonito(m.telefone))}</a>
      <div class="pedido-acoes">${bloqueado
        ? `<button class="btn btn-claro btn-sm" data-desbloq="${m.id}">Desbloquear</button><button class="btn btn-perigo btn-sm" data-excluir="${m.id}">Excluir conta</button>`
        : `<button class="btn btn-primario btn-sm" data-aceitar="${m.id}">✓ Aceitar</button><button class="btn btn-perigo btn-sm" data-excluir="${m.id}">✕ Recusar</button><button class="btn btn-fantasma btn-sm" data-bloq="${m.id}">🔒 Bloquear</button>`}</div>
    </div>`;

  el.innerHTML = `<div class="entra-lista">
    <div class="alerta" style="background:var(--azul-50);color:var(--azul-800)"><span class="ico">🆕</span><span>Quem cria a conta pelo app espera aqui até você aceitar. O texto da tela de espera muda em <b>Configurações</b>.</span><button class="btn btn-claro btn-sm" data-ver-tela>Ver tela</button></div>
    <div class="cartao"><h3 style="display:flex;align-items:center;gap:8px">⏳ Aguardando aprovação <span class="chip" style="margin-left:auto">${ag.length}</span></h3>
      ${ag.length ? `<div class="pedidos-lista">${ag.map((m) => cartao(m, false)).join("")}</div>`
        : `<div class="vazio"><div class="ico">✅</div><b>Nenhum pedido agora</b>Quando alguém criar a conta, aparece aqui.</div>`}
      <button class="btn btn-fantasma btn-sm btn-bloco" id="atualizar-pedidos" style="margin-top:8px">🔄 Atualizar lista</button>
    </div>
    ${bl.length ? `<div class="cartao"><h3 style="display:flex;align-items:center;gap:8px">🔒 Bloqueados <span class="chip" style="margin-left:auto">${bl.length}</span></h3>
      <p class="dica" style="margin:-6px 4px 12px">Não conseguem entrar no app nem criar outra conta com o mesmo número.</p>
      <div class="pedidos-lista">${bl.map((m) => cartao(m, true)).join("")}</div></div>` : ""}
  </div>`;

  const achar = (id) => (E.pedidos || []).find((m) => m.id === id);
  const recarregar = async () => { await carregar(); atualizarContadorPedidos(); secPedidos(el); };
  const mudar = async (m, status, msg, acao) => {
    try {
      await q(sb.from("membros").update({ status }).eq("id", m.id));
      registrar(acao, m.nome_completo); UI.aviso(msg, "ok");
      await recarregar();
    } catch (e) { UI.aviso(/status/.test(e.message) ? "Rode o arquivo banco/etapa10_aprovacao.sql no Supabase primeiro." : e.message, "erro"); }
  };
  $$("[data-aceitar]", el).forEach((b) => (b.onclick = () => UI.carregando(b, async () => {
    const m = achar(b.dataset.aceitar);
    await mudar(m, "aprovado", `${m.apelido} agora faz parte da Acolhida! 🎉`, "Entrada aceita");
  })));
  $$("[data-bloq]", el).forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.bloq);
    if (!(await UI.confirmar(`Bloquear ${m.apelido}?`, "A pessoa não consegue mais entrar no app nem criar outra conta com esse número. Dá para desbloquear depois.", "Bloquear", "btn-perigo"))) return;
    await mudar(m, "bloqueado", `${m.apelido} foi bloqueado(a).`, "Acesso bloqueado");
  }));
  $$("[data-desbloq]", el).forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.desbloq);
    if (!(await UI.confirmar(`Desbloquear ${m.apelido}?`, "Volta para a lista de aguardando aprovação. Aí você decide se aceita ou recusa.", "Desbloquear"))) return;
    await mudar(m, "pendente", `${m.apelido} voltou para aguardando.`, "Acesso desbloqueado");
  }));
  $$("[data-excluir]", el).forEach((b) => (b.onclick = async () => {
    const m = achar(b.dataset.excluir);
    if (!(await UI.confirmar(`Recusar e excluir a conta de ${m.apelido}?`, "A conta é apagada e não dá para desfazer. Com o mesmo número, a pessoa consegue criar uma conta nova (que volta para cá).", "Excluir conta", "btn-perigo"))) return;
    try {
      await q(sb.from("membros").delete().eq("id", m.id));
      registrar("Pedido de entrada recusado", m.nome_completo); UI.aviso("Conta excluída.", "ok");
      await recarregar();
    } catch (e) { UI.aviso(e.message, "erro"); }
  }));
  $("#atualizar-pedidos", el).onclick = () => UI.carregando($("#atualizar-pedidos", el), recarregar);
  $("[data-ver-tela]", el).onclick = () => previaTelaEspera();
}

// Prévia de como a pessoa vê a tela de espera (texto salvo ou o que está sendo editado)
function previaTelaEspera(config = E.config) {
  const c = config || {};
  const html = (bloq) => UI.esperaHTML({ config: c, nome: "Maria", logo: logo(), bloqueado: bloq, previa: true });
  UI.folha(`<h3>👀 Como a pessoa vê</h3>
    <div class="seg-previa" id="pv-seg"><button class="on" data-v="espera">Aguardando</button><button data-v="bloq">Bloqueado</button></div>
    <div id="pv">${html(false)}</div>`, {
    aoAbrir: (f) => $$("#pv-seg button", f).forEach((b) => (b.onclick = () => {
      $$("#pv-seg button", f).forEach((x) => x.classList.toggle("on", x === b));
      $("#pv", f).innerHTML = html(b.dataset.v === "bloq");
    }))
  });
}
