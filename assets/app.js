(() => {
  'use strict';

  const TIPOS = {
    'criou': { rotulo: 'Criou imposto', curto: 'Criados', cor: 'var(--t-criou)', det: 'tributo ou cobrança nova' },
    'aumentou': { rotulo: 'Aumentou imposto', curto: 'Aumentados', cor: 'var(--t-aumentou)', det: 'alíquota maior ou volta de cobrança' },
    'cortou-beneficio': { rotulo: 'Cortou benefício', curto: 'Benefícios cortados', cor: 'var(--t-cortou)', det: 'fim de isenção ou desconto' },
    'reduziu': { rotulo: 'Reduziu imposto', curto: 'Reduzidos', cor: 'var(--t-reduziu)', det: 'isenção ou alíquota menor' },
    'nao-vingou': { rotulo: 'Não vingou', curto: 'Não vingaram', cor: 'var(--t-nao)', det: 'derrubado ou perdeu a validade' },
    'regra': { rotulo: 'Mudança de regra', curto: 'Outras regras', cor: 'var(--t-regra)', det: 'não é imposto, mas afeta a arrecadação' },
  };
  const AUMENTOS = ['criou', 'aumentou', 'cortou-beneficio'];
  const FINALIZADOS = ['encerrado', 'derrubado', 'caducou'];
  const STATUS = {
    'vigente': 'Em vigor', 'encerrado': 'Encerrado', 'derrubado': 'Derrubado', 'caducou': 'Perdeu a validade',
    'em-transicao': 'Em transição', 'suspenso': 'Suspenso', 'em-tramitacao': 'Em votação',
  };
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

  const $ = (s) => document.querySelector(s);

  // Logo: parada, é a bandeira completa. A cada 8s (e ao passar o mouse) a barra sobe,
  // deixando a bandeira só em contorno, e desce, devolvendo a cor. Bandeira vai de y=12 a y=32.
  (() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cortes = document.querySelectorAll('.logo-corte');
    const barra = document.querySelector('.logo .barra');
    if (cortes.length !== 2 || !barra) return;
    const DUR = 2400, A = 10; // barra vai de y=32 (base) a y=12 (topo): fica dentro da bandeira, longe dos cantos
    const suave = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
    let inicio = null, rodando = false;
    const quadro = (t) => {
      inicio ??= t;
      const p = Math.min(1, (t - inicio) / DUR);
      const dy = A - 2 * A * suave(p < 0.5 ? p * 2 : 2 - p * 2);
      cortes[0].setAttribute('y', -22 + dy);
      cortes[1].setAttribute('y', 22 + dy);
      barra.setAttribute('transform', `translate(0 ${dy})`);
      barra.setAttribute('opacity', Math.min(1, p / 0.08, (1 - p) / 0.08));
      if (p < 1) requestAnimationFrame(quadro); else { inicio = null; rodando = false; }
    };
    const tocar = () => { if (rodando || document.hidden) return; rodando = true; requestAnimationFrame(quadro); };
    setInterval(tocar, 8000);
    document.querySelector('.marca').addEventListener('mouseenter', tocar);
    setTimeout(tocar, 600);
  })();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, casas = 1) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });

  let glossario = new Map();

  // [[Termo]] ou [[Termo|texto]] vira um botão que abre a explicação.
  function rich(texto) {
    return esc(texto).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, termo, rotulo) =>
      `<button type="button" class="termo" data-termo="${esc(termo.trim())}">${rotulo || termo}</button>`);
  }

  function link(f) {
    return `<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.nome)}</a>`;
  }

  function dataBR(d) {
    const [a, m, dia] = d.split('-');
    return dia ? `${Number(dia)} ${MESES[m - 1]} ${a}` : `${MESES[m - 1]} ${a}`;
  }

  async function carregar(nome) {
    const res = await fetch(`data/${nome}.json?v=${Date.now().toString().slice(0, -5)}`);
    if (!res.ok) throw new Error(nome);
    return res.json();
  }

  // ---------- Contexto ----------
  function renderContexto(ctx, ind) {
    const atual = new Date(ind.atualizadoEm);
    $('#selo-atualizado').textContent = `Atualizado em ${atual.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric', timeZone: 'America/Recife' })}`;
    const g = ctx.governoAtual;
    const ini = new Date(g.inicio), fim = new Date(g.fim);
    const pct = Math.round(Math.min(1, Math.max(0, (Date.now() - ini) / (fim - ini))) * 100);
    const ico = (d) => `<span class="ctx-ico" aria-hidden="true"><svg viewBox="0 0 24 24">${d}</svg></span>`;
    let html = `<article class="ctx-card">
      <p class="ctx-rot">${ico('<path d="M3 21h18M5 21V10M19 21V10M9.5 21V10M14.5 21V10M2.5 10 12 3.5 21.5 10z"/>')}Quem governa</p>
      <p class="ctx-titulo">${esc(g.presidente)} <span>(${esc(g.partido)})</span></p>
      <div class="ctx-barra" role="img" aria-label="${pct}% do mandato ${esc(g.mandato)} já passou"><i style="width:${pct}%"></i></div>
      <p class="ctx-meta"><span>Mandato ${esc(g.mandato)}</span><span>${pct}% já passou</span></p>
      <p class="ctx-txt">${esc(ctx.baseComparacao.explicacao)}</p>
    </article>`;
    if (ctx.aviso) {
      html += `<article class="ctx-card">
        <p class="ctx-rot">${ico('<path d="M4 13h16v8H4zM8 13V4h8v9M10.5 8.5l1.5 1.5 3-3"/>')}${esc(ctx.avisoTitulo || 'Aviso')}</p>
        <p class="ctx-txt">${rich(ctx.aviso)}</p>
        ${ctx.avisoFonte ? `<p class="ctx-fonte">Fonte: ${link(ctx.avisoFonte)}</p>` : ''}
      </article>`;
    }
    $('#contexto').innerHTML = html;
    $('#explicacao-base').textContent = ctx.baseComparacao.explicacao;
    $('#resumo-sub').innerHTML = `Os principais números do país hoje, comparados com <b>${esc(ctx.baseComparacao.rotulo)}</b>. Verde quando melhorou, vermelho quando piorou e cinza quando depende do ponto de vista.`;
  }

  // ---------- Indicadores ----------
  function valorFmt(i, v) {
    const n = fmt(v, i.casas ?? 1);
    if (i.unidade === 'R$ bi') return { num: (v < 0 ? '−' : '') + 'R$ ' + fmt(Math.abs(v), i.casas ?? 1), un: 'bi' };
    if (i.prefixo) return { num: 'R$ ' + n, un: '' };
    if (i.unidade === '%') return { num: n + '%', un: '' };
    return { num: n, un: i.unidade };
  }

  function avaliar(i) {
    const delta = i.valor - i.valorAntes;
    const rel = Math.abs(delta) / Math.max(Math.abs(i.valorAntes), 1e-9);
    const sobe = delta > 0;
    const parado = Math.abs(delta) < 1e-9;
    if (i.melhorQuando === 'neutro') {
      return parado ? { classe: 'neutro', icone: 'igual', texto: 'Igual' }
        : { classe: 'neutro', icone: sobe ? 'subiu' : 'caiu', texto: sobe ? 'Subiu' : 'Caiu' };
    }
    let melhorou = i.melhorQuando === 'menor' ? delta < 0 : delta > 0;
    if (i.id === 'salario' && Number.isFinite(i.ganhoReal)) melhorou = i.ganhoReal > 0;
    if (rel < 0.01 && i.id !== 'salario') return { classe: 'neutro', icone: 'igual', texto: parado ? 'Igual' : 'Estável' };
    return melhorou ? { classe: 'bom', icone: 'bom', texto: 'Melhorou' } : { classe: 'ruim', icone: 'ruim', texto: 'Piorou' };
  }

  // Ícones dos selos: o selo diz se foi bom ou ruim; a direção do número fica na frase do cartão.
  const ICONES = {
    bom: '<path d="M4 12.5l5 5L20 6.5"/>',
    ruim: '<path d="M12 4 2.5 20h19L12 4z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    igual: '<path d="M5 9h14M5 15h14"/>',
    subiu: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
    caiu: '<path d="M12 5v14M5.5 12.5 12 19l6.5-6.5"/>',
  };
  const selo = (a) => `<span class="badge ${a.classe}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[a.icone]}</svg>${a.texto}</span>`;
  function variacao(i, antes = i.valorAntes, depois = i.valor) {
    const d = depois - antes;
    const sinal = d > 0 ? '+' : d < 0 ? '−' : '';
    if (Math.abs(d) < 1e-9) return 'sem mudança';
    if (i.unidade === '%' || i.unidade.startsWith('% ')) return `${sinal}${fmt(Math.abs(d), i.casas ?? 1)} ponto${Math.abs(d) >= 2 ? 's' : ''}`;
    if (i.unidade === 'R$ bi') return `${sinal}R$ ${fmt(Math.abs(d), 1)} bi`;
    const pct = (d / Math.abs(antes)) * 100;
    return `${sinal}${fmt(Math.abs(pct), 1)}%`;
  }

  // Contexto que o número sozinho esconde, para ler sem tirar conclusão apressada.
  function naoMostra(i) {
    if (!i.naoMostra?.length) return '';
    return `<details class="nao-mostra"><summary>O que esse número não mostra <span>${i.naoMostra.length}</span></summary><ul>${i.naoMostra.map((n) =>
      `<li>${rich(n.texto)}${n.fonte ? ` <span class="nm-fonte">Fonte: ${link(n.fonte)}</span>` : ''}</li>`).join('')}</ul></details>`;
  }

  function componentes(i) {
    const c = i.componentes;
    if (!c) return '';
    const pct = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), 1)}%`;
    return `<div class="componentes"><p class="comp-tit">${esc(c.titulo)}</p><table>
      <thead><tr><th scope="col"><span class="sr">Item</span></th>${c.anos.map((a) => `<th scope="col">${esc(a)}</th>`).join('')}</tr></thead>
      <tbody>${c.linhas.map(([nome, vs]) => `<tr><th scope="row">${esc(nome)}</th>${vs.map((v) => `<td class="${v < 0 ? 'neg' : ''}">${pct(v)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table><p class="nm-fonte">Fonte: ${link(c.fonte)}</p></div>`;
  }

  // ---------- Gráficos dos indicadores ----------
  const PERIODOS = [['7d', '7 dias', 7], ['30d', '30 dias', 30], ['12m', '12 meses', 365], ['gov', 'Governos', null]];
  let historico = { series: {} };
  let governos = null;
  const periodos = {}; // período escolhido em cada cartão
  const graficos = new Map(); // pontos desenhados, para o toque/hover

  const tempo = (d) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +(d.slice(8, 10) || 1));
  const valorTxt = (i, v) => { const f = valorFmt(i, v); return f.num + (f.un ? ' ' + f.un : ''); };

  function recorte(s, dias) {
    const ultimo = s.pontos.at(-1)[0];
    const corte = dias ? new Date(tempo(ultimo) - dias * 864e5).toISOString().slice(0, ultimo.length) : governos.anterior.inicio.slice(0, ultimo.length);
    const pts = s.pontos.filter(([d]) => d >= corte);
    const antes = s.pontos.filter(([d]) => d < corte).at(-1);
    // Série em degrau (Selic): o valor do início do período é o último antes dele.
    if (s.degrau && antes && (!pts.length || pts[0][0] > corte)) pts.unshift([corte, antes[1]]);
    return pts;
  }

  function grafico(i) {
    const s = historico.series[i.id];
    const opcoes = PERIODOS.filter(([id]) => !s.mensal || id === '12m' || id === 'gov');
    const p = periodos[i.id] || '12m';
    const [, rotulo, dias] = opcoes.find(([id]) => id === p);
    const pts = recorte(s, dias);
    if (pts.length < 2) return '';

    const t0 = tempo(pts[0][0]), t1 = tempo(pts.at(-1)[0]);
    const vs = pts.map((x) => x[1]);
    let min = Math.min(...vs), max = Math.max(...vs);
    const folga = (max - min) * 0.12 || Math.abs(max) * 0.05 || 1;
    min -= folga; max += folga;
    const x = (d) => ((tempo(d) - t0) / (t1 - t0 || 1)) * 100;
    const y = (v) => 100 - ((v - min) / (max - min)) * 100;
    const linha = (lista) => lista.map(([d, v], k) => {
      const px = x(d).toFixed(2), py = y(v).toFixed(2);
      return !k ? `M${px} ${py}` : s.degrau ? `H${px}V${py}` : `L${px} ${py}`;
    }).join('');
    graficos.set(i.id, pts.map(([d, v]) => [x(d), y(v), d, v]));

    let caminhos, resumo, eixo;
    if (p === 'gov') {
      const fim = governos.anterior.fim.slice(0, pts[0][0].length);
      const ant = pts.filter(([d]) => d <= fim);
      const atu = [ant.at(-1), ...pts.filter(([d]) => d > fim)];
      const xf = x(atu[0][0]).toFixed(2);
      caminhos = `<line class="divisa" x1="${xf}" x2="${xf}" y1="0" y2="100"/><path class="anterior" d="${linha(ant)}"/><path class="atual" d="${linha(atu)}"/>`;
      const linhaGov = (g, lista, classe) => `<p><i class="leg ${classe}"></i>${esc(g.presidente)} (${esc(g.mandato)}): <b>${variacao(i, lista[0][1], lista.at(-1)[1])}</b> <span>de ${valorTxt(i, lista[0][1])} para ${valorTxt(i, lista.at(-1)[1])}</span></p>`;
      resumo = linhaGov(governos.anterior, ant, 'anterior') + linhaGov({ ...governos.atual, mandato: `${governos.atual.inicio.slice(0, 4)} até hoje` }, atu, 'atual');
      eixo = `<span>${pts[0][0].slice(0, 4)}</span><span style="left:${xf}%">${governos.atual.inicio.slice(0, 4)}</span><span>hoje</span>`;
    } else {
      caminhos = `<path class="atual" d="${linha(pts)}"/>`;
      resumo = `<p>Em ${rotulo}: <b>${variacao(i, pts[0][1], pts.at(-1)[1])}</b> <span>de ${valorTxt(i, pts[0][1])} para ${valorTxt(i, pts.at(-1)[1])}</span></p>`;
      eixo = `<span>${dataBR(pts[0][0])}</span><span>${dataBR(pts.at(-1)[0])}</span>`;
    }

    return `<div class="periodos" role="group" aria-label="Período do gráfico">${opcoes.map(([id, r]) =>
        `<button type="button" data-ind="${i.id}" data-periodo="${id}" aria-pressed="${id === p}">${r}</button>`).join('')}</div>
      <div class="graf-area" data-graf="${i.id}">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="${esc(i.nome)} em ${rotulo}">${caminhos}</svg>
        <i class="graf-dot" hidden></i>
      </div>
      <div class="graf-eixo${p === 'gov' ? ' gov' : ''}">${eixo}</div>
      <div class="graf-resumo" data-resumo="${i.id}">${resumo}</div>`;
  }

  // Toque ou mouse no gráfico: mostra o valor do dia mais próximo.
  function mostrarPonto(area, clientX) {
    const id = area.dataset.graf;
    const i = indicadoresPorId.get(id);
    const pts = graficos.get(id);
    const r = area.getBoundingClientRect();
    const alvo = ((clientX - r.left) / r.width) * 100;
    const [px, py, d, v] = pts.reduce((a, b) => (Math.abs(b[0] - alvo) < Math.abs(a[0] - alvo) ? b : a));
    const dot = area.querySelector('.graf-dot');
    dot.hidden = false;
    dot.style.left = `${px}%`;
    dot.style.top = `${py}%`;
    const box = document.querySelector(`[data-resumo="${id}"]`);
    if (!box.dataset.original) box.dataset.original = box.innerHTML;
    box.innerHTML = `<p><b>${valorTxt(i, v)}</b> <span>em ${dataBR(d)}</span></p>`;
  }
  function esconderPonto(area) {
    area.querySelector('.graf-dot').hidden = true;
    const box = document.querySelector(`[data-resumo="${area.dataset.graf}"]`);
    if (box.dataset.original) { box.innerHTML = box.dataset.original; delete box.dataset.original; }
  }
  const indicadoresPorId = new Map();

  // Mini gráfico dos últimos 12 meses, só para dar a ideia da tendência no cartão.
  function spark(i) {
    const s = historico.series[i.id];
    if (!s) return '';
    const pts = recorte(s, 365);
    if (pts.length < 2) return '';
    const t0 = tempo(pts[0][0]), t1 = tempo(pts.at(-1)[0]);
    const vs = pts.map((p) => p[1]);
    const min = Math.min(...vs), max = Math.max(...vs);
    const x = (d) => (((tempo(d) - t0) / (t1 - t0 || 1)) * 100).toFixed(2);
    const y = (v) => (max === min ? 16 : 30 - ((v - min) / (max - min)) * 28).toFixed(2);
    const d = pts.map(([dt, v], k) => (!k ? `M${x(dt)} ${y(v)}` : s.degrau ? `H${x(dt)}V${y(v)}` : `L${x(dt)} ${y(v)}`)).join('');
    return `<svg class="spark" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`;
  }
  const comNum = (f) => f.num + (f.un ? ' ' + esc(f.un) : '');
  function extraSalario(i) {
    if (i.id !== 'salario' || !Number.isFinite(i.ganhoReal)) return '';
    return `<p class="ind-extra${i.ganhoReal < 0 ? ' ruim' : ''}">${i.ganhoReal >= 0 ? 'Ganho' : 'Perda'} real de ${fmt(Math.abs(i.ganhoReal), 1)}% acima da inflação</p>`;
  }

  function renderIndicadores(ind) {
    $('#indicadores').innerHTML = ind.itens.map((i, k) => {
      indicadoresPorId.set(i.id, i);
      const a = avaliar(i);
      const v = valorFmt(i, i.valor);
      const dica = i.dica ? `<span class="dica"><button type="button" class="dica-btn" aria-label="O que é ${esc(i.nome)}?" aria-describedby="dica-${esc(i.id)}">?</button><span class="dica-txt" role="tooltip" id="dica-${esc(i.id)}">${esc(i.dica)}</span></span>` : '';
      return `<article class="card ind-card" style="--i:${k}">
        <div class="ind-topo"><div class="ind-nome-box"><h3 class="ind-nome">${esc(i.nome)}</h3>${dica}</div>${selo(a)}</div>
        <div><p class="ind-valor">${v.num}${v.un ? `<small>${esc(v.un)}</small>` : ''}</p><p class="ind-ref">${esc(i.referencia)}</p></div>
        ${spark(i)}
        <p class="ind-comp">Era <b>${comNum(valorFmt(i, i.valorAntes))}</b> em ${esc(i.referenciaAntes)} · <b>${variacao(i)}</b></p>
        ${extraSalario(i)}
        <button type="button" class="ind-mais" data-abrir="${esc(i.id)}">Entender esse número <span aria-hidden="true">→</span></button>
      </article>`;
    }).join('');
    if (ind.avisosColeta?.length) {
      $('#indicadores').insertAdjacentHTML('afterend', `<p class="avisos-coleta">Alguns números podem estar desatualizados: a fonte oficial não respondeu na última atualização.</p>`);
    }

    const acc = ind.inflacaoAcumuladaDesdeBase;
    if (acc && Number.isFinite(acc.valor)) {
      $('#nota-inflacao').innerHTML = `Inflação acumulada desde o início do mandato: <b>${fmt(acc.valor, 1)}%</b> (até ${esc(acc.ate)}). Ou seja, o que custava R$&nbsp;100 passou a custar R$&nbsp;${fmt(100 + acc.valor, 2)}.`;
    }
  }

  // ---------- Medidas ----------
  let medidas = [];
  let filtro = 'todos';

  function renderPlacar(dados) {
    const cont = Object.fromEntries(Object.keys(TIPOS).map((t) => [t, 0]));
    dados.itens.forEach((m) => { cont[m.tipo] = (cont[m.tipo] || 0) + 1; });
    const aumentos = dados.itens.filter((m) => AUMENTOS.includes(m.tipo));
    const finalizados = aumentos.filter((m) => FINALIZADOS.includes(m.status)).length;
    const reduz = cont['reduziu'];

    $('#nota-contagem').innerHTML = rich(dados.notaContagem);
    $('#placar').innerHTML =
      `<div class="destaque-soma"><b>${aumentos.length} medidas</b><span>aumentaram impostos de alguma forma desde 2023 (${finalizados} já encerradas). No mesmo período, ${reduz} medidas reduziram impostos.</span></div>` +
      Object.entries(TIPOS).map(([t, info]) =>
        `<div class="placar-item" style="--c:${info.cor}"><p class="placar-num">${cont[t]}</p><p class="placar-rot">${info.curto}</p><p class="placar-det">${info.det}</p></div>`
      ).join('');

    $('#nota-fontes-medidas').innerHTML = `Para comparar com outras contagens: ${dados.notaFontes.map(link).join(' · ')}.`;
  }

  function renderFiltros() {
    const cont = medidas.reduce((a, m) => ((a[m.tipo] = (a[m.tipo] || 0) + 1), a), {});
    const chips = [['todos', 'Todas', null, medidas.length], ...Object.entries(TIPOS).map(([t, i]) => [t, i.curto, i.cor, cont[t] || 0])];
    $('#filtros').innerHTML = chips.filter((c) => c[3] > 0).map(([id, rot, cor, n]) =>
      `<button type="button" class="chip" data-filtro="${id}" aria-pressed="${filtro === id}" ${cor ? `style="--c:${cor}"` : ''}>${cor ? '<i></i>' : ''}${esc(rot)} <span>${n}</span></button>`
    ).join('');
  }

  function situacao(m) {
    const rot = STATUS[m.status] || m.status;
    const txt = m.statusTexto || '';
    const norm = (x) => x.toLowerCase().replace(/[.\s]+$/, '');
    if (norm(txt) === norm(rot)) return `<span class="status">${esc(rot)}.</span>`;
    if (norm(txt).startsWith(norm(rot))) return `<span class="status">${esc(rot)}</span>${esc(txt.slice(rot.length))}`;
    return `<span class="status">${esc(rot)}.</span> ${esc(txt)}`;
  }

  function renderMedidas() {
    const lista = medidas
      .filter((m) => filtro === 'todos' || m.tipo === filtro)
      .sort((a, b) => b.data.localeCompare(a.data));
    if (!lista.length) { $('#medidas').innerHTML = '<li class="vazio">Nenhuma medida nesse filtro.</li>'; return; }
    let ano = null;
    $('#medidas').innerHTML = lista.map((m) => {
      const t = TIPOS[m.tipo];
      const a = m.data.slice(0, 4);
      const cab = a !== ano ? `<li class="ano" aria-hidden="false">${a}</li>` : '';
      ano = a;
      return `${cab}<li class="medida" style="--c:${t.cor}">
        <div>
          <div class="medida-meta"><span class="tag">${esc(t.rotulo)}</span><time datetime="${esc(m.data)}">${dataBR(m.data)}</time></div>
          <h3>${esc(m.titulo)}</h3>
          <p class="medida-resumo">${rich(m.resumo)}</p>
          <dl class="medida-info">
            <div><dt>Quem sente: </dt><dd>${esc(m.quemSente)}</dd></div>
            <div><dt>Situação: </dt><dd>${situacao(m)}</dd></div>
            <div><dt>Norma: </dt><dd>${esc(m.instrumento)}</dd></div>
          </dl>
          <p class="medida-fontes">${m.fontes.map(link).join('')}</p>
        </div>
      </li>`;
    }).join('');
  }

  // ---------- Decisões e previsões ----------
  const TIPOS_DEC = {
    decisao: { rotulo: 'Decisões', cor: 'var(--t-regra)', campos: [['quemGanha', 'Quem ganha'], ['quemPerde', 'Quem perde'], ['instrumento', 'Norma']] },
    projecao: { rotulo: 'Previsões', cor: 'var(--muted)', campos: [['quem', 'Quem prevê'], ['contraponto', 'O que outras fontes dizem']] },
  };
  let decisoes = [];
  let filtroDec = 'todos';
  function renderDecisoes() {
    const cont = decisoes.reduce((a, d) => ((a[d.tipo] = (a[d.tipo] || 0) + 1), a), {});
    $('#filtros-decisoes').innerHTML = [['todos', 'Todas', null, decisoes.length], ...Object.entries(TIPOS_DEC).map(([t, i]) => [t, i.rotulo, i.cor, cont[t] || 0])]
      .filter((c) => c[3] > 0).map(([id, rot, cor, n]) =>
        `<button type="button" class="chip" data-filtro-dec="${id}" aria-pressed="${filtroDec === id}" ${cor ? `style="--c:${cor}"` : ''}>${cor ? '<i></i>' : ''}${esc(rot)} <span>${n}</span></button>`).join('');
    $('#decisoes-lista').innerHTML = decisoes
      .filter((d) => filtroDec === 'todos' || d.tipo === filtroDec)
      .sort((a, b) => b.data.localeCompare(a.data))
      .map((d) => {
        const t = TIPOS_DEC[d.tipo];
        return `<li class="medida" style="--c:${t.cor}"><div>
          <div class="medida-meta"><span class="tag">${d.tipo === 'projecao' ? 'Previsão' : 'Decisão'} · ${esc(d.area)}</span><time datetime="${esc(d.data)}">${dataBR(d.data)}</time></div>
          <h3>${esc(d.titulo)}</h3>
          <p class="medida-resumo">${rich(d.resumo)}</p>
          <dl class="medida-info medida-info-bloco">${t.campos.map(([c, r]) => `<div><dt>${r}: </dt><dd>${rich(d[c])}</dd></div>`).join('')}</dl>
          <p class="medida-fontes">${d.fontes.map(link).join('')}</p>
        </div></li>`;
      }).join('');
  }

  // ---------- Gastos ----------
  function renderGastos(g) {
    $('#gastos-titulo').textContent = g.titulo;
    $('#gastos-intro').innerHTML = rich(g.intro);
    const max = Math.max(...g.itens.map((i) => i.valorBi));
    $('#lista-gastos').innerHTML = g.itens.map((i) => {
      const porPessoa = (i.valorBi * 1e9) / g.populacao;
      const bi = i.valorBi >= 1000 ? `R$ ${fmt(i.valorBi / 1000, 2)} tri` : `R$ ${fmt(i.valorBi, 1)} bi`;
      return `<div class="gasto">
        <p class="gasto-nome">${esc(i.nome)}</p>
        <p class="gasto-val"><b>${bi}</b><span>R$ ${fmt(porPessoa, 0)} por brasileiro/ano</span></p>
        <div class="barra" aria-hidden="true"><i style="--w:${((i.valorBi / max) * 100).toFixed(1)}%"></i></div>
        <p class="gasto-exp">${rich(i.explicacao)}</p>
      </div>`;
    }).join('');
    $('#notas-gastos').innerHTML = `<p>${rich(g.notaRolagem)}</p><p>${rich(g.notaSobreposicao)}</p><p>Fontes: ${g.fontes.map(link).join(' · ')}</p>`;
  }

  // ---------- Tributos ----------
  let tributos = [];
  let esfera = 'Todas';
  function renderTributos() {
    const esferas = ['Todas', 'Federal', 'Estadual', 'Municipal'];
    $('#filtros-esfera').innerHTML = esferas.map((e) =>
      `<button type="button" class="chip" data-esfera="${e}" aria-pressed="${esfera === e}">${e}</button>`).join('');
    $('#lista-tributos').innerHTML = tributos
      .filter((t) => esfera === 'Todas' || t.esfera.includes(esfera))
      .map((t) => `<article class="card tributo">
        <div class="tributo-topo"><span class="sigla">${esc(t.sigla)}</span><span class="esfera">${esc(t.esfera)}</span></div>
        <p class="tributo-nome">${esc(t.nome)}</p>
        <p>${rich(t.oQueE)}</p>
        ${t.exemplo ? `<p class="ex">${rich(t.exemplo)}</p>` : ''}
        ${t.reforma ? `<p class="ref"><b>Reforma tributária:</b> ${rich(t.reforma)}</p>` : ''}
      </article>`).join('');
  }

  // ---------- Glossário ----------
  const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function renderGlossario(lista, busca = '') {
    const q = norm(busca.trim());
    const itens = lista.filter((g) => !q || norm(g.termo + ' ' + g.definicao + ' ' + (g.aliases || []).join(' ')).includes(q));
    $('#lista-glossario').innerHTML = itens.length
      ? itens.map((g) => `<div id="termo-${esc(norm(g.termo).replace(/[^a-z0-9]+/g, '-'))}"><dt>${esc(g.termo)}</dt><dd>${esc(g.definicao)}</dd></div>`).join('')
      : '<p class="vazio">Nenhum termo encontrado.</p>';
  }

  function renderChangelog(c) {
    $('#changelog').innerHTML = c.itens.slice(0, 6).map((i) =>
      `<li><time datetime="${esc(i.data)}">${dataBR(i.data)}</time>${esc(i.texto)}</li>`).join('');
  }

  // ---------- Janela de detalhe do indicador ----------
  const detalhe = $('#detalhe');
  function abrirDetalhe(id) {
    const i = indicadoresPorId.get(id);
    if (!i) return;
    const a = avaliar(i);
    const v = valorFmt(i, i.valor);
    $('#detalhe-corpo').innerHTML = `
      <div class="det-topo"><h2 id="detalhe-titulo">${esc(i.nome)}</h2><button type="button" class="det-fechar" data-fechar aria-label="Fechar">×</button></div>
      <div class="ind-topo"><div><p class="ind-valor">${v.num}${v.un ? `<small>${esc(v.un)}</small>` : ''}</p><p class="ind-ref">${esc(i.referencia)}</p></div>${selo(a)}</div>
      <p class="det-exp">${rich(i.explicacao)}</p>
      <div class="ind-comp"><span>Em ${esc(i.referenciaAntes)}: <b>${comNum(valorFmt(i, i.valorAntes))}</b></span><b class="var">${variacao(i)}</b></div>
      ${extraSalario(i)}
      ${historico.series[i.id] ? `<div class="graf" data-graf-box="${esc(i.id)}">${grafico(i)}</div>` : ''}
      ${componentes(i)}
      ${naoMostra(i)}
      <p class="fonte">Fonte: ${link(i.fonte)}${i.verificadoEm ? ` · Conferido em ${esc(i.verificadoEm)}` : ''}</p>`;
    detalhe.showModal();
    detalhe.scrollTop = 0;
  }
  detalhe.addEventListener('close', fecharTermo);
  // Clique fora da caixa (no fundo escuro) fecha.
  detalhe.addEventListener('click', (e) => { if (e.target === detalhe) detalhe.close(); });

  // ---------- Popover ----------
  const pop = $('#popover');
  let aberto = null;
  function abrirTermo(btn) {
    const nome = btn.dataset.termo;
    const g = glossario.get(nome.toLowerCase());
    if (!g) return;
    $('#popover-termo').textContent = g.termo;
    $('#popover-def').textContent = g.definicao;
    // Dentro da janela de detalhe, o popover precisa morar nela para ficar por cima.
    const casa = btn.closest('dialog') || document.body;
    if (pop.parentElement !== casa) casa.append(pop);
    pop.hidden = false;
    const r = btn.getBoundingClientRect();
    const w = pop.offsetWidth;
    pop.style.left = `${Math.min(Math.max(16, r.left), document.documentElement.clientWidth - w - 16)}px`;
    pop.style.top = `${r.bottom + 8}px`;
    aberto = btn;
    btn.setAttribute('aria-expanded', 'true');
  }
  function fecharTermo() {
    if (!aberto) return;
    pop.hidden = true;
    aberto.setAttribute('aria-expanded', 'false');
    aberto = null;
  }

  document.addEventListener('click', (e) => {
    const termo = e.target.closest('.termo');
    if (termo) { e.preventDefault(); aberto === termo ? fecharTermo() : (fecharTermo(), abrirTermo(termo)); return; }
    if (!e.target.closest('#popover')) fecharTermo();
    // "?" no toque: abre e fecha a dica (no mouse ela já aparece no hover).
    const dicaBtn = e.target.closest('.dica-btn');
    document.querySelectorAll('.dica.aberta').forEach((d) => { if (d !== dicaBtn?.parentElement) d.classList.remove('aberta'); });
    if (dicaBtn) { dicaBtn.parentElement.classList.toggle('aberta'); return; }
    const abrir = e.target.closest('[data-abrir]');
    if (abrir) { abrirDetalhe(abrir.dataset.abrir); return; }
    if (e.target.closest('[data-fechar]')) { detalhe.close(); return; }
    const chip = e.target.closest('[data-filtro]');
    if (chip) { filtro = chip.dataset.filtro; renderFiltros(); renderMedidas(); }
    const per = e.target.closest('[data-periodo]');
    if (per) {
      periodos[per.dataset.ind] = per.dataset.periodo;
      document.querySelector(`[data-graf-box="${per.dataset.ind}"]`).innerHTML = grafico(indicadoresPorId.get(per.dataset.ind));
    }
    const dec = e.target.closest('[data-filtro-dec]');
    if (dec) { filtroDec = dec.dataset.filtroDec; renderDecisoes(); }
    const esf = e.target.closest('[data-esfera]');
    if (esf) { esfera = esf.dataset.esfera; renderTributos(); }
  });
  function ponteiro(e) {
    const area = e.target.closest('.graf-area');
    document.querySelectorAll('.graf-area').forEach((a) => { if (a !== area && !a.querySelector('.graf-dot').hidden) esconderPonto(a); });
    if (area) mostrarPonto(area, e.clientX);
  }
  document.addEventListener('pointermove', ponteiro);
  document.addEventListener('pointerdown', ponteiro);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    fecharTermo();
    document.querySelectorAll('.dica.aberta').forEach((d) => d.classList.remove('aberta'));
  });
  window.addEventListener('resize', fecharTermo);
  // Popover é fixo na tela: ao rolar, fecha para não ficar solto.
  document.addEventListener('scroll', fecharTermo, { capture: true, passive: true });

  // ---------- Menu: marca a seção visível ----------
  (() => {
    const links = new Map([...document.querySelectorAll('.nav a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]));
    const nav = $('.nav');
    let atual = null;
    const marcar = (id) => {
      if (id === atual) return;
      atual = id;
      links.forEach((a, k) => (k === id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
      const a = links.get(id);
      // No celular o menu rola de lado: mantém o item ativo à vista sem mexer na rolagem da página.
      if (a && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - nav.offsetLeft - 12 });
    };
    // Conta como "atual" a seção que cruza uma faixa logo abaixo do topo.
    const obs = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => { if (e.isIntersecting) marcar(e.target.id); });
    }, { rootMargin: '-30% 0px -65% 0px' });
    links.forEach((_, id) => { const s = document.getElementById(id); if (s) obs.observe(s); });
    // No topo da página, nada fica marcado.
    addEventListener('scroll', () => { if (scrollY < 200) { links.forEach((a) => a.removeAttribute('aria-current')); atual = null; } }, { passive: true });
  })();

  // ---------- Início ----------
  (async () => {
    try {
      const [ctx, ind, med, gas, tri, glo, chg, dec, his] = await Promise.all([
        ...['contexto', 'indicadores', 'medidas', 'gastos', 'tributos', 'glossario', 'changelog', 'decisoes'].map(carregar),
        carregar('historico').catch(() => ({ series: {} })), // sem histórico, os cartões ficam sem gráfico
      ]);
      historico = his;
      governos = { atual: ctx.governoAtual, anterior: ctx.governoAnterior };
      glo.itens.forEach((g) => {
        glossario.set(g.termo.toLowerCase(), g);
        (g.aliases || []).forEach((a) => glossario.set(a.toLowerCase(), g));
      });
      renderContexto(ctx, ind);
      renderIndicadores(ind);
      medidas = med.itens;
      renderPlacar(med);
      renderFiltros();
      renderMedidas();
      decisoes = dec.itens;
      $('#decisoes-intro').innerHTML = rich(dec.intro);
      renderDecisoes();
      renderGastos(gas);
      tributos = tri.itens;
      $('#tributos-intro').textContent = tri.intro;
      renderTributos();
      const ordenado = [...glo.itens].sort((a, b) => a.termo.localeCompare(b.termo, 'pt-BR'));
      renderGlossario(ordenado);
      $('#busca-glossario').addEventListener('input', (e) => renderGlossario(ordenado, e.target.value));
      renderChangelog(chg);
    } catch (e) {
      console.error(e);
      $('#selo-atualizado').textContent = 'Não foi possível carregar os dados. Tente recarregar a página.';
    }
  })();
})();
