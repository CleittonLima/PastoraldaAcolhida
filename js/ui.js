/* =====================================================================
   UI — funções visuais reutilizadas em todo o app
   (avisos, folhas, painéis, máscara de telefone, PIN, foto, datas)
   ===================================================================== */
const UI = (() => {
  const $  = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];

  // Escapa texto antes de colocar no HTML (evita quebrar a tela com < ou ")
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const iniciais = (nome) => String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  // ---------- Avisos rápidos (toast) ----------
  function aviso(msg, tipo = "") {
    let box = $(".toasts");
    if (!box) { box = document.createElement("div"); box.className = "toasts"; document.body.append(box); }
    box.querySelectorAll(".toast").forEach((v) => v.remove());   // só um aviso por vez
    const t = document.createElement("div");
    t.className = `toast ${tipo}`;
    t.innerHTML = `<span>${tipo === "ok" ? "✓" : tipo === "erro" ? "!" : "•"}</span><span>${esc(msg)}</span>`;
    box.append(t);
    setTimeout(() => { t.classList.add("sai"); setTimeout(() => t.remove(), 300); }, 3200);
  }

  // ---------- Onda ao tocar nos botões ----------
  document.addEventListener("pointerdown", (e) => {
    const b = e.target.closest(".btn");
    if (!b) return;
    const r = b.getBoundingClientRect();
    const s = Math.max(r.width, r.height);
    const o = document.createElement("span");
    o.className = "onda";
    o.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left - s / 2}px;top:${e.clientY - r.top - s / 2}px`;
    b.append(o);
    setTimeout(() => o.remove(), 600);
  });

  // Botão em modo "carregando"
  async function carregando(btn, fn) {
    const html = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="giro"></span>`;
    try { return await fn(); }
    finally { btn.disabled = false; btn.innerHTML = html; }
  }

  // ---------- Folha de baixo (modal) ----------
  function folha(html, { aoAbrir } = {}) {
    const fundo = document.createElement("div");
    fundo.className = "fundo-modal";
    const f = document.createElement("div");
    f.className = "folha";
    f.innerHTML = `<button class="folha-x" data-fechar aria-label="Fechar">✕</button>` + html;
    document.body.append(fundo, f);
    requestAnimationFrame(() => { fundo.classList.add("on"); f.classList.add("on"); });
    const fechar = () => {
      fundo.classList.remove("on"); f.classList.remove("on");
      setTimeout(() => { fundo.remove(); f.remove(); }, 400);
    };
    fundo.onclick = fechar;
    f.addEventListener("click", (e) => { if (e.target.closest("[data-fechar]")) fechar(); });
    aoAbrir && aoAbrir(f, fechar);
    return { el: f, fechar };
  }

  // Confirmação simples
  function confirmar(titulo, texto, rotulo = "Confirmar", classe = "btn-primario") {
    return new Promise((res) => {
      folha(`<h3>${esc(titulo)}</h3><p class="sub">${esc(texto)}</p>
        <div class="acoes"><button class="btn btn-claro" data-fechar data-r="0">Cancelar</button>
        <button class="btn ${classe}" data-fechar data-r="1">${esc(rotulo)}</button></div>`, {
        aoAbrir: (f) => f.addEventListener("click", (e) => {
          const b = e.target.closest("[data-r]");
          if (b) res(b.dataset.r === "1");
        })
      });
    });
  }

  // ---------- Painel deslizante (subtela) ----------
  function painel(titulo, html, aoAbrir) {
    const p = document.createElement("div");
    p.className = "painel";
    p.innerHTML = `<div class="topo"><button class="voltar" aria-label="Voltar">${ICONES.voltar}</button>
      <div class="titulos"><h2>${esc(titulo)}</h2></div><span class="salvo">Salvo ✓</span></div>
      <div class="conteudo">${html}</div>`;
    document.body.append(p);
    requestAnimationFrame(() => p.classList.add("aberto"));
    p.addEventListener("transitionend", () => { p.style.transform = "none"; }, { once: true });
    const fechar = () => { p.classList.remove("aberto"); setTimeout(() => p.remove(), 400); history.state?.painel && history.back(); };
    $(".voltar", p).onclick = fechar;
    history.pushState({ painel: true }, "");
    const aoVoltar = () => { p.classList.remove("aberto"); setTimeout(() => p.remove(), 400); window.removeEventListener("popstate", aoVoltar); };
    window.addEventListener("popstate", aoVoltar);
    const salvo = () => { const s = $(".salvo", p); s.classList.add("on"); clearTimeout(s._t); s._t = setTimeout(() => s.classList.remove("on"), 1600); };
    aoAbrir && aoAbrir(p, { fechar, salvo });
    return p;
  }

  // ---------- Telefone ----------
  // Guarda só números: 55 + DDD + 9 dígitos  →  5587999999999
  const soNumeros = (s) => String(s || "").replace(/\D/g, "");
  function formatarTelefone(dig) {
    // recebe "87999999999" (DDD + número) e devolve "(87) 9 9999-9999"
    const d = soNumeros(dig).slice(0, 11);
    let r = "";
    if (d.length > 0) r = "(" + d.slice(0, 2);
    if (d.length >= 2) r += ") ";
    if (d.length > 2) r += d.slice(2, 3);
    if (d.length > 3) r += " " + d.slice(3, 7);
    if (d.length > 7) r += "-" + d.slice(7, 11);
    return r;
  }
  function telefoneBonito(completo) {
    const d = soNumeros(completo);
    return "+55 " + formatarTelefone(d.startsWith("55") ? d.slice(2) : d);
  }
  function mascaraTelefone(input) {
    input.addEventListener("input", () => {
      const pos = input.value.length;
      input.value = formatarTelefone(input.value);
      if (pos >= input.value.length) input.setSelectionRange(input.value.length, input.value.length);
    });
  }
  // ---------- Hora (HH:MM, 24h) ----------
  function mascaraHora(input) {
    input.addEventListener("input", () => {
      let d = soNumeros(input.value).slice(0, 4);
      input.value = d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d;
    });
    input.addEventListener("blur", () => {           // "7" vira "07:00", "730" vira "07:30"
      const d = soNumeros(input.value);
      if (!d) return;
      const v = d.length <= 2 ? d.padStart(2, "0") + "00" : d.length === 3 ? "0" + d : d.slice(0, 4);
      input.value = v.slice(0, 2) + ":" + v.slice(2);
    });
  }
  // devolve "HH:MM" válida, "" se vazio, ou null se inválida
  function lerHora(v) {
    const d = soNumeros(v);
    if (!d) return "";
    const s = d.length <= 2 ? d.padStart(2, "0") + "00" : d.length === 3 ? "0" + d : d.slice(0, 4);
    const h = +s.slice(0, 2), m = +s.slice(2);
    return h < 24 && m < 60 ? `${s.slice(0, 2)}:${s.slice(2)}` : null;
  }

  const telefoneValido = (v) => soNumeros(v).length === 11 && soNumeros(v)[2] === "9";

  // ---------- PIN de 6 dígitos ----------
  function pin(container) {
    container.innerHTML = Array.from({ length: 6 }, (_, i) =>
      `<input type="password" inputmode="numeric" maxlength="1" autocomplete="off" aria-label="Dígito ${i + 1}">`).join("");
    const ins = $$("input", container);
    ins.forEach((inp, i) => {
      inp.addEventListener("input", () => {
        inp.value = inp.value.replace(/\D/g, "").slice(-1);
        inp.classList.toggle("cheio", !!inp.value);
        if (inp.value && ins[i + 1]) ins[i + 1].focus();
        container.dispatchEvent(new Event("mudou"));
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !inp.value && ins[i - 1]) { ins[i - 1].focus(); ins[i - 1].value = ""; ins[i - 1].classList.remove("cheio"); }
      });
      inp.addEventListener("paste", (e) => {
        const t = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, 6);
        if (!t) return;
        e.preventDefault();
        ins.forEach((x, j) => { x.value = t[j] || ""; x.classList.toggle("cheio", !!x.value); });
        ins[Math.min(t.length, 5)].focus();
        container.dispatchEvent(new Event("mudou"));
      });
    });
    return {
      valor: () => ins.map((x) => x.value).join(""),
      limpar: () => { ins.forEach((x) => { x.value = ""; x.classList.remove("cheio"); }); ins[0].focus(); },
      focar: () => ins[0].focus()
    };
  }

  // ---------- Foto: recorta quadrada e converte para WebP ----------
  function escolherFoto(usarCamera) {
    return new Promise((res) => {
      const inp = document.createElement("input");
      inp.type = "file";
      inp.accept = "image/*";
      if (usarCamera) inp.capture = "user";
      inp.onchange = () => res(inp.files[0] || null);
      inp.click();
    });
  }
  async function fotoParaWebp(arquivo, tamanho = 480, qualidade = 0.82, quadrada = true) {
    const url = URL.createObjectURL(arquivo);
    try {
      const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
      const c = document.createElement("canvas");
      const ctx = c.getContext("2d");
      if (quadrada) {
        const lado = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - lado) / 2, sy = (img.naturalHeight - lado) / 2;
        c.width = c.height = tamanho;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, sx, sy, lado, lado, 0, 0, tamanho, tamanho);
      } else {
        // sem recorte (logo): mantém proporção e transparência
        const esc = Math.min(1, tamanho / Math.max(img.naturalWidth, img.naturalHeight));
        c.width = Math.round(img.naturalWidth * esc); c.height = Math.round(img.naturalHeight * esc);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, c.width, c.height);
      }
      let blob = await new Promise((ok) => c.toBlob(ok, "image/webp", qualidade));
      // iPhones antigos não geram WebP: usa JPEG no lugar
      if (!blob || blob.type !== "image/webp") blob = await new Promise((ok) => c.toBlob(ok, quadrada ? "image/jpeg" : "image/png", 0.85));
      return blob;
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- Recortar foto com moldura ----------
  // forma: "circulo" (perfil), "capa" (igreja, 16:9) ou "arredondado" (logo, quadrado com cantos redondos)
  // Arrasta para mover, pinça ou barra para dar zoom. Devolve a imagem pronta (WebP) ou null se cancelar.
  async function recortar(arquivo, { forma = "circulo", largura = 480, titulo = "Ajuste a foto" } = {}) {
    const url = URL.createObjectURL(arquivo);
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
    const prop = forma === "capa" ? 16 / 9 : 1;
    return new Promise((resolver) => {
      const tela = document.createElement("div");
      tela.className = "recorte";
      tela.innerHTML = `<div class="rc-topo"><button class="rc-cancelar">Cancelar</button><b>${esc(titulo)}</b><button class="rc-ok">Usar</button></div>
        <div class="rc-area"><img alt=""><div class="rc-moldura ${forma}"></div></div>
        <div class="rc-baixo"><span>➖</span><input type="range" min="1" max="4" step="0.01" value="1" aria-label="Zoom"><span>➕</span></div>
        <p class="rc-dica">Arraste para posicionar · use os dedos ou a barra para aproximar</p>`;
      document.body.append(tela);
      const area = tela.querySelector(".rc-area"), el = tela.querySelector("img"), mold = tela.querySelector(".rc-moldura"), zoom = tela.querySelector("input");
      el.src = url;
      let W, H, base, z = 1, x = 0, y = 0;       // tamanho da moldura, escala base, zoom e deslocamento
      const medir = () => {
        const max = Math.min(area.clientWidth - 32, 460), maxH = area.clientHeight - 32;
        W = Math.min(max, maxH * prop); H = W / prop;
        mold.style.width = W + "px"; mold.style.height = H + "px";
        base = Math.max(W / img.naturalWidth, H / img.naturalHeight);   // cobre a moldura
        aplicar();
      };
      const limitar = () => {
        const s = base * z, mx = Math.max(0, (img.naturalWidth * s - W) / 2), my = Math.max(0, (img.naturalHeight * s - H) / 2);
        x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
      };
      const aplicar = () => { limitar(); const s = base * z; el.style.width = img.naturalWidth * s + "px"; el.style.height = img.naturalHeight * s + "px"; el.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`; };
      // arrastar e pinçar
      const toques = new Map(); let inicioDist = 0, inicioZ = 1;
      area.addEventListener("pointerdown", (e) => { area.setPointerCapture(e.pointerId); toques.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (toques.size === 2) { const [a, b] = [...toques.values()]; inicioDist = Math.hypot(a.x - b.x, a.y - b.y); inicioZ = z; } });
      area.addEventListener("pointermove", (e) => {
        if (!toques.has(e.pointerId)) return;
        const ant = toques.get(e.pointerId); toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (toques.size === 2) { const [a, b] = [...toques.values()]; z = Math.min(4, Math.max(1, inicioZ * Math.hypot(a.x - b.x, a.y - b.y) / inicioDist)); zoom.value = z; }
        else { x += e.clientX - ant.x; y += e.clientY - ant.y; }
        aplicar();
      });
      const soltar = (e) => toques.delete(e.pointerId);
      area.addEventListener("pointerup", soltar); area.addEventListener("pointercancel", soltar);
      area.addEventListener("wheel", (e) => { e.preventDefault(); z = Math.min(4, Math.max(1, z * (e.deltaY < 0 ? 1.08 : 0.92))); zoom.value = z; aplicar(); }, { passive: false });
      zoom.oninput = () => { z = +zoom.value; aplicar(); };
      const fechar = (v) => { tela.remove(); URL.revokeObjectURL(url); window.removeEventListener("resize", medir); resolver(v); };
      tela.querySelector(".rc-cancelar").onclick = () => fechar(null);
      tela.querySelector(".rc-ok").onclick = async () => {
        const s = base * z, altura = Math.round(largura / prop);
        const sx = img.naturalWidth / 2 - (W / 2 + x) / s, sy = img.naturalHeight / 2 - (H / 2 + y) / s;
        const c = document.createElement("canvas"); c.width = largura; c.height = altura;
        const ctx = c.getContext("2d"); ctx.imageSmoothingQuality = "high";
        if (forma === "arredondado") {        // cantos arredondados de verdade (transparentes)
          const r = largura * 0.22; ctx.beginPath(); ctx.moveTo(r, 0); ctx.arcTo(largura, 0, largura, altura, r); ctx.arcTo(largura, altura, 0, altura, r); ctx.arcTo(0, altura, 0, 0, r); ctx.arcTo(0, 0, largura, 0, r); ctx.closePath(); ctx.clip();
        }
        ctx.drawImage(img, sx, sy, W / s, H / s, 0, 0, largura, altura);
        let blob = await new Promise((ok) => c.toBlob(ok, "image/webp", 0.85));
        if (!blob || blob.type !== "image/webp") blob = await new Promise((ok) => c.toBlob(ok, forma === "arredondado" ? "image/png" : "image/jpeg", 0.88));
        fechar(blob);
      };
      window.addEventListener("resize", medir);
      requestAnimationFrame(medir);
    });
  }

  // ---------- Cor e foto da igreja ----------
  const COR_PADRAO = "#2b4c9b";
  const corIgreja = (ig) => (ig && /^#[0-9a-f]{6}$/i.test(ig.cor || "") ? ig.cor : COR_PADRAO);
  function tom(hex, alfa) {                     // "#2b4c9b", .15  →  "rgba(43,76,155,.15)"
    const h = (/^#[0-9a-f]{6}$/i.test(hex || "") ? hex : COR_PADRAO).slice(1);
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${alfa})`;
  }
  function corClara(hex) {                      // brilho percebido da cor
    const h = (/^#[0-9a-f]{6}$/i.test(hex || "") ? hex : COR_PADRAO).slice(1);
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return (r * 299 + g * 587 + b * 114) / 1000 > 170;
  }
  const estiloIgreja = (ig) => `--cor:${corIgreja(ig)};--cor-claro:${tom(corIgreja(ig), 0.13)};--cor-medio:${tom(corIgreja(ig), 0.28)}`;
  // Quadradinho da igreja: a foto, ou a cor com ⛪
  function icoIgreja(ig, cls = "") {
    return ig?.foto_url ? `<div class="ico-igreja ${cls}" style="background-image:url('${esc(ig.foto_url)}');${estiloIgreja(ig)}"></div>`
      : `<div class="ico-igreja ${cls}" style="background:linear-gradient(135deg, ${corIgreja(ig)}, ${tom(corIgreja(ig), 0.75)});${estiloIgreja(ig)}">⛪</div>`;
  }

  // ---------- Aniversário (só dia e mês, "MM-DD") ----------
  const MESES_N = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  function seletorAniversario(valor) {
    const [m, d] = (valor || "").split("-");
    return `<div class="aniv-sel"><div class="entrada-campo"><select data-aniv="d" class="sel"><option value="">Dia</option>
      ${Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((x) => `<option ${x === d ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div class="entrada-campo"><select data-aniv="m" class="sel"><option value="">Mês</option>
      ${MESES_N.map((x, i) => { const v = String(i + 1).padStart(2, "0"); return `<option value="${v}" ${v === m ? "selected" : ""}>${x}</option>`; }).join("")}</select></div></div>`;
  }
  // devolve "MM-DD", "" (não informado) ou null (incompleto/inválido)
  function lerAniversario(el) {
    const d = el.querySelector('[data-aniv="d"]').value, m = el.querySelector('[data-aniv="m"]').value;
    if (!d && !m) return "";
    if (!d || !m) return null;
    const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][+m - 1];
    return +d <= max ? `${m}-${d}` : null;
  }
  const aniversarioBonito = (v) => (v ? `${+v.slice(3)} de ${MESES_N[+v.slice(0, 2) - 1]}` : "");
  const hojeMMDD = () => { const d = new Date(); return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  // ---------- Tela de espera (aprovação de entrada) ----------
  const ESPERA = {
    titulo: "O que é ser Acolhida?",
    texto: "A Pastoral da Acolhida é o primeiro sorriso da Igreja. Somos nós que recebemos cada pessoa na porta, com carinho, para que todos se sintam em casa na casa do Pai.\n\n*Ser Acolhida é:*\n- Receber cada pessoa com alegria, respeito e atenção, como o próprio Cristo acolhe\n- Ter compromisso com a escala: quem não pode ir, troca com alguém\n- Chegar antes da celebração e ajudar no que for preciso\n- Participar da vida da comunidade, das reuniões e das formações\n\nAcolher é amar com gestos simples: um bom-dia, um sorriso, um lugar oferecido. 💙",
    rodape: "Seu cadastro foi recebido e está aguardando a aprovação da coordenação. Assim que for aprovado, você já consegue entrar no app.",
    bloqueado: "Seu acesso ao app não está liberado.",
  };
  // Texto simples → HTML: linha em branco separa parágrafos, "- " vira item, *assim* vira negrito
  function textoRico(t) {
    const neg = (x) => esc(x).replace(/\*([^*\n]+)\*/g, "<b>$1</b>");
    return String(t || "").trim().split(/\n\s*\n/).map((bloco) => {
      const linhas = bloco.split("\n").map((l) => l.trim()).filter(Boolean);
      let html = "", lista = [];
      const fecha = () => { if (lista.length) { html += `<ul>${lista.map((i) => `<li>${neg(i)}</li>`).join("")}</ul>`; lista = []; } };
      linhas.forEach((l) => { const m = l.match(/^[-•]\s*(.+)/); if (m) lista.push(m[1]); else { fecha(); html += `<p>${neg(l)}</p>`; } });
      fecha();
      return html;
    }).join("");
  }
  function esperaHTML({ config = {}, nome = "", logo = "", bloqueado = false, previa = false } = {}) {
    const c = config || {};
    const paroquia = c.paroquia_nome || "Paróquia Nossa Senhora do Rosário";
    const marca = c.paroquia_logo_url ? `<img src="${esc(c.paroquia_logo_url)}" alt="">` : `<span class="emoji">⛪</span>`;
    const rodape = `<div class="bv-paroquia espera-paroquia">${marca}<span>${esc(paroquia)}</span></div>`;
    if (bloqueado) return `<div class="espera bloqueada ${previa ? "previa" : ""}"><div class="espera-miolo">
        <img class="espera-logo" src="${esc(logo)}" alt="">
        <div class="espera-cadeado">🔒</div>
        <p class="espera-msg-bloq">${esc(c.msg_bloqueado || ESPERA.bloqueado)}</p>
        ${previa ? "" : `<button class="btn espera-btn-sair" id="esp-sair">Sair</button>`}
      </div>${rodape}</div>`;
    return `<div class="espera ${previa ? "previa" : ""}"><div class="espera-miolo">
        <img class="espera-logo" src="${esc(logo)}" alt="">
        ${nome ? `<p class="espera-oi">Olá, ${esc(nome)}! 👋</p>` : ""}
        <h1 class="espera-titulo">${esc(c.espera_titulo || ESPERA.titulo)}</h1>
        <div class="espera-texto">${textoRico(c.espera_texto || ESPERA.texto)}</div>
        <div class="espera-status">
          <div class="espera-status-topo"><span class="espera-relogio">⏳</span><b>Aguardando aprovação</b></div>
          <p>${esc(c.espera_rodape || ESPERA.rodape)}</p>
        </div>
        ${previa ? "" : `<button class="btn btn-ouro espera-btn" id="esp-ver">Verificar de novo</button>
        <button class="link-coord espera-sair" id="esp-sair">Sair</button>`}
      </div>${rodape}</div>`;
  }

  // ---------- Datas ----------
  const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const hora = (t) => { const [h, m] = String(t).split(":"); return m === "00" ? `${+h}h` : `${+h}h${m}`; };
  const isoData = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function quando(d) {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const dia = new Date(d); dia.setHours(0, 0, 0, 0);
    const dif = Math.round((dia - hoje) / 864e5);
    if (dif === 0) return "Hoje";
    if (dif === 1) return "Amanhã";
    if (dif < 7) return DIAS[d.getDay()];
    return `${DIAS_CURTOS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
  }

  // ---------- Repetição dos horários ----------
  // h.semanas vazio = toda semana; [1] = 1ª do mês; [2,4] = 2ª e 4ª; [-1] = última
  const ORDINAIS = { 1: "1ª", 2: "2ª", 3: "3ª", 4: "4ª", 5: "5ª", "-1": "Última" };
  const semanaDoMes = (d) => Math.ceil(d.getDate() / 7);
  const ultimaDoMes = (d) => { const x = new Date(d); x.setDate(d.getDate() + 7); return x.getMonth() !== d.getMonth(); };
  function horarioNoDia(h, d) {
    if (d.getDay() !== h.dia_semana) return false;
    const s = h.semanas;
    if (!s || !s.length) return true;
    return s.includes(semanaDoMes(d)) || (s.includes(-1) && ultimaDoMes(d));
  }
  // "Domingo" · "1ª Sexta do mês" · "2ª e 4ª Quinta do mês"  (curto: "Dom" · "1ª Sex")
  function descreverDia(h, curto = false) {
    const dia = (curto ? DIAS_CURTOS : DIAS)[h.dia_semana];
    const s = (h.semanas || []).slice().sort((a, b) => (a === -1 ? 9 : a) - (b === -1 ? 9 : b));
    if (!s.length) return dia;
    const ords = s.map((n) => ORDINAIS[n]);
    const lista = ords.length > 1 ? ords.slice(0, -1).join(", ") + " e " + ords[ords.length - 1] : ords[0];
    return curto ? `${lista} ${dia}` : `${lista} ${dia.toLowerCase()} do mês`.replace(/^Última/, "Última");
  }
  const descreverHorario = (h, curto = false) => `${descreverDia(h, curto)} · ${hora(h.hora_inicio)}`;

  // Próxima ocorrência de cada horário fixo (a data anda sozinha quando a missa acaba) + eventos
  function proximas({ igrejas = [], excecoes = [], eventos = [], duracaoMin = 90, qtd = 6 }) {
    const agora = new Date();
    const duracao = duracaoMin * 60000;
    const exc = new Set(excecoes.map((x) => `${x.horario_id}|${x.data}`));
    const lista = [];
    for (const ig of igrejas) {
      if (!ig.ativa) continue;
      for (const h of ig.horarios || []) {
        if (!h.ativo) continue;
        for (let i = 0; i < 70; i++) {   // até 10 semanas (cobre missas mensais)
          const d = new Date(agora); d.setDate(d.getDate() + i);
          if (!horarioNoDia(h, d)) continue;
          const [hh, mm] = h.hora_inicio.split(":");
          const ini = new Date(d); ini.setHours(+hh, +mm, 0, 0);
          let fim = new Date(ini.getTime() + duracao);
          if (h.hora_fim) { const [fh, fm] = h.hora_fim.split(":"); fim = new Date(d); fim.setHours(+fh, +fm, 0, 0); if (fim < ini) fim.setDate(fim.getDate() + 1); }
          if (fim <= agora) continue;
          if (exc.has(`${h.id}|${isoData(d)}`)) continue;
          lista.push({ inicio: ini, fim, titulo: ig.nome, igreja: ig, horario: h });
          break;
        }
      }
    }
    for (const ev of eventos) {
      const [hh, mm] = ev.hora_inicio.split(":");
      const ini = new Date(ev.data + "T00:00:00"); ini.setHours(+hh, +mm, 0, 0);
      let fim = new Date(ini.getTime() + duracao);
      if (ev.hora_fim) { const [fh, fm] = ev.hora_fim.split(":"); fim = new Date(ini); fim.setHours(+fh, +fm, 0, 0); }
      if (fim <= agora) continue;
      const ig = ev.igrejas || igrejas.find((i) => i.id === ev.igreja_id);
      lista.push({ inicio: ini, fim, titulo: ev.titulo, evento: ev,
        igreja: ig ? { nome: ig.nome, maps_url: ev.maps_url || ig.maps_url } : { nome: ev.local, maps_url: ev.maps_url } });
    }
    return lista.sort((a, b) => a.inicio - b.inicio).slice(0, qtd);
  }

  return { proximas, horarioNoDia, descreverDia, descreverHorario, ORDINAIS, $, $$, esc, iniciais, aviso, carregando, folha, confirmar, painel,
    soNumeros, mascaraHora, lerHora, formatarTelefone, telefoneBonito, mascaraTelefone, telefoneValido,
    ESPERA, textoRico, esperaHTML, pin, escolherFoto, fotoParaWebp, recortar, seletorAniversario, lerAniversario, aniversarioBonito, hojeMMDD, corIgreja, tom, corClara, estiloIgreja, icoIgreja, DIAS, DIAS_CURTOS, MESES, MESES_CURTOS, hora, isoData, quando };
})();

/* Ícones (SVG simples, sem bibliotecas) */
const ICONES = {
  inicio:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/><path d="M10 20v-6h4v6"/></svg>`,
  escala:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="16.5" rx="3"/><path d="M3 9.5h18M8 3v3M16 3v3"/><path d="m9 15 2 2 4-4"/></svg>`,
  igrejas: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M10 4h4"/><path d="M6 21V11l6-5 6 5v10"/><path d="M3 21h18"/><path d="M10 21v-4a2 2 0 0 1 4 0v4"/></svg>`,
  perfil:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`,
  voltar:  `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
  seta:    `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
  olho:    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`,
  sair:    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/></svg>`
};
