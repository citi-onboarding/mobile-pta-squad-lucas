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
  filterAll: "Todos",
  filterHigh: "Alto",
  filterMedium: "Médio",
  emptyBand: {
    HIGH: "Nenhum cliente em risco alto.",
    MEDIUM: "Nenhum cliente em risco médio.",
  },
  openDetail: "Abre os detalhes do cliente",
  detail: {
    code: (code: string) => `Código ${code}`,
    seller: "Vendedor",
    lastPurchase: "Última compra",
    noPurchase: "Nenhuma",
    revenue12m: "Faturamento em 12 meses",
    calculated: "Risco calculado em",
    contact: "Último contato",
    contactBy: (date: string, name: string) => `${date}, por ${name}`,
    noContact: "Nenhum registrado",
  },
  // PRD text, with the date and the time always (dd/MM/yyyy às HH:mm).
  offline: (fetchedAt: string) =>
    `Não foi possível atualizar agora. Mostrando dados de ${fetchedAt}`,
  // After a failed refresh: the reason, then when the data on screen is from.
  refreshFailed: (reason: string, fetchedAt: string) =>
    `${reason} Mostrando dados de ${fetchedAt}`,
  // Same wording as the sign-in failures (S1-05); R2 forbids importing them.
  network:
    "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
  server:
    "O servidor não conseguiu responder corretamente. Tente novamente em instantes.",
} as const;
