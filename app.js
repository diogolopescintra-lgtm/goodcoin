// Etapa 0: esqueleto visual. Os dados abaixo são só de exemplo e serão trocados pelo IndexedDB na etapa 2.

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
const estado = { aba: 'mes', filtro: null, busca: '', ano: 2026, mesSel: 10, cab: {} };

// Utilidades
const reais = (c) => 'R$ ' + Math.round(c / 100).toLocaleString('pt-BR'); // sem centavos, para resumos
const brl = (c) => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ic = (n) => `<svg aria-hidden="true"><use href="icons/sprite.svg#i-${n}"/></svg>`;
const selo = (c) => `<span class="selo" style="background:${c.cor}2e;color:${c.cor}">${ic(c.icone)}</span>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const cat = (id) => exemplo.categorias.find((c) => c.id === id);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Ciclo do dia 4 ao dia 3, nomeado pelo mês em que começa. Datas locais, sem UTC.
function cicloDe(d) {
  let a = d.getFullYear(), m = d.getMonth();
  if (d.getDate() < DIA_INICIO) { m -= 1; if (m < 0) { m = 11; a -= 1; } }
  const fim = new Date(a, m + 1, DIA_INICIO - 1);
  const nome = MESES[m][0].toUpperCase() + MESES[m].slice(1) + ' ' + a;
  const periodo = `${DIA_INICIO} ${MES_CURTO[m]} – ${fim.getDate()} ${MES_CURTO[fim.getMonth()]}`;
  return { nome, periodo, ano: a, mes: m };
}
console.assert(cicloDe(new Date(2026, 11, 3)).nome === 'Novembro 2026', 'dia 3 fica no ciclo anterior');
console.assert(cicloDe(new Date(2026, 11, 4)).nome === 'Dezembro 2026', 'dia 4 abre o ciclo novo');
console.assert(cicloDe(new Date(2027, 0, 2)).nome === 'Dezembro 2026', 'virada de ano');

function gastoPorCat() {
  const g = {};
  for (const l of exemplo.lancamentos) g[l.cat] = (g[l.cat] || 0) + l.valor;
  return g;
}

function barra(gasto, limite, cor, grossa) {
  const p = limite ? Math.min(gasto / limite, 1) * 100 : 100;
  return `<div class="barra${grossa ? ' grossa' : ''}" role="progressbar" aria-valuenow="${Math.round(gasto / limite * 100)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${p}%;background:${cor}"></i>${grossa ? '' : '<b></b>'}</div>`;
}

// Telas
function telaMes() {
  const ciclo = cicloDe(new Date());
  const g = gastoPorCat();
  const estimado = exemplo.categorias.reduce((s, c) => s + c.limite, 0);
  const gasto = Object.values(g).reduce((s, v) => s + v, 0);
  const saldo = estimado - gasto;
  titulo(ciclo.nome, ciclo.periodo, 'ciclo');
  return `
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
          <div class="linha-valores"><span>${brl(gc)} / ${brl(c.limite)}</span><span>${Math.round(gc / c.limite * 100)}%</span></div>
        </button>`;
      }).join('')}
    </div>`;
}

function telaLancamentos() {
  const termo = estado.busca.toLowerCase();
  const lista = exemplo.lancamentos
    .filter((l) => (!estado.filtro || l.cat === estado.filtro) && (!termo || l.obs.toLowerCase().includes(termo)))
    .sort((a, b) => b.data.localeCompare(a.data));
  const porDia = {};
  for (const l of lista) (porDia[l.data] ||= []).push(l);
  const nomeDia = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); };
  titulo('Lançamentos');
  return `
    <label class="busca">${ic('search')}<span class="sr">Buscar</span><input type="search" id="busca" placeholder="Buscar" value="${esc(estado.busca)}"></label>
    <div class="filtros" role="group" aria-label="Filtrar por categoria">
      <button class="chip" data-filtro="" aria-pressed="${!estado.filtro}">Todas</button>
      ${exemplo.categorias.map((c) => `<button class="chip" data-filtro="${c.id}" aria-pressed="${estado.filtro === c.id}"><span class="ponto" style="background:${c.cor}"></span>${esc(c.nome)}</button>`).join('')}
    </div>
    ${Object.entries(porDia).map(([dia, ls]) => `
      <div class="dia">${nomeDia(dia)}</div>
      <div class="grupo">${ls.map((l) => { const c = cat(l.cat); return `
        <button class="item">${selo(c)}
          <span class="meio"><span class="obs">${esc(l.obs)}${l.parcela ? ` (${l.parcela})` : ''}</span>
            <span class="meta">${esc(c.nome)}${l.fixo ? ` · ${ic('repeat')} fixo` : ''}${l.parcela ? ` · ${ic('layers')} parcelado` : ''}</span></span>
          <span class="valor">${brl(l.valor)}</span>
        </button>`; }).join('')}</div>`).join('') || '<p class="nota">Nenhum lançamento encontrado</p>'}`;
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
      <button class="ajuste">${ic('upload')}Exportar backup<span class="direita">último: 28 nov</span></button>
      <button class="ajuste">${ic('download')}Importar backup</button>
    </div>
    <p class="nota">Os dados ficam só neste iPhone. Salve o arquivo no iCloud Drive para não perder nada.</p>
    <div class="secao">Ciclo</div>
    <div class="grupo">
      <div class="ajuste">${ic('calendar')}Dia de início<span class="direita">dia ${DIA_INICIO}</span></div>
    </div>
    <div class="secao">Sobre</div>
    <div class="grupo"><div class="ajuste">GoodCoin<span class="direita">v0.3 · prévia visual</span></div></div>`);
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

const TELAS = { mes: telaMes, lancamentos: telaLancamentos, ano: telaAno, categorias: telaCategorias };
const titulo = (texto, sub = '', setas = '') => { estado.cab = { texto, sub, setas }; };

function render() {
  const corpo = TELAS[estado.aba]();
  const { texto, sub, setas } = estado.cab;
  const seta = (d, n) => `<button class="icone-btn" data-${setas}="${d}" aria-label="${n}">${ic(d < 0 ? 'chevron-left' : 'chevron-right')}</button>`;
  tela.innerHTML = `<header class="cab"><div><h1>${esc(texto)}</h1>${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</div>
    ${setas ? `<div class="setas">${seta(-1, 'Anterior')}${seta(1, 'Próximo')}</div>` : ''}</header>${corpo}`;
  document.getElementById('titulo').textContent = texto;
  document.querySelectorAll('.abas [data-aba]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.aba === estado.aba));
  document.querySelector('.abas [aria-current]')?.setAttribute('aria-current', 'page');
}

// Folhas
function abrirFolha(html) {
  folha.innerHTML = `<div class="alca"></div>${html}`;
  folha.classList.remove('saindo');
  folha.style.transform = '';
  folha.showModal();
}

function fecharFolha() {
  if (!folha.open || folha.classList.contains('saindo')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return folha.close();
  folha.classList.add('saindo');
  folha.addEventListener('animationend', () => { folha.classList.remove('saindo'); folha.style.transform = ''; folha.close(); }, { once: true });
}

// Arrastar a folha para baixo pela alça ou pelo topo fecha, como nas folhas do iOS.
let arraste = null;
folha.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.alca, .folha-topo') || e.target.closest('button')) return;
  arraste = { y: e.clientY, t: performance.now(), dy: 0 };
  folha.setPointerCapture(e.pointerId);
  folha.style.transition = 'none';
});
folha.addEventListener('pointermove', (e) => {
  if (!arraste) return;
  arraste.dy = Math.max(0, e.clientY - arraste.y);
  folha.style.transform = `translateY(${arraste.dy}px)`;
});
folha.addEventListener('pointerup', () => {
  if (!arraste) return;
  const { dy, t } = arraste;
  const rapido = dy / (performance.now() - t) > 0.6;
  arraste = null;
  folha.style.transition = '';
  if (dy > 100 || (rapido && dy > 30)) fecharFolha();
  else folha.style.transform = '';
});
folha.addEventListener('cancel', (e) => { e.preventDefault(); fecharFolha(); });

function folhaNovoGasto() {
  const hoje = new Date();
  const iso = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  abrirFolha(`
    <div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2>Novo gasto</h2><span style="width:44px"></span></div>
    <div class="segmentado" role="group" aria-label="Tipo">
      <button aria-pressed="true" data-tipo>À vista</button><button aria-pressed="false" data-tipo>Parcelado</button><button aria-pressed="false" data-tipo>Fixo</button>
    </div>
    <div class="campo-valor"><span>R$</span><input inputmode="decimal" placeholder="0,00" aria-label="Valor"></div>
    <div class="campo"><label for="f-data">Data</label><input id="f-data" type="date" value="${iso}"></div>
    <div class="campo"><label for="f-obs">Observação</label><input id="f-obs" placeholder="Opcional"></div>
    <div class="subtitulo">Categoria</div>
    <div class="grade-cat" role="group" aria-label="Categoria">
      ${exemplo.categorias.map((c, i) => `<button aria-pressed="${i === 0}" data-escolha>${selo(c)}${esc(c.nome)}</button>`).join('')}
    </div>
    <button class="btn primario" data-fechar>Salvar gasto</button>`);
}

function folhaCategoria(id) {
  const c = cat(id) || { nome: '', cor: PALETA[0][1], icone: 'tag', limite: 0 };
  abrirFolha(`
    <div class="folha-topo"><button class="icone-btn" data-fechar aria-label="Fechar">${ic('x')}</button><h2>${id ? 'Editar categoria' : 'Nova categoria'}</h2><span style="width:44px"></span></div>
    <div style="display:flex;justify-content:center;padding:12px 0" id="previa"><span class="selo grande" style="background:${c.cor}2e;color:${c.cor}">${ic(c.icone)}</span></div>
    <div class="campo"><label for="c-nome">Nome</label><input id="c-nome" value="${esc(c.nome)}" placeholder="Mercado"></div>
    <div class="campo"><label for="c-lim">Limite</label><input id="c-lim" inputmode="decimal" value="${c.limite ? (c.limite / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : ''}" placeholder="R$ 0,00"></div>
    <div class="subtitulo">Cor</div>
    <div class="grade-cores" role="group" aria-label="Cor">${PALETA.map(([n, h]) => `<button aria-label="${n}" aria-pressed="${h === c.cor}" data-cor="${h}" style="background:${h}"></button>`).join('')}</div>
    <div class="subtitulo">Ícone</div>
    <div class="grade-icones" role="group" aria-label="Ícone">${ICONES.map((n) => `<button aria-label="${n}" aria-pressed="${n === c.icone}" data-icone="${n}">${ic(n)}</button>`).join('')}</div>
    <button class="btn primario" data-fechar>Salvar categoria</button>
    ${id ? '<button class="btn perigo" data-fechar style="margin-top:8px">Apagar categoria</button>' : ''}`);
  folha.dataset.cor = c.cor;
  folha.dataset.icone = c.icone;
}

// Eventos
document.querySelector('.abas').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.aba === estado.aba) return window.scrollTo({ top: 0, behavior: 'smooth' });
  irPara(b.dataset.aba);
});

// Troca de aba com transição suave (Safari 18+); em versões antigas troca na hora.
function irPara(aba) {
  const trocar = () => { estado.aba = aba; render(); window.scrollTo(0, 0); };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(trocar);
  else trocar();
}

document.getElementById('novo').addEventListener('click', folhaNovoGasto);
document.getElementById('ajustes').addEventListener('click', folhaAjustes);

tela.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ano) { estado.ano += Number(b.dataset.ano); render(); }
  else if (b.dataset.abrirCat) { estado.filtro = Number(b.dataset.abrirCat); irPara('lancamentos'); }
  else if ('filtro' in b.dataset) { estado.filtro = b.dataset.filtro ? Number(b.dataset.filtro) : null; render(); }
  else if (b.dataset.mes) { estado.mesSel = Number(b.dataset.mes); render(); }
  else if ('editarCat' in b.dataset) folhaCategoria(Number(b.dataset.editarCat) || null);
});

tela.addEventListener('input', (e) => {
  if (e.target.id !== 'busca') return;
  estado.busca = e.target.value;
  const pos = e.target.selectionStart;
  render();
  const i = document.getElementById('busca');
  i.focus();
  i.setSelectionRange(pos, pos);
});

folha.addEventListener('click', (e) => {
  if (e.target === folha) return fecharFolha(); // toque fora da folha
  const b = e.target.closest('button');
  if (!b) return;
  if ('fechar' in b.dataset) return fecharFolha();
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

// Título pequeno na barra de cima aparece quando o título grande sai da tela.
addEventListener('scroll', () => document.body.classList.toggle('rolou', scrollY > 40), { passive: true });
// Sem isso o iOS não mostra o estado :active (o "afundar" do toque).
document.addEventListener('touchstart', () => {}, { passive: true });

render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
navigator.storage?.persist?.();
