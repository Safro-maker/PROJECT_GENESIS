// Annual observations and the current month share one axis. Missing states are gaps, not zeros.
(() => {
  'use strict';

  function observations(history, now, years = 0) {
    return history.filter(s => s.month < now.month && (!years || s.month >= now.month - years * 12))
      .concat(now);
  }

  function change(values, relative) {
    const first = values[0], last = values.at(-1);
    if (values.length < 2 || !Number.isFinite(first) || !Number.isFinite(last)) return null;
    if (!relative || first === last) return last - first;
    return first ? 100 * (last - first) / first : null;
  }

  function domain(values, integer, bounded) {
    let min = Infinity, max = -Infinity;
    for (const value of values) {
      if (!Number.isFinite(value)) continue;
      min = Math.min(min, value);
      max = Math.max(max, value);
    }
    if (!Number.isFinite(min)) return {min: 0, max: 1, step: 0.25};
    const span = max - min || Math.max(1, max / 20);
    const power = 10 ** Math.floor(Math.log10(span / 4));
    const base = [1, 1.5, 2, 2.5, 4, 5, 8, 10].find(n => n * power >= span / 4) || 10;
    const step = integer ? Math.ceil(base * power) : base * power;
    return {
      min: Math.max(0, Math.floor((min - span / 20) / step) * step),
      max: Math.min(bounded ? 100 : Infinity, Math.ceil((max + span / 20) / step) * step), step
    };
  }

  function linePath(values, x, y, steps = false) {
    let path = '', moving = true;
    values.forEach((v, i) => {
      if (!Number.isFinite(v)) { moving = true; return; }
      const px = +x(i).toFixed(2), py = +y(v).toFixed(2);
      path += moving ? 'M' + px + ',' + py : steps ? 'H' + px + 'V' + py : 'L' + px + ',' + py;
      moving = false;
    });
    return path;
  }

  function nearest(samples, month) {
    let lo = 0, hi = samples.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (samples[mid].month < month) lo = mid + 1;
      else hi = mid;
    }
    return lo > 0 && month - samples[lo - 1].month < samples[lo].month - month ? lo - 1 : lo;
  }

  function mount(container, state, lang, selected, select) {
    const {icon, flag, fmt, esc, date} = globalThis.UI;
    const t = (ru, en) => lang ? en : ru;
    const now = globalThis.Engine.stats(state);
    const history = state.history.filter(o => Number.isSafeInteger(o?.month) && o.month >= 0 && o.world && Array.isArray(o.nations));
    const timeline = observations(history, now);
    let cutoff = now;
    const plurals = new Intl.PluralRules(t('ru', 'en'));
    const year = m => 2000 + Math.floor(m / 12);
    const colors = ['#38D9C5', '#E2B676', '#93B6FF', '#E993AA'];
    const bn = t('млрд $', '$bn'), pts = t('из 100', '/ 100');
    const metrics = {
      gdp: [t('ВВП', 'GDP'), 'ChartNoAxesCombined', bn],
      pop: [t('Население', 'Population'), 'Users', t('млн чел.', 'million')],
      trade: [t('Торговля', 'Trade'), 'ArrowLeftRight', bn],
      inequality: [t('Неравенство', 'Inequality'), 'Scale', pts],
      tech: [t('Технологии', 'Technology'), 'Cpu', pts],
      life: [t('Уровень жизни', 'Living standards'), 'HeartPulse', pts],
      stability: [t('Стабильность', 'Stability'), 'Landmark', pts],
      territory: [t('Территория', 'Territory'), 'Map', t('рег.', 'regions')]
    };
    const info = {
      gdp: t('Годовой выпуск товаров и услуг в постоянных ценах.', 'Annual output of goods and services at constant prices.'),
      pop: t('Число жителей всех регионов.', 'Total residents across all regions.'),
      trade: t('Мир показывает суммарный экспорт. Для стран учтены экспорт и импорт.', 'World totals count exports once. Each nation includes both imports and exports.'),
      inequality: t('Индекс неравенства доходов. Меньшее значение означает более равное распределение.', 'Income inequality. A lower score means a more equal distribution.'),
      tech: t('Среднее значение по семи областям исследований.', 'Average progress across seven research fields.'),
      life: t('Индекс благополучия населения.', 'Population well-being index.'),
      stability: t('Устойчивость государственного управления.', 'Stability of government.'),
      territory: t('Мир показывает число переходов регионов между странами с начала истории. Для стран показано число регионов.', 'World counts changes of ownership since the first year. Nations show regions held.')
    };
    const weighting = t(' Для мира рассчитано среднее с учётом населения стран.', ' World values are weighted by population.');
    const present = t('Сейчас', 'Present');
    const chooseDate = t('Дата рейтинга и конец графика', 'Ranking date and chart end');
    const options = timeline.slice().reverse().map(o => `<option value="${o.month}">${esc(date(o.month))}${o === now ? ' · ' + present : ''}</option>`).join('');
    let metric = 'gdp', period = 0, compared = [], order = 'value', dir = -1;
    const root = document.createElement('div');
    root.className = 'an-root';
    container.replaceChildren(root);

    function render() {
      const scroller = root.querySelector('.an-table')?.scrollTop || 0;
      const navScroll = root.querySelector('.an-overview nav')?.scrollLeft || 0;
      const living = state.nations.filter(n => cutoff.nations[n.id]);
      compared = compared.filter(id => cutoff.nations[id]);
      const span = cutoff.month - timeline[0].month;
      const periods = [5, 10, 25, 100].filter(n => n * 12 < span).concat(0);
      if (!periods.includes(period)) period = 0;
      const samples = observations(history, cutoff, period);
      const start = samples[0].month, end = cutoff.month, last = samples.length - 1;
      const x = i => end === start ? 500 : 1000 * (samples[i].month - start) / (end - start);
      const compare = compared.length > 0;
      const territory = metric === 'territory';
      const [label, , unit] = metrics[metric];
      const chartUnit = count => {
        if (!compare && territory) {
          const forms = t({one: 'изменение границ', few: 'изменения границ', many: 'изменений границ'},
            {one: 'border change', other: 'border changes'});
          return forms[plurals.select(count)];
        }
        return !compare && metric === 'trade' ? t('млрд $ экспорта', '$bn exports') : unit;
      };
      const index = unit === pts;
      const money = unit === bn;
      const number = v => Number.isFinite(v) ? fmt(v, territory ? 0 : v > 0 && v < 1 ? 3 : 1) : '—';
      const value = v => number(v) + (Number.isFinite(v) ? ' ' + chartUnit(v) : '');
      const delta = d => {
        if (!Number.isFinite(d)) return '—';
        const rounded = +d.toFixed(territory ? 0 : 1);
        const sign = rounded > 0 ? '+' : '';
        const good = metric === 'inequality' ? rounded < 0 : rounded > 0;
        const hue = !rounded || territory ? '' : good ? 'an-up' : 'an-down';
        return `<span class="${hue}">${sign}${fmt(rounded, territory ? 0 : 1)}${territory ? '' : index ? t(' п.', ' pts') : '%'}</span>`;
      };
      const sequence = id => samples.map(o => id == null ? o.world[metric] : o.nations[id]?.[metric]);
      const row = nation => {
        const values = sequence(nation.id);
        return {nation, values, value: values[last], delta: change(values, !index && !territory)};
      };
      const ranked = living.map(row).sort((a, b) => b.value - a.value);
      ranked.forEach((r, i) => { r.rank = i && r.value === ranked[i - 1].value ? ranked[i - 1].rank : i + 1; });
      ranked.sort((a, b) => {
        if (order === 'name') return dir * String(a.nation.name[lang]).localeCompare(String(b.nation.name[lang]), t('ru', 'en'));
        if (a[order] == null || b[order] == null) return (a[order] == null) - (b[order] == null);
        return dir * (a[order] - b[order]);
      });
      const chart = compare ? compared.map(id => {
        const r = ranked.find(r => r.nation.id === id);
        return {name: esc(r.nation.name[lang]), values: r.values};
      }) : [{name: t('Весь мир', 'World'), values: sequence(null), color: colors[0]}];
      chart.forEach((series, i) => { series.color = colors[i]; });
      const {min, max, step} = domain(chart.flatMap(d => d.values), territory, index);
      const y = v => 200 * (max - v) / (max - min);
      const ticks = [];
      const short = n => {
        const [scale, suffix] = max >= 1e6 ? [1e6, t(' млн', 'M')] : [1, ''];
        const precision = Math.min(7, Math.max(0, 1 - Math.floor(Math.log10(step / scale))));
        const rounded = +(n / scale).toFixed(precision);
        return fmt(rounded, String(rounded).split('.')[1]?.length || 0) + suffix;
      };
      for (let i = 0; min + (i + 0.001) * step <= max; i++) ticks.push(min + i * step);
      if (max - (ticks.at(-1) ?? min) < step / 2) ticks.pop();
      ticks.push(max);
      const axis = [];
      for (let i = 0; i <= 5; i++) {
        const idx = nearest(samples, start + (end - start) * i / 5);
        if (axis.includes(idx) || (idx !== last && x(last) - x(idx) < 120)) continue;
        if (axis.length && x(idx) - x(axis.at(-1)) < 120) continue;
        axis.push(idx);
      }

      const legend = chart.map(({name, values, color}) => {
        const d = change(values, !index && !territory);
        return `<div class="an-series"><span><i style="background:${color}"></i>${name}</span>
          <strong>${number(values[last])}</strong> ${compare ? '' : `<small>${chartUnit(values[last])}</small> ${last && (!territory || period) ? delta(d) : ''}`}</div>`;
      }).join('');
      const sortHeader = (key, title) => `<th aria-sort="${order === key ? dir === -1 ? 'descending' : 'ascending' : 'none'}">
        <button data-sort="${key}">${title}${order === key ? icon(dir === -1 ? 'ArrowDown' : 'ArrowUp', 13) : ''}</button></th>`;
      const spark = values => {
        const {max, min} = domain(values, territory, index);
        const path = linePath(values, x, v => 20 * (max - v) / (max - min), territory);
        return `<svg viewBox="0 0 1000 20" preserveAspectRatio="none" aria-hidden="true">
          <path d="${path}" fill="none" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="1.5"/></svg>`;
      };
      const comparison = t('Сравнить', 'Compare');
      const limit = t('Можно сравнить до четырёх стран', 'Compare up to four nations');
      const previous = esc(date(start));
      const current = esc(date(end));
      const detail = compare ? unit : last ? previous + ' – ' + current : current;
      const units = money ? ', ' + unit : index ? '' : territory ? '' : t(', млн', ', M');
      const table = ranked.map(r => {
        const n = r.nation, name = esc(n.name[lang]), pos = compared.indexOf(n.id);
        const marked = pos !== -1, inactive = !marked && compared.length >= colors.length;
        const hint = inactive ? limit : (marked ? t('Убрать из сравнения', 'Remove from comparison') : comparison) + ' · ' + name;
        const link = n.alive ?
          `<button class="an-country" data-select="${n.id}" title="${t('На карту', 'Open map')} · ${name}">${flag(n)}<span>${name}</span>${icon('ChevronRight', 13)}</button>` :
          `<span class="an-country" title="${t('Государство прекратило существование', 'This nation no longer exists')}">${flag(n)}<span>${name} †</span></span>`;
        return `<tr data-country="${n.id}" style="--series:${colors[pos] || '#7895ae'}">
          <td><button class="an-add" data-compare="${n.id}" aria-pressed="${marked}" title="${hint}" aria-label="${hint}" ${inactive ? 'disabled' : ''}>
            ${icon(marked ? 'Check' : 'Plus', 14)}</button></td>
          <td>${r.rank}</td>
          <td>${link}</td>
          <td>${last ? spark(r.values) : '—'}</td>
          <td>${number(r.value)}</td><td>${delta(r.delta)}</td></tr>`;
      }).join('');
      root.innerHTML = `
        <div class="an-overview">
          <nav aria-label="${t('Показатели', 'Indicators')}">
            <h4>${t('Показатели', 'Indicators')}</h4>
            ${Object.entries(metrics).map(([key, [title, glyph, measure]]) => `<button data-metric="${key}" aria-pressed="${metric === key}" title="${info[key] + (measure === pts ? weighting : '')}">
              ${icon(glyph, 16)}${title}</button>`).join('')}
          </nav>
          <section class="an-main">
            <div class="an-bar">
              <div class="an-view">
                <button data-view="world" aria-pressed="${!compare}">${icon('Globe', 15)}${t('Весь мир', 'World')}</button>
                <button data-view="compare" aria-pressed="${compare}">${icon('ArrowLeftRight', 15)}${t('Сравнение', 'Compare')}</button>
              </div>
              <div class="an-period">
                ${periods.length < 2 ? '' : periods.map(n => `<button data-years="${n}" aria-pressed="${period === n}">${n ? n + t(' лет', 'Y') : t('Всё время', 'All')}</button>`).join('')}
              </div>
            </div>
            <div class="an-legend ${compare ? 'an-many' : ''}" title="${info[metric] + (index ? weighting : '')}">
              ${legend}<small>${detail}</small>
            </div>
            <div class="an-plot" role="slider" tabindex="0" aria-label="${label}" aria-valuemin="0" aria-valuemax="${last}" aria-valuenow="${last}" aria-valuetext="${current}">
              ${ticks.map(v => `<div class="an-grid" style="top:${y(v) / 2}%"><span>${short(v)}</span></div>`).join('')}
              ${axis.map(i => `<small style="left:${x(i) / 10}%">${end - start >= 12 ? year(samples[i].month) : esc(date(samples[i].month))}</small>`).join('')}
              <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
                ${chart.map(({color, values}) => {
                  const path = linePath(values, x, y, territory);
                  return `${compare || !last ? '' : `<defs><linearGradient id="an-area" x2="0" y2="1">
                    <stop stop-color="${color}" stop-opacity=".19"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
                    <path d="${path} L1000,200 L0,200 Z" fill="url(#an-area)"/>`}
                    <path d="${path}" fill="none" stroke="${color}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
                }).join('')}
              </svg>
              ${chart.map(({color,values}) => `<i style="background:${color};left:${x(last) / 10}%;top:${y(values[last]) / 2}%"></i>`).join('')}
              <div class="an-cursor" hidden></div>
            </div>
          </section>
        </div>
        <div class="an-heading">
          <div class="an-dates">
            <h4>${t('Рейтинг государств', 'Nation ranking')} <span>${living.length}</span></h4>
            <select title="${chooseDate}" aria-label="${chooseDate}">${options}</select>
            <button data-act="replay:${end}">${icon('Map',14)} ${t('Карта','Map')}</button>
            ${cutoff === now ? '' : `<button data-date="now">${present}</button>`}
          </div>
          ${compare ? `<button data-view="world">${t('Сбросить выбор', 'Clear selection')} · ${compared.length}/4</button>` :
            `<span>${icon('Plus', 13)} ${t('Выберите до четырёх стран для сравнения', 'Select up to four nations to compare')}</span>`}
        </div>
        <div class="an-table">
          <table><thead><tr>
            <th></th><th>#</th>${sortHeader('name', t('Государство', 'Nation'))}
            <th>${t('Динамика', 'Trend')}</th>${sortHeader('value', label + units)}
            ${sortHeader('delta', t('С ', 'Since ') + previous)}
          </tr></thead><tbody>${table}</tbody></table>
        </div>`;
      if (scroller) root.querySelector('.an-table').scrollTop = scroller;
      if (navScroll) root.querySelector('.an-overview nav').scrollLeft = navScroll;
      root.querySelector('.an-dates select').value = String(cutoff.month);

      const plot = root.querySelector('.an-plot'), cursor = plot.querySelector('.an-cursor');
      let pointer = last;
      const inspect = i => {
        if (!cursor.hidden && pointer === i) return;
        pointer = i;
        const stamp = esc(date(samples[i].month));
        const location = x(i) / 10;
        cursor.hidden = false;
        cursor.style.left = location + '%';
        cursor.classList.toggle('an-flip', location > 50);
        cursor.innerHTML = `${chart.map(({color, values}) => Number.isFinite(values[i]) ?
          `<i style="background:${color};top:${y(values[i]) / 2}%"></i>` : '').join('')}
          <div class="an-tip"><b>${stamp}</b>
          ${chart.map(({color, values, name}) => `<div><i style="background:${color}"></i>${name}<span>${esc(value(values[i]))}</span></div>`).join('')}</div>`;
        plot.setAttribute('aria-valuenow', i);
        plot.setAttribute('aria-valuetext', cursor.textContent);
      };
      plot.onpointermove = event => {
        const box = plot.getBoundingClientRect();
        inspect(nearest(samples, start + (end - start) * (event.clientX - box.left) / box.width));
      };
      plot.onpointerleave = plot.onblur = () => { cursor.hidden = true; };
      plot.onfocus = () => inspect(pointer);
      plot.onkeydown = event => {
        const keys = {ArrowLeft: Math.max(0, pointer - 1), ArrowRight: Math.min(last, pointer + 1), Home: 0, End: last};
        if (!Object.hasOwn(keys, event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        inspect(keys[event.key]);
      };
    }

    root.onchange = event => {
      cutoff = timeline.find(o => o.month === +event.target.value) || now;
      render();
      root.querySelector('.an-table').scrollTop = 0;
      root.querySelector('.an-dates select').focus({preventScroll: true});
    };

    root.onclick = event => {
      const button = event.target.closest('button');
      const row = event.target.closest('[data-country]');
      if (!button && !row) return;
      if (button?.disabled) return;
      const action = button?.dataset || {};
      if (action.compare != null) {
        const id = +action.compare;
        if (compared.includes(id)) compared = compared.filter(n => n !== id);
        else if (compared.length < colors.length) compared.push(id);
      } else if (row) {
        const id = +row.dataset.country;
        if (state.nations[id].alive) return select(id);
        return row.querySelector('.an-add').click();
      }
      else if (action.date) cutoff = now;
      else if (action.view === 'world') compared = [];
      else if (action.view === 'compare' && !compared.length) {
        compared = state.nations.filter(n => cutoff.nations[n.id]).sort((a, b) => a.id === selected ? -1 : b.id === selected ? 1 :
          cutoff.nations[b.id][metric] - cutoff.nations[a.id][metric]).slice(0, 3).map(n => n.id);
      } else if (action.metric) {
        metric = action.metric;
        order = 'value';
        dir = -1;
      } else if (action.years != null) period = +action.years;
      else if (action.sort) {
        dir = order === action.sort ? -dir : action.sort === 'name' ? 1 : -1;
        order = action.sort;
      } else return;
      const keepFocus = button?.matches(':focus-visible');
      render();
      if (action.sort || action.metric || action.date) root.querySelector('.an-table').scrollTop = 0;
      if (keepFocus) root.querySelector(`[data-${Object.keys(action)[0]}="${Object.values(action)[0]}"]`)?.focus({preventScroll: true});
    };
    render();
  }

  globalThis.Analytics = {mount};
  if (typeof module !== 'undefined') module.exports = {observations, change, domain, linePath, nearest};
})();
