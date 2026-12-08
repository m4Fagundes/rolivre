// --- Telas de troca sem rolar ----------------------------------------------------
// Na /trades o detalhe empilhava "voce da", "voce recebe" e o veredito: numa
// tela de notebook precisava rolar (ele pediu tudo numa tela, 05/12/2026). A
// tela de montar/enviar troca (/users/:id/trade) ganhou o mesmo tratamento.
// So liga a classe no <html>; o visual mora no ui.css (menu lateral vira
// trilho, largura toda, cada tela em colunas). Classe no <html> e nao nos
// elementos: o React da Roblox reescreve o className dos dele e a marcacao
// sumia. Quem poe o veredito no lugar e o troca.js.
RL.register({
  id: "trocaCompacta",
  // Sempre roda e liga/desliga pela rota: a classe mexe no menu lateral, e
  // nao pode sobrar se a navegacao sair das telas de troca sem recarregar.
  test: () => true,
  mount() {
    const em = /^\/(trades|users\/\d+\/trade)/.test(RL.path());
    const r = document.documentElement;
    if (r.classList.contains("rl-troca-compacta") !== em) r.classList.toggle("rl-troca-compacta", em);
  },
});
