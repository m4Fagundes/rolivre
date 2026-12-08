// --- Troca ja montada (vinda da pagina Ofertas) ----------------------------------
// "Montar troca" na pagina Ofertas guarda { uid, meus, deles, robux, t } em
// trocaPendente e abre /users/:uid/trade. Aqui, quando os dois inventarios
// carregam, clico nos cards desses itens (o mesmo clique que voce faria) e
// aviso o que nao achei. Enviar continua com voce: nada sai sozinho.
// Card ja marcado (aria-pressed) ou em hold (is-unavailable) fica de fora;
// item repetido marca a proxima copia livre.
const PENDENTE_VALE = 10 * 60_000; // pedido mais velho que isso e ignorado
const ESPERA_INVENTARIO = 12_000; // inventario dele vazio/privado: segue sem ele
let preenchendo = false, viuPainelEm = 0;

function marcarItens(painel, ids, clicados) {
  const faltou = [];
  for (const id of ids) {
    const card = [...painel.querySelectorAll(".trade-inventory-card")].find(
      (c) =>
        !clicados.has(c) &&
        c.getAttribute("aria-pressed") !== "true" &&
        !c.classList.contains("is-unavailable") &&
        c.querySelector(`a[href*="/catalog/${id}/"], a[href*="/bundles/${id}/"]`)
    );
    if (!card) {
      faltou.push(id);
      continue;
    }
    clicados.add(card);
    card.click();
  }
  return faltou;
}

function avisoTroca(texto) {
  document.querySelector(".rl-aviso-troca")?.remove();
  const n = RL.el("div", { class: "rl-aviso-troca", role: "status" }, texto, RL.el("button", { type: "button", "aria-label": "Fechar", onclick: () => n.remove() }, "×"));
  document.body.append(n);
  setTimeout(() => n.remove(), 12_000);
}

RL.register({
  id: "preencherTroca",
  test: () => /^\/users\/\d+\/trade/.test(RL.path()),
  async mount() {
    if (preenchendo) return;
    const { trocaPendente: p } = await chrome.storage.local.get({ trocaPendente: null });
    const uid = RL.path().match(/^\/users\/(\d+)\/trade/)[1];
    if (!p || String(p.uid) !== uid) return;
    if (Date.now() - p.t > PENDENTE_VALE) return chrome.storage.local.remove("trocaPendente");

    const paineis = document.querySelectorAll(".trade-inventory-panel");
    const comCards = [...paineis].filter((x) => x.querySelector(".trade-inventory-card")).length;
    if (!paineis.length || !comCards) return; // ainda carregando: o proximo mount tenta de novo
    viuPainelEm ||= Date.now();
    if (comCards < 2 && Date.now() - viuPainelEm < ESPERA_INVENTARIO) return;

    preenchendo = true;
    await chrome.storage.local.remove("trocaPendente");
    const clicados = new Set();
    const faltou = [...marcarItens(paineis[0], p.meus || [], clicados), ...(paineis[1] ? marcarItens(paineis[1], p.deles || [], clicados) : p.deles || [])];

    const b = await RL.rolimons().catch(() => ({ items: {} }));
    const nome = (id) => (b.items?.[id]?.[0] || `item ${id}`).trim();
    const partes = [];
    partes.push(faltou.length ? `Não achei: ${faltou.map(nome).join(", ")} (pode estar em outra página do inventário ou em hold).` : "Itens da oferta marcados.");
    if (p.robux) partes.push(`O anúncio inclui +${RL.num(p.robux)} Robux: coloque no campo de Robux do pedido.`);
    partes.push("Confira e clique em Make Offer.");
    avisoTroca(partes.join(" "));
  },
});
