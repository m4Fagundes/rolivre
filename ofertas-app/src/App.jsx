// Ofertas: anuncios do Rolimon's e do RoUtility que pedem itens seus.
// Reescrita em React (05/12/2026) porque a lista antiga nao resolvia o uso:
// misturava oferta ruim com boa, nao dizia que item era cada miniatura, e
// "Abrir troca" abria a troca vazia. Agora: feed das ofertas em que voce
// ganha (AnimatedList, React Bits Pro), detalhe com nome e valor de cada
// item, e "Montar troca" abre a troca da Roblox ja com os itens marcados
// (o preencher-troca.js faz isso na pagina da troca; enviar continua com voce).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AnimatedList from "@/components/reactbits/animated-list";
import SpeedingText from "@/components/reactbits/speeding-text";
import { call, ler, gravar, num, pct, haQuanto } from "./extensao.js";

const VELHO = 3 * 60_000; // lista mais velha que isso: busca ao abrir
const ALTURA_LINHA = 92; // altura de cada oferta no feed (card + espaco)
const POR_PAGINA = 20; // 100+ ofertas de uma vez e lista que ninguem le

const valorDe = (base, id) => {
  const it = base[id];
  return it ? (it[3] > 0 ? it[3] : it[2]) : null;
};

export default function App() {
  const [estado, setEstado] = useState("carregando"); // carregando | pronto | desligado | erro
  const [erro, setErro] = useState("");
  const [dados, setDados] = useState(null); // { anuncios, em, cfg }
  const [base, setBase] = useState({}); // id -> [nome, sigla, rap, value]
  const [fotos, setFotos] = useState({});
  const [mostrar, setMostrar] = useState("ganho"); // ganho | todas
  const [parcial, setParcial] = useState(false);
  const [selId, setSelId] = useState(null);
  const [limite, setLimite] = useState(POR_PAGINA);
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [, setRelogio] = useState(0);

  const feedRef = useRef(null);
  const vistos = useRef(null); // ids ja no feed: o que chegar depois entra animado

  // --- dados ------------------------------------------------------------------
  const carregar = useCallback(async () => {
    const d = await call("pedemMeus");
    setDados(d);
    setEstado("pronto");
    return d;
  }, []);

  const buscar = useCallback(async () => {
    setBuscando(true);
    try {
      const n = await call("buscarAnuncios");
      if (n === null) return setEstado("desligado");
      await carregar();
      setAviso(n ? `${n} ${n === 1 ? "oferta nova" : "ofertas novas"}` : "Nada novo por enquanto");
    } catch (e) {
      setErro(e.message);
      setEstado("erro");
    } finally {
      setBuscando(false);
    }
  }, [carregar]);

  useEffect(() => {
    (async () => {
      const o = await ler({ ofertasFiltro: { perco: false, parcial: false }, features: {} });
      setMostrar(o.ofertasFiltro.perco ? "todas" : "ganho");
      setParcial(!!o.ofertasFiltro.parcial);
      const b = await call("values").catch(() => ({}));
      setBase(b.items || {});
      if (o.features.pedemMeus === false) return setEstado("desligado");
      const d = await carregar();
      if (Date.now() - (d.em || 0) > VELHO) buscar();
    })().catch((e) => {
      setErro(e.message);
      setEstado("erro");
    });
    // O alarme de 2 min do background atualiza a lista com a pagina aberta.
    const mudou = (c) => c.pedemMeus && carregar().catch(() => {});
    chrome.storage.onChanged.addListener(mudou);
    const t = setInterval(() => setRelogio((x) => x + 1), 30_000);
    return () => (chrome.storage.onChanged.removeListener(mudou), clearInterval(t));
  }, [carregar, buscar]);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(""), 3000);
    return () => clearTimeout(t);
  }, [aviso]);

  // --- o que aparece ----------------------------------------------------------
  const visiveis = useMemo(
    () =>
      (dados?.anuncios || [])
        .filter((a) => (parcial || a.tenhoTudo) && (mostrar === "todas" || a.pct > 0))
        .sort((a, b) => b.t - a.t),
    [dados, mostrar, parcial]
  );
  const porId = useMemo(() => new Map(visiveis.map((a) => [a.id, a])), [visiveis]);
  const noFeed = visiveis.slice(0, limite);
  const sel = porId.get(selId) || visiveis[0] || null;

  // Miniaturas que faltam (uma chamada por lote).
  useEffect(() => {
    const ids = [...new Set(visiveis.flatMap((a) => [...a.oferta, ...a.pedido]))].filter((id) => !(id in fotos));
    if (!ids.length) return;
    (async () => {
      const novas = {};
      for (let i = 0; i < ids.length; i += 100) Object.assign(novas, await call("thumbs", { ids: ids.slice(i, i + 100) }).catch(() => ({})));
      ids.forEach((id) => (novas[id] ??= ""));
      setFotos((f) => ({ ...f, ...novas }));
    })();
  }, [visiveis]); // eslint-disable-line react-hooks/exhaustive-deps

  // Oferta nova com a pagina aberta: entra no topo do feed, animada.
  const chaveFeed = `${mostrar}|${parcial}|${limite}`;
  useEffect(() => {
    if (!dados) return; // antes de carregar, a lista vazia faria tudo parecer novo
    if (vistos.current === null || vistos.current.chave !== chaveFeed) {
      vistos.current = { chave: chaveFeed, ids: new Set(visiveis.map((a) => a.id)) };
      return;
    }
    const novas = visiveis.filter((a) => !vistos.current.ids.has(a.id)).reverse();
    novas.forEach((a) => (vistos.current.ids.add(a.id), feedRef.current?.push({ id: a.id })));
  }, [dados, visiveis, chaveFeed]);

  const trocarFiltro = (m, p) => {
    setMostrar(m);
    setParcial(p);
    setSelId(null);
    setLimite(POR_PAGINA);
    gravar({ ofertasFiltro: { perco: m === "todas", parcial: p } });
  };

  // --- telas ------------------------------------------------------------------
  const topo = (
    <header className="topo">
      <div>
        <h1>Ofertas</h1>
        <p className="sub">Quem quer seus itens agora, no Rolimon's e no RoUtility.</p>
      </div>
      <button type="button" className="atualizar" aria-busy={buscando} onClick={buscar} aria-label="Buscar ofertas de novo">
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
          <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {buscando ? "buscando" : dados?.em ? haQuanto(dados.em) : "…"}
      </button>
    </header>
  );

  if (estado === "carregando")
    return (
      <main className="pagina">
        {topo}
        <div className="esqueleto" aria-label="Carregando">
          <div className="bloco" /><div className="bloco" /><div className="bloco" />
        </div>
      </main>
    );

  if (estado === "desligado")
    return (
      <main className="pagina">
        {topo}
        <Vazio titulo="A busca de ofertas está desligada" texto="Ligue pra ver quem está pedindo seus itens." botao="Ligar busca" acao={async () => {
          const { features } = await ler({ features: {} });
          await gravar({ features: { ...features, pedemMeus: true } });
          buscar();
        }} />
      </main>
    );

  if (estado === "erro") {
    const semLogin = /401|authenticated|Authorization/i.test(erro);
    return (
      <main className="pagina">
        {topo}
        {semLogin ? (
          <Vazio titulo="Entre na Roblox neste navegador" texto="A lista precisa saber quais itens são seus. Abra roblox.com, entre na sua conta e volte aqui." botao="Tentar de novo" acao={buscar} />
        ) : (
          <Vazio titulo="Não deu pra buscar agora" texto={`O Rolimon's, o RoUtility ou a Roblox não responderam (${erro}).`} botao="Tentar de novo" acao={buscar} />
        )}
      </main>
    );
  }

  const ganhos = (dados?.anuncios || []).filter((a) => (parcial || a.tenhoTudo) && a.pct > 0).length;
  const temRU = visiveis.some((a) => a.fonte === "ru");

  return (
    <main className="pagina larga">
      {topo}
      <div className="painel">
        <section className="lista" aria-label="Ofertas">
          <div className="filtro" role="group" aria-label="Quais ofertas mostrar">
            <button type="button" aria-pressed={mostrar === "ganho"} onClick={() => trocarFiltro("ganho", parcial)}>
              Em que eu ganho <span className="cont">{ganhos}</span>
            </button>
            <button type="button" aria-pressed={mostrar === "todas"} onClick={() => trocarFiltro("todas", parcial)}>
              Todas
            </button>
          </div>

          {visiveis.length ? (
            <div className="feed-rolagem">
              <AnimatedList
                key={chaveFeed}
                ref={feedRef}
                items={noFeed.map((a) => ({ id: a.id }))}
                initialCount={noFeed.length}
                maxItems={noFeed.length + 20}
                interval={0}
                height={noFeed.length * ALTURA_LINHA + 24}
                gap={8}
                radius={16}
                padding={12}
                fade={0}
                dim={0}
                liveTime={false}
                swipeToDismiss={false}
                theme="dark"
                cardColor="#1b1e3b"
                accentColor="#5b8cff"
                renderItem={(item) => {
                  const a = porId.get(item.id);
                  return a ? <Linha a={a} fotos={fotos} base={base} ativa={sel?.id === a.id} /> : null;
                }}
                onItemClick={(item) => setSelId(item.id)}
              />
              {visiveis.length > limite && (
                <button type="button" className="mais" onClick={() => setLimite((l) => l + POR_PAGINA)}>
                  Mostrar mais {Math.min(POR_PAGINA, visiveis.length - limite)}
                </button>
              )}
            </div>
          ) : (
            <Vazio
              titulo={mostrar === "ganho" ? "Nenhuma oferta em que você ganha agora" : "Ninguém pedindo seus itens agora"}
              texto={`Ofertas novas entram sozinhas a cada 2 minutos${dados?.cfg?.avisar ? `, e você recebe um aviso quando alguém oferecer ${dados.cfg.avisarPct}% ou mais` : ""}.`}
              botao={mostrar === "ganho" && (dados?.anuncios || []).length ? "Ver todas" : "Buscar de novo"}
              acao={mostrar === "ganho" && (dados?.anuncios || []).length ? () => trocarFiltro("todas", parcial) : buscar}
            />
          )}
          {temRU && (
            <p className="credito">
              <a href="https://routility.io" target="_blank" rel="noopener">Data from RoUtility</a>
            </p>
          )}
        </section>

        <section className="detalhe" aria-live="polite">
          {sel ? <Detalhe key={sel.id} a={sel} fotos={fotos} base={base} /> : <div className="detalhe-vazio">Escolha uma oferta na lista.</div>}
        </section>
      </div>

      <details className="ajustes">
        <summary>Ajustes</summary>
        <Ajustes parcial={parcial} setParcial={(p) => trocarFiltro(mostrar, p)} cfg={dados?.cfg} />
      </details>

      {aviso && <div className="aviso" role="status">{aviso}</div>}
    </main>
  );
}

// --- uma linha do feed --------------------------------------------------------
function Linha({ a, fotos, base, ativa }) {
  const nomes = (ids) => ids.map((id) => base[id]?.[0]?.trim() || `Item ${id}`).join(", ");
  return (
    <div className={`linha ${a.pct > 0 ? "pos" : a.pct < 0 ? "neg" : ""}${ativa ? " ativa" : ""}`}>
      <span className="ganho-mini">{pct(a.pct)}</span>
      <span className="mini" title={`Você dá ${nomes(a.pedido)} · recebe ${nomes(a.oferta)}`}>
        {a.pedido.slice(0, 3).map((id) => <Tile key={`d${id}`} id={id} fotos={fotos} base={base} p />)}
        <Seta />
        {a.oferta.slice(0, 3).map((id) => <Tile key={`r${id}`} id={id} fotos={fotos} base={base} p />)}
        {a.robux ? <span className="tile p robux">+R$</span> : null}
      </span>
      <span className="quando">
        <Fonte a={a} />
        {haQuanto(a.t)}
      </span>
    </div>
  );
}

// --- detalhe da oferta escolhida ------------------------------------------------
function Detalhe({ a, fotos, base }) {
  const total = a.dou + a.recebo || 1;
  const saldo = a.recebo - a.dou;
  const cor = a.pct > 0 ? "var(--ganho)" : a.pct < 0 ? "var(--perda)" : "var(--texto)";
  const [montando, setMontando] = useState(false);

  // "Montar troca": guarda o que marcar e abre a troca na Roblox. O
  // preencher-troca.js (content script) marca os itens la; enviar e com voce.
  const montar = async () => {
    setMontando(true);
    await gravar({ trocaPendente: { uid: a.uid, meus: a.pedido, deles: a.oferta, robux: a.robux || 0, t: Date.now() } });
    window.open(`https://www.roblox.com/users/${a.uid}/trade`, "_blank", "noopener");
    setTimeout(() => setMontando(false), 1200);
  };

  return (
    <article className="cartao" style={{ "--cor": cor }}>
      <div className="numero">
        <SpeedingText
          value={Math.abs(a.pct)}
          from={0}
          decimals={Math.abs(a.pct) % 1 ? 1 : 0}
          locale="pt-BR"
          prefix={a.pct > 0 ? "+" : a.pct < 0 ? "−" : ""}
          suffix="%"
          duration={900}
          fontSize={72}
          fontWeight={800}
          italic={false}
          textColor={cor}
          backgroundColor="transparent"
          align="left"
          height={84}
          width="100%"
        />
      </div>
      <p className="frase">{saldo > 0 ? `Você ganha ${num(saldo)} de Value` : saldo < 0 ? `Você perde ${num(-saldo)} de Value` : "Mesmo Value dos dois lados"}</p>

      <div className="troca">
        <Lado titulo="Você dá" ids={a.pedido} valor={a.dou} fotos={fotos} base={base} />
        <Seta grande />
        <Lado titulo="Você recebe" ids={a.oferta} robux={a.robux} valor={a.recebo} fotos={fotos} base={base} />
      </div>

      <div className="balanca" aria-hidden="true">
        <span className="da" style={{ width: `${(a.dou / total) * 100}%` }} />
        <span className="recebe" style={{ width: `${(a.recebo / total) * 100}%` }} />
      </div>

      <div className="acao">
        <button type="button" className="montar" onClick={montar} disabled={montando}>
          {montando ? "Abrindo a troca…" : "Montar troca"}
        </button>
        <p className="dica">Abre a troca na Roblox com esses itens já marcados. Você confere e envia.</p>
      </div>

      <footer className="quem">
        <Fonte a={a} />
        <a href={a.fonte === "ru" ? `https://www.roblox.com/users/${a.uid}/profile` : `https://www.rolimons.com/player/${a.uid}`} target="_blank" rel="noopener">
          {a.nome}
        </a>
        <span>anunciou {haQuanto(a.t)}</span>
      </footer>
    </article>
  );
}

function Lado({ titulo, ids, robux, valor, fotos, base }) {
  return (
    <div className="lado">
      <span className="lado-tit">{titulo}</span>
      <ul className="itens">
        {ids.map((id, k) => (
          <li key={`${id}-${k}`} className="item" style={{ "--k": k }}>
            <Tile id={id} fotos={fotos} base={base} />
            <span className="item-nome" title={base[id]?.[0]?.trim()}>{base[id]?.[0]?.trim() || `Item ${id}`}</span>
            <span className="item-valor">{valorDe(base, id) != null ? num(valorDe(base, id)) : "—"}</span>
          </li>
        ))}
        {robux ? (
          <li className="item" style={{ "--k": ids.length }}>
            <span className="tile robux">R$</span>
            <span className="item-nome">Robux</span>
            <span className="item-valor">+{num(robux)}</span>
          </li>
        ) : null}
      </ul>
      <span className="lado-total">{num(valor)}</span>
    </div>
  );
}

// --- pecas ---------------------------------------------------------------------
function Tile({ id, fotos, base, p }) {
  const nome = base[id]?.[0]?.trim() || `Item ${id}`;
  return (
    <span className={`tile${p ? " p" : ""}`} title={nome}>
      {fotos[id] ? <img src={fotos[id]} alt="" /> : null}
    </span>
  );
}

const Seta = ({ grande }) => (
  <svg className={`seta${grande ? " grande" : ""}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// RoUtility exige o credito "Data from RoUtility" com link onde o dado aparece.
const Fonte = ({ a }) =>
  a.fonte === "ru" ? (
    <a className="fonte ru" href="https://routility.io" target="_blank" rel="noopener" title="Data from RoUtility" onClick={(e) => e.stopPropagation()}>
      RoUtility
    </a>
  ) : (
    <span className="fonte">Rolimon's</span>
  );

function Vazio({ titulo, texto, botao, acao }) {
  return (
    <div className="vazio">
      <h2>{titulo}</h2>
      <p>{texto}</p>
      {botao && <button type="button" onClick={acao}>{botao}</button>}
    </div>
  );
}

function Ajustes({ parcial, setParcial, cfg }) {
  const [avisar, setAvisar] = useState(cfg?.avisar ?? true);
  const [pctMin, setPctMin] = useState(cfg?.avisarPct ?? 10);
  const salvar = (av, p) => gravar({ pedem: { avisar: av, avisarPct: Math.max(0, parseInt(p, 10) || 0) } });
  return (
    <div className="ajustes-corpo">
      <label className="opcao">
        <input type="checkbox" checked={parcial} onChange={(e) => setParcial(e.target.checked)} />
        Mostrar anúncios que pedem itens que eu não tenho
      </label>
      <label className="opcao">
        <input type="checkbox" checked={avisar} onChange={(e) => (setAvisar(e.target.checked), salvar(e.target.checked, pctMin))} />
        Me avisar quando alguém oferecer
        <input type="number" min="0" max="200" value={pctMin} aria-label="Ganho mínimo em %" onChange={(e) => (setPctMin(e.target.value), salvar(avisar, e.target.value))} />
        % ou mais
      </label>
    </div>
  );
}
