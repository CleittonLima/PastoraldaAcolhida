/* =====================================================================
   CONFIGURAÇÃO — é só aqui que ficam os dados do Supabase.
   A "publishable key" é pública (pode ir no site). A segurança
   de verdade está nas regras (RLS) que o script da Etapa 1 criou.
   ===================================================================== */
window.ACOLHIDA = {
  SUPABASE_URL: "https://vcfymtchuqrmlnhxaoiq.supabase.co",
  SUPABASE_KEY: "sb_publishable_JNzxbR2tLBb1EDFQr2xSsQ_Y1PoXdeS",

  DOMINIO_LOGIN: "acolhida.app",   // o telefone vira 5587999999999@acolhida.app
  DDD_PADRAO: "87",

  // Pastorais que aparecem como opção no perfil
  PASTORAIS: ["EJC", "ECC", "JMV", "Pastoral da Família", "PASCOM"],
  PASTORAIS_COM_ANO: ["EJC", "ECC"]
};
