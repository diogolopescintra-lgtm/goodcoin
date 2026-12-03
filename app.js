// Prévia funcional: os lançamentos ficam só na memória (somem ao fechar o app). O IndexedDB entra na etapa 2.

const PALETA = [
  ['Esmeralda', '#4fae84'], ['Teal', '#3aa5ad'], ['Azul', '#5b8fd9'], ['Índigo', '#7a7ee0'], ['Ameixa', '#ab6cc0'],
  ['Rosa', '#d86b95'], ['Terracota', '#de7a52'], ['Mostarda', '#d6ab45'], ['Areia', '#b89b6c'], ['Pedra', '#9a938a'],
];

const ICONES = [
  'shopping-cart', 'shopping-bag', 'utensils', 'coffee', 'pizza', 'beer', 'car', 'fuel', 'bus', 'bike', 'plane',
  'house', 'building', 'lamp', 'zap', 'droplet', 'wifi', 'smartphone', 'tv', 'heart-pulse', 'pill', 'stethoscope',
  'dumbbell', 'shirt', 'scissors', 'sparkles', 'gift', 'party-popper', 'gamepad-2', 'music', 'film', 'book-open',
  'graduation-cap', 'briefcase', 'laptop', 'dog', 'cat', 'baby', 'users', 'heart', 'shield', 'receipt', 'credit-card',
  'landmark', 'piggy-bank', 'wallet', 'wrench', 'package', 'ticket', 'tree-palm', 'church', 'cigarette', 'trophy', 'tag',
];

const DIA_INICIO = 4;

const exemplo = {
  categorias: [
    { id: 1, nome: 'Mercado', cor: '#4fae84', icone: 'shopping-cart', limite: 90000 },
    { id: 2, nome: 'Restaurantes', cor: '#de7a52', icone: 'utensils', limite: 40000 },
    { id: 3, nome: 'Transporte', cor: '#5b8fd9', icone: 'car', limite: 30000 },
    { id: 4, nome: 'Casa', cor: '#d6ab45', icone: 'house', limite: 150000 },
    { id: 5, nome: 'Academia e saúde', cor: '#3aa5ad', icone: 'dumbbell', limite: 45000 },
    { id: 6, nome: 'Lazer', cor: '#ab6cc0', icone: 'gamepad-2', limite: 20000 },
  ],
  lancamentos: [
    { data: '2026-12-02', valor: 18790, cat: 1, obs: 'Pão de Açúcar' },
    { data: '2026-12-02', valor: 4200, cat: 3, obs: 'Uber plantão' },
    { data: '2026-12-01', valor: 13800, cat: 2, obs: 'Jantar Santa Luzia' },
    { data: '2026-12-01', valor: 9990, cat: 6, obs: 'Fone novo', parcela: '2/5' },
    { data: '2026-11-30', valor: 142000, cat: 4, obs: 'Condomínio', fixo: true },
    { data: '2026-11-28', valor: 21500, cat: 5, obs: 'Mensalidade BJJ', fixo: true },
    { data: '2026-11-27', valor: 34700, cat: 2, obs: 'Aniversário' },
    { data: '2026-11-25', valor: 42450, cat: 1, obs: 'Compra do mês' },
    { data: '2026-11-20', valor: 12600, cat: 3, obs: 'Combustível' },
  ],
};

// Exemplo: total por ciclo de 2026 e peso de cada categoria. Novembro é o ciclo atual; dezembro ainda não começou.
const exemploAno = {
  2026: [462000, 341000, 318000, 335000, 302000, 329000, 415000, 324000, 311000, 346000, 300030, null],
  2025: [418000, 322000, 301000, 296000, 310000, 288000, 392000, 305000, 299000, 315000, 334000, 451000],
};
const pesos = (m) => ({ 1: 0.22, 2: m === 11 ? 0.2 : 0.13, 3: 0.09, 4: m === 0 ? 0.42 : 0.38, 5: 0.12, 6: m === 6 ? 0.2 : 0.06 });

const tela = document.getElementById('tela');
const folha = document.getElementById('folha');
const lista = document.getElementById('lista');

// Utilidades
const reais = (c) => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR'); // sem centavos, para resumos
const brl = (c) => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ic = (n) => `<svg aria-hidden="true"><use href="icons/sprite.svg#i-${n}"/></svg>`;
const selo = (c) => `<span class="selo" style="background:${c.cor}2e;color:${c.cor}">${ic(c.icone)}</span>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const cat = (id) => exemplo.categorias.find((c) => c.id === id);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Datas como texto local AAAA-MM-DD, sem UTC.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };

// Ciclo do dia 4 ao dia 3, nomeado pelo mês em que começa. Aceita mês fora de 0–11 (o Date normaliza).
function ciclo(a, m) {
  const ini = new Date(a, m, DIA_INICIO);
  a = ini.getFullYear(); m = ini.getMonth();
  const fim = new Date(a, m + 1, DIA_INICIO - 1);
  return {
    ano: a, mes: m, inicio: iso(ini), fim: iso(fim),
    nome: MESES[m][0].toUpperCase() + MESES[m].slice(1) + ' ' + a,
    periodo: `${DIA_INICIO} ${MES_CURTO[m]} – ${fim.getDate()} ${MES_CURTO[fim.getMonth()]}`,
  };
}
const cicloDe = (d) => ciclo(d.getFullYear(), d.getMonth() - (d.getDate() < DIA_INICIO ? 1 : 0));
const noCiclo = (c) => (l) => l.data >= c.inicio && l.data <= c.fim;
console.assert(cicloDe(new Date(2026, 11, 3)).nome === 'Novembro 2026', 'dia 3 fica no ciclo anterior');
console.assert(cicloDe(new Date(2026, 11, 4)).nome === 'Dezembro 2026', 'dia 4 abre o ciclo novo');
console.assert(cicloDe(new Date(2027, 0, 2)).nome === 'Dezembro 2026', 'virada de ano');
console.assert(ciclo(2026, 12).nome === 'Janeiro 2027' && ciclo(2026, -1).nome === 'Dezembro 2025', 'navegação entre anos');

// Parcelas: o valor digitado é o total; a diferença de centavos vai para a última.
function somaData(dataIso, freq, k) {
  const d = deIso(dataIso);
  if (freq === 'semanal') return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7 * k));
  if (freq === 'quinzenal') return iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 15 * k));
  const alvo = new Date(d.getFullYear(), d.getMonth() + (freq === 'anual' ? 12 * k : k), 1);
  const ultimoDia = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  return iso(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(d.getDate(), ultimoDia))); // 31/jan → 28/fev
}
function gerarParcelas(total, n, freq, data) {
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => ({ data: somaData(data, freq, i), valor: i === n - 1 ? total - base * (n - 1) : base, parcela: `${i + 1}/${n}` }));
}
console.assert(gerarParcelas(10000, 3, 'mensal', '2026-12-04').map((p) => p.valor).join() === '3333,3333,3334', 'R$ 100 em 3x');
console.assert(somaData('2026-01-31', 'mensal', 1) === '2026-02-28', 'fim de mês');
console.assert(somaData('2028-02-29', 'anual', 1) === '2029-02-28', 'ano bissexto');
console.assert(somaData('2026-12-20', 'quinzenal', 1) === '2027-01-04', 'quinzenal vira o ano');

const estado = { aba: 'mes', filtro: null, busca: '', ano: 2026, mesSel: 10, cab: {}, ciclo: cicloDe(new Date()) };
const fmtValor = (c) => (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const centavos = (s) => Number(String(s).replace(/\D/g, '') || 0);

function gastoPorCat(c) {
  const g = {};
  for (const l of exemplo.lancamentos.filter(noCiclo(c))) g[l.cat] = (g[l.cat] || 0) + l.valor;
  return g;
}

function barra(gasto, limite, cor, grossa) {
  const p = limite ? Math.min(gasto / limite, 1) * 100 : 100;
  return `<div class="barra${grossa ? ' grossa' : ''}" role="progressbar" aria-valuenow="${limite ? Math.round(gasto / limite * 100) : 0}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%;background:${cor}"></i>${grossa ? '' : '<b></b>'}</div>`;
}

// Telas
function telaMes() {
  const c = estado.ciclo;
  const g = gastoPorCat(c);
  const estimado = exemplo.categorias.reduce((s, c) => s + c.limite, 0);
  const gasto = Object.values(g).reduce((s, v) => s + v, 0);
  const saldo = estimado - gasto;
  titulo(c.nome, c.periodo, 'ciclo');
  return `${voltarAoAtual()}
    <section class="saldo">
      <div class="rotulo">Saldo do mês</div>
      <div class="valor${saldo < 0 ? ' neg' : ''}">${brl(saldo)}</div>
      ${barra(gasto, estimado, 'var(--musgo)', true)}
      <div class="linha-valores"><span>Gasto ${brl(gasto)}</span><span>Estimado ${brl(estimado)}</span></div>
    </section>
    <div class="lista-cards">
      ${exemplo.categorias.map((c) => {
        const gc = g[c.id] || 0, resta = c.limite - gc;
        return `<button class="card" data-abrir-cat="${c.id}">
          <div class="card-topo">${selo(c)}<span class="nome">${esc(c.nome)}</span>
            <span class="resta${resta < 0 ? ' neg' : ''}">${resta < 0 ? brl(resta) : 'resta ' + brl(resta)}</span></div>
          ${barra(gc, c.limite, c.cor)}
          <div class="linha-valores"><span>${brl(gc)} / ${brl(c.limite)}</span><span>${c.limite ? Math.round(gc / c.limite * 100) + '%' : 'sem limite'}</span></div>
        </button>`;
      }).join('')}
    </div>`;
}

function telaLancamentos() {
  titulo('Lançamentos', estado.ciclo.nome, 'ciclo');
  return `${voltarAoAtual()}
    <label class="busca">${ic('search')}<span class="sr">Buscar</span><input type="search" id="busca" placeholder="Buscar" value="${esc(estado.busca)}" autocomplete="off"></label>
    <div class="filtros" role="group" aria-label="Filtrar por categoria">
      <button class="chip" data-filtro="" aria-pressed="${!estado.filtro}">Todas</button>
      ${exemplo.categorias.map((c) => `<button class="chip" data-filtro="${c.id}" aria-pressed="${estado.filtro === c.id}"><span class="ponto" style="background:${c.cor}"></span>${esc(c.nome)}</button>`).join('')}
    </div>
    <div id="itens">${listaLancamentos()}</div>`;
}

function listaLancamentos() {
  const termo = estado.busca.toLowerCase();
  const itens = exemplo.lancamentos.filter(noCiclo(estado.ciclo))
    .filter((l) => (!estado.filtro || l.cat === estado.filtro) && (!termo || l.obs.toLowerCase().includes(termo)))
    .sort((a, b) => b.data.localeCompare(a.data));
  const porDia = {};
  for (const l of itens) (porDia[l.data] ||= []).push(l);
  const nomeDia = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); };
  return `
    ${Object.entries(porDia).map(([dia, ls]) => `
      <div class="dia">${nomeDia(dia)}</div>
      <div class="grupo">${ls.map((l) => { const c = cat(l.cat); return `
        <div class="item">${selo(c)}
          <span class="meio"><span class="obs">${esc(l.obs || c.nome)}${l.parcela ? ` (${l.parcela})` : ''}</span>
            <span class="meta">${esc(c.nome)}${l.fixo ? ` · ${ic('repeat')} fixo` : ''}${l.parcela ? ` · ${ic('layers')} parcelado` : ''}</span></span>
          <span class="valor">${brl(l.valor)}</span>
        </div>`; }).join('')}</div>`).join('') || '<p class="nota">Nenhum lançamento neste ciclo</p>'}`;
}

function telaCategorias() {
  titulo('Categorias');
  return `
    <div class="grupo">
      ${exemplo.categorias.map((c) => `<button class="item cat-linha" data-editar-cat="${c.id}">${selo(c)}
        <span class="meio"><span class="obs">${esc(c.nome)}</span></span>
        <span class="limite">${brl(c.limite)}</span>${ic('chevron-right')}
      </button>`).join('')}
    </div>
    <p class="nota">Limites mensais. A soma é o estimado do mês: ${brl(exemplo.categorias.reduce((s, c) => s + c.limite, 0))}</p>
    <div style="padding-top:16px"><button class="btn secundario" data-editar-cat="">${ic('plus')}Nova categoria</button></div>`;
}

function folhaAjustes() {
  abrirFolha(`
    <div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2>Ajustes</h2><span style="width:44px"></span></div>
    <div class="secao" style="padding-top:8px">Backup</div>
    <div class="grupo">
      <div class="ajuste inativo">${ic('upload')}Exportar backup<span class="direita">em breve</span></div>
      <div class="ajuste inativo">${ic('download')}Importar backup<span class="direita">em breve</span></div>
    </div>
    <p class="nota">O backup chega junto com o salvamento permanente dos dados.</p>
    <div class="secao">Ciclo</div>
    <div class="grupo">
      <div class="ajuste">${ic('calendar')}Dia de início do ciclo<span class="direita">dia ${DIA_INICIO}</span></div>
    </div>
    <div class="secao">Sobre</div>
    <div class="grupo"><div class="ajuste">GoodCoin<span class="direita">v0.7 · prévia</span></div></div>`);
}

function telaAno() {
  const ano = estado.ano;
  const totais = exemploAno[ano] || Array(12).fill(null);
  const estimado = exemplo.categorias.reduce((s, c) => s + c.limite, 0);
  const atual = cicloDe(new Date());
  const iAtual = ano === atual.ano ? atual.mes : -1;
  const fechados = totais.filter((v, i) => v != null && i !== iAtual);
  const media = fechados.length ? Math.round(fechados.reduce((a, b) => a + b, 0) / fechados.length) : 0;
  const iMaior = totais.reduce((m, v, i) => (v != null && i !== iAtual && (m < 0 || v > totais[m]) ? i : m), -1);
  const totalAno = totais.reduce((a, v) => a + (v || 0), 0);

  // Gráfico: escala do 0 até o maior valor (ou o estimado), arredondada para cima em R$ 1.000
  const W = 300, H = 170, x0 = 36;
  const teto = Math.ceil(Math.max(estimado, ...totais.filter((v) => v != null)) / 100000) * 100000 || 100000;
  const X = (i) => x0 + (i + 0.5) * (W - x0) / 12;
  const Y = (v) => H - (v / teto) * H;
  const grade = [0, teto / 2, teto].map((v) => `<line x1="${x0}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--linha)" stroke-width="1"/><text x="${x0 - 6}" y="${Y(v) + 3}" text-anchor="end">${v / 100000}k</text>`).join('');
  const pts = totais.map((v, i) => (v == null ? null : [X(i), Y(v)])).filter(Boolean);
  const linha = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const area = pts.length ? `${linha} L${pts.at(-1)[0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z` : '';
  const pontos = totais.map((v, i) => {
    if (v == null) return '';
    const cor = v > estimado ? 'var(--neg)' : 'var(--musgo)';
    const sel = i === estado.mesSel;
    return i === iAtual
      ? `<circle cx="${X(i)}" cy="${Y(v)}" r="${sel ? 5 : 4}" fill="var(--card)" stroke="${cor}" stroke-width="2"/>`
      : `<circle cx="${X(i)}" cy="${Y(v)}" r="${sel ? 5 : 3.5}" fill="${cor}" stroke="var(--card)" stroke-width="${sel ? 2 : 0}"/>`;
  }).join('');
  const marcador = totais[estado.mesSel] != null ? `<line x1="${X(estado.mesSel)}" x2="${X(estado.mesSel)}" y1="0" y2="${H}" stroke="var(--sec)" stroke-opacity=".35" stroke-width="1"/>` : '';
  const rotulos = MESES.map((m, i) => `<text x="${X(i)}" y="${H + 16}" text-anchor="middle" style="fill:${i === estado.mesSel ? 'var(--txt)' : 'var(--mut)'}">${m[0].toUpperCase()}</text>`).join('');

  // Detalhe do mês tocado
  const vSel = totais[estado.mesSel];
  const nomeSel = MESES[estado.mesSel][0].toUpperCase() + MESES[estado.mesSel].slice(1) + ' ' + ano;
  let detalhe = `<p class="nota">Sem lançamentos em ${nomeSel.toLowerCase()}</p>`;
  if (vSel != null) {
    const p = pesos(estado.mesSel);
    const soma = Object.values(p).reduce((a, b) => a + b, 0);
    const porCat = exemplo.categorias.map((c) => ({ c, v: Math.round(vSel * p[c.id] / soma) })).sort((a, b) => b.v - a.v);
    const dif = vSel - estimado;
    detalhe = `
      <div class="detalhe-topo"><h2>${nomeSel}${estado.mesSel === iAtual ? ' <span style="font-size:13px;font-weight:400;color:var(--mut)">· em andamento</span>' : ''}</h2>
        <span class="dif${dif > 0 ? ' neg' : ''}">${brl(vSel)} · ${brl(Math.abs(dif))} ${dif > 0 ? 'acima' : 'abaixo'} do estimado</span></div>
      <div class="grupo">${porCat.map(({ c, v }) => `
        <div class="rank">${selo(c)}<span class="meio">${esc(c.nome)}${barra(v, porCat[0].v, c.cor, true)}</span>
          <span class="v">${brl(v)}<small>${Math.round(v / vSel * 100)}%</small></span></div>`).join('')}</div>`;
  }

  titulo(String(ano), 'Gasto por mês', 'ano');
  return `
    <div class="resumo">
      <div><span class="rotulo">Média mensal</span><div class="num">${reais(media)}</div></div>
      <div><span class="rotulo">Maior mês</span><div class="num">${iMaior < 0 ? '—' : MESES[iMaior][0].toUpperCase() + MESES[iMaior].slice(1, 3)}<small>${iMaior < 0 ? '' : reais(totais[iMaior])}</small></div></div>
      <div><span class="rotulo">Total no ano</span><div class="num">${reais(totalAno)}</div></div>
    </div>
    <div class="grafico">
      <svg viewBox="0 -4 ${W} ${H + 24}" role="img" aria-label="Gasto por mês em ${ano}">
        ${grade}
        <path d="${area}" fill="var(--musgo)" fill-opacity=".08" stroke="none"/>
        <line x1="${x0}" x2="${W}" y1="${Y(estimado)}" y2="${Y(estimado)}" stroke="var(--mut)" stroke-width="1.5" stroke-dasharray="4 4"/>
        ${marcador}
        <path d="${linha}" fill="none" stroke="var(--musgo)" stroke-width="2"/>
        ${pontos}${rotulos}
      </svg>
      <div class="alvos">${MESES.map((m, i) => `<button data-mes="${i}" aria-pressed="${i === estado.mesSel}" aria-label="${m}: ${totais[i] == null ? 'sem dados' : brl(totais[i])}"></button>`).join('')}</div>
      <div class="legenda"><span><i></i>Gasto</span><span><i class="tracejado"></i>Estimado ${reais(estimado)}</span><span><i class="ponto"></i>Acima</span></div>
    </div>
    <div class="detalhe">${detalhe}</div>`;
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
  document.querySelectorAll('.abas [data-aba]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.aba === estado.aba));
  document.querySelector('.abas [aria-current]')?.setAttribute('aria-current', 'page');
}

// Folhas (a principal e a lista que abre por cima dela)
function abrirFolha(html, d = folha) {
  d.innerHTML = `<div class="alca"></div>${html}`;
  d.classList.remove('saindo');
  d.style.transform = '';
  d.showModal();
}

function fecharFolha(d = folha) {
  if (!d.open || d.classList.contains('saindo')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return d.close();
  d.classList.add('saindo');
  d.addEventListener('animationend', () => { d.classList.remove('saindo'); d.style.transform = ''; d.close(); }, { once: true });
}

const foraDaFolha = (e, d) => e.target === d && e.clientY < d.getBoundingClientRect().top; // toque no fundo escuro

// Arrastar a folha para baixo pela alça ou pelo topo fecha, como nas folhas do iOS.
for (const d of [folha, lista]) {
  let arraste = null;
  d.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.alca, .folha-topo') || e.target.closest('button')) return;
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

function folhaNovoGasto() {
  const opc = (n, v, sel) => `<option value="${v}"${v === sel ? ' selected' : ''}>${n}</option>`;
  abrirFolha(`
    <div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2>Novo gasto</h2><span style="width:44px"></span></div>
    <div class="segmentado" role="group" aria-label="Tipo">
      <button aria-pressed="true" data-tipo="vista">À vista</button><button aria-pressed="false" data-tipo="parcelado">Parcelado</button><button aria-pressed="false" data-tipo="fixo">Fixo</button>
    </div>
    <div class="campo-valor"><span>R$</span><input id="f-valor" data-dinheiro inputmode="numeric" value="0,00" aria-label="Valor" autocomplete="off"></div>
    <p class="dica" id="f-dica-valor" hidden>Valor total da compra</p>
    <button class="campo campo-btn" data-escolher-cat><span class="rot">Categoria</span><span class="escolhida" id="f-cat"><span class="vazio">Escolher</span></span>${ic('chevron-right')}</button>
    <div class="campo"><label for="f-data" id="f-rot-data">Data</label><input id="f-data" type="date" value="${iso(new Date())}"></div>
    <div id="f-parcelado" hidden>
      <div class="campo seletor"><label for="f-n">Parcelas</label><span class="mostra"></span>${ic('chevrons-up-down')}<select id="f-n">${Array.from({ length: 47 }, (_, i) => opc(`${i + 2}×`, String(i + 2), '2')).join('')}</select></div>
      <div class="campo seletor"><label for="f-freq">Frequência</label><span class="mostra"></span>${ic('chevrons-up-down')}<select id="f-freq">${opc('Semanal', 'semanal')}${opc('Quinzenal (15 dias)', 'quinzenal')}${opc('Mensal', 'mensal', 'mensal')}${opc('Anual', 'anual')}</select></div>
    </div>
    <div class="campo"><label for="f-obs">Observação</label><input id="f-obs" placeholder="Opcional" autocomplete="off"></div>
    <p class="dica" id="f-resumo"></p>
    <p class="erro" id="f-erro" role="alert"></p>
    <button class="btn primario" data-salvar-gasto>Salvar gasto</button>`);
  folha.dataset.tipo = 'vista';
  delete folha.dataset.cat;
  atualizarFormGasto();
  folha.querySelector('#f-valor').focus(); // já abre o teclado numérico
}

// Mostra os campos de cada tipo e o resumo do que vai ser lançado.
function atualizarFormGasto() {
  const $ = (id) => folha.querySelector('#' + id);
  if (!$('f-valor')) return;
  const tipo = folha.dataset.tipo, valor = centavos($('f-valor').value), data = $('f-data').value;
  $('f-parcelado').hidden = tipo !== 'parcelado';
  folha.querySelectorAll('.seletor').forEach((d) => { d.querySelector('.mostra').textContent = d.querySelector('select').selectedOptions[0].text; });
  $('f-dica-valor').hidden = tipo !== 'parcelado';
  $('f-rot-data').textContent = { vista: 'Data', parcelado: '1ª parcela', fixo: 'Começa em' }[tipo];
  let resumo = '';
  if (tipo === 'parcelado' && valor && data) {
    const ps = gerarParcelas(valor, Number($('f-n').value), $('f-freq').value, data);
    const ult = ps.at(-1), [, m, d] = ult.data.split('-');
    resumo = `${ps.length}× de ${brl(ps[0].valor)}${ult.valor !== ps[0].valor ? ` · última ${brl(ult.valor)}` : ''} · termina em ${d}/${m}/${ult.data.slice(0, 4)}`;
  } else if (tipo === 'fixo' && data) {
    resumo = `Repete todo mês no dia ${Number(data.slice(8))}, até você encerrar`;
  }
  $('f-resumo').textContent = resumo;
  $('f-resumo').hidden = !resumo;
}

function salvarGasto() {
  const $ = (id) => folha.querySelector('#' + id);
  const valor = centavos($('f-valor').value), data = $('f-data').value, catId = Number(folha.dataset.cat);
  const obs = $('f-obs').value.trim(), tipo = folha.dataset.tipo;
  const erro = !valor ? 'Digite o valor' : !catId ? 'Escolha a categoria' : !data ? 'Escolha a data' : '';
  $('f-erro').textContent = erro;
  if (erro) return;
  if (tipo === 'parcelado') {
    for (const p of gerarParcelas(valor, Number($('f-n').value), $('f-freq').value, data)) exemplo.lancamentos.push({ ...p, cat: catId, obs });
  } else {
    exemplo.lancamentos.push({ data, valor, cat: catId, obs, fixo: tipo === 'fixo' });
  }
  fecharFolha();
  mudarCiclo(cicloDe(deIso(data))); // mostra o ciclo onde o gasto entrou
}

function listaCategorias() {
  const atual = Number(folha.dataset.cat);
  abrirFolha(`
    <div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2>Categoria</h2><span style="width:44px"></span></div>
    <div class="grupo">${exemplo.categorias.map((c) => `
      <button class="item" data-cat-id="${c.id}" aria-pressed="${c.id === atual}">${selo(c)}<span class="meio"><span class="obs">${esc(c.nome)}</span></span>${c.id === atual ? `<span class="marca">${ic('check')}</span>` : ''}</button>`).join('')}
    </div>`, lista);
}

function folhaCategoria(id) {
  const c = cat(id) || { nome: '', cor: PALETA[0][1], icone: 'tag', limite: 0 };
  abrirFolha(`
    <div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2>${id ? 'Editar categoria' : 'Nova categoria'}</h2><span style="width:44px"></span></div>
    <div style="display:flex;justify-content:center;padding:12px 0" id="previa"><span class="selo grande" style="background:${c.cor}2e;color:${c.cor}">${ic(c.icone)}</span></div>
    <div class="campo"><label for="c-nome">Nome</label><input id="c-nome" value="${esc(c.nome)}" placeholder="Mercado"></div>
    <div class="campo"><label for="c-lim">Limite</label><span class="prefixo">R$</span><input id="c-lim" data-dinheiro inputmode="numeric" value="${fmtValor(c.limite)}" autocomplete="off"></div>
    <div class="subtitulo">Cor</div>
    <div class="grade-cores" role="group" aria-label="Cor">${PALETA.map(([n, h]) => `<button aria-label="${n}" aria-pressed="${h === c.cor}" data-cor="${h}" style="background:${h}"></button>`).join('')}</div>
    <div class="subtitulo">Ícone</div>
    <div class="grade-icones" role="group" aria-label="Ícone">${ICONES.map((n) => `<button aria-label="${n}" aria-pressed="${n === c.icone}" data-icone="${n}">${ic(n)}</button>`).join('')}</div>
    <p class="erro" id="c-erro" role="alert"></p>
    <button class="btn primario" data-salvar-cat="${id || ''}">Salvar categoria</button>
    ${id ? `<button class="btn perigo" data-apagar-cat="${id}" style="margin-top:8px">Apagar categoria</button>` : ''}`);
  folha.dataset.cor = c.cor;
  folha.dataset.icone = c.icone;
}

function salvarCategoria(id) {
  const nome = folha.querySelector('#c-nome').value.trim();
  const limite = centavos(folha.querySelector('#c-lim').value);
  const repetido = exemplo.categorias.some((c) => c.id !== id && c.nome.toLowerCase() === nome.toLowerCase());
  const erro = !nome ? 'Digite o nome' : repetido ? 'Já existe uma categoria com esse nome' : '';
  folha.querySelector('#c-erro').textContent = erro;
  if (erro) return;
  const dados = { nome, limite, cor: folha.dataset.cor, icone: folha.dataset.icone };
  if (id) Object.assign(cat(id), dados);
  else exemplo.categorias.push({ id: Math.max(0, ...exemplo.categorias.map((c) => c.id)) + 1, ...dados });
  fecharFolha();
  render();
}

// Apagar nunca some com lançamentos: se a categoria tem algum, você escolhe para onde eles vão.
function apagarCategoria(id) {
  const c = cat(id), n = exemplo.lancamentos.filter((l) => l.cat === id).length;
  const outras = exemplo.categorias.filter((x) => x.id !== id);
  const topo = `<div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Cancelar">${ic('x')}</button><h2>Apagar ${esc(c.nome)}</h2><span style="width:44px"></span></div>`;
  if (!n) {
    abrirFolha(`${topo}<p class="dica" style="padding:12px 0 20px">Essa categoria não tem lançamentos</p>
      <button class="btn perigo-cheio" data-confirmar-apagar="${id}">Apagar categoria</button>
      <button class="btn secundario" data-fechar style="margin-top:8px">Cancelar</button>`, lista);
  } else if (!outras.length) {
    abrirFolha(`${topo}<p class="dica" style="padding:12px 0 20px">Crie outra categoria antes, para onde os ${n} lançamentos possam ir</p>
      <button class="btn secundario" data-fechar>Entendi</button>`, lista);
  } else {
    abrirFolha(`${topo}<p class="dica" style="padding:4px 0 12px">Ela tem ${n} lançamento${n > 1 ? 's' : ''}. Escolha para onde ${n > 1 ? 'eles vão' : 'ele vai'}:</p>
      <div class="grupo">${outras.map((x) => `<button class="item" data-mover-para="${x.id}" data-apagando="${id}">${selo(x)}<span class="meio"><span class="obs">${esc(x.nome)}</span></span>${ic('chevron-right')}</button>`).join('')}</div>
      <button class="btn secundario" data-fechar style="margin-top:12px">Cancelar</button>`, lista);
  }
}

function concluirApagar(id, destino) {
  if (destino) exemplo.lancamentos.forEach((l) => { if (l.cat === id) l.cat = destino; });
  exemplo.categorias = exemplo.categorias.filter((c) => c.id !== id);
  if (estado.filtro === id) estado.filtro = null;
  fecharFolha(lista);
  fecharFolha();
  render();
}

// Eventos
document.querySelector('.abas').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.aba === estado.aba) return window.scrollTo({ top: 0, behavior: 'smooth' });
  irPara(b.dataset.aba);
});

// Movimento: troca de tela com a nova entrando de lado (direção conforme a ordem das abas ou do tempo)
// e as barras crescendo. No iOS 18+ a tela antiga e a nova se cruzam; antes disso, a nova entra com fade.
const ORDEM = ['mes', 'lancamentos', 'ano', 'categorias'];
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const rolagem = {}; // cada aba lembra onde você parou, como num app
let transicao = null;

function trocarTela(mudar, dir = 0, depois = () => {}) {
  const aplicar = () => { mudar(); render(); depois(); };
  if (calmo()) return aplicar();
  document.documentElement.dataset.dir = dir > 0 ? 'frente' : dir < 0 ? 'tras' : '';
  transicao?.skipTransition();
  if (document.startViewTransition) {
    transicao = document.startViewTransition(aplicar);
    transicao.ready.then(crescerBarras, () => {});
  } else {
    aplicar();
    tela.animate([{ opacity: 0, transform: `translateX(${dir * 20}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: EASE });
    crescerBarras();
  }
}

function crescerBarras(dentro = tela) {
  if (calmo()) return;
  dentro.querySelectorAll('.barra > i').forEach((el, k) =>
    el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 650, delay: 80 + Math.min(k, 8) * 35, easing: EASE, fill: 'backwards' }));
}

function irPara(aba) {
  rolagem[estado.aba] = scrollY;
  trocarTela(() => { estado.aba = aba; }, Math.sign(ORDEM.indexOf(aba) - ORDEM.indexOf(estado.aba)), () => scrollTo(0, rolagem[aba] || 0));
}

function mudarCiclo(novo) {
  trocarTela(() => { estado.ciclo = novo; }, Math.sign(novo.inicio.localeCompare(estado.ciclo.inicio)));
}

// O título pequeno da barra de cima aparece quando o título grande sai da tela (sem ouvir cada pixel de rolagem).
function vigiarTitulo() {
  vigiaAtual?.disconnect();
  const h1 = tela.querySelector('.cab h1');
  if (!h1) return;
  // rootMargin precisa ser recriado com a altura real da barra de cima (muda com a Dynamic Island)
  const alto = document.querySelector('.barra-topo').offsetHeight;
  vigiaCom(alto).observe(h1);
}
let vigiaAtual = null, alturaVigia = 0;
function vigiaCom(alto) {
  if (vigiaAtual && alto === alturaVigia) return vigiaAtual;
  vigiaAtual?.disconnect();
  alturaVigia = alto;
  vigiaAtual = new IntersectionObserver(([e]) => document.body.classList.toggle('rolou', !e.isIntersecting), { rootMargin: `-${alto}px 0px 0px 0px` });
  return vigiaAtual;
}

document.getElementById('novo').addEventListener('click', folhaNovoGasto);
document.getElementById('ajustes').addEventListener('click', folhaAjustes);

tela.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ano) { const d = Number(b.dataset.ano); trocarTela(() => { estado.ano += d; }, d); }
  else if (b.dataset.ciclo) mudarCiclo(ciclo(estado.ciclo.ano, estado.ciclo.mes + Number(b.dataset.ciclo)));
  else if ('cicloAtual' in b.dataset) mudarCiclo(cicloDe(new Date()));
  else if (b.dataset.abrirCat) { estado.filtro = Number(b.dataset.abrirCat); irPara('lancamentos'); }
  else if ('filtro' in b.dataset) { estado.filtro = b.dataset.filtro ? Number(b.dataset.filtro) : null; render(); }
  else if (b.dataset.mes) {
    estado.mesSel = Number(b.dataset.mes);
    render();
    const det = tela.querySelector('.detalhe');
    if (!calmo()) det.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: EASE });
    crescerBarras(det);
  }
  else if ('editarCat' in b.dataset) folhaCategoria(Number(b.dataset.editarCat) || null);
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
  if ('salvarCat' in b.dataset) return salvarCategoria(Number(b.dataset.salvarCat) || null);
  if (b.dataset.apagarCat) return apagarCategoria(Number(b.dataset.apagarCat));
  if (b.dataset.tipo) { folha.dataset.tipo = b.dataset.tipo; atualizarFormGasto(); }
  const grupo = b.closest('[role="group"]');
  if (grupo) grupo.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  if (b.dataset.cor) folha.dataset.cor = b.dataset.cor;
  if (b.dataset.icone) folha.dataset.icone = b.dataset.icone;
  const previa = folha.querySelector('#previa .selo');
  if (previa && (b.dataset.cor || b.dataset.icone)) {
    previa.style.background = folha.dataset.cor + '2e';
    previa.style.color = folha.dataset.cor;
    previa.innerHTML = ic(folha.dataset.icone);
  }
});

// Campo de dinheiro: começa em 0,00 e cada número novo entra pela direita (1 → 0,01 → 0,12 → 1,23).
// Trabalha com o valor em centavos e ignora onde está o cursor, então a ordem dos números nunca embaralha.
const MAX_CENTAVOS = 999999999; // R$ 9.999.999,99
folha.addEventListener('beforeinput', (e) => {
  const i = e.target;
  if (!('dinheiro' in i.dataset)) return;
  let c = centavos(i.value);
  if (e.inputType === 'insertText' || e.inputType === 'insertReplacementText') {
    const dig = (e.data || '').replace(/\D/g, '');
    for (const d of dig) c = c * 10 + Number(d);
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
folha.addEventListener('input', (e) => {
  const i = e.target;
  if ('dinheiro' in i.dataset) {
    i.value = fmtValor(Math.min(centavos(i.value), MAX_CENTAVOS));
    i.setSelectionRange(i.value.length, i.value.length);
  }
  atualizarFormGasto();
});
folha.addEventListener('change', atualizarFormGasto);
// O cursor fica sempre no fim, onde os números entram.
folha.addEventListener('focusin', (e) => { if ('dinheiro' in e.target.dataset) requestAnimationFrame(() => e.target.setSelectionRange(99, 99)); });
folha.addEventListener('click', (e) => { if (e.target.dataset && 'dinheiro' in e.target.dataset) e.target.setSelectionRange(99, 99); });

lista.addEventListener('click', (e) => {
  if (foraDaFolha(e, lista)) return fecharFolha(lista);
  const b = e.target.closest('button');
  if (!b) return;
  if ('fechar' in b.dataset) return fecharFolha(lista);
  if (b.dataset.confirmarApagar) return concluirApagar(Number(b.dataset.confirmarApagar));
  if (b.dataset.moverPara) return concluirApagar(Number(b.dataset.apagando), Number(b.dataset.moverPara));
  if (b.dataset.catId) {
    const c = cat(Number(b.dataset.catId));
    folha.dataset.cat = c.id;
    folha.querySelector('#f-cat').innerHTML = `${selo(c)}${esc(c.nome)}`;
    folha.querySelector('#f-erro').textContent = '';
    fecharFolha(lista);
  }
});

// Sem isso o iOS não mostra o estado :active (o "afundar" do toque).
document.addEventListener('touchstart', () => {}, { passive: true });

render();
crescerBarras();

if ('serviceWorker' in navigator) {
  // Quando uma versão nova assume, recarrega sozinho (só se já havia uma versão antiga rodando).
  const havia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (havia) location.reload(); });
  navigator.serviceWorker.register('sw.js');
}
navigator.storage?.persist?.();
