export const messages = {
  title: "Clientes em risco",
  loading: "Carregando clientes em risco…",
  empty: "Nenhum cliente em risco alto ou médio.",
  notCalculated: "O risco de churn ainda não foi calculado.",
  retry: "Tentar novamente",
  refresh: "Atualizar lista",
  noSeller: "Sem vendedor",
  band: { HIGH: "Risco alto", MEDIUM: "Risco médio" },
  calculatedOn: (date: string) => `Calculado em ${date}`,
  lastPurchase: (date: string) => `Última compra em ${date}`,
  offline: (time: string) => `Sem conexão. Mostrando dados de ${time}`,
  // Same wording as the sign-in failures (S1-05); R2 forbids importing them.
  network:
    "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
  server:
    "O servidor não conseguiu responder corretamente. Tente novamente em instantes.",
} as const;
