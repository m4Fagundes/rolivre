# Página Ofertas (React)

A página `src/ofertas/ofertas.html` da extensão é gerada daqui.

```sh
cd ofertas-app
npm install
npm run build   # escreve em ../src/ofertas/ (apaga o que estava lá)
```

Depois do build, recarregue a extensão em `edge://extensions`.

## React Bits Pro

Os componentes `animated-list` e `speeding-text` vêm do React Bits Pro (pago),
instalados com o CLI do shadcn:

```sh
set -a && . ./.env.local && set +a
npx shadcn@latest add @reactbits-starter/<nome>-css
```

- A chave fica em `.env.local` (`REACTBITS_LICENSE_KEY=...`), fora do git.
- O código deles (`src/components/reactbits/`) e o build (`../src/ofertas/assets/`)
  também ficam fora do git: o repositório é público e a licença não permite
  publicar esse código. Quem clonar precisa da própria chave pra gerar a página.

### Ajuste local no `animated-list`

`src/components/reactbits/animated-list.tsx`: o `IntersectionObserver` usa
`threshold: 0` (o original é `0.2`). Com 100+ ofertas a lista fica tão alta
que nunca chega a 20% na tela e os cards não aparecem. Se reinstalar o
componente, refaça esse ajuste.
