// Ponte com o background da extensao (quem faz as chamadas de rede).
export const call = (k, p = {}) =>
  chrome.runtime.sendMessage({ k, ...p }).then((r) => {
    if (!r?.ok) throw new Error((r?.error || "sem resposta").replace(/^Error: /, ""));
    return r.data;
  });

export const ler = (padrao) => chrome.storage.local.get(padrao);
export const gravar = (o) => chrome.storage.local.set(o);

export const num = (n) => new Intl.NumberFormat("pt-BR").format(n);
export const pct = (p) =>
  (p > 0 ? "+" : p < 0 ? "−" : "") + new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(Math.abs(p)) + "%";
export function haQuanto(t) {
  const min = Math.round((Date.now() - t) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  return `há ${Math.round(min / 60)} h`;
}
