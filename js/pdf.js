/* =====================================================================
   PDF E IMAGEM DA ESCALA
   Monta uma folha bonita (brasão, cores, festas e eventos em destaque)
   e transforma em PDF (A4, várias páginas) ou numa imagem PNG única.
   Usado pelo app do membro e pelo coordenador.

   PDFEscala.abrir({ titulo, cels, config, destacar, rascunho, arquivo })
     cels: [{ data, hora_inicio, titulo, local, tipo: "missa"|"festa"|"evento",
              casais: [{ nome, eu }], jovens: [{ nome, eu }] }]
   ===================================================================== */
const PDFEscala = (() => {
  // pasta das bibliotecas (o membro está na raiz, o coordenador em /coordenador/)
  const BASE = (document.currentScript?.src || "").replace(/js\/pdf\.js.*$/, "");
  const carregar = (src) => new Promise((ok, erro) => {
    if (document.querySelector(`script[data-lib="${src}"]`)) return ok();
    const s = document.createElement("script");
    s.src = BASE + src; s.dataset.lib = src; s.onload = ok; s.onerror = () => erro(new Error("Não foi possível carregar " + src));
    document.head.append(s);
  });
  async function bibliotecas() {
    await carregar("vendor/html2canvas.min.js");
    await carregar("vendor/jspdf.umd.min.js");
  }

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
  const DIAS_LONGOS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
  const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const hora = (t) => { const [h, m] = String(t).split(":"); return m === "00" ? `${+h}h` : `${+h}h${m}`; };

  // Logo como imagem embutida (evita bloqueio do navegador ao desenhar)
  async function logoEmbutido(url) {
    if (!url) return window.BRASAO64;
    try {
      const r = await fetch(url, { mode: "cors" });
      const b = await r.blob();
      return await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
    } catch (e) { return window.BRASAO64; }
  }

  const ESTILO = `
    .pdfx { font-family: "Plus Jakarta Sans", "Segoe UI", Roboto, Arial, sans-serif; color: #1b2236; }
    .pdfx * { box-sizing: border-box; }
    .pdfx .pg { width: 794px; background: #fff; padding: 30px 30px 24px; position: relative; overflow: hidden; }
    .pdfx .pg.a4 { height: 1123px; display: flex; flex-direction: column; }
    .pdfx .cab { display: flex; align-items: center; gap: 16px; padding: 18px 22px; border-radius: 22px; color: #fff;
      background: linear-gradient(135deg, #13275e 0%, #2b4c9b 65%, #4a72c4 100%); position: relative; overflow: hidden; }
    .pdfx .cab::after { content: ""; position: absolute; right: -50px; top: -70px; width: 220px; height: 220px; border-radius: 50%;
      background: radial-gradient(circle, rgba(214,167,44,.45), transparent 65%); }
    .pdfx .cab img { height: 74px; width: auto; filter: drop-shadow(0 6px 10px rgba(0,0,0,.3)); position: relative; z-index: 1; }
    .pdfx .cab .t { flex: 1; position: relative; z-index: 1; }
    .pdfx .cab small { font-size: 12px; letter-spacing: .14em; text-transform: uppercase; opacity: .8; font-weight: 700; }
    .pdfx .cab h1 { margin: 2px 0 2px; font-size: 32px; font-weight: 800; letter-spacing: -.01em; line-height: 1.1; }
    .pdfx .cab h1 span { color: #f3d27a; }
    .pdfx .cab p { margin: 0; font-size: 13px; opacity: .85; }
    .pdfx .legenda { display: flex; gap: 14px; justify-content: center; font-size: 11.5px; font-weight: 700; color: #5b6479; margin: 12px 0 14px; }
    .pdfx .legenda span { display: inline-flex; align-items: center; gap: 6px; }
    .pdfx .legenda i { width: 12px; height: 12px; border-radius: 4px; display: inline-block; vertical-align: middle; }
    .pdfx .cab, .pdfx .legenda, .pdfx .rod { flex-shrink: 0; }
    .pdfx .cols { display: flex; gap: 14px; align-items: flex-start; flex: 1; }
    .pdfx .pg.a4 .cols { min-height: 0; overflow: hidden; }
    .pdfx .col { flex: 1; display: flex; flex-direction: column; gap: 10px; min-width: 0; }
    .pdfx .card { border-radius: 14px; border: 1.5px solid #e3e8f2; border-left: 6px solid #2b4c9b; padding: 10px 12px; background: #fff; break-inside: avoid; }
    .pdfx .card.festa { border-color: #ecd28a; border-left-color: #d6a72c; background: linear-gradient(160deg, #fff8e6, #fff 70%); }
    .pdfx .card.evento { border-color: #d8ccf3; border-left-color: #7b5cd6; background: linear-gradient(160deg, #f5f0ff, #fff 70%); }
    .pdfx .card.tem-eu { box-shadow: 0 0 0 2.5px #4a72c4; }
    .pdfx .ch { display: flex; gap: 10px; align-items: center; margin-bottom: 6px; }
    .pdfx .dt { width: 48px; flex-shrink: 0; text-align: center; border-radius: 10px; padding: 5px 0; background: #e6edfb; color: #1e3a8a; line-height: 1.05; }
    .pdfx .card.festa .dt { background: linear-gradient(135deg, #e5b93f, #d6a72c); color: #3b2a00; }
    .pdfx .card.evento .dt { background: #ece4ff; color: #5b3fa8; }
    .pdfx .dt b { display: block; font-size: 20px; font-weight: 800; }
    .pdfx .dt small { font-size: 10px; font-weight: 800; }
    .pdfx .ci { flex: 1; min-width: 0; }
    .pdfx .ci b { display: block; font-size: 13.5px; font-weight: 800; line-height: 1.2; }
    .pdfx .ci small { font-size: 11.5px; color: #5b6479; font-weight: 600; }
    .pdfx .selo { font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 99px; white-space: nowrap; align-self: flex-start; }
    .pdfx .selo.festa { background: #d6a72c; color: #3b2a00; }
    .pdfx .selo.evento { background: #7b5cd6; color: #fff; }
    .pdfx .nomes { font-size: 12.5px; line-height: 1.35; }
    .pdfx .nm { display: flex; gap: 6px; padding: 2px 6px; border-radius: 7px; }
    .pdfx .nm .ic { width: 16px; flex-shrink: 0; text-align: center; }
    .pdfx .nm.eu { background: #e6edfb; font-weight: 800; color: #13275e; }
    .pdfx .nm.vazio { color: #b0b6c3; font-style: italic; }
    .pdfx .rod { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; padding-top: 10px; border-top: 1px solid #e3e8f2;
      font-size: 11px; color: #5b6479; }
    .pdfx .rod i { color: #d6a72c; font-style: normal; }
    .pdfx .marca { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; }
    .pdfx .marca span { transform: rotate(-30deg); font-size: 120px; font-weight: 900; color: rgba(139,46,60,.08); letter-spacing: .1em; }
  `;

  function cardHTML(c) {
    const d = new Date(c.data + "T12:00");
    const temEu = [...c.casais, ...c.jovens].some((x) => x.eu);
    const linhas = (lst, ic, total) => {
      const ls = lst.map((x) => `<div class="nm ${x.eu ? "eu" : ""}"><span class="ic">${x.eu ? "★" : ic}</span><span>${esc(x.nome)}</span></div>`);
      for (let i = lst.length; i < total; i++) ls.push(`<div class="nm vazio"><span class="ic">${ic}</span><span>a definir</span></div>`);
      return ls.join("");
    };
    const cor = /^#[0-9a-f]{6}$/i.test(c.cor || "") ? c.cor : null;
    const rgba = (a) => cor ? `rgba(${parseInt(cor.slice(1, 3), 16)},${parseInt(cor.slice(3, 5), 16)},${parseInt(cor.slice(5, 7), 16)},${a})` : "";
    const estiloCard = cor ? `border-left-color:${cor};` : "";
    const estiloDt = cor && c.tipo === "missa" ? `background:${rgba(.15)};color:${cor};` : "";
    return `<div class="card ${c.tipo} ${temEu ? "tem-eu" : ""}" style="${estiloCard}">
      <div class="ch"><div class="dt" style="${estiloDt}"><b>${d.getDate()}</b><small>${DIAS[d.getDay()]}</small></div>
        <div class="ci"><b>${cor ? `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${cor};margin-right:6px;vertical-align:1px"></span>` : ""}${esc(c.titulo)}</b><small>${DIAS_LONGOS[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()]} · ${hora(c.hora_inicio)}${c.local ? " · " + esc(c.local) : ""}</small></div>
        ${c.tipo === "festa" ? `<span class="selo festa">🎉 FESTA</span>` : c.tipo === "evento" ? `<span class="selo evento">⭐ EVENTO</span>` : ""}</div>
      <div class="nomes">${linhas(c.casais, "💍", c.vagas_casal || 0)}${linhas(c.jovens, "🙋", c.vagas_jovem || 0)}</div>
    </div>`;
  }

  function cabecalho(o, logo) {
    const [mes, ano] = o.titulo.split("|");
    return `<div class="cab"><img src="${logo}" alt=""><div class="t">
        <small>${esc(o.config?.nome_sistema || "Pastoral da Acolhida")}</small>
        <h1>Escala de <span>${esc(mes)}</span> ${esc(ano || "")}</h1>
        <p>${esc(o.config?.paroquia_nome || o.config?.subtitulo || "Paróquia Nossa Senhora do Rosário")}</p></div></div>
      <div class="legenda"><span><i style="background:#2b4c9b"></i>Missa</span><span><i style="background:#d6a72c"></i>🎉 Festa</span>
        <span><i style="background:#7b5cd6"></i>⭐ Evento</span>${o.destaque ? `<span>★ ${esc(o.destaque)}</span>` : ""}</div>`;
  }
  const rodape = (o, pg, total) => `<div class="rod"><span><i>✦</i> ${esc(o.config?.frase_rodape || "")}</span>
    <span>${total > 1 ? `Página ${pg} de ${total} · ` : ""}Gerado em ${new Date().toLocaleDateString("pt-BR")}</span></div>`;

  // Distribui os cartões em páginas A4 de 2 colunas (sempre na coluna mais baixa)
  function paginar(caixa, o, logo) {
    const paginas = [];
    let pg, cols;
    const nova = () => {
      pg = document.createElement("div");
      pg.className = "pg a4";
      pg.innerHTML = `${paginas.length ? "" : cabecalho(o, logo)}<div class="cols"><div class="col"></div><div class="col"></div></div>${rodape(o, 0, 0)}${o.rascunho ? `<div class="marca"><span>RASCUNHO</span></div>` : ""}`;
      caixa.append(pg); paginas.push(pg);
      cols = [...pg.querySelectorAll(".col")];
    };
    nova();
    const limite = () => pg.querySelector(".rod").offsetTop - 8;
    for (const c of o.cels) {
      const t = document.createElement("div"); t.innerHTML = cardHTML(c); const card = t.firstElementChild;
      const col = cols[0].offsetHeight <= cols[1].offsetHeight ? cols[0] : cols[1];
      col.append(card);
      if (card.offsetTop + card.offsetHeight > limite()) {
        card.remove();
        const outra = cols.find((x) => x !== col);
        outra.append(card);
        if (card.offsetTop + card.offsetHeight > limite()) { card.remove(); nova(); cols[0].append(card); }
      }
    }
    paginas.forEach((p, i) => (p.querySelector(".rod").outerHTML = rodape(o, i + 1, paginas.length)));
    return paginas;
  }

  // Uma imagem só (para o WhatsApp): sem quebra de página
  function continuo(caixa, o, logo) {
    const pg = document.createElement("div");
    pg.className = "pg";
    pg.innerHTML = `${cabecalho(o, logo)}<div class="cols"><div class="col"></div><div class="col"></div></div>${rodape(o, 1, 1)}${o.rascunho ? `<div class="marca"><span>RASCUNHO</span></div>` : ""}`;
    caixa.append(pg);
    const cols = [...pg.querySelectorAll(".col")];
    for (const c of o.cels) {
      const col = cols[0].offsetHeight <= cols[1].offsetHeight ? cols[0] : cols[1];
      col.insertAdjacentHTML("beforeend", cardHTML(c));
    }
    return pg;
  }

  function montarCaixa() {
    const caixa = document.createElement("div");
    caixa.className = "pdfx";
    caixa.style.cssText = "position:absolute;left:-10000px;top:0;z-index:-1;width:794px;";
    caixa.innerHTML = `<style>${ESTILO}</style>`;
    document.body.append(caixa);
    return caixa;
  }

  // desenha o elemento inteiro (mesmo maior que a tela)
  const foto = (el) => window.html2canvas(el, {
    scale: 2, backgroundColor: "#ffffff", useCORS: true, logging: false,
    width: el.offsetWidth, height: el.offsetHeight, windowWidth: 794, windowHeight: el.offsetHeight, scrollX: 0, scrollY: 0
  });

  async function gerarPDF(o) {
    await bibliotecas();
    const logo = await logoEmbutido(o.config?.logo_url);
    const caixa = montarCaixa();
    try {
      await document.fonts?.ready;
      const paginas = paginar(caixa, o, logo);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait", compress: true });
      for (let i = 0; i < paginas.length; i++) {
        const cv = await foto(paginas[i]);
        if (i) pdf.addPage();
        pdf.addImage(cv.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, 210, 297);
      }
      return pdf.output("blob");
    } finally { caixa.remove(); }
  }

  async function gerarPNG(o) {
    await bibliotecas();
    const logo = await logoEmbutido(o.config?.logo_url);
    const caixa = montarCaixa();
    try {
      await document.fonts?.ready;
      const cv = await foto(continuo(caixa, o, logo));
      return await new Promise((ok) => cv.toBlob(ok, "image/png"));
    } finally { caixa.remove(); }
  }

  // Baixa o arquivo (ou abre o "compartilhar" do celular)
  async function entregar(blob, nome, compartilhar) {
    const arquivo = new File([blob], nome, { type: blob.type });
    if (compartilhar && navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: nome }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = nome; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // Janela com as opções (PDF, imagem, compartilhar)
  function abrir(o) {
    const podeCompartilhar = !!(navigator.canShare && navigator.share);
    const base = o.arquivo || "Escala";
    UI.folha(`<h3>Baixar escala 📄</h3><p class="sub">${esc(o.titulo.replace("|", " de "))} · ${o.cels.length} celebrações${o.rascunho ? " · <b>rascunho</b>" : ""}</p>
      <div class="opcoes">
        <button class="opcao" data-f="pdf"><span class="ico">📄</span><span><b>PDF</b><small>Para imprimir ou guardar (folha A4)</small></span></button>
        <button class="opcao" data-f="png"><span class="ico">🖼️</span><span><b>Imagem</b><small>Abre direto no WhatsApp e na galeria</small></span></button>
      </div>
      ${podeCompartilhar ? `<label class="item" style="cursor:pointer;margin-top:6px"><span class="ico">📤</span><span class="txt"><b>Compartilhar direto</b><small>Abre o WhatsApp e outros apps em vez de só baixar</small></span>
        <span class="switch"><input type="checkbox" id="comp" checked><span></span></span></label>` : ""}`, {
      aoAbrir: (f, fechar) => $$("[data-f]", f).forEach((b) => (b.onclick = () => UI.carregando(b, async () => {
        const compartilhar = !!$("#comp", f)?.checked;
        try {
          const blob = b.dataset.f === "pdf" ? await gerarPDF(o) : await gerarPNG(o);
          await entregar(blob, `${base}.${b.dataset.f}`, compartilhar);
          fechar();
        } catch (e) { console.error(e); UI.aviso("Não deu para gerar: " + e.message, "erro"); }
      })))
    });
  }

  // Cartão de aniversário (imagem quadrada para o grupo)
  async function cartaoAniversario({ nome, foto, frase, config }) {
    await bibliotecas();
    const logo = await logoEmbutido(config?.logo_url);
    let fotoDados = null;                 // foto da pessoa (se não carregar, ficam as iniciais)
    if (foto) {
      try { const b = await (await fetch(foto, { mode: "cors" })).blob(); fotoDados = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); }); }
      catch (e) { fotoDados = null; }
    }
    const caixa = montarCaixa();
    // confetes fixos (sempre iguais)
    const conf = Array.from({ length: 26 }, (_, i) => {
      // só nas laterais e no topo, longe do nome e da frase
      const x = i % 2 ? 1 + (i * 7) % 8 : 91 + (i * 5) % 8, y = (i * 53) % 96, t = 6 + (i % 4) * 3, c = ["#f3d27a", "#ffffff", "#e9a3b8", "#9ec5ff"][i % 4];
      return `<span style="position:absolute;left:${x}%;top:${y}%;width:${t}px;height:${t}px;border-radius:${i % 3 ? "50%" : "2px"};background:${c};opacity:.55;transform:rotate(${i * 25}deg)"></span>`;
    }).join("");
    const ini = String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
    const el = document.createElement("div");
    el.style.cssText = "width:540px;height:540px;position:relative;overflow:hidden;color:#fff;text-align:center;font-family:'Plus Jakarta Sans','Segoe UI',Roboto,Arial,sans-serif;background:linear-gradient(160deg,#13275e 0%,#2b4c9b 60%,#4a72c4 100%);";
    el.innerHTML = `${conf}
      <div style="position:absolute;right:-90px;top:-90px;width:300px;height:300px;border-radius:50%;background:radial-gradient(circle,rgba(243,210,122,.45),transparent 65%)"></div>
      <div style="position:relative;display:flex;align-items:center;justify-content:center;gap:10px;padding-top:26px">
        <img src="${logo}" style="height:40px;width:auto;border-radius:22%"><span style="font-size:13px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;opacity:.85">${esc(config?.nome_sistema || "Pastoral da Acolhida")}</span></div>
      <div style="position:relative;margin:22px auto 0;width:180px;height:180px;border-radius:50%;padding:6px;background:linear-gradient(135deg,#f3d27a,#d6a72c)">
        <div style="width:100%;height:100%;border-radius:50%;${fotoDados ? `background:url('${fotoDados}') center/cover` : "background:#e6edfb"};display:grid;place-items:center;font-size:58px;font-weight:800;color:#1e3a8a;border:4px solid #fff">${fotoDados ? "" : esc(ini)}</div></div>
      <div style="position:relative;margin-top:16px;font-size:16px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#f3d27a">🎂 Feliz aniversário!</div>
      <div style="position:relative;margin-top:4px;font-size:40px;font-weight:800;line-height:1.1">${esc(nome)}</div>
      <div style="position:relative;margin:14px 52px 0;font-size:17px;line-height:1.5;opacity:.95">${esc(frase)}</div>
      <div style="position:absolute;left:0;right:0;bottom:18px;font-size:12px;opacity:.75">✦ ${esc(config?.paroquia_nome || "Paróquia Nossa Senhora do Rosário")} ✦</div>`;
    caixa.append(el);
    try {
      await document.fonts?.ready;
      const cv = await window.html2canvas(el, { scale: 2, useCORS: true, logging: false, backgroundColor: null, width: 540, height: 540, windowWidth: 540, windowHeight: 540 });
      return await new Promise((ok) => cv.toBlob(ok, "image/png"));
    } finally { caixa.remove(); }
  }

  return { abrir, gerarPDF, gerarPNG, cartaoAniversario, entregar };
})();
