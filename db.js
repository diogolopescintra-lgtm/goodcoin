// Dados do GoodCoin, guardados no IndexedDB do próprio iPhone.
// Valores sempre em centavos (inteiros). Datas sempre como texto local 'AAAA-MM-DD'.
//
// Modelo:
//   categoria  { id, nome, cor, icone, ordem, limites: [{ desde: 'AAAA-MM-DD', valor }] }
//              'limites' é o histórico: vale o último cujo 'desde' é <= início do ciclo.
//   lançamento { id, data, valor, cat, obs, grupo?, pi?, pn?, fixo?, fixoCiclo? }
//              pi/pn = parcela i de n; fixo = id do gasto fixo que gerou, fixoCiclo = 'AAAA-MM' do ciclo
//   meta       { chave, valor }   config, alertas já mostrados, renda mensal (fontes), gastos fixos, dados de backup
//              gasto fixo { id, valor, cat, obs, dia, desde: 'AAAA-MM', ate: 'AAAA-MM'|null, pulados: ['AAAA-MM'] }

const NOME = 'goodcoin';
const VERSAO = 1;        // versão do banco; subir aqui exige um passo novo em migrar()
export const FORMATO = 1; // versão do arquivo de backup
const LOJAS = ['categorias', 'lancamentos', 'meta'];

let db = null;
export const dados = { categorias: [], lancamentos: [], meta: {} };

const pedido = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

// Cada versão nova do banco ganha um passo aqui. Nunca apague passos antigos: são eles que levam
// os dados de quem tem uma versão velha instalada até a versão nova sem perder nada.
function migrar(banco, de) {
  if (de < 1) {
    banco.createObjectStore('categorias', { keyPath: 'id', autoIncrement: true });
    banco.createObjectStore('lancamentos', { keyPath: 'id', autoIncrement: true }).createIndex('grupo', 'grupo');
    banco.createObjectStore('meta', { keyPath: 'chave' });
  }
}

export async function abrir() {
  db = await new Promise((ok, erro) => {
    const r = indexedDB.open(NOME, VERSAO);
    r.onupgradeneeded = (e) => migrar(r.result, e.oldVersion);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
    r.onblocked = () => erro(new Error('O app está aberto em outra janela. Feche as outras e tente de novo.'));
  });
  // Se uma versão nova do app precisar atualizar o banco, esta aba sai do caminho e recarrega.
  db.onversionchange = () => { db.close(); location.reload(); };
  await carregar();
}

async function carregar() {
  const t = db.transaction(LOJAS);
  const [cs, ls, ms] = await Promise.all(LOJAS.map((n) => pedido(t.objectStore(n).getAll())));
  dados.categorias = cs.sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  dados.lancamentos = ls;
  dados.meta = Object.fromEntries(ms.map((m) => [m.chave, m.valor]));
}

// Grava numa transação só (ou entra tudo, ou nada) e depois relê o banco,
// para a memória ser sempre igual ao que está salvo.
async function gravar(fn, { alterou = true } = {}) {
  await new Promise((ok, erro) => {
    // 'strict': só avisa que salvou depois de gravado de fato no armazenamento do iPhone
    const t = db.transaction(LOJAS, 'readwrite', { durability: 'strict' });
    const s = { c: t.objectStore('categorias'), l: t.objectStore('lancamentos'), m: t.objectStore('meta') };
    try { fn(s); } catch (e) { t.abort(); return erro(e); }
    if (alterou) s.m.put({ chave: 'alterado', valor: true }); // avisa o pop-up de backup
    t.oncomplete = () => ok();
    t.onerror = () => erro(t.error);
    t.onabort = () => erro(t.error || new Error('Gravação cancelada'));
  });
  await carregar();
}

export const gravarMeta = (chave, valor, alterou = false) => gravar((s) => s.m.put({ chave, valor }), { alterou });

// Limite de uma categoria num ciclo: o último registro do histórico que já valia naquele ciclo.
// Compara só ano e mês do início do ciclo, para continuar certo se você mudar o dia de início.
export function limiteNoCiclo(c, inicio) {
  let v = 0;
  for (const l of c.limites) if (l.desde.slice(0, 7) <= inicio.slice(0, 7)) v = l.valor;
  return v;
}

// ---- Categorias ----
export function criarCategoria({ nome, cor, icone, limite }) {
  const ordem = Math.max(0, ...dados.categorias.map((c) => c.ordem)) + 1;
  // Categoria nova não tem passado: o limite vale também para ciclos anteriores.
  return gravar((s) => s.c.add({ nome, cor, icone, ordem, limites: [{ desde: '0000-00-00', valor: limite }] }));
}

// Mudar o limite vale do ciclo atual em diante; os ciclos passados guardam o limite da época.
export function editarCategoria(id, { nome, cor, icone, limite }, inicioAtual) {
  const c = structuredClone(dados.categorias.find((x) => x.id === id));
  Object.assign(c, { nome, cor, icone });
  if (limiteNoCiclo(c, inicioAtual) !== limite) {
    const ult = c.limites.at(-1);
    if (ult.desde.slice(0, 7) === inicioAtual.slice(0, 7)) ult.valor = limite;
    else c.limites.push({ desde: inicioAtual, valor: limite });
  }
  return gravar((s) => s.c.put(c));
}

// Nunca apaga lançamentos: antes de apagar a categoria, eles (e os gastos fixos dela) vão para 'destino'.
export function apagarCategoria(id, destino) {
  const deles = dados.lancamentos.filter((l) => l.cat === id);
  const fixos = dados.meta.fixos || [];
  const dela = fixos.filter((f) => f.cat === id);
  const valido = dados.categorias.some((c) => c.id === destino && c.id !== id);
  if ((deles.length || dela.length) && !valido && (deles.length || dela.some((f) => f.ate === null))) {
    return Promise.reject(new Error('Escolha para onde vão os lançamentos'));
  }
  return gravar((s) => {
    for (const l of deles) s.l.put({ ...l, cat: destino });
    // fixos vão junto; os já encerrados sem lançamentos e sem destino são só removidos
    if (dela.length) s.m.put({ chave: 'fixos', valor: valido ? fixos.map((f) => (f.cat === id ? { ...f, cat: destino } : f)) : fixos.filter((f) => f.cat !== id) });
    s.c.delete(id);
  });
}

// ---- Lançamentos ----
export const adicionarLancamentos = (lista) => gravar((s) => { for (const l of lista) s.l.add(l); });
export const atualizarLancamentos = (lista) => gravar((s) => { for (const l of lista) s.l.put(l); });
export const apagarLancamentos = (ids) => gravar((s) => { for (const id of ids) s.l.delete(id); });

// Várias mudanças juntas numa transação só (ex.: criar um gasto fixo e os lançamentos dele).
export const operar = ({ add = [], put = [], del = [], meta = {} }) => gravar((s) => {
  for (const l of add) s.l.add(l);
  for (const l of put) s.l.put(l);
  for (const id of del) s.l.delete(id);
  for (const [chave, valor] of Object.entries(meta)) s.m.put({ chave, valor });
});

// ---- Backup ----
export function montarBackup() {
  return {
    app: 'goodcoin', formato: FORMATO, exportadoEm: new Date().toISOString(),
    categorias: dados.categorias, lancamentos: dados.lancamentos,
    config: { diaInicio: dados.meta.diaInicio ?? 4 }, alertas: dados.meta.alertas ?? {}, renda: dados.meta.renda ?? [], fixos: dados.meta.fixos ?? [],
  };
}

// Confere o arquivo inteiro antes de tocar em qualquer dado. Devolve a mensagem do problema, ou ''.
export function validarBackup(o) {
  const data = /^\d{4}-\d{2}-\d{2}$/;
  const mes = /^\d{4}-\d{2}$/;
  const inteiro = (n, min = 0) => Number.isInteger(n) && n >= min;
  if (!o || o.app !== 'goodcoin' || !inteiro(o.formato, 1)) return 'Esse arquivo não é um backup do GoodCoin';
  if (o.formato > FORMATO) return 'Esse backup é de uma versão mais nova do app. Atualize o app e tente de novo';
  if (!Array.isArray(o.categorias) || !Array.isArray(o.lancamentos)) return 'O backup está incompleto';
  const ids = new Set();
  for (const c of o.categorias) {
    if (!inteiro(c.id, 1) || typeof c.nome !== 'string' || !c.nome || typeof c.cor !== 'string' || typeof c.icone !== 'string'
      || !inteiro(c.ordem) || !Array.isArray(c.limites) || !c.limites.length
      || c.limites.some((l) => !(l.desde === '0000-00-00' || data.test(l.desde)) || !inteiro(l.valor))) return 'Uma categoria do backup está com defeito';
    ids.add(c.id);
  }
  if (ids.size !== o.categorias.length) return 'O backup tem categorias repetidas';
  const lids = new Set();
  for (const l of o.lancamentos) {
    if (!inteiro(l.id, 1) || !data.test(l.data) || !inteiro(l.valor, 1) || !ids.has(l.cat) || typeof l.obs !== 'string') return 'Um lançamento do backup está com defeito';
    if (l.grupo !== undefined && (typeof l.grupo !== 'string' || !inteiro(l.pi, 1) || !inteiro(l.pn, 2) || l.pi > l.pn)) return 'Uma parcela do backup está com defeito';
    if (l.fixo !== undefined && (!inteiro(l.fixo, 1) || !mes.test(l.fixoCiclo))) return 'Um gasto fixo do backup está com defeito';
    lids.add(l.id);
  }
  if (lids.size !== o.lancamentos.length) return 'O backup tem lançamentos repetidos';
  if (o.renda !== undefined && (!Array.isArray(o.renda) || o.renda.some((f) => typeof f.nome !== 'string' || !f.nome || !inteiro(f.valor, 1) || !Number.isFinite(f.id)))) return 'A renda do backup está com defeito';
  if (o.fixos !== undefined && (!Array.isArray(o.fixos) || o.fixos.some((f) => !inteiro(f.id, 1) || !inteiro(f.valor, 1) || !ids.has(f.cat)
    || typeof f.obs !== 'string' || !inteiro(f.dia, 1) || f.dia > 31 || !mes.test(f.desde) || !(f.ate === null || mes.test(f.ate))
    || !Array.isArray(f.pulados) || f.pulados.some((p) => !mes.test(p))))) return 'Um gasto fixo do backup está com defeito';
  const d = o.config?.diaInicio;
  if (d !== undefined && !(inteiro(d, 1) && d <= 28)) return 'O dia de início do backup é inválido';
  return '';
}

// Substitui tudo pelo conteúdo do backup (já validado), numa transação só.
export function importar(o) {
  return gravar((s) => {
    s.c.clear(); s.l.clear();
    for (const c of o.categorias) s.c.put(c);
    for (const l of o.lancamentos) s.l.put(l);
    s.m.put({ chave: 'diaInicio', valor: o.config?.diaInicio ?? 4 });
    s.m.put({ chave: 'alertas', valor: o.alertas ?? {} });
    s.m.put({ chave: 'renda', valor: o.renda ?? [] });
    s.m.put({ chave: 'fixos', valor: o.fixos ?? [] });
    s.m.put({ chave: 'alterado', valor: false }); // o que está no app agora é igual ao backup
  }, { alterou: false });
}
