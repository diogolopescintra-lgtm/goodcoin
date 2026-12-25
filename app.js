// GoodCoin — interface. Os dados moram em db.js (IndexedDB do iPhone).
import {
  dados, abrir, gravarMeta, limiteNoCiclo, criarCategoria, editarCategoria, apagarCategoria,
  adicionarLancamentos, atualizarLancamentos, apagarLancamentos, operar, montarBackup, validarBackup, importar,
} from './db.js';

const VERSAO_APP = 'v1.5';

const PALETA = [
  ['Menta', '#5fd3a6'], ['Água', '#45d0d6'], ['Céu', '#5ab0ff'], ['Lavanda', '#9b8cff'], ['Lilás', '#cf8cf5'],
  ['Rosa', '#ff8fb8'], ['Pêssego', '#ffa477'], ['Mel', '#ffc85c'], ['Areia', '#d9b98c'], ['Névoa', '#a3abba'],
];
// Cores da v1.4 e anteriores, mostradas com o tom novo equivalente. O dado salvo não muda (sem migração);
// a cor nova só é gravada se você editar a categoria.
const COR_ANTIGA = {
  '#4fae84': '#5fd3a6', '#3aa5ad': '#45d0d6', '#5b8fd9': '#5ab0ff', '#7a7ee0': '#9b8cff', '#ab6cc0': '#cf8cf5',
  '#d86b95': '#ff8fb8', '#de7a52': '#ffa477', '#d6ab45': '#ffc85c', '#b89b6c': '#d9b98c', '#9a938a': '#a3abba',
};
const corDe = (c) => COR_ANTIGA[c?.cor] || c?.cor || '#a3abba';

const ICONES = [
  'shopping-cart', 'shopping-bag', 'utensils', 'coffee', 'pizza', 'beer', 'car', 'fuel', 'bus', 'bike', 'plane',
  'house', 'building', 'lamp', 'zap', 'droplet', 'wifi', 'smartphone', 'tv', 'heart-pulse', 'pill', 'stethoscope',
  'dumbbell', 'shirt', 'scissors', 'sparkles', 'gift', 'party-popper', 'gamepad-2', 'music', 'film', 'book-open',
  'graduation-cap', 'briefcase', 'laptop', 'dog', 'cat', 'baby', 'users', 'heart', 'shield', 'receipt', 'credit-card',
  'landmark', 'piggy-bank', 'wallet', 'wrench', 'package', 'ticket', 'tree-palm', 'church', 'cigarette', 'trophy', 'tag',
];

const tela = document.getElementById('tela');
const folha = document.getElementById('folha');
const lista = document.getElementById('lista');

// Utilidades
const reais = (c) => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR'); // sem centavos, para resumos
const brl = (c) => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtValor = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const centavos = (s) => Number(String(s).replace(/\D/g, '') || 0);
const ic = (n) => `<svg aria-hidden="true"><use href="icons/sprite.svg#i-${n}"/></svg>`;
const selo = (c) => `<span class="selo" style="background:${corDe(c)}">${ic(c.icone)}</span>`;
// Valor com os centavos menores, para os números grandes
const brlG = (c) => { const t = brl(c), i = t.lastIndexOf(','); return `${t.slice(0, i)}<small>${t.slice(i)}</small>`; };
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const cat = (id) => dados.categorias.find((c) => c.id === id);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const Mai = (s) => s[0].toUpperCase() + s.slice(1);

// Datas como texto local AAAA-MM-DD, sem UTC.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
const dataBr = (s) => s.split('-').reverse().join('/');
const diasEntre = (a, b) => Math.round((deIso(b) - deIso(a)) / 864e5);
const somaDias = (s, n) => { const d = deIso(s); return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };

// Ciclo: do dia de início (padrão 4) até o dia anterior do mês seguinte, nomeado pelo mês em que começa.
let diaInicio = 4;
function ciclo(a, m) { // aceita mês fora de 0–11 (o Date normaliza)
  const ini = new Date(a, m, diaInicio);
  a = ini.getFullYear(); m = ini.getMonth();
  const fim = new Date(a, m + 1, diaInicio - 1);
  return {
    ano: a, mes: m, inicio: iso(ini), fim: iso(fim), nome: Mai(MESES[m]) + ' ' + a,
    periodo: `${diaInicio} ${MES_CURTO[m]} – ${fim.getDate()} ${MES_CURTO[fim.getMonth()]}`,
  };
}
const cicloDe = (d) => ciclo(d.getFullYear(), d.getMonth() - (d.getDate() < diaInicio ? 1 : 0));
const noCiclo = (c) => (l) => l.data >= c.inicio && l.data <= c.fim;
console.assert(cicloDe(new Date(2026, 11, 3)).nome === 'Novembro 2026', 'dia 3 fica no ciclo anterior');
console.assert(cicloDe(new Date(2026, 11, 4)).nome === 'Dezembro 2026', 'dia 4 abre o ciclo novo');
console.assert(cicloDe(new Date(2027, 0, 2)).nome === 'Dezembro 2026', 'virada de ano');
console.assert(ciclo(2026, 12).nome === 'Janeiro 2027' && ciclo(2026, -1).nome === 'Dezembro 2025', 'navegação entre anos');

// Parcelas: o valor digitado é o total; a diferença de centavos vai para a última.
function somaData(dataIso, freq, k) {
  if (freq === 'semanal') return somaDias(dataIso, 7 * k);
  if (freq === 'quinzenal') return somaDias(dataIso, 15 * k);
  const d = deIso(dataIso);
  const alvo = new Date(d.getFullYear(), d.getMonth() + (freq === 'anual' ? 12 * k : k), 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  return iso(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(d.getDate(), ultimoDia))); // 31/jan → 28/fev
}
function gerarParcelas(total, n, freq, data) {
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => ({ data: somaData(data, freq, i), valor: i === n - 1 ? total - base * (n - 1) : base, pi: i + 1, pn: n }));
}
console.assert(gerarParcelas(10000, 3, 'mensal', '2026-12-04').map((p) => p.valor).join() === '3333,3333,3334', 'R$ 100 em 3x');
console.assert(somaData('2026-01-31', 'mensal', 1) === '2026-02-28', 'fim de mês');
console.assert(somaData('2028-02-29', 'anual', 1) === '2029-02-28', 'ano bissexto');
console.assert(somaData('2026-12-20', 'quinzenal', 1) === '2027-01-04', 'quinzenal vira o ano');

// Gastos fixos: um modelo por gasto; a cada ciclo o app cria o lançamento real dele.
// Chave do ciclo = 'AAAA-MM' do mês em que ele começa (não muda se o dia de início mudar).
const chaveDe = (c) => c.inicio.slice(0, 7);
const cicloDaChave = (k, d = 0) => ciclo(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1 + d);
const proxChave = (k) => chaveDe(cicloDaChave(k, 1));
const antChave = (k) => chaveDe(cicloDaChave(k, -1));
// Data do fixo dentro de um ciclo: dia >= início do ciclo cai no 1º mês; senão, no mês seguinte. 31 vira o último dia.
function dataNoCiclo(c, dia) {
  const [a, m] = dia >= diaInicio ? [c.ano, c.mes] : [c.ano, c.mes + 1];
  return iso(new Date(a, m, Math.min(dia, new Date(a, m + 1, 0).getDate())));
}
console.assert(dataNoCiclo(ciclo(2026, 11), 10) === '2026-12-10', 'fixo dia 10 em dezembro');
console.assert(dataNoCiclo(ciclo(2026, 11), 2) === '2027-01-02', 'fixo dia 2 cai em janeiro (ciclo de dezembro)');
console.assert(dataNoCiclo(ciclo(2027, 1), 31) === '2027-02-28', 'fixo dia 31 em fevereiro');
console.assert(proxChave('2026-12') === '2027-01' && antChave('2027-01') === '2026-12', 'chaves de ciclo');

const fixos = () => dados.meta.fixos || [];
const fixoDe = (id) => fixos().find((f) => f.id === id);
// Lançamentos que ainda faltam criar: do ciclo de início até o atual (ou até o 1º, se começar no futuro).
function ocorrenciasPendentes(lista = fixos()) {
  const atual = chaveDe(cicloDe(new Date()));
  const ja = new Set(dados.lancamentos.filter((l) => l.fixo).map((l) => `${l.fixo}|${l.fixoCiclo}`));
  const novos = [];
  for (const f of lista) {
    let fim = f.desde > atual ? f.desde : atual;
    if (f.ate && f.ate < fim) fim = f.ate;
    for (let k = f.desde, n = 0; k <= fim && n < 600; k = proxChave(k), n++) {
      if (f.pulados.includes(k) || ja.has(`${f.id}|${k}`)) continue;
      novos.push({ data: dataNoCiclo(cicloDaChave(k), f.dia), valor: f.valor, cat: f.cat, obs: f.obs, fixo: f.id, fixoCiclo: k });
    }
  }
  return novos;
}

const estado = { aba: 'mes', filtro: null, busca: '', ano: 0, mesSel: 0, cab: {}, ciclo: null };

// Contas de um ciclo
const gastoPorCat = (c) => {
  const g = {};
  for (const l of dados.lancamentos) if (l.data >= c.inicio && l.data <= c.fim) g[l.cat] = (g[l.cat] || 0) + l.valor;
  return g;
};
const estimadoDo = (c) => dados.categorias.reduce((s, x) => s + limiteNoCiclo(x, c.inicio), 0);
const nomeLanc = (l) => esc(l.obs || cat(l.cat).nome) + (l.grupo ? ` (${l.pi}/${l.pn})` : '');
const marcaTipo = (l) => (l.grupo ? `${ic('layers')} parcelado` : l.fixo ? `${ic('repeat')} fixo` : '');

function barra(gasto, limite, cor, grossa) {
  const p = limite ? Math.min(gasto / limite, 1) * 100 : (gasto ? 100 : 0);
  if (!grossa && gasto > limite) cor = 'var(--neg)'; // passou do limite: a barra inteira fica vermelha
  return `<div class="barra${grossa ? ' grossa' : ''}" role="progressbar" aria-valuenow="${limite ? Math.round(gasto / limite * 100) : 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%;background:${cor};background:linear-gradient(90deg, color-mix(in srgb, ${cor} 62%, transparent), ${cor})"></i>${grossa ? '' : '<b></b>'}</div>`;
}

// ---------------- Telas ----------------
function telaMes() {
  const c = estado.ciclo;
  titulo(c.nome, c.periodo, 'ciclo');
  if (!dados.categorias.length) {
    return `<div class="vazio-tela">
      <h2>Comece pelas categorias</h2>
      <p>Cada categoria é um pedaço do seu orçamento do mês, com um valor máximo. Os gastos que você lançar enchem a barra de cada uma.</p>
      <button class="btn primario" data-editar-cat="">${ic('plus')}Criar primeira categoria</button>
    </div>`;
  }
  const g = gastoPorCat(c);
  const estimado = estimadoDo(c);
  const gasto = Object.values(g).reduce((s, v) => s + v, 0);
  const saldo = estimado - gasto;
  // Barra do resumo: um pedaço por categoria, na cor dela, proporcional ao gasto; o resto é o que ainda está livre
  const total = Math.max(estimado, gasto) || 1;
  const pedacos = dados.categorias.filter((x) => g[x.id] > 0)
    .map((x) => `<i style="flex:${g[x.id] / total};background:${corDe(x)}"></i>`).join('');
  const livre = estimado > gasto ? `<i class="resto" style="flex:${(estimado - gasto) / total}"></i>` : '';
  return `${voltarAoAtual()}
    <section class="saldo">
      <div class="rotulo">${saldo < 0 ? 'Passou do estimado' : 'Disponível no mês'}</div>
      <div class="valor${saldo < 0 ? ' neg' : ''}" data-centavos="${saldo}">${brlG(saldo)}</div>
      <div class="segmentos" role="img" aria-label="Gasto ${brl(gasto)} de ${brl(estimado)} estimado">${pedacos}${livre || (pedacos ? '' : '<i class="resto" style="flex:1"></i>')}</div>
      <div class="linha-valores"><span>Gasto <b>${brl(gasto)}</b></span><span>Estimado <b>${brl(estimado)}</b></span></div>
    </section>
    <div class="lista-cards">
      ${dados.categorias.map((x) => {
        const gc = g[x.id] || 0, lim = limiteNoCiclo(x, c.inicio), resta = lim - gc;
        return `<button class="card" data-abrir-cat="${x.id}">
          <div class="card-topo">${selo(x)}
            <span class="nm"><b>${esc(x.nome)}</b><span class="resta${lim && resta < 0 ? ' neg' : ''}">${!lim ? 'sem limite' : resta < 0 ? 'passou ' + brl(-resta) : 'resta ' + brl(resta)}</span></span>
            <span class="vl"><b>${brlG(gc)}</b><span>de ${brl(lim)}</span></span></div>
          ${barra(gc, lim, corDe(x))}
        </button>`;
      }).join('')}
    </div>`;
}

function telaLancamentos() {
  titulo('Lançamentos', estado.ciclo.nome, 'ciclo');
  return `${voltarAoAtual()}
    <label class="busca">${ic('search')}<span class="sr">Buscar</span><input type="search" id="busca" placeholder="Buscar" value="${esc(estado.busca)}" autocomplete="off" autocorrect="off" enterkeyhint="search"></label>
    <div class="filtros" role="group" aria-label="Filtrar por categoria">
      <button class="chip" data-filtro="" aria-pressed="${!estado.filtro}">Todas</button>
      ${dados.categorias.map((c) => `<button class="chip" data-filtro="${c.id}" aria-pressed="${estado.filtro === c.id}"><span class="ponto" style="background:${corDe(c)}"></span>${esc(c.nome)}</button>`).join('')}
    </div>
    <div id="itens">${listaLancamentos()}</div>`;
}

function listaLancamentos() {
  const termo = estado.busca.trim().toLowerCase();
  const itens = dados.lancamentos.filter(noCiclo(estado.ciclo))
    .filter((l) => (!estado.filtro || l.cat === estado.filtro)
      && (!termo || l.obs.toLowerCase().includes(termo) || cat(l.cat).nome.toLowerCase().includes(termo)))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
  const porDia = {};
  for (const l of itens) (porDia[l.data] ||= []).push(l);
  const nomeDia = (s) => deIso(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const vazio = dados.lancamentos.some(noCiclo(estado.ciclo)) ? 'Nada encontrado' : 'Nenhum lançamento neste ciclo';
  return Object.entries(porDia).map(([dia, ls]) => `
      <div class="dia">${nomeDia(dia)}</div>
      <div class="grupo">${ls.map((l) => { const c = cat(l.cat); return `
        <button class="item" data-lanc="${l.id}">${selo(c)}
          <span class="meio"><span class="obs">${nomeLanc(l)}</span>
            ${l.obs || marcaTipo(l) ? `<span class="meta">${l.obs ? esc(c.nome) : ''}${l.obs && marcaTipo(l) ? ' · ' : ''}${marcaTipo(l)}</span>` : ''}</span>
          <span class="valor">${brl(l.valor)}</span>
        </button>`; }).join('')}</div>`).join('') || `<p class="nota">${vazio}</p>`;
}

function telaCategorias() {
  titulo('Categorias');
  const atual = cicloDe(new Date());
  return `
    ${dados.categorias.length ? `<div class="grupo">
      ${dados.categorias.map((c) => `<button class="item cat-linha" data-editar-cat="${c.id}">${selo(c)}
        <span class="meio"><span class="obs">${esc(c.nome)}</span></span>
        <span class="limite">${brl(limiteNoCiclo(c, atual.inicio))}</span>${ic('chevron-right')}
      </button>`).join('')}
    </div>
    <p class="nota">Limite mensal de cada categoria. A soma é o estimado do mês: ${brl(estimadoDo(atual))}</p>`
    : '<p class="nota">Crie as categorias do seu orçamento. Elas valem para todos os meses.</p>'}
    <div style="padding-top:16px"><button class="btn secundario" data-editar-cat="">${ic('plus')}Nova categoria</button></div>
    ${dados.categorias.length ? secaoFixos() : ''}`;
}

function secaoFixos() {
  const atual = chaveDe(cicloDe(new Date()));
  const ativos = fixos().filter((f) => !f.ate || f.ate >= atual).sort((a, b) => a.dia - b.dia);
  return `<div class="secao" style="padding-top:32px">Gastos fixos</div>
    ${ativos.length ? `<div class="grupo">${ativos.map((f) => { const c = cat(f.cat); return `
      <button class="item" data-fixo="${f.id}">${selo(c)}<span class="meio"><span class="obs">${esc(f.obs || c.nome)}</span>
        <span class="meta">${esc(c.nome)} · todo dia ${f.dia}${f.desde > atual ? ` · começa em ${MESES[cicloDaChave(f.desde).mes]}` : ''}</span></span>
        <span class="valor">${brl(f.valor)}</span></button>`; }).join('')}</div>
    <p class="nota">Entram sozinhos todo mês na categoria. Total: ${brl(ativos.reduce((s, f) => s + f.valor, 0))} por mês</p>`
    : '<p class="nota">Mensalidades e assinaturas que se repetem todo mês. O app lança sozinho, sem você precisar adicionar.</p>'}
    <div style="padding-top:8px"><button class="btn secundario" data-novo-fixo>${ic('repeat')}Novo gasto fixo</button></div>`;
}

function telaAno() {
  const ano = estado.ano;
  const atual = cicloDe(new Date());
  const ciclos = MESES.map((_, m) => ciclo(ano, m));
  // Total por ciclo: ciclos futuros ficam de fora; ciclo passado sem nenhum lançamento fica sem ponto.
  const totais = ciclos.map((c) => {
    if (c.inicio > atual.inicio) return null;
    const ls = dados.lancamentos.filter(noCiclo(c));
    return ls.length || c.inicio === atual.inicio ? ls.reduce((s, l) => s + l.valor, 0) : null;
  });
  const estimados = ciclos.map(estimadoDo);
  const iAtual = ciclos.findIndex((c) => c.inicio === atual.inicio);
  const fechados = totais.filter((v, i) => v != null && i !== iAtual);
  const media = fechados.length ? Math.round(fechados.reduce((a, b) => a + b, 0) / fechados.length) : 0;
  const iMaior = totais.reduce((m, v, i) => (v != null && i !== iAtual && (m < 0 || v > totais[m]) ? i : m), -1);
  const totalAno = totais.reduce((a, v) => a + (v || 0), 0);

  // Gráfico: escala do 0 até o maior valor, arredondada para cima em R$ 1.000
  const W = 300, H = 170, x0 = 36;
  const teto = Math.ceil(Math.max(...estimados, ...totais.filter((v) => v != null), 1) / 100000) * 100000;
  const X = (i) => x0 + (i + 0.5) * (W - x0) / 12;
  const Y = (v) => H - (v / teto) * H;
  const passo = (W - x0) / 12;
  const rotY = (v) => (v / 100000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k';
  const grade = [0, teto / 2, teto].map((v) => `<line x1="${x0}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--linha)" stroke-width="1"/><text x="${x0 - 6}" y="${Y(v) + 3}" text-anchor="end">${rotY(v)}</text>`).join('');
  // Estimado em degraus: muda quando você muda algum limite
  const est = estimados.map((v, i) => `${i ? 'L' : 'M'}${(x0 + i * passo).toFixed(1)} ${Y(v).toFixed(1)} L${(x0 + (i + 1) * passo).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
  const pts = totais.map((v, i) => (v == null ? null : [X(i), Y(v)])).filter(Boolean);
  const linha = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = pts.length > 1 ? `${linha} L${pts.at(-1)[0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z` : '';
  const sel = estado.mesSel;
  const pontos = totais.map((v, i) => {
    if (v == null) return '';
    const cor = v > estimados[i] ? 'var(--neg)' : 'var(--musgo)';
    return i === iAtual
      ? `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === sel ? 5 : 4}" fill="var(--card)" stroke="${cor}" stroke-width="2"/>`
      : `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === sel ? 5 : 3.5}" fill="${cor}" stroke="var(--card)" stroke-width="${i === sel ? 2 : 0}"/>`;
  }).join('');
  const marcador = `<line x1="${X(sel)}" x2="${X(sel)}" y1="0" y2="${H}" stroke="var(--sec)" stroke-opacity=".35" stroke-width="1"/>`;
  const rotulos = MESES.map((m, i) => `<text x="${X(i)}" y="${H + 16}" text-anchor="middle" style="fill:${i === sel ? 'var(--txt)' : 'var(--mut)'}">${m[0].toUpperCase()}</text>`).join('');

  // Detalhe do mês tocado
  const cSel = ciclos[sel], vSel = totais[sel];
  let detalhe;
  if (vSel == null) {
    detalhe = `<p class="nota">${cSel.inicio > atual.inicio ? `${cSel.nome} ainda não começou` : `Sem lançamentos em ${cSel.nome}`}</p>`;
  } else {
    const g = gastoPorCat(cSel);
    const porCat = Object.entries(g).map(([id, v]) => ({ c: cat(Number(id)), v })).sort((a, b) => b.v - a.v);
    const dif = vSel - estimados[sel];
    detalhe = `
      <div class="detalhe-topo"><h2>${cSel.nome}${sel === iAtual ? ' <span style="font-size:13px;font-weight:400;color:var(--mut)">· em andamento</span>' : ''}</h2>
        <span class="dif${dif > 0 ? ' neg' : ''}">${brl(vSel)} · ${dif === 0 ? 'igual ao estimado' : `${brl(Math.abs(dif))} ${dif > 0 ? 'acima' : 'abaixo'} do estimado`}</span></div>
      ${porCat.length ? `<div class="grupo">${porCat.map(({ c, v }) => `
        <div class="rank">${selo(c)}<span class="meio">${esc(c.nome)}${barra(v, porCat[0].v, corDe(c), true)}</span>
          <span class="v">${brl(v)}<small>${Math.round(v / vSel * 100)}%</small></span></div>`).join('')}</div>` : '<p class="nota">Nenhum gasto ainda neste ciclo</p>'}`;
  }

  titulo(String(ano), 'Gasto por mês', 'ano');
  return `
    <div class="resumo">
      <div><span class="rotulo">Média mensal</span><div class="num">${fechados.length ? reais(media) : '—'}</div></div>
      <div><span class="rotulo">Maior mês</span><div class="num">${iMaior < 0 ? '—' : Mai(MESES[iMaior]).slice(0, 3)}<small>${iMaior < 0 ? '' : reais(totais[iMaior])}</small></div></div>
      <div><span class="rotulo">Total no ano</span><div class="num">${reais(totalAno)}</div></div>
    </div>
    ${cartaoRenda(vSel ?? 0, estimados[sel], MESES[sel])}
    <div class="grafico">
      <svg viewBox="0 -4 ${W} ${H + 24}" role="img" aria-label="Gasto por mês em ${ano}">
        ${grade}
        ${area ? `<path d="${area}" fill="var(--musgo)" fill-opacity=".08" stroke="none"/>` : ''}
        <path d="${est}" fill="none" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="4 4"/>
        ${marcador}
        ${linha ? `<path d="${linha}" fill="none" stroke="var(--musgo)" stroke-width="2"/>` : ''}
        ${pontos}${rotulos}
      </svg>
      <div class="alvos">${MESES.map((m, i) => `<button data-mes="${i}" aria-pressed="${i === sel}" aria-label="${m}: ${totais[i] == null ? 'sem dados' : brl(totais[i])}"></button>`).join('')}</div>
      <div class="legenda"><span><i></i>Gasto</span><span><i class="tracejado"></i>Estimado</span><span><i class="ponto"></i>Acima</span></div>
    </div>
    <div class="detalhe">${detalhe}</div>`;
}

// ---------------- Renda mensal (só para comparar com o que você gasta) ----------------
const fontes = () => dados.meta.renda || [];
const rendaTotal = () => fontes().reduce((s, f) => s + f.valor, 0);

function cartaoRenda(gasto, previsto, nomeMes) {
  const renda = rendaTotal();
  if (!fontes().length) {
    return `<button class="card renda" data-renda><div class="card-topo"><span class="selo" style="background:var(--menta)">${ic('wallet')}</span>
      <span class="nome">Renda mensal</span><span class="resta">Adicionar ${ic('chevron-right')}</span></div></button>`;
  }
  const sobra = renda - gasto;
  return `<button class="card renda" data-renda>
    <div class="card-topo"><span class="selo" style="background:var(--menta)">${ic('wallet')}</span>
      <span class="nome">Renda mensal</span><span class="resta">${brl(renda)} ${ic('chevron-right')}</span></div>
    <div class="comparacao">
      <div><span>Previsto em ${nomeMes}</span><b>${brl(previsto)}</b></div>
      <div><span>Gasto em ${nomeMes}</span><b>${brl(gasto)}</b></div>
      <div class="sobra${sobra < 0 ? ' neg' : ''}"><span>${sobra < 0 ? 'Faltou' : 'Sobra'} (renda − gasto)</span><b>${brl(Math.abs(sobra))}</b></div>
    </div>
  </button>`;
}

function folhaRenda() {
  abrirFolha(`
    ${topoFolha('Renda mensal')}
    <p class="dica" style="text-align:left;padding:4px 0 12px">Suas fontes de renda por mês. Servem só para comparar com o que você gasta.</p>
    ${fontes().length ? `<div class="grupo">${fontes().map((f) => `
      <button class="item" data-fonte="${f.id}"><span class="meio"><span class="obs">${esc(f.nome)}</span></span><span class="valor">${brl(f.valor)}</span>${ic('chevron-right')}</button>`).join('')}
    </div>
    <div class="linha-valores" style="padding:12px 4px 4px"><span>Total por mês</span><span style="color:var(--txt);font-weight:500">${brl(rendaTotal())}</span></div>` : ''}
    <button class="btn secundario" data-nova-fonte>${ic('plus')}Adicionar fonte de renda</button>`);
  folha.dataset.modo = 'renda';
}

function folhaFonte(id) {
  const f = fontes().find((x) => x.id === id) || { nome: '', valor: 0 };
  abrirFolha(`
    ${topoFolha(id ? 'Editar fonte' : 'Nova fonte de renda')}
    <div class="campo"><label for="r-nome">Nome</label><input id="r-nome" value="${esc(f.nome)}" placeholder="Salário" autocomplete="off" maxlength="40" autocapitalize="sentences" enterkeyhint="done"></div>
    <div class="campo"><label for="r-valor">Por mês</label><span class="prefixo">R$</span><input id="r-valor" data-dinheiro inputmode="numeric" value="${fmtValor(f.valor)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></div>
    <p class="erro" id="r-erro" role="alert"></p>
    <button class="btn primario" data-salvar-fonte="${id || ''}">Salvar</button>
    ${id ? `<button class="btn perigo" data-apagar-fonte="${id}" style="margin-top:8px">Apagar fonte</button>` : ''}`, lista);
  if (!id) lista.querySelector('#r-nome').focus();
}

async function salvarFonte(id) {
  const nome = lista.querySelector('#r-nome').value.trim();
  const valor = centavos(lista.querySelector('#r-valor').value);
  const erro = !nome ? 'Digite o nome' : !valor ? 'Digite o valor' : '';
  lista.querySelector('#r-erro').textContent = erro;
  if (erro) return;
  const nova = id ? fontes().map((f) => (f.id === id ? { ...f, nome, valor } : f)) : [...fontes(), { id: Date.now(), nome, valor }];
  if (!(await seguro(() => gravarMeta('renda', nova, true)))) return;
  tremer();
  fecharFolha(lista);
  folhaRenda();
  render();
}

async function apagarFonte(id) {
  if (!(await seguro(() => gravarMeta('renda', fontes().filter((f) => f.id !== id), true)))) return;
  fecharFolha(lista);
  folhaRenda();
  render();
}

function voltarAoAtual() {
  const atual = cicloDe(new Date());
  return estado.ciclo.inicio === atual.inicio ? '' : `<button class="chip voltar" data-ciclo-atual>${ic('calendar')}Voltar para ${atual.nome}</button>`;
}

const TELAS = { mes: telaMes, lancamentos: telaLancamentos, ano: telaAno, categorias: telaCategorias };
const titulo = (texto, sub = '', setas = '') => { estado.cab = { texto, sub, setas }; };

function render() {
  const corpo = TELAS[estado.aba]();
  const { texto, sub, setas } = estado.cab;
  const seta = (d, n) => `<button class="icone-btn" data-${setas}="${d}" aria-label="${n}">${ic(d < 0 ? 'chevron-left' : 'chevron-right')}</button>`;
  tela.innerHTML = `<header class="cab"><div><h1>${esc(texto)}</h1>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</div>
    ${setas ? `<div class="setas">${seta(-1, 'Anterior')}${seta(1, 'Próximo')}</div>` : ''}</header>${corpo}`;
  document.getElementById('titulo').textContent = texto;
  vigiarTitulo();
  contarSaldo();
  document.querySelectorAll('.abas [data-aba]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.aba === estado.aba));
  document.querySelector('.abas [aria-current]')?.setAttribute('aria-current', 'page');
}

// Quando o disponível muda (um gasto novo, outro mês), o número corre do valor antigo até o novo
let saldoMostrado = null;
function contarSaldo() {
  const el = tela.querySelector('.saldo .valor');
  if (!el) return;
  const para = Number(el.dataset.centavos), de = saldoMostrado;
  saldoMostrado = para;
  if (de == null || de === para || calmo()) return;
  const t0 = performance.now(), dur = 520;
  const passo = (t) => {
    if (!el.isConnected) return;
    const k = Math.min((t - t0) / dur, 1), e = 1 - (1 - k) ** 3;
    el.innerHTML = brlG(Math.round(de + (para - de) * e));
    if (k < 1) requestAnimationFrame(passo);
  };
  el.innerHTML = brlG(de);
  requestAnimationFrame(passo);
}

// ---------------- Avisos (alertas, erros) ----------------
const aviso = document.getElementById('aviso');
let avisoTimer;
function avisar(html, tipo = '') {
  aviso.innerHTML = html;
  aviso.className = 'aviso visivel ' + tipo;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => aviso.classList.remove('visivel'), tipo === 'erro' ? 7000 : 5000);
}
aviso.addEventListener('click', () => aviso.classList.remove('visivel'));

// Toda gravação passa por aqui: se o iPhone recusar, nada some da tela e você fica sabendo.
// Enquanto uma gravação não termina, outros toques em Salvar/Apagar são ignorados (nada duplica).
let gravando = false;
async function seguro(acao) {
  if (gravando) return false;
  gravando = true;
  try { await acao(); return true; } catch (e) {
    console.error(e);
    avisar(`${ic('circle-alert')}<span>Não foi possível salvar. ${esc(e.message || '')}</span>`, 'erro');
    return false;
  } finally { gravando = false; }
}

// 80% e 100%: um aviso por categoria por ciclo, no momento em que você salva.
async function conferirAlertas(lancs) {
  const atual = cicloDe(new Date());
  const pares = new Map();
  for (const l of lancs) {
    const c = cicloDe(deIso(l.data));
    if (c.inicio <= atual.inicio) pares.set(`${c.inicio.slice(0, 7)}|${l.cat}`, c); // parcelas futuras avisam quando o ciclo delas chegar e você lançar algo
  }
  const marcados = { ...(dados.meta.alertas || {}) };
  const linhas = [];
  for (const [chave, c] of pares) {
    const id = Number(chave.split('|')[1]), x = cat(id);
    const lim = limiteNoCiclo(x, c.inicio);
    if (!lim) continue;
    const gasto = gastoPorCat(c)[id] || 0, ja = marcados[chave] || 0;
    if (gasto > lim && ja < 100) {
      marcados[chave] = 100;
      linhas.push(`<b>${esc(x.nome)}</b> estourou o limite${c.inicio !== atual.inicio ? ` de ${c.nome}` : ''}: ${brl(lim - gasto)}`);
    } else if (gasto >= lim * 0.8 && ja < 80) {
      marcados[chave] = 80;
      linhas.push(`<b>${esc(x.nome)}</b> passou de 80% do limite${c.inicio !== atual.inicio ? ` de ${c.nome}` : ''}: resta ${brl(lim - gasto)}`);
    }
  }
  if (!linhas.length) return;
  await seguro(() => gravarMeta('alertas', marcados));
  avisar(`${ic('circle-alert')}<span>${linhas.join('<br>')}</span>`, linhas.some((t) => t.includes('estourou')) ? 'estouro' : 'atencao');
}

// ---------------- Folhas ----------------
function abrirFolha(html, d = folha) {
  d.innerHTML = html;
  // O aviso de erro e os botões do fim vão para um rodapé fixo; só o meio da folha rola.
  const rodape = document.createElement('div');
  rodape.className = 'rodape';
  for (let el = d.lastElementChild; el?.matches('.btn, .erro'); ) { const ant = el.previousElementSibling; rodape.prepend(el); el = ant; }
  d.append(rodape.childElementCount ? rodape : Object.assign(document.createElement('div'), { className: 'fim-folha' }));
  d.scrollTop = 0;
  d.classList.remove('saindo');
  d.style.transform = '';
  if (!d.open) d.showModal();
  d.querySelector('h2')?.focus(); // foco no título: o leitor de tela anuncia a folha e nenhum botão aparece marcado
}

function fecharFolha(d = folha) {
  if (!d.open || d.classList.contains('saindo')) return;
  if (calmo()) return d.close();
  d.classList.add('saindo');
  d.addEventListener('animationend', () => { d.classList.remove('saindo'); d.style.transform = ''; d.close(); }, { once: true });
}

const foraDaFolha = (e, d) => e.target === d && e.clientY < d.getBoundingClientRect().top; // toque no fundo escuro
const topoFolha = (t) => `<div class="folha-cabeca"><div class="alca"></div><div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2 tabindex="-1">${t}</h2><span style="width:44px"></span></div></div>`;

// Arrastar a folha para baixo pela alça ou pelo topo fecha, como nas folhas do iOS.
for (const d of [folha, lista]) {
  let arraste = null;
  d.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.folha-cabeca') || e.target.closest('button')) return;
    arraste = { y: e.clientY, t: performance.now(), dy: 0 };
    d.setPointerCapture(e.pointerId);
    d.style.transition = 'none';
  });
  d.addEventListener('pointermove', (e) => {
    if (!arraste) return;
    arraste.dy = Math.max(0, e.clientY - arraste.y);
    d.style.transform = `translateY(${arraste.dy}px)`;
  });
  d.addEventListener('pointerup', () => {
    if (!arraste) return;
    const { dy, t } = arraste;
    const rapido = dy / (performance.now() - t) > 0.6;
    arraste = null;
    d.style.transition = '';
    if (dy > 100 || (rapido && dy > 30)) fecharFolha(d);
    else d.style.transform = '';
  });
  d.addEventListener('pointercancel', () => { if (arraste) { arraste = null; d.style.transition = ''; d.style.transform = ''; } });
  d.addEventListener('cancel', (e) => { e.preventDefault(); fecharFolha(d); });
}

// ---------------- Novo gasto / editar gasto ----------------
const opc = (n, v, sel) => `<option value="${v}"${v === sel ? ' selected' : ''}>${n}</option>`;
const linhaCat = (c) => (c ? `${selo(c)}${esc(c.nome)}` : '<span class="vazio">Escolher</span>');

function folhaNovoGasto(tipo = 'vista') {
  const t = (v, n) => `<button aria-pressed="${v === tipo}" data-tipo="${v}">${n}</button>`;
  abrirFolha(`
    ${topoFolha('Novo gasto')}
    <div class="segmentado" role="group" aria-label="Tipo">${t('vista', 'À vista')}${t('parcelado', 'Parcelado')}${t('fixo', 'Fixo')}</div>
    <div class="campo-valor"><span>R$</span><input id="f-valor" data-dinheiro inputmode="numeric" value="0,00" aria-label="Valor" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></div>
    <p class="dica" id="f-dica-valor" hidden>Valor total da compra</p>
    <button class="campo campo-btn" data-escolher-cat><span class="rot">Categoria</span><span class="escolhida" id="f-cat">${linhaCat()}</span>${ic('chevron-right')}</button>
    <div class="campo"><label for="f-data" id="f-rot-data">Data</label><input id="f-data" type="date" value="${iso(new Date())}"></div>
    <div id="f-parcelado" hidden>
      <div class="campo seletor"><label for="f-n">Parcelas</label><span class="mostra"></span>${ic('chevrons-up-down')}<select id="f-n">${Array.from({ length: 47 }, (_, i) => opc(`${i + 2}×`, String(i + 2), '2')).join('')}</select></div>
      <div class="campo seletor"><label for="f-freq">Frequência</label><span class="mostra"></span>${ic('chevrons-up-down')}<select id="f-freq">${opc('Semanal', 'semanal')}${opc('Quinzenal (15 dias)', 'quinzenal')}${opc('Mensal', 'mensal', 'mensal')}${opc('Anual', 'anual')}</select></div>
    </div>
    <div class="campo"><label for="f-obs" id="f-rot-obs">Observação</label><input id="f-obs" placeholder="Opcional" autocomplete="off" maxlength="80" autocapitalize="sentences" enterkeyhint="done"></div>
    <p class="dica" id="f-resumo"></p>
    <p class="erro" id="f-erro" role="alert"></p>
    <button class="btn primario" data-salvar-gasto>Salvar gasto</button>`);
  folha.dataset.modo = 'novo';
  folha.dataset.tipo = tipo;
  delete folha.dataset.cat;
  atualizarFormGasto();
  folha.querySelector('#f-valor').focus(); // já abre o teclado numérico
}

function folhaEditarGasto(id) {
  const l = dados.lancamentos.find((x) => x.id === id);
  if (!l) return;
  abrirFolha(`
    ${topoFolha(l.grupo ? `Parcela ${l.pi} de ${l.pn}` : l.fixo ? `Gasto fixo · ${MESES[cicloDaChave(l.fixoCiclo).mes]}` : 'Editar gasto')}
    <div class="campo-valor"><span>R$</span><input id="f-valor" data-dinheiro inputmode="numeric" value="${fmtValor(l.valor)}" aria-label="Valor" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></div>
    ${l.grupo ? '<p class="dica">Valor desta parcela</p>' : l.fixo ? '<p class="dica">Valor deste mês</p>' : ''}
    <button class="campo campo-btn" data-escolher-cat><span class="rot">Categoria</span><span class="escolhida" id="f-cat">${linhaCat(cat(l.cat))}</span>${ic('chevron-right')}</button>
    <div class="campo"><label for="f-data">Data</label><input id="f-data" type="date" value="${l.data}"></div>
    <div class="campo"><label for="f-obs">Observação</label><input id="f-obs" placeholder="Opcional" autocomplete="off" maxlength="80" autocapitalize="sentences" enterkeyhint="done" value="${esc(l.obs)}"></div>
    <p class="erro" id="f-erro" role="alert"></p>
    <button class="btn primario" data-salvar-edicao="${l.id}">Salvar alterações</button>
    <button class="btn perigo" data-apagar-lanc="${l.id}" style="margin-top:8px">${l.grupo ? 'Apagar parcela' : l.fixo ? 'Apagar ou encerrar' : 'Apagar gasto'}</button>`);
  folha.dataset.modo = 'editar';
  folha.dataset.cat = l.cat;
}

// Mostra os campos de cada tipo e o resumo do que vai ser lançado.
function atualizarFormGasto() {
  const $ = (id) => folha.querySelector('#' + id);
  if (folha.dataset.modo !== 'novo' || !$('f-valor')) return;
  const tipo = folha.dataset.tipo, valor = centavos($('f-valor').value), data = $('f-data').value;
  $('f-parcelado').hidden = tipo !== 'parcelado';
  folha.querySelectorAll('.seletor').forEach((d) => { d.querySelector('.mostra').textContent = d.querySelector('select').selectedOptions[0].text; });
  $('f-dica-valor').hidden = tipo === 'vista';
  $('f-dica-valor').textContent = tipo === 'fixo' ? 'Valor por mês' : 'Valor total da compra';
  $('f-rot-data').textContent = { vista: 'Data', parcelado: '1ª parcela', fixo: 'Começa em' }[tipo];
  $('f-obs').placeholder = tipo === 'fixo' ? 'Ex.: Netflix' : 'Opcional';
  $('f-rot-obs').textContent = tipo === 'fixo' ? 'Nome' : 'Observação';
  folha.querySelector('[data-salvar-gasto]').textContent = tipo === 'fixo' ? 'Salvar gasto fixo' : 'Salvar gasto';
  let resumo = '';
  if (tipo === 'fixo' && data) {
    const dia = deIso(data).getDate(), c0 = cicloDe(deIso(data)), atual = cicloDe(new Date());
    let antes = 0;
    for (let k = chaveDe(c0); k < chaveDe(atual) && antes < 600; k = proxChave(k)) antes++;
    resumo = `Entra sozinho todo mês no dia ${dia}${dia > 28 ? ' (ou no último dia do mês)' : ''}, até você encerrar`
      + (antes ? `. Também lança ${antes === 1 ? 'o mês anterior' : `os ${antes} meses anteriores`}, desde ${c0.nome}` : '');
  }
  if (tipo === 'parcelado' && valor && data) {
    const n = Number($('f-n').value);
    if (valor < n) resumo = `O valor é pequeno demais para ${n} parcelas`;
    else {
      const ps = gerarParcelas(valor, n, $('f-freq').value, data);
      const ult = ps.at(-1);
      resumo = `${n}× de ${brl(ps[0].valor)}${ult.valor !== ps[0].valor ? ` · última ${brl(ult.valor)}` : ''} · termina em ${dataBr(ult.data)}`;
    }
  }
  $('f-resumo').textContent = resumo;
  $('f-resumo').hidden = !resumo;
}

function lerForm() {
  const $ = (id) => folha.querySelector('#' + id);
  const r = { valor: centavos($('f-valor').value), data: $('f-data').value, cat: Number(folha.dataset.cat) || 0, obs: $('f-obs').value.trim() };
  const erro = !r.valor ? 'Digite o valor' : !cat(r.cat) ? 'Escolha a categoria' : !/^\d{4}-\d{2}-\d{2}$/.test(r.data) ? 'Escolha a data' : '';
  $('f-erro').textContent = erro;
  return erro ? null : r;
}

async function salvarGasto() {
  const f = lerForm();
  if (!f) return;
  let novos, extra = {};
  if (folha.dataset.tipo === 'fixo') {
    const novo = { id: Date.now(), valor: f.valor, cat: f.cat, obs: f.obs, dia: deIso(f.data).getDate(), desde: chaveDe(cicloDe(deIso(f.data))), ate: null, pulados: [] };
    novos = ocorrenciasPendentes([novo]);
    extra = { fixos: [...fixos(), novo] };
  } else if (folha.dataset.tipo === 'parcelado') {
    const n = Number(folha.querySelector('#f-n').value);
    if (f.valor < n) { folha.querySelector('#f-erro').textContent = `O valor é pequeno demais para ${n} parcelas`; return; }
    const grupo = `p${Date.now()}`;
    novos = gerarParcelas(f.valor, n, folha.querySelector('#f-freq').value, f.data).map((p) => ({ ...p, cat: f.cat, obs: f.obs, grupo }));
  } else {
    novos = [{ data: f.data, valor: f.valor, cat: f.cat, obs: f.obs }];
  }
  const botao = folha.querySelector('[data-salvar-gasto]');
  botao.disabled = true; // evita salvar duas vezes com toque duplo
  if (!(await seguro(() => operar({ add: novos, meta: extra })))) { botao.disabled = false; return; }
  tremer();
  fecharFolha();
  mudarCiclo(cicloDe(deIso(f.data))); // mostra o ciclo onde o gasto entrou
  conferirAlertas(novos);
}

// Parcelas: perguntar o alcance da mudança.
const parcelasDo = (l) => dados.lancamentos.filter((x) => x.grupo === l.grupo).sort((a, b) => a.pi - b.pi);
function escolherAlcance(l, acao) {
  const n = parcelasDo(l).length, proximas = parcelasDo(l).filter((x) => x.pi >= l.pi).length;
  const verbo = acao === 'apagar' ? 'Apagar' : 'Aplicar em';
  abrirFolha(`
    ${topoFolha(acao === 'apagar' ? 'Apagar parcela' : 'Alterar parcela')}
    <p class="dica" style="padding:4px 0 12px">${esc(l.obs || cat(l.cat).nome)} tem ${n} parcela${n > 1 ? 's' : ''}</p>
    <div class="grupo">
      <button class="item" data-alcance="esta">${verbo} só esta parcela</button>
      ${proximas > 1 && proximas < n ? `<button class="item" data-alcance="proximas">${verbo} esta e as próximas (${proximas})</button>` : ''}
      ${n > 1 ? `<button class="item" data-alcance="todas">${verbo} todas as ${n} parcelas</button>` : ''}
    </div>
    <button class="btn secundario" data-fechar style="margin-top:12px">Cancelar</button>`, lista);
  lista.dataset.acao = acao;
  lista.dataset.lanc = l.id;
}
const alcance = (l, a) => (a === 'esta' ? [l] : parcelasDo(l).filter((x) => a === 'todas' || x.pi >= l.pi));

function escolherAlcanceFixo(l, acao) {
  const mes = MESES[cicloDaChave(l.fixoCiclo).mes];
  abrirFolha(`
    ${topoFolha(acao === 'apagar' ? 'Apagar gasto fixo' : 'Alterar gasto fixo')}
    <p class="dica" style="padding:4px 0 12px">${esc(l.obs || cat(l.cat).nome)} entra todo mês</p>
    <div class="grupo">
      ${acao === 'apagar'
        ? `<button class="item" data-alcance="esta">Apagar só o de ${mes}</button>
           <button class="item" data-alcance="encerrar">Encerrar: apagar o de ${mes} e não lançar mais</button>`
        : `<button class="item" data-alcance="esta">Só ${mes}</button>
           <button class="item" data-alcance="proximas">${Mai(mes)} e os próximos meses</button>`}
    </div>
    <p class="dica" style="text-align:left;padding-top:10px">Os meses anteriores ficam como estão.</p>
    <button class="btn secundario" data-fechar>Cancelar</button>`, lista);
  lista.dataset.acao = acao;
  lista.dataset.lanc = l.id;
}

async function salvarEdicao(id, quais = 'esta') {
  const l = dados.lancamentos.find((x) => x.id === id);
  const f = lerForm();
  if (!l || !f) return;
  if (l.grupo && !lista.open && quais === 'esta' && parcelasDo(l).length > 1) return escolherAlcance(l, 'editar');
  if (l.fixo && fixoDe(l.fixo) && !lista.open) return escolherAlcanceFixo(l, 'editar');
  if (l.fixo && quais === 'proximas' && fixoDe(l.fixo)) {
    // muda o modelo (meses que vêm) e os lançamentos deste mês em diante já criados
    const dia = deIso(f.data).getDate();
    const modelo = { ...fixoDe(l.fixo), valor: f.valor, cat: f.cat, obs: f.obs, dia };
    const mudados = dados.lancamentos.filter((x) => x.fixo === l.fixo && x.fixoCiclo >= l.fixoCiclo)
      .map((x) => ({ ...x, valor: f.valor, cat: f.cat, obs: f.obs, data: x.id === l.id ? f.data : dataNoCiclo(cicloDaChave(x.fixoCiclo), dia) }));
    if (!(await seguro(() => operar({ put: mudados, meta: { fixos: fixos().map((x) => (x.id === modelo.id ? modelo : x)) } })))) return;
    fecharFolha(lista); fecharFolha(); render(); conferirAlertas(mudados);
    return;
  }
  const delta = diasEntre(l.data, f.data);
  const mudados = alcance(l, quais).map((x) => ({
    ...x, cat: f.cat, obs: f.obs,
    valor: f.valor !== l.valor ? f.valor : x.valor,          // valor novo vale para cada parcela escolhida
    data: delta ? somaDias(x.data, delta) : x.data,           // mudar a data move as parcelas escolhidas juntas
  }));
  if (!(await seguro(() => atualizarLancamentos(mudados)))) return;
  fecharFolha(lista);
  fecharFolha();
  render();
  conferirAlertas(mudados);
}

async function apagarLanc(id, quais) {
  const l = dados.lancamentos.find((x) => x.id === id);
  if (!l) return;
  if (!quais) {
    if (l.grupo && parcelasDo(l).length > 1) return escolherAlcance(l, 'apagar');
    if (l.fixo && fixoDe(l.fixo)) return escolherAlcanceFixo(l, 'apagar');
    abrirFolha(`${topoFolha('Apagar gasto')}
      <p class="dica" style="padding:12px 0 20px">${nomeLanc(l)} · ${brl(l.valor)} · ${dataBr(l.data)}</p>
      <button class="btn perigo-cheio" data-confirmar-lanc="${l.id}">Apagar gasto</button>
      <button class="btn secundario" data-fechar style="margin-top:8px">Cancelar</button>`, lista);
    return;
  }
  let ok;
  const modelo = l.fixo && fixoDe(l.fixo);
  if (modelo && quais === 'esta') {
    // apaga só este mês e lembra disso, para o app não recriar
    ok = await seguro(() => operar({ del: [l.id], meta: { fixos: fixos().map((x) => (x.id === modelo.id ? { ...x, pulados: [...x.pulados, l.fixoCiclo] } : x)) } }));
  } else if (modelo && quais === 'encerrar') {
    ok = await seguro(() => encerrarFixo(modelo, l.fixoCiclo));
  } else {
    ok = await seguro(() => apagarLancamentos(alcance(l, quais).map((x) => x.id)));
  }
  if (!ok) return;
  fecharFolha(lista);
  fecharFolha();
  render();
}

// Encerra um fixo a partir do ciclo 'desdeK' (inclusive): apaga os lançamentos desse ciclo em diante
// e para de lançar. Se ele nem chegou a valer antes, o modelo é removido.
function encerrarFixo(f, desdeK) {
  const del = dados.lancamentos.filter((x) => x.fixo === f.id && x.fixoCiclo >= desdeK).map((x) => x.id);
  const ate = antChave(desdeK);
  const lista2 = ate < f.desde ? fixos().filter((x) => x.id !== f.id) : fixos().map((x) => (x.id === f.id ? { ...x, ate } : x));
  return operar({ del, meta: { fixos: lista2 } });
}

// Folha do gasto fixo (aba Categorias): mudanças valem do ciclo atual em diante.
function folhaFixo(id) {
  const f = fixoDe(id);
  if (!f) return;
  const atual = cicloDe(new Date());
  const desde = f.desde > chaveDe(atual) ? cicloDaChave(f.desde) : atual;
  abrirFolha(`
    ${topoFolha('Gasto fixo')}
    <div class="campo-valor"><span>R$</span><input id="f-valor" data-dinheiro inputmode="numeric" value="${fmtValor(f.valor)}" aria-label="Valor por mês" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></div>
    <p class="dica">Valor por mês</p>
    <button class="campo campo-btn" data-escolher-cat><span class="rot">Categoria</span><span class="escolhida" id="f-cat">${linhaCat(cat(f.cat))}</span>${ic('chevron-right')}</button>
    <div class="campo seletor"><label for="x-dia">Dia do mês</label><span class="mostra">dia ${f.dia}</span>${ic('chevrons-up-down')}<select id="x-dia">${Array.from({ length: 31 }, (_, i) => opc(`dia ${i + 1}`, String(i + 1), String(f.dia))).join('')}</select></div>
    <div class="campo"><label for="f-obs">Nome</label><input id="f-obs" placeholder="Ex.: Netflix" autocomplete="off" maxlength="80" autocapitalize="sentences" enterkeyhint="done" value="${esc(f.obs)}"></div>
    <p class="dica" style="text-align:left;padding-top:10px">Mudanças valem a partir de ${desde.nome}. Os meses anteriores ficam como estão.</p>
    <p class="erro" id="f-erro" role="alert"></p>
    <button class="btn primario" data-salvar-fixo="${f.id}">Salvar</button>
    <button class="btn perigo" data-encerrar-fixo="${f.id}" style="margin-top:8px">Encerrar gasto fixo</button>`);
  folha.dataset.modo = 'fixo';
  folha.dataset.cat = f.cat;
}

async function salvarFixo(id) {
  const f = fixoDe(id);
  const valor = centavos(folha.querySelector('#f-valor').value), catId = Number(folha.dataset.cat);
  const erro = !valor ? 'Digite o valor' : !cat(catId) ? 'Escolha a categoria' : '';
  folha.querySelector('#f-erro').textContent = erro;
  if (erro || !f) return;
  const dia = Number(folha.querySelector('#x-dia').value), obs = folha.querySelector('#f-obs').value.trim();
  const desde = [f.desde, chaveDe(cicloDe(new Date()))].sort()[1];
  const modelo = { ...f, valor, cat: catId, obs, dia };
  const mudados = dados.lancamentos.filter((x) => x.fixo === id && x.fixoCiclo >= desde)
    .map((x) => ({ ...x, valor, cat: catId, obs, data: dataNoCiclo(cicloDaChave(x.fixoCiclo), dia) }));
  if (!(await seguro(() => operar({ put: mudados, meta: { fixos: fixos().map((x) => (x.id === id ? modelo : x)) } })))) return;
  tremer();
  fecharFolha();
  render();
  conferirAlertas(mudados);
}

function pedirEncerrarFixo(id) {
  const f = fixoDe(id), atual = cicloDe(new Date()), k = chaveDe(atual);
  const futuro = f.desde > k;
  abrirFolha(`
    ${topoFolha('Encerrar gasto fixo')}
    <p class="dica" style="padding:4px 0 12px">${esc(f.obs || cat(f.cat).nome)} · ${brl(f.valor)} por mês</p>
    <div class="grupo">
      ${futuro ? `<button class="item" data-encerrar-desde="${f.desde}">Cancelar antes de começar</button>`
        : `<button class="item" data-encerrar-desde="${proxChave(k)}">Encerrar depois de ${atual.nome}</button>
           <button class="item" data-encerrar-desde="${k}">Encerrar já, sem cobrar em ${atual.nome}</button>`}
    </div>
    <p class="dica" style="text-align:left;padding-top:10px">Os meses anteriores continuam com o gasto lançado.</p>
    <button class="btn secundario" data-fechar>Cancelar</button>`, lista);
  lista.dataset.fixo = id;
}

async function concluirEncerrarFixo(id, desdeK) {
  if (!(await seguro(() => encerrarFixo(fixoDe(id), desdeK)))) return;
  fecharFolha(lista);
  fecharFolha();
  render();
}

// Cria os lançamentos de fixos que ainda faltam (ao abrir o app e quando ele volta da tela de fundo).
async function sincronizarFixos() {
  const novos = ocorrenciasPendentes();
  if (!novos.length) return;
  if (await seguro(() => adicionarLancamentos(novos))) { render(); await conferirAlertas(novos); }
}

function listaCategorias() {
  const atual = Number(folha.dataset.cat);
  if (!dados.categorias.length) {
    abrirFolha(`${topoFolha('Categoria')}
      <p class="dica" style="padding:12px 0 20px">Você ainda não tem categorias. Crie as do seu orçamento na aba Categorias.</p>
      <button class="btn primario" data-ir-categorias>Criar categoria</button>`, lista);
    return;
  }
  abrirFolha(`
    ${topoFolha('Categoria')}
    <div class="grupo">${dados.categorias.map((c) => `
      <button class="item" data-cat-id="${c.id}" aria-pressed="${c.id === atual}">${selo(c)}<span class="meio"><span class="obs">${esc(c.nome)}</span></span>${c.id === atual ? `<span class="marca">${ic('check')}</span>` : ''}</button>`).join('')}
    </div>`, lista);
}

// ---------------- Categorias ----------------
function folhaCategoria(id) {
  const atual = cicloDe(new Date());
  const c0 = cat(id) || { nome: '', cor: PALETA[0][1], icone: 'tag', limites: [{ desde: '0000-00-00', valor: 0 }] };
  const c = { ...c0, cor: corDe(c0) };
  const lim = limiteNoCiclo(c, atual.inicio);
  abrirFolha(`
    ${topoFolha(id ? 'Editar categoria' : 'Nova categoria')}
    <div style="display:flex;justify-content:center;padding:12px 0" id="previa"><span class="selo grande" style="background:${c.cor}">${ic(c.icone)}</span></div>
    <div class="campo"><label for="c-nome">Nome</label><input id="c-nome" value="${esc(c.nome)}" placeholder="Mercado" autocomplete="off" maxlength="40" autocapitalize="words" enterkeyhint="done"></div>
    <div class="campo"><label for="c-lim">Limite</label><span class="prefixo">R$</span><input id="c-lim" data-dinheiro inputmode="numeric" value="${fmtValor(lim)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></div>
    <p class="dica" style="text-align:left;padding-top:6px">${id ? `Mudar o limite vale a partir de ${atual.nome}. Os meses anteriores continuam com o limite da época.` : 'Valor máximo que você quer gastar nesta categoria por mês'}</p>
    <div class="subtitulo">Cor</div>
    <div class="grade-cores" role="group" aria-label="Cor">${PALETA.map(([n, h]) => `<button aria-label="${n}" aria-pressed="${h === c.cor}" data-cor="${h}" style="background:${h}"></button>`).join('')}</div>
    <div class="subtitulo">Ícone</div>
    <div class="grade-icones" role="group" aria-label="Ícone">${ICONES.map((n) => `<button aria-label="${n}" aria-pressed="${n === c.icone}" data-icone="${n}">${ic(n)}</button>`).join('')}</div>
    <p class="erro" id="c-erro" role="alert"></p>
    <button class="btn primario" data-salvar-cat="${id || ''}">Salvar categoria</button>
    ${id ? `<button class="btn perigo" data-apagar-cat="${id}" style="margin-top:8px">Apagar categoria</button>` : ''}`);
  folha.dataset.modo = 'categoria';
  folha.dataset.cor = c.cor;
  folha.dataset.icone = c.icone;
  if (!id) folha.querySelector('#c-nome').focus();
}

async function salvarCategoria(id) {
  const nome = folha.querySelector('#c-nome').value.trim();
  const limite = centavos(folha.querySelector('#c-lim').value);
  const repetido = dados.categorias.some((c) => c.id !== id && c.nome.toLowerCase() === nome.toLowerCase());
  const erro = !nome ? 'Digite o nome' : repetido ? 'Já existe uma categoria com esse nome' : '';
  folha.querySelector('#c-erro').textContent = erro;
  if (erro) return;
  const d = { nome, limite, cor: folha.dataset.cor, icone: folha.dataset.icone };
  const ok = await seguro(() => (id ? editarCategoria(id, d, cicloDe(new Date()).inicio) : criarCategoria(d)));
  if (!ok) return;
  fecharFolha();
  render();
  crescerBarras();
}

// Apagar nunca some com lançamentos: se a categoria tem algum, você escolhe para onde eles vão.
function pedirApagarCategoria(id) {
  const c = cat(id), nl = dados.lancamentos.filter((l) => l.cat === id).length;
  const nf = fixos().filter((f) => f.cat === id && f.ate === null).length, n = nl + nf; // só os fixos ativos
  const outras = dados.categorias.filter((x) => x.id !== id);
  const oque = [nl ? `${nl} lançamento${nl > 1 ? 's' : ''}` : '', nf ? `${nf} gasto${nf > 1 ? 's' : ''} fixo${nf > 1 ? 's' : ''}` : ''].filter(Boolean).join(' e ');
  const topo = topoFolha(`Apagar ${esc(c.nome)}`);
  if (!n) {
    abrirFolha(`${topo}<p class="dica" style="padding:12px 0 20px">Essa categoria não tem lançamentos</p>
      <button class="btn perigo-cheio" data-confirmar-apagar="${id}">Apagar categoria</button>
      <button class="btn secundario" data-fechar style="margin-top:8px">Cancelar</button>`, lista);
  } else if (!outras.length) {
    abrirFolha(`${topo}<p class="dica" style="padding:12px 0 20px">Ela tem ${oque}. Crie outra categoria antes, para onde eles possam ir</p>
      <button class="btn secundario" data-fechar>Entendi</button>`, lista);
  } else {
    abrirFolha(`${topo}<p class="dica" style="padding:4px 0 12px">Ela tem ${oque}. Escolha para onde ${n > 1 ? 'eles vão' : 'ele vai'}:</p>
      <div class="grupo">${outras.map((x) => `<button class="item" data-mover-para="${x.id}" data-apagando="${id}">${selo(x)}<span class="meio"><span class="obs">${esc(x.nome)}</span></span>${ic('chevron-right')}</button>`).join('')}</div>
      <button class="btn secundario" data-fechar style="margin-top:12px">Cancelar</button>`, lista);
  }
}

async function concluirApagarCategoria(id, destino) {
  if (!(await seguro(() => apagarCategoria(id, destino)))) return;
  if (estado.filtro === id) estado.filtro = null;
  fecharFolha(lista);
  fecharFolha();
  render();
}

// ---------------- Ajustes e backup ----------------
const quando = (isoHora) => (isoHora ? new Date(isoHora).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : 'nunca');

function folhaAjustes() {
  abrirFolha(`
    ${topoFolha('Ajustes')}
    <div class="secao" style="padding-top:8px">Backup</div>
    <div class="grupo">
      <button class="ajuste" data-exportar>${ic('upload')}Exportar backup<span class="direita">último: ${quando(dados.meta.ultimoBackup)}</span></button>
      <button class="ajuste" data-importar>${ic('download')}Importar backup</button>
    </div>
    <p class="nota">Os dados ficam só neste iPhone. Salve o arquivo de backup no iCloud Drive (menu Compartilhar → Salvar em Arquivos) para não perder nada se trocar ou perder o celular.</p>
    <div class="secao">Ciclo</div>
    <div class="grupo">
      <div class="ajuste seletor">${ic('calendar')}<label for="a-dia">Dia de início do ciclo</label><span class="mostra direita">dia ${diaInicio}</span><select id="a-dia">${Array.from({ length: 28 }, (_, i) => opc(`dia ${i + 1}`, String(i + 1), String(diaInicio))).join('')}</select></div>
    </div>
    <p class="nota">O ciclo vai do dia ${diaInicio} até o dia ${diaInicio === 1 ? 'último do mesmo mês' : `${diaInicio - 1} do mês seguinte`}.</p>
    <div class="secao">Sobre</div>
    <div class="grupo"><div class="ajuste">GoodCoin<span class="direita">${VERSAO_APP}</span></div></div>
    <p class="nota">Diagnóstico: ${emApp ? 'app' : 'Safari'} · tela ${innerWidth}×${Math.max(screen.width, screen.height)} · área ${innerHeight} · iOS ${versaoIOS}</p>`);
  folha.dataset.modo = 'ajustes';
}

// Precisa rodar direto do toque (sem esperar nada antes), senão o iOS bloqueia o menu de compartilhar.
async function exportar() {
  const nome = `goodcoin-backup-${iso(new Date())}.json`;
  const arquivo = new File([JSON.stringify(montarBackup(), null, 1)], nome, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [arquivo] })) await navigator.share({ files: [arquivo], title: 'Backup do GoodCoin' });
    else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(arquivo);
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    }
  } catch (e) {
    if (e.name === 'AbortError') return false; // você fechou o menu sem salvar
    avisar(`${ic('circle-alert')}<span>Não foi possível exportar. ${esc(e.message || '')}</span>`, 'erro');
    return false;
  }
  await seguro(async () => { await gravarMeta('ultimoBackup', new Date().toISOString()); await gravarMeta('alterado', false); });
  avisar(`${ic('check')}<span>Backup gerado. Confira se ele foi salvo em Arquivos.</span>`);
  return true;
}

const escolherArquivo = document.getElementById('arquivo');
escolherArquivo.addEventListener('change', async () => {
  const f = escolherArquivo.files[0];
  escolherArquivo.value = '';
  if (!f) return;
  let o;
  try { o = JSON.parse(await f.text()); } catch { o = null; }
  const problema = validarBackup(o);
  if (problema) {
    abrirFolha(`${topoFolha('Importar backup')}<p class="dica" style="padding:12px 0 20px">${esc(problema)}. Nada foi alterado.</p>
      <button class="btn secundario" data-fechar>Entendi</button>`, lista);
    return;
  }
  window.backupLido = o;
  abrirFolha(`${topoFolha('Importar backup')}
    <div class="grupo" style="margin-top:8px">
      <div class="ajuste">Backup de<span class="direita">${o.exportadoEm ? new Date(o.exportadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'data desconhecida'}</span></div>
      <div class="ajuste">Categorias<span class="direita">${o.categorias.length}</span></div>
      <div class="ajuste">Lançamentos<span class="direita">${o.lancamentos.length}</span></div>
    </div>
    <p class="dica" style="padding:16px 0">Isso substitui tudo o que está no app agora (${dados.categorias.length} categorias e ${dados.lancamentos.length} lançamentos). Não dá para desfazer.</p>
    <button class="btn perigo-cheio" data-confirmar-importar>Substituir tudo</button>
    <button class="btn secundario" data-fechar style="margin-top:8px">Cancelar</button>`, lista);
});

async function confirmarImportar() {
  const o = window.backupLido;
  if (!o) return;
  if (!(await seguro(() => importar(o)))) return;
  window.backupLido = null;
  diaInicio = dados.meta.diaInicio ?? 4;
  estado.ciclo = cicloDe(new Date());
  estado.filtro = null;
  fecharFolha(lista);
  fecharFolha();
  render();
  crescerBarras();
  sincronizarFixos();
  avisar(`${ic('check')}<span>Backup importado: ${o.categorias.length} categorias e ${o.lancamentos.length} lançamentos</span>`);
}

async function mudarDiaInicio(d) {
  if (!(await seguro(() => gravarMeta('diaInicio', d, true)))) return;
  diaInicio = d;
  estado.ciclo = cicloDe(new Date());
  estado.ano = estado.ciclo.ano; estado.mesSel = estado.ciclo.mes;
  folhaAjustes();
  render();
}

// Pop-up ao abrir: se mudou algo desde o último backup, ou se é a primeira abertura de um ciclo novo.
async function talvezLembrarBackup() {
  const atual = cicloDe(new Date());
  const temDados = dados.categorias.length || dados.lancamentos.length;
  const cicloNovo = dados.meta.ultimoCicloAberto && dados.meta.ultimoCicloAberto !== atual.inicio;
  if (dados.meta.ultimoCicloAberto !== atual.inicio) await seguro(() => gravarMeta('ultimoCicloAberto', atual.inicio));
  if (!temDados || !(dados.meta.alterado || cicloNovo)) return;
  abrirFolha(`${topoFolha('Backup')}
    <p class="dica" style="padding:8px 0 4px">${cicloNovo ? `Começou ${atual.nome}. ` : ''}Você tem alterações que ainda não estão em nenhum backup.</p>
    <p class="dica" style="padding:0 0 20px">Último backup: ${quando(dados.meta.ultimoBackup)}</p>
    <button class="btn primario" data-exportar>Fazer backup agora</button>
    <button class="btn secundario" data-fechar style="margin-top:8px">Depois</button>`);
  folha.dataset.modo = 'lembrete';
}

// ---------------- Movimento ----------------
// Troca de tela com a nova entrando de lado (direção conforme a ordem das abas ou do tempo)
// e as barras crescendo. No iOS 18+ a tela antiga e a nova se cruzam; antes disso, a nova entra com fade.
const ORDEM = ['mes', 'lancamentos', 'ano', 'categorias'];
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rolagem = {}; // cada aba lembra onde você parou, como num app
let transicao = 0;

// Só o conteúdo do meio se mexe: a tela atual sai rápido e a nova entra de lado.
// O estado muda na hora (dois toques seguidos nas setas andam dois meses); só o desenho espera a saída.
async function trocarTela(mudar, dir = 0, depois = () => {}) {
  mudar();
  const minha = ++transicao;
  if (calmo()) { render(); depois(); return; }
  const sai = tela.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dir * 14}px)` }], { duration: 110, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
  await sai.finished.catch(() => {});
  if (minha !== transicao) return; // outro toque já pediu outra tela
  render(); depois();
  sai.cancel();
  tela.animate([{ opacity: 0, transform: `translateX(${dir * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: EASE });
  crescerBarras();
}

function crescerBarras(dentro = tela) {
  if (calmo()) return;
  dentro.querySelectorAll('.barra > i, .segmentos i').forEach((el, k) =>
    el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 650, delay: 80 + Math.min(k, 8) * 35, easing: EASE, fill: 'backwards' }));
}

function irPara(aba) {
  rolagem[estado.aba] = tela.scrollTop;
  trocarTela(() => { estado.aba = aba; }, Math.sign(ORDEM.indexOf(aba) - ORDEM.indexOf(estado.aba)), () => { tela.scrollTop = rolagem[aba] || 0; });
}

function mudarCiclo(novo) {
  trocarTela(() => { estado.ciclo = novo; }, Math.sign(novo.inicio.localeCompare(estado.ciclo.inicio)));
}

// O título pequeno da barra de cima aparece quando o título grande sai da tela (sem ouvir cada pixel de rolagem).
let vigia = null, alturaVigia = 0;
function vigiarTitulo() {
  const h1 = tela.querySelector('.cab h1');
  const alto = document.querySelector('.barra-topo').offsetHeight;
  if (!vigia || alto !== alturaVigia) {
    vigia?.disconnect();
    alturaVigia = alto;
    // --rolar vai de 0 (título grande inteiro) a 1 (saiu): o grande encolhe e o pequeno aparece aos poucos
    vigia = new IntersectionObserver(([e]) => {
      const r = e.isIntersecting ? 1 - e.intersectionRatio : 1;
      document.body.style.setProperty('--rolar', r.toFixed(2));
      document.body.classList.toggle('rolou', r > 0.95);
    }, { root: tela, rootMargin: `-${alto}px 0px 0px 0px`, threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
  }
  vigia.disconnect();
  if (h1) vigia.observe(h1);
}

// ---------------- Eventos ----------------
document.querySelector('.abas').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.aba === estado.aba) return tela.scrollTo({ top: 0, behavior: 'smooth' });
  irPara(b.dataset.aba);
});

document.getElementById('novo').addEventListener('click', folhaNovoGasto);
document.getElementById('ajustes').addEventListener('click', folhaAjustes);

tela.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ano) {
    const d = Number(b.dataset.ano);
    const atual = cicloDe(new Date());
    trocarTela(() => { estado.ano += d; estado.mesSel = estado.ano === atual.ano ? atual.mes : (d > 0 ? 0 : 11); }, d);
  } else if (b.dataset.ciclo) mudarCiclo(ciclo(estado.ciclo.ano, estado.ciclo.mes + Number(b.dataset.ciclo)));
  else if ('cicloAtual' in b.dataset) mudarCiclo(cicloDe(new Date()));
  else if (b.dataset.abrirCat) { estado.filtro = Number(b.dataset.abrirCat); estado.busca = ''; irPara('lancamentos'); }
  else if ('filtro' in b.dataset) { estado.filtro = b.dataset.filtro ? Number(b.dataset.filtro) : null; render(); }
  else if (b.dataset.lanc) folhaEditarGasto(Number(b.dataset.lanc));
  else if (b.dataset.mes) {
    estado.mesSel = Number(b.dataset.mes);
    render();
    const det = tela.querySelector('.detalhe');
    if (!calmo()) det.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
    crescerBarras(det);
  } else if ('editarCat' in b.dataset) folhaCategoria(Number(b.dataset.editarCat) || null);
  else if ('renda' in b.dataset) folhaRenda();
  else if (b.dataset.fixo) folhaFixo(Number(b.dataset.fixo));
  else if ('novoFixo' in b.dataset) folhaNovoGasto('fixo');
});

tela.addEventListener('input', (e) => {
  if (e.target.id !== 'busca') return;
  estado.busca = e.target.value;
  tela.querySelector('#itens').innerHTML = listaLancamentos(); // o campo não é recriado, o teclado fica intacto
});

folha.addEventListener('click', (e) => {
  if (foraDaFolha(e, folha)) return fecharFolha();
  const b = e.target.closest('button');
  if (!b) return;
  if ('fechar' in b.dataset) return fecharFolha();
  if ('escolherCat' in b.dataset) return listaCategorias();
  if ('salvarGasto' in b.dataset) return salvarGasto();
  if (b.dataset.salvarEdicao) return salvarEdicao(Number(b.dataset.salvarEdicao));
  if (b.dataset.apagarLanc) return apagarLanc(Number(b.dataset.apagarLanc));
  if ('salvarCat' in b.dataset) return salvarCategoria(Number(b.dataset.salvarCat) || null);
  if (b.dataset.salvarFixo) return salvarFixo(Number(b.dataset.salvarFixo));
  if (b.dataset.encerrarFixo) return pedirEncerrarFixo(Number(b.dataset.encerrarFixo));
  if (b.dataset.apagarCat) return pedirApagarCategoria(Number(b.dataset.apagarCat));
  if ('exportar' in b.dataset) return exportar().then((ok) => { if (ok && folha.dataset.modo === 'lembrete') fecharFolha(); else if (ok) folhaAjustes(); });
  if ('importar' in b.dataset) return escolherArquivo.click();
  if (b.dataset.fonte) return folhaFonte(Number(b.dataset.fonte));
  if ('novaFonte' in b.dataset) return folhaFonte(null);
  if (b.dataset.tipo) { folha.dataset.tipo = b.dataset.tipo; folha.querySelector('#f-erro').textContent = ''; atualizarFormGasto(); }
  const grupo = b.closest('[role="group"]');
  if (grupo) grupo.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  if (b.dataset.cor) folha.dataset.cor = b.dataset.cor;
  if (b.dataset.icone) folha.dataset.icone = b.dataset.icone;
  const previa = folha.querySelector('#previa .selo');
  if (previa && (b.dataset.cor || b.dataset.icone)) {
    previa.style.background = folha.dataset.cor;
    previa.innerHTML = ic(folha.dataset.icone);
  }
});

// Campo de dinheiro: começa em 0,00 e cada número novo entra pela direita (1 → 0,01 → 0,12 → 1,23).
// Trabalha com o valor em centavos e ignora onde está o cursor, então a ordem dos números nunca embaralha.
const MAX_CENTAVOS = 999999999; // R$ 9.999.999,99
for (const painel of [folha, lista]) painel.addEventListener('beforeinput', (e) => {
  const i = e.target;
  if (!('dinheiro' in i.dataset)) return;
  let c = centavos(i.value);
  if (e.inputType === 'insertText' || e.inputType === 'insertReplacementText') {
    for (const d of (e.data || '').replace(/\D/g, '')) c = c * 10 + Number(d);
  } else if (e.inputType.startsWith('delete')) {
    c = Math.floor(c / 10);
  } else if (e.inputType === 'insertFromPaste') {
    c = centavos(e.data || e.dataTransfer?.getData('text') || '');
  } else return; // outros casos caem no 'input' abaixo
  e.preventDefault();
  i.value = fmtValor(Math.min(c, MAX_CENTAVOS));
  i.setSelectionRange(i.value.length, i.value.length);
  i.dispatchEvent(new Event('input', { bubbles: true }));
});
for (const painel of [folha, lista]) painel.addEventListener('input', (e) => {
  const i = e.target;
  if ('dinheiro' in i.dataset) {
    i.value = fmtValor(Math.min(centavos(i.value), MAX_CENTAVOS));
    i.setSelectionRange(i.value.length, i.value.length);
  }
  atualizarFormGasto();
});
folha.addEventListener('change', (e) => {
  if (e.target.id === 'a-dia') return mudarDiaInicio(Number(e.target.value));
  const sel = e.target.closest('.seletor');
  if (sel && e.target.tagName === 'SELECT') sel.querySelector('.mostra').textContent = e.target.selectedOptions[0].text;
  atualizarFormGasto();
});
// O cursor fica sempre no fim, onde os números entram.
for (const painel of [folha, lista]) {
  painel.addEventListener('focusin', (e) => { if ('dinheiro' in e.target.dataset) requestAnimationFrame(() => e.target.setSelectionRange(99, 99)); });
  painel.addEventListener('click', (e) => { if (e.target.dataset && 'dinheiro' in e.target.dataset) e.target.setSelectionRange(99, 99); });
}

lista.addEventListener('click', (e) => {
  if (foraDaFolha(e, lista)) return fecharFolha(lista);
  const b = e.target.closest('button');
  if (!b) return;
  if ('fechar' in b.dataset) return fecharFolha(lista);
  if (b.dataset.confirmarApagar) return concluirApagarCategoria(Number(b.dataset.confirmarApagar));
  if (b.dataset.moverPara) return concluirApagarCategoria(Number(b.dataset.apagando), Number(b.dataset.moverPara));
  if (b.dataset.confirmarLanc) return apagarLanc(Number(b.dataset.confirmarLanc), 'esta');
  if ('confirmarImportar' in b.dataset) return confirmarImportar();
  if ('salvarFonte' in b.dataset) return salvarFonte(Number(b.dataset.salvarFonte) || null);
  if (b.dataset.encerrarDesde) return concluirEncerrarFixo(Number(lista.dataset.fixo), b.dataset.encerrarDesde);
  if (b.dataset.apagarFonte) return apagarFonte(Number(b.dataset.apagarFonte));
  if (b.dataset.alcance) {
    const id = Number(lista.dataset.lanc);
    return lista.dataset.acao === 'apagar' ? apagarLanc(id, b.dataset.alcance) : salvarEdicao(id, b.dataset.alcance);
  }
  if ('irCategorias' in b.dataset) {
    fecharFolha(lista); fecharFolha();
    if (estado.aba !== 'categorias') irPara('categorias');
    return setTimeout(() => folhaCategoria(null), 350);
  }
  if (b.dataset.catId) {
    const c = cat(Number(b.dataset.catId));
    folha.dataset.cat = c.id;
    folha.querySelector('#f-cat').innerHTML = linhaCat(c);
    folha.querySelector('#f-erro').textContent = '';
    fecharFolha(lista);
  }
});

// Ao voltar para o app (ele fica aberto em segundo plano por dias): se o ciclo virou, mostra o novo.
let cicloAberto = null;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !estado.ciclo) return;
  sincronizarFixos();
  const atual = cicloDe(new Date());
  if (cicloAberto && atual.inicio !== cicloAberto) {
    if (estado.ciclo.inicio === cicloAberto) estado.ciclo = atual; // estava olhando o "mês atual": acompanha a virada
    estado.ano = atual.ano; estado.mesSel = atual.mes;
    render();
    talvezLembrarBackup();
  } else render(); // atualiza "hoje" na lista e o "Voltar para"
  cicloAberto = atual.inicio;
});

// Gestos de navegador que um app não tem: zoom com dois dedos.
document.addEventListener('gesturestart', (e) => e.preventDefault());

// Teclado como num app: "OK" fecha o teclado, e tocar fora de um campo também.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('input:not([type=date])')) { e.preventDefault(); e.target.blur(); }
});
for (const d of [folha, lista]) {
  d.addEventListener('pointerdown', (e) => {
    const ativo = document.activeElement;
    if (ativo?.matches('input') && !e.target.closest('input, select, label, button')) ativo.blur(); // botões não: o toque não pode "errar" o botão enquanto o teclado fecha
  });
}

// Vibração leve ao salvar (iOS 18+). Truque conhecido: um interruptor nativo escondido vibra ao ser tocado.
const tremer = (() => {
  const l = document.createElement('label');
  l.ariaHidden = 'true';
  l.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;left:-9px';
  l.innerHTML = '<input type="checkbox" switch tabindex="-1">';
  document.body.append(l);
  return () => { try { l.click(); } catch {} };
})();

// ---------- Altura real da tela ----------
// No app instalado (retrato, barra de status por cima do conteúdo) a janela é a tela inteira do iPhone.
// O iOS às vezes informa uma altura menor (bug depois do teclado e do iOS 26) e a barra de baixo sobe ~59 pt;
// então medimos pela tela física e ancoramos o que fica embaixo nessa medida (ver --alto no CSS).
const emApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const sonda = document.getElementById('sonda');
let maiorAltura = 0;
function medirTela() {
  maiorAltura = Math.max(maiorAltura, innerHeight);
  const topoSeguro = parseFloat(getComputedStyle(sonda).paddingTop) || 0;
  const retrato = innerHeight >= innerWidth;
  const alto = emApp && retrato && topoSeguro > 0 ? Math.max(screen.width, screen.height) : innerHeight;
  document.documentElement.style.setProperty('--alto', alto + 'px');
}
medirTela();
addEventListener('resize', medirTela);
addEventListener('orientationchange', () => setTimeout(medirTela, 300));
// Depois que o teclado fecha, se o iOS ficou com a tela "encolhida", força ele a recalcular
// (esconder e mostrar o conteúdo num único quadro; a posição da rolagem é mantida).
document.addEventListener('focusout', (e) => {
  if (!emApp || !e.target.matches('input, select')) return;
  setTimeout(() => {
    if (document.activeElement?.matches('input')) return; // foi só de um campo para outro
    if (innerHeight < maiorAltura - 4) {
      const y = tela.scrollTop;
      tela.style.display = 'none';
      void tela.offsetHeight;
      tela.style.display = '';
      tela.scrollTop = y;
    }
    medirTela();
  }, 150);
});
const versaoIOS = (navigator.userAgent.match(/OS (\d+)_(\d+)/) || []).slice(1).join('.') || '?';

// Sem isso o iOS não mostra o estado :active (o "afundar" do toque).
document.addEventListener('touchstart', () => {}, { passive: true });

// ---------------- Início ----------------
async function iniciar() {
  try {
    await abrir();
  } catch (e) {
    console.error(e);
    tela.innerHTML = `<div class="vazio-tela"><h2>Não foi possível abrir os dados</h2><p>${esc(e.message || 'Erro desconhecido')}</p><p>Feche o app por completo e abra de novo. Seus dados não foram apagados.</p></div>`;
    return;
  }
  diaInicio = dados.meta.diaInicio ?? 4;
  estado.ciclo = cicloDe(new Date());
  estado.ano = estado.ciclo.ano;
  estado.mesSel = estado.ciclo.mes;
  cicloAberto = estado.ciclo.inicio;
  render();
  crescerBarras();
  await sincronizarFixos(); // lança os gastos fixos do mês, se ainda não foram
  navigator.storage?.persist?.(); // pede ao iOS para nunca apagar os dados por falta de espaço
  talvezLembrarBackup();
}
iniciar();

if ('serviceWorker' in navigator) {
  // Quando uma versão nova assume, recarrega sozinho (só se já havia uma versão antiga rodando).
  const havia = !!navigator.serviceWorker.controller;
  // Nunca recarrega com uma folha aberta (você pode estar digitando um gasto): espera ela fechar.
  const recarregar = () => { if (folha.open || lista.open) return setTimeout(recarregar, 1000); location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (havia) recarregar(); });
  navigator.serviceWorker.register('sw.js');
}
