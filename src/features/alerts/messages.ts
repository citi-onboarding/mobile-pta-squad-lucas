const days = (n: number) => (n === 1 ? "1 dia" : `${n} dias`);

export const messages = {
  title: "Avisos",
  refresh: "Atualizar avisos",
  loading: "Carregando avisos…",
  retry: "Tentar novamente",
  summary: (n: number) =>
    n === 1 ? "1 contrato pede ação" : `${n} contratos pedem ação`,
  group: {
    NOTICE_OVERDUE: "Prazo de aviso vencido",
    NOTIFY_BY: "Avisar até a data limite",
  },
  contract: (number: string) => `Contrato ${number}`,
  deadline: (date: string) => `Data limite ${date}`,
  // RN-11: the status of a contract still in time reads "Avisar até [data]".
  notifyBy: (date: string) => `Avisar até ${date}`,
  relative: (daysUntil: number) =>
    daysUntil < 0
      ? `Venceu há ${days(-daysUntil)}`
      : daysUntil === 0
        ? "Vence hoje"
        : `Faltam ${days(daysUntil)}`,
  empty: "Nenhum contrato pede aviso agora.",
  openDetail: "Abre os detalhes do contrato",
  detail: {
    deadline: "Data limite do aviso",
    endDate: "Fim da vigência",
    notice: "Prazo de aviso",
    noticeDays: (n: number) => days(n),
    autoRenew: "Renovação automática",
    amendment: "Tem aditivo",
  },
  ordersTitle: "Pedidos no financeiro",
  ordersUnavailable:
    "Ainda indisponível: o portal não informa há quanto tempo cada pedido está no financeiro.",
  // PRD text, with the date and the time always (dd/MM/yyyy às HH:mm).
  offline: (fetchedAt: string) =>
    `Não foi possível atualizar agora. Mostrando dados de ${fetchedAt}`,
  // After a failed refresh: the reason, then when the data on screen is from.
  refreshFailed: (reason: string, fetchedAt: string) =>
    `${reason} Mostrando dados de ${fetchedAt}`,
  // Same wording as the other screens (S1-05); R2 forbids importing them.
  network:
    "Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.",
  server:
    "O servidor não conseguiu responder corretamente. Tente novamente em instantes.",
} as const;
