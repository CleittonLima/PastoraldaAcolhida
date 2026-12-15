/* =====================================================================
   GUIAS DE USO — textos de ajuda do membro e do coordenador.
   Para mudar um texto, é só editar aqui (HTML simples).
   ===================================================================== */
window.GUIA = (() => {
  // Como instalar (igual para os dois)
  const INSTALAR = {
    ico: "📲", t: "Instalar o app no celular",
    c: `<p>O app funciona pelo navegador, mas fica melhor instalado (abre como aplicativo, com ícone na tela).</p>
      <p><b>Android (Chrome):</b> toque nos <b>⋮</b> no canto de cima → <b>Instalar app</b> (ou <b>Adicionar à tela inicial</b>).</p>
      <p><b>iPhone (Safari):</b> toque no botão <b>Compartilhar</b> (quadrado com seta ↑) → <b>Adicionar à Tela de Início</b> → <b>Adicionar</b>.</p>
      <p class="dica">Se o app parecer desatualizado, feche e abra de novo — ele se atualiza sozinho.</p>`,
  };

  const MEMBRO = [
    INSTALAR,
    { ico: "🔑", t: "Entrar e esqueci a senha",
      c: `<p>Você entra com seu <b>telefone</b> e a <b>senha de 6 números</b> que criou no cadastro.</p>
        <p>Conta nova? Depois do cadastro, ela fica <b>aguardando a aprovação</b> da coordenação. Toque em <b>Verificar de novo</b> de vez em quando, ou abra o app mais tarde.</p>
        <p>Esqueceu? Na tela de entrar toque em <b>Esqueci minha senha</b>: abre o WhatsApp para falar com a coordenação, que cria uma senha nova para você.</p>` },
    { ico: "📍", t: "Onde e quando posso servir",
      c: `<p>Em <b>Perfil → Onde e quando posso servir</b>, marque as igrejas e horários.</p>
        <p><b>Prefiro</b> = onde você mais gosta de servir. <b>Posso</b> = se precisar, dá. O que ficar desmarcado, a escala evita.</p>
        <p class="dica">Mantenha isso atualizado: é o que a escala automática usa para te colocar.</p>` },
    { ico: "🤝", t: "Servir junto (casal e filhos)",
      c: `<p>Em <b>Perfil → Servem juntos</b> você liga seu esposo(a) — os dois passam a ser escalados juntos, como casal. Se ele(a) ainda não tem conta, a coordenação pode ligar depois.</p>
        <p>Também dá para adicionar <b>filhos</b> que servem com você. Aí vocês entram na escala como família.</p>` },
    { ico: "🗓️", t: "Ver minha escala",
      c: `<p>No <b>Início</b> aparece seu <b>próximo serviço</b> (com a cor da igreja) e quantos dias faltam.</p>
        <p>Na aba <b>Escala</b>: <b>Próximas</b> mostra o mês todo, <b>Meus dias</b> só os seus, e <b>Já passaram</b> os que terminaram. Seu dia fica destacado com <b>VOCÊ</b>.</p>
        <p>Toque em <b>📍 Como chegar</b> para abrir o local no Maps, e em <b>Baixar</b> para salvar a escala em PDF ou imagem.</p>` },
    { ico: "✅", t: "Confirmar presença (Você foi?)",
      c: `<p>Quando a missa termina, o seu dia vai para <b>Já passaram</b> e aparece <b>Você foi?</b>. Toque em <b>Sim</b> ou <b>Não</b>.</p>
        <p>Isso ajuda a coordenação a acompanhar a participação de todos. Se a missa acabar mais cedo, a coordenação pode liberar antes.</p>` },
    { ico: "🙋", t: "Não posso ir — e agora?",
      c: `<p>No seu dia, toque em <b>Não posso ir nesse dia</b>. Depois:</p>
        <p>1. <b>Avisar grupo</b> — manda uma mensagem pronta no grupo da Pastoral.</p>
        <p>2. Quando alguém disser que pode, toque em <b>Pedir troca</b> e escolha a pessoa (precisa ter o app).</p>
        <p>3. A pessoa recebe o pedido no Início e escolhe <b>qual dia dela</b> te dá em troca. Se ela não tiver nenhum dia, vira <b>substituição</b> — e você ganha prioridade na escala do mês seguinte.</p>
        <p>Quando a troca é aceita, a escala muda sozinha para todo mundo.</p>` },
    { ico: "🎉", t: "Festividades",
      c: `<p>Quando houver festa de padroeiro, aparece no Início a pergunta se você <b>NÃO pode</b> servir em algum dia. Marque só os dias em que não pode — o resto fica disponível.</p>` },
    { ico: "⛪", t: "Igrejas e horários",
      c: `<p>Na aba <b>Igrejas</b> estão todas as igrejas, com horários e a próxima missa. Toque numa igreja para ver foto, endereço, botão do Maps, próximas datas e quem está escalado.</p>` },
    { ico: "🎂", t: "Aniversário",
      c: `<p>Em <b>Perfil → Meu aniversário</b> coloque só o dia e o mês (é opcional). O dos filhos fica em <b>Servem juntos</b>, no botão 🎂.</p>
        <p>No dia, a Pastoral toda vê um aviso no Início para mandar os parabéns. 💙</p>` },
    { ico: "📝", t: "Mudar nome, telefone ou foto",
      c: `<p>A <b>foto</b> e o <b>apelido</b> você muda em <b>Perfil → Meus dados</b> (toque na foto para trocar e ajustar o recorte).</p>
        <p>O <b>nome completo</b> e o <b>telefone</b> só a coordenação muda: use <b>Perfil → Corrigir nome ou telefone</b>, que já abre o WhatsApp com a mensagem pronta.</p>` },
    { ico: "⏸️", t: "Ficar um tempo fora",
      c: `<p>Vai viajar ou precisa de uma pausa? Em <b>Perfil</b>, ligue <b>Ficar inativo</b>. Você não entra nas próximas escalas até desligar de novo.</p>` },
  ];

  const COORD = [
    { ico: "🚀", t: "Primeiros passos",
      c: `<p>1. <b>Configurações:</b> nome, logo, frase do rodapé, link do grupo do WhatsApp e os contatos da coordenação.</p>
        <p>2. <b>Igrejas:</b> cadastre cada igreja com horários, vagas (casais e jovens), cor e foto.</p>
        <p>3. <b>Membros:</b> peça para todos se cadastrarem pelo app. Quem não tem celular, você cadastra em <b>Membros → + Novo</b>.</p>
        <p>4. <b>Escala:</b> gere, confira e publique.</p>` },
    INSTALAR,
    { ico: "🆕", t: "Pedidos de entrada",
      c: `<p>Quem cria a conta pelo app não entra direto: vê a tela <b>O que é ser Acolhida?</b> e fica aguardando em <b>Pedidos de entrada</b> (aparece uma bolinha no ☰).</p>
        <p><b>✓ Aceitar</b> — a pessoa passa a usar o app normalmente.<br><b>✕ Recusar</b> — a conta é apagada (com o mesmo número ela pode tentar de novo).<br><b>🔒 Bloquear</b> — ela vê só "Seu acesso ao app não está liberado" e não consegue criar outra conta com o número. Dá para desbloquear depois.</p>
        <p>Quem você já tinha cadastrado em <b>Membros</b> entra direto, sem precisar de aprovação. O texto da tela de espera muda em <b>Configurações</b>.</p>` },
    { ico: "👥", t: "Membros, casais e famílias",
      c: `<p>Toque num membro para abrir a ficha: editar dados e foto, ligar o casal, ver as presenças, marcar como inativo ou apagar.</p>
        <p>Quem você cadastrou sem app pode criar a conta depois com o <b>mesmo telefone</b> — fica tudo ligado.</p>
        <p><b>Esqueceu a senha?</b> Na ficha do membro, toque em <b>🔑 Redefinir senha</b> e passe a senha nova para ele.</p>
        <p>Use os filtros (Sem app, Sem foto, Sem disponibilidade...) para saber quem falta completar.</p>` },
    { ico: "⛪", t: "Igrejas e horários",
      c: `<p>Cada horário pode ser <b>toda semana</b> ou <b>em semanas do mês</b> (ex.: 1ª sexta). Defina início e, se quiser, término.</p>
        <p><b>Exceções:</b> para um dia sem missa (ou com horário diferente) sem mudar o horário fixo.</p>
        <p>Igreja em reforma? Deixe <b>inativa</b>: ela some da escala, sem perder nada.</p>
        <p>A <b>cor</b> e a <b>foto</b> aparecem na aba Igrejas, na escala e no PDF.</p>` },
    { ico: "🗓️", t: "Gerar e publicar a escala",
      c: `<p>Em <b>Escala</b>, escolha o mês e toque em <b>Gerar</b>. A escala nasce como <b>rascunho</b> — só a coordenação vê.</p>
        <p>Toque num nome para trocar a pessoa, ou em <b>+ Escolher</b> para preencher vaga. O <b>🔒</b> trava a pessoa: ela continua no lugar se você <b>gerar de novo</b>. Quem você escolhe à mão já entra travado.</p>
        <p>Tudo certo? <b>Publicar</b> — aí todos veem. Dá para despublicar depois.</p>
        <p>O gerador faz rodízio: prioriza quem serviu há mais tempo, respeita onde cada um pode, evita repetir igreja e quem faltou muito. Veja os detalhes em <b>Configurações → Regras do gerador</b>.</p>` },
    { ico: "📤", t: "Mandar a escala no grupo",
      c: `<p>No editor da escala: <b>📄 PDF ou imagem</b> para baixar ou compartilhar, ou <b>📋 Copiar como texto</b> para colar direto no WhatsApp (já sai formatado em negrito).</p>` },
    { ico: "🎉", t: "Eventos e festividades",
      c: `<p><b>Evento:</b> uma celebração extra (ex.: Missa de Natal) — você escolhe as pessoas à mão.</p>
        <p><b>Festividade:</b> um período (ex.: 10 a 19/12). A escala da festa é gerada inteira, mesmo passando de um mês para outro. As missas fixas desses dias somem automaticamente, a não ser nas igrejas que você mantiver. Dá para ajustar cada dia.</p>
        <p>Os membros respondem no app em quais dias da festa <b>não</b> podem.</p>` },
    { ico: "🔁", t: "Trocas e quem não pode ir",
      c: `<p>As trocas são feitas pelos próprios membros e a escala se atualiza sozinha.</p>
        <p>No <b>Painel</b>, o aviso <b>Não podem ir e ainda sem troca</b> mostra quem marcou que não pode e ainda não resolveu. Toque em 🔁 para trocar a pessoa você mesmo, ou em 💬 para falar com ela.</p>` },
    { ico: "✅", t: "Presenças e assiduidade",
      c: `<p>Depois da missa, cada membro confirma se foi. Você também pode marcar ✓/✕ no editor da escala ou na <b>Assiduidade</b>.</p>
        <p>Missa terminou mais cedo? No card de hoje, toque em <b>🔓 Liberar presença agora</b>.</p>
        <p>Na <b>Assiduidade</b>: <b>Atenção</b> = 3 ou 4 faltas seguidas, <b>Urgente</b> = 5 ou mais. Vale uma conversa com carinho. 💙</p>` },
    { ico: "🎂", t: "Aniversariantes",
      c: `<p>Em <b>Aniversariantes</b> estão os do mês (membros e filhos). Toque em <b>Enviar</b>: sai uma imagem com a foto da pessoa e a mensagem vai como texto, que você pode mudar. <b>Salvar como padrão</b> guarda a mensagem para os próximos.</p>` },
    { ico: "🧹", t: "Limpeza automática",
      c: `<p>Para o app continuar leve, ao gerar um mês o sistema apaga as escalas de mais de um mês antes (ex.: gerar fevereiro apaga dezembro). As <b>presenças ficam guardadas</b> na assiduidade.</p>
        <p>O <b>Histórico</b> guarda o que a coordenação fez nos últimos 7 dias.</p>` },
    { ico: "🔀", t: "Ir do perfil para o painel (e voltar)",
      c: `<p>Se você também é membro, dá para alternar sem sair da conta nem digitar a senha de novo:</p>
        <p>• No app do membro: botão <b>🔐 Painel do coordenador</b> na tela de boas-vindas, ou em <b>Perfil → Painel do coordenador</b>.<br>
        • No painel: menu ☰ → <b>📱 Ir para o meu perfil</b>, que abre o app já por dentro.</p>
        <p>As contas continuam separadas (membro entra com telefone, coordenador com e-mail). O atalho só aparece no celular onde alguém já entrou como coordenador. O <b>Sair</b> do painel tira só a sessão da coordenação; o perfil de membro continua aberto.</p>` },
    { ico: "🛡️", t: "Coordenadores e segurança",
      c: `<p>Para adicionar ou tirar um coordenador, use o arquivo <b>banco/COORDENADORES_adicionar_ou_remover.sql</b> no Supabase (instruções dentro dele).</p>
        <p>Troque sua senha em <b>Configurações → Minha conta</b>. Nunca compartilhe a chave <b>service_role</b> do Supabase.</p>` },
  ];

  function html(lista) {
    return `<div class="guia">${lista.map((x, i) => `<details class="guia-item" ${i === 0 ? "" : ""}>
      <summary><span class="ico">${x.ico}</span><b>${x.t}</b><span class="seta">›</span></summary>
      <div class="guia-texto">${x.c}</div></details>`).join("")}</div>`;
  }
  return { MEMBRO, COORD, html };
})();
