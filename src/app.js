import { ELEMENTS, ELEMENT_COLORS, STYLE_LABELS } from './data.js';
import { analyzeProfile, compareName, generateNames, normalizeProfile } from './engine.js';
import { createFavorite, loadState, saveState, upsertRecent } from './storage.js';

export function createApp(root) {
  const persisted = loadState();
  let toastTimer = null;
  const app = {
    route: getRoute(),
    profile: normalizeProfile(persisted.profile),
    favorites: persisted.favorites,
    recent: persisted.recent,
    analysis: null,
    names: [],
    compareResult: null,
    search: '',
    selectedName: null,
    selectedNames: [],
    manualCompareNames: '',
    toast: ''
  };

  const setState = (patch) => {
    Object.assign(app, patch);
    persist(app);
    render();
    if (Object.prototype.hasOwnProperty.call(patch, 'toast')) {
      if (toastTimer) window.clearTimeout(toastTimer);
      if (patch.toast) {
        toastTimer = window.setTimeout(() => {
          toastTimer = null;
          setState({ toast: '' });
        }, 2400);
      }
    }
  };

  const go = (route) => {
    if (getRoute() !== route) {
      window.history.pushState(null, '', `#${route}`);
    }
    setState({ route });
  };

  const render = () => {
    const focusState = captureFocus(root);
    document.title = titleFor(app.route);
    root.innerHTML = `
      <div class="shell">
        <aside class="sidebar">
          <div class="brand">
            <div class="seal" aria-hidden="true">明</div>
            <div>
              <strong>明理起名</strong>
              <span>姓名推演工作台</span>
            </div>
          </div>
          <nav class="nav" aria-label="主导航">
            ${navButton('home', '录入', app.route)}
            ${navButton('workshop', '工作台', app.route)}
            ${navButton('compare', '对比', app.route)}
            ${navButton('favorites', `收藏 ${app.favorites.length}`, app.route)}
          </nav>
          <div class="side-block">
            <div class="side-title">
              <h2>最近推演</h2>
              ${app.recent.length ? '<button type="button" data-action="clear-recent">清除</button>' : ''}
            </div>
            ${renderRecent(app.recent)}
          </div>
        </aside>
        <main class="main">
          ${app.toast ? `<div class="toast" role="status">${escapeHtml(app.toast)}</div>` : ''}
          ${renderRoute(app)}
        </main>
      </div>
    `;
    bindEvents(root, app, setState, go);
    restoreFocus(root, focusState);
  };

  window.addEventListener('popstate', () => setState({ route: getRoute() }));
  window.addEventListener('hashchange', () => setState({ route: getRoute() }));
  render();
}

function captureFocus(root) {
  const active = document.activeElement;
  if (!active || !root.contains(active)) return null;
  const selector = focusSelector(active);
  if (!selector) return null;
  const state = { selector };
  if (typeof active.selectionStart === 'number' && typeof active.selectionEnd === 'number') {
    state.selectionStart = active.selectionStart;
    state.selectionEnd = active.selectionEnd;
  }
  return state;
}

function restoreFocus(root, state) {
  if (!state) return;
  const next = root.querySelector(state.selector);
  if (!next || next.disabled) return;
  next.focus({ preventScroll: true });
  if (
    typeof state.selectionStart === 'number' &&
    typeof state.selectionEnd === 'number' &&
    typeof next.setSelectionRange === 'function'
  ) {
    next.setSelectionRange(state.selectionStart, state.selectionEnd);
  }
}

function focusSelector(el) {
  const tag = el.tagName.toLowerCase();
  if (el.name) return `${tag}[name="${cssString(el.name)}"]`;
  if (el.dataset?.testid) return `[data-testid="${cssString(el.dataset.testid)}"]`;
  if (el.dataset?.action && el.dataset?.name) {
    return `[data-action="${cssString(el.dataset.action)}"][data-name="${cssString(el.dataset.name)}"]`;
  }
  if (el.dataset?.action) return `[data-action="${cssString(el.dataset.action)}"]`;
  return null;
}

function cssString(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function renderRoute(app) {
  if (app.route === 'workshop') return renderWorkshop(app);
  if (app.route === 'compare') return renderCompare(app);
  if (app.route === 'favorites') return renderFavorites(app);
  return renderHome(app);
}

function renderHome(app) {
  const profile = app.profile;
  const preview = analyzeProfile(profile);
  return `
    <section class="workspace home-workspace">
      <form class="panel form-panel" data-action="submit-profile">
        <div class="section-title">
          <h1>基础信息</h1>
        </div>
        <div class="form-grid">
          <label>
            <span>姓氏</span>
            <input name="surname" value="${escapeAttr(profile.surname)}" maxlength="2" required />
          </label>
          <label>
            <span>性别偏向</span>
            <select name="gender">
              ${option('neutral', '中性', profile.gender)}
              ${option('male', '男名', profile.gender)}
              ${option('female', '女名', profile.gender)}
            </select>
          </label>
          <label>
            <span>出生日期</span>
            <input name="birthDate" type="date" value="${escapeAttr(profile.birthDate)}" required />
          </label>
          <label>
            <span>出生时段</span>
            <select name="birthHour">
              ${hourOptions(profile.birthHour)}
            </select>
          </label>
          <label>
            <span>名字风格</span>
            <select name="style">
              ${Object.entries(STYLE_LABELS).map(([value, label]) => option(value, label, profile.style)).join('')}
            </select>
          </label>
          <label>
            <span>字辈字</span>
            <input name="generationChar" value="${escapeAttr(profile.generationChar)}" maxlength="1" placeholder="可空" />
          </label>
          <label>
            <span>推荐数量</span>
            <select name="count" data-testid="count-select">
              ${option('20', '20 个', String(profile.count))}
              ${option('40', '40 个', String(profile.count))}
              ${option('80', '80 个', String(profile.count))}
            </select>
          </label>
          <label>
            <span>原名</span>
            <input name="originalName" value="${escapeAttr(profile.originalName)}" placeholder="用于对比，可空" />
          </label>
        </div>
        <div class="actions">
          <button class="primary" type="submit" data-testid="submit-profile">推演到工作台</button>
          <button type="button" data-action="quick-compare">直接对比</button>
        </div>
      </form>
      <section class="panel insight-panel">
        <div class="section-title">
          <h2>命局概览</h2>
        </div>
        ${renderAnalysis(preview)}
      </section>
    </section>
  `;
}

function renderWorkshop(app) {
  const profile = app.profile;
  const filtered = filterNames(app.names, app.search);
  return `
    <section class="workspace">
      <div class="toolbar panel">
        <div>
          <h1>${escapeHtml(profile.surname)}姓候选</h1>
        </div>
        <div class="toolbar-actions">
          <label class="inline-control">
            <span>数量</span>
            <select name="count" data-action="set-count" data-testid="workshop-count">
              ${option('20', '20 个', String(profile.count))}
              ${option('40', '40 个', String(profile.count))}
              ${option('80', '80 个', String(profile.count))}
            </select>
          </label>
          <label class="search-control">
            <span>筛选</span>
            <input class="search" data-action="search" value="${escapeAttr(app.search)}" placeholder="输入名字或寓意" />
          </label>
          <button type="button" data-action="compare-selected" data-testid="compare-selected" ${app.selectedNames.length ? '' : 'disabled'}>
            对比已选 ${app.selectedNames.length}
          </button>
          <button class="primary generate-button" type="button" data-action="generate" data-testid="generate">生成名字</button>
        </div>
      </div>
      ${app.analysis ? renderAnalysisStrip(app.analysis) : ''}
      <div class="result-meta" data-testid="result-count">共 ${filtered.length} 个结果</div>
      ${
        filtered.length
          ? `<div class="name-grid">${filtered.map((name) => renderNameCard(name, app)).join('')}</div>`
          : `<div class="empty panel">当前没有可展示的名字。</div>`
      }
    </section>
  `;
}

function renderCompare(app) {
  const result = app.compareResult;
  return `
    <section class="workspace compare-workspace">
      <div class="compare-layout">
        <form class="panel form-panel compare-form" data-action="compare-name">
          <div class="section-title">
            <h1>原名对比</h1>
          </div>
          <div class="form-grid">
            <label>
              <span>姓氏</span>
              <input name="surname" value="${escapeAttr(app.profile.surname)}" maxlength="2" required />
            </label>
            <label>
              <span>原名</span>
              <input name="originalName" value="${escapeAttr(app.profile.originalName)}" placeholder="填写当前使用名" required />
            </label>
            <label>
              <span>出生日期</span>
              <input name="birthDate" type="date" value="${escapeAttr(app.profile.birthDate)}" required />
            </label>
            <label>
              <span>出生时段</span>
              <select name="birthHour">
                ${hourOptions(app.profile.birthHour)}
              </select>
            </label>
            <label>
              <span>性别偏向</span>
              <select name="gender">
                ${option('neutral', '中性', app.profile.gender)}
                ${option('male', '男名', app.profile.gender)}
                ${option('female', '女名', app.profile.gender)}
              </select>
            </label>
            <label>
              <span>名字风格</span>
              <select name="style">
                ${Object.entries(STYLE_LABELS).map(([value, label]) => option(value, label, app.profile.style)).join('')}
              </select>
            </label>
          </div>
          ${app.selectedNames.length ? renderSelectedCompareNames(app.selectedNames) : ''}
          <label class="manual-compare">
            <span>外部名字</span>
            <textarea
              name="manualCompareNames"
              data-action="manual-compare-names"
              data-testid="manual-compare-names"
              placeholder="输入待验证名字，可一行一个；括号内备用字会自动展开"
            >${escapeHtml(app.manualCompareNames)}</textarea>
          </label>
          <div class="actions">
            <button class="primary" type="submit" data-testid="compare-button">开始对比</button>
          </div>
        </form>
        <section class="panel compare-output" data-testid="compare-output">
          ${
            result
              ? renderCompareResult(result)
              : `<div class="empty">填写原名后开始对比。</div>`
          }
        </section>
      </div>
      ${result?.alternatives?.length ? renderCompareAlternatives(result.alternatives, app) : ''}
    </section>
  `;
}

function renderFavorites(app) {
  return `
    <section class="workspace">
      <div class="toolbar panel">
        <div>
          <h1>收藏名字</h1>
        </div>
        <button type="button" data-action="clear-favorites">清空收藏</button>
      </div>
      ${
        app.favorites.length
          ? `<div class="name-grid">${app.favorites.map((item) => renderNameCard(item.name, app, true)).join('')}</div>`
          : `<div class="empty panel">还没有收藏。</div>`
      }
    </section>
  `;
}

function renderCompareResult(result) {
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  return `
    <div class="section-title">
      <h2>对比结果</h2>
    </div>
    <p class="verdict">${escapeHtml(result.verdict)}</p>
    ${targets.length > 1 ? renderCompareRanking(result.original, targets) : ''}
    <div class="compare-pair">
      ${result.original ? renderCompareNameResult('用户原名', result.original) : ''}
      ${targets
        .map((target, index) => renderCompareNameResult(index === 0 ? '当前推荐名' : `推荐名 ${index + 1}`, target))
        .join('')}
    </div>
  `;
}

function renderCompareRanking(original, targets) {
  const sorted = [...targets].sort((a, b) => b.score - a.score || a.fullName.localeCompare(b.fullName, 'zh-Hans-CN'));
  return `
    <div class="compare-ranking" data-testid="compare-ranking">
      ${sorted.map((name, index) => {
        const diff = original ? name.score - original.score : 0;
        return `
          <div class="rank-row">
            <b>${index + 1}</b>
            <strong>${escapeHtml(name.fullName)}</strong>
            <span>${name.score}分</span>
            <span>${diff >= 0 ? '+' : ''}${diff}</span>
            <span class="inline-elements">${name.elements.map((element) => elementBadge(element)).join(' / ')}</span>
            <span>${escapeHtml(name.sancai.text)}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function renderCompareAlternatives(alternatives, app) {
  return `
    <section class="panel compare-alternatives" data-testid="compare-alternatives">
      <div class="section-title">
        <h2>推荐替代</h2>
      </div>
      <div class="name-grid">
        ${alternatives.map((name) => renderNameCard(name, app)).join('')}
      </div>
    </section>
  `;
}

function renderCompareNameResult(label, name) {
  return `
    <article class="compare-result-item">
      <div class="compare-name-head">
        <div>
          <span>${label}</span>
          <h3>${escapeHtml(name.fullName)}</h3>
        </div>
        <strong>${name.score}</strong>
      </div>
      <div class="tags">
        <span>${name.grade}</span>
        <span class="element-tag">${name.elements.map((element) => elementBadge(element)).join(' / ')}</span>
        <span>${name.strokes.given.join('+')}画</span>
      </div>
      <p class="meaning">${colorElementsInText(name.meaning)}</p>
      ${renderWuge(name)}
      ${renderAssessment(name)}
    </article>
  `;
}

function renderAnalysis(analysis) {
  return `
    <div class="reading">
      <p>${escapeHtml(analysis.summary)}</p>
      <div class="pill-row">
        <span>生肖 ${analysis.bazi.zodiac}</span>
        <span>${analysis.bazi.hourBranch}时</span>
        <span>日主 ${analysis.bazi.dayMaster}</span>
        <span>需补 ${analysis.needs.slice(0, 2).join('、')}</span>
      </div>
      ${renderBaziChart(analysis)}
      ${renderElementBars(analysis.energy)}
    </div>
  `;
}

function renderAnalysisStrip(analysis) {
  return `
    <section class="analysis-strip panel">
      <div>
        <span>生肖</span>
        <strong>${analysis.bazi.zodiac}</strong>
      </div>
      <div>
        <span>时辰</span>
        <strong>${analysis.bazi.hourBranch}</strong>
      </div>
      <div>
        <span>日元</span>
        <strong class="inline-elements">${colorElementsInText(analysis.bazi.dayMaster)}</strong>
      </div>
      <div>
        <span>四柱</span>
        <strong class="inline-elements">${['year', 'month', 'day', 'hour'].map((key) => renderPillarInline(analysis.bazi.pillars[key])).join(' ')}</strong>
      </div>
      <div>
        <span>优先补益</span>
        <strong class="inline-elements">${analysis.needs.slice(0, 2).map((element) => elementBadge(element)).join('、')}</strong>
      </div>
    </section>
  `;
}

function renderBaziChart(analysis) {
  const pillars = ['year', 'month', 'day', 'hour'].map((key) => analysis.bazi.pillars[key]);
  return `
    <section class="bazi-chart" data-testid="bazi-chart">
      <div class="bazi-title">
        <h3>四柱命盘</h3>
        <span>${escapeHtml(analysis.bazi.calculationNote)}</span>
      </div>
      <div class="pillar-grid">
        ${pillars.map((pillar) => `
          <article class="pillar-card">
            <span>${pillar.label}</span>
            <strong>${coloredText(pillar.stem, pillar.stemElement)}${coloredText(pillar.branch, pillar.branchElement)}</strong>
            <p>${elementBadge(pillar.stemElement)}干 · ${elementBadge(pillar.branchElement)}支</p>
            <small>${pillar.tenGod} · 藏干${pillar.hiddenStems.map((hidden) => `${hidden.stem}${hidden.tenGod}`).join('、')}</small>
          </article>
        `).join('')}
      </div>
    </section>
  `;
}

function renderElementBars(energy) {
  const max = Math.max(...Object.values(energy));
  return `
    <section class="bars" aria-label="五行能量">
      <div class="bars-title">
        <h3>五行能量</h3>
        <span>结合四柱、季节与时辰估算</span>
      </div>
      ${ELEMENTS.map((element) => {
        const width = Math.round((energy[element] / max) * 100);
        return `
          <div class="bar-row">
            <span>${element}</span>
            <div class="bar-track">
              <i style="width:${width}%; background:${ELEMENT_COLORS[element]}"></i>
            </div>
            <b>${energy[element]}</b>
          </div>
        `;
      }).join('')}
    </section>
  `;
}

function renderNameCard(name, app, fromFavorite = false) {
  const fav = app.favorites.some((item) => item.name.fullName === name.fullName);
  const selected = app.selectedNames.some((item) => item.fullName === name.fullName);
  return `
    <article class="name-card" data-name="${escapeAttr(name.fullName)}">
      <div class="name-head">
        <div>
          <h2>${escapeHtml(name.fullName)}</h2>
          <p>${escapeHtml(name.note)}</p>
        </div>
        <strong class="score">${name.score}</strong>
      </div>
      <div class="tags">
        <span>${name.grade}</span>
        <span class="element-tag">${name.elements.map((element) => elementBadge(element)).join(' / ')}</span>
        <span>${name.strokes.given.join('+')}画</span>
      </div>
      <p class="meaning">${colorElementsInText(name.meaning)}</p>
      ${renderWuge(name)}
      ${renderAssessment(name)}
      <div class="metrics">
        ${metric('五行', name.breakdown.element)}
        ${metric('音律', name.breakdown.phonetic)}
        ${metric('数理', name.breakdown.strokes)}
        ${metric('寓意', name.breakdown.meaning)}
      </div>
      <div class="card-actions">
        ${fromFavorite ? '' : `
          <label class="select-name">
            <input type="checkbox" data-action="toggle-select-name" data-name="${escapeAttr(name.fullName)}" ${selected ? 'checked' : ''} />
            <span>加入对比</span>
          </label>
        `}
        <button type="button" data-action="toggle-favorite" data-name="${escapeAttr(name.fullName)}">
          ${fav ? '已收藏' : '收藏'}
        </button>
        ${
          fromFavorite
            ? `<button type="button" data-action="remove-favorite" data-name="${escapeAttr(name.fullName)}">移除</button>`
            : `<button type="button" data-action="use-compare" data-name="${escapeAttr(name.fullName)}">拿去对比</button>`
        }
      </div>
    </article>
  `;
}

function renderAssessment(name) {
  if (!name.assessment) return '';
  return `
    <section class="assessment" data-testid="assessment">
      <div class="assessment-head">
        <strong>专业研判</strong>
        <span>${escapeHtml(name.assessment.level)}</span>
      </div>
      <p>${colorElementsInText(name.assessment.focus)}</p>
      <div class="assessment-grid">
        ${name.assessment.strengths.map((item) => `<span>${colorElementsInText(item)}</span>`).join('')}
      </div>
      ${
        name.assessment.cautions.length
          ? `<div class="assessment-cautions">${name.assessment.cautions.map((item) => `<span>风险提示：${colorElementsInText(item)}</span>`).join('')}</div>`
          : ''
      }
      <p class="assessment-advice">适用建议：${colorElementsInText(name.assessment.advice)}</p>
    </section>
  `;
}

function renderSelectedCompareNames(names) {
  return `
    <section class="selected-compare" data-testid="selected-compare">
      <span>待对比推荐名</span>
      <div class="selected-name-list">
        ${names.map((name) => `
          <div>
            <strong>${escapeHtml(name.fullName)}</strong>
            <button type="button" data-action="remove-selected-name" data-name="${escapeAttr(name.fullName)}">移除</button>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderWuge(name) {
  if (!name.wuge) return '';
  const lucky = name.wugeLucky || { lucky: 0, total: 5 };
  const chars = buildNameParts(name);
  const wugeRows = [
    ['天格', name.wuge.tiange],
    ['人格', name.wuge.renge],
    ['地格', name.wuge.dige],
    ['外格', name.wuge.waige],
    ['总格', name.wuge.zongge]
  ];
  return `
    <div class="wuge mingli-paper" data-testid="wuge">
      <div class="paper-title">
        <span>五格剖象 · 三才五行</span>
        <b>${name.score}分</b>
      </div>
      <div class="paper-layout">
        <div class="paper-block char-block">
          <strong>姓名拆字</strong>
          <div class="char-rows">
            ${chars.map((part) => `
        <div>
          <span>${part.role}</span>
          <b>${escapeHtml(part.char)}</b>
          <em>${part.strokes}画</em>
          ${elementBadge(part.element, 'i')}
              </div>
            `).join('')}
          </div>
        </div>
        <div class="paper-block wuge-block">
          <strong>五格</strong>
          ${wugeRows.map(([label, value]) => `
            <div class="paper-line">
              <span>${label}</span>
              <b class="grid-number">${value}</b>
              ${elementBadge(numberGridElement(value), 'em')}
            </div>
          `).join('')}
        </div>
        <div class="paper-block sancai-block">
          <strong>三才</strong>
          <div class="sancai-large">${renderSancaiText(name.sancai)}</div>
          <div class="paper-line"><span>天</span>${elementBadge(name.sancai?.tiange || '未', 'b')}<em>${name.wuge.tiange}</em></div>
          <div class="paper-line"><span>人</span>${elementBadge(name.sancai?.renge || '未', 'b')}<em>${name.wuge.renge}</em></div>
          <div class="paper-line"><span>地</span>${elementBadge(name.sancai?.dige || '未', 'b')}<em>${name.wuge.dige}</em></div>
        </div>
      </div>
      <div class="paper-summary">
        <span>命五行：${name.elements.map((element) => elementBadge(element)).join('')}</span>
        <span>五格吉数：${lucky.lucky}/${lucky.total}</span>
        <span>总格${name.wuge.zongge}属${elementBadge(numberGridElement(name.wuge.zongge))}</span>
      </div>
      <p>结论：${colorElementsInText(name.note)}</p>
    </div>
  `;
}

function renderSancaiText(sancai) {
  if (!sancai?.text) return '未定';
  return [...sancai.text].map((element) => elementBadge(element)).join('');
}

function elementBadge(element, tag = 'span') {
  const safeElement = escapeHtml(element);
  return `<${tag} class="element element-${safeElement}">${safeElement}</${tag}>`;
}

function coloredText(text, element, tag = 'span') {
  return `<${tag} class="element element-${escapeHtml(element)}">${escapeHtml(text)}</${tag}>`;
}

function renderPillarInline(pillar) {
  return `${coloredText(pillar.stem, pillar.stemElement)}${coloredText(pillar.branch, pillar.branchElement)}`;
}

function colorElementsInText(text) {
  return escapeHtml(text).replace(/[木火土金水]/g, (element) => elementBadge(element));
}

function buildNameParts(name) {
  return [
    {
      role: '姓',
      char: name.surname,
      strokes: name.strokes.surname,
      element: numberGridElement(name.strokes.surname)
    },
    ...[...name.givenName].map((char, index) => ({
      role: index === 0 ? '名一' : '名二',
      char,
      strokes: name.strokes.given[index] || 1,
      element: name.elements[index] || numberGridElement(name.strokes.given[index] || 1)
    }))
  ];
}

function numberGridElement(value) {
  const digit = value % 10;
  if (digit === 1 || digit === 2) return '木';
  if (digit === 3 || digit === 4) return '火';
  if (digit === 5 || digit === 6) return '土';
  if (digit === 7 || digit === 8) return '金';
  return '水';
}

function renderRecent(recent) {
  if (!recent.length) return `<p class="muted">暂无记录</p>`;
  return `
    <div class="recent-list">
      ${recent.map((item) => `
        <button type="button" data-action="load-recent" data-key="${escapeAttr(item.key)}">
          <span>${escapeHtml(item.profile.surname)} · ${escapeHtml(STYLE_LABELS[item.profile.style])}</span>
          <small>${escapeHtml(item.profile.birthDate)}</small>
        </button>
      `).join('')}
    </div>
  `;
}

function bindEvents(root, app, setState, go) {
  root.querySelectorAll('[data-route]').forEach((button) => {
    button.addEventListener('click', () => go(button.dataset.route));
  });

  const profileForm = root.querySelector('[data-action="submit-profile"]');
  if (profileForm) {
    profileForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const profile = readProfileForm(profileForm);
      const result = generateNames(profile);
      const nextState = upsertRecent(app, profile);
      setState({
        profile,
        analysis: result.analysis,
        names: result.names,
        recent: nextState.recent,
        search: '',
        toast: `已生成 ${result.names.length} 个候选名`
      });
      go('workshop');
    });
  }

  const compareForm = root.querySelector('[data-action="compare-name"]');
  if (compareForm) {
    compareForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const profile = readProfileForm(compareForm, app.profile);
      const selectedNames = app.selectedNames.length ? app.selectedNames : app.selectedName ? [app.selectedName] : [];
      const manualCompareNames = compareForm.elements.manualCompareNames?.value || '';
      const result = compareName({
        ...profile,
        compareTargetNames: [...selectedNames.map((name) => name.fullName), manualCompareNames]
      });
      setState({
        profile,
        selectedName: selectedNames[0] || result.target,
        selectedNames,
        manualCompareNames,
        compareResult: result,
        analysis: result.analysis,
        toast: '对比完成'
      });
    });
  }

  root.querySelectorAll('[data-action]').forEach((el) => {
    const action = el.dataset.action;
    if (action === 'generate') {
      el.addEventListener('click', () => {
        const profile = normalizeProfile(app.profile);
        const result = generateNames(profile);
        const nextState = upsertRecent(app, profile);
        setState({
          profile,
          analysis: result.analysis,
          names: result.names,
          recent: nextState.recent,
          search: '',
          toast: `已重新生成 ${result.names.length} 个候选名`
        });
      });
    }
    if (action === 'search') {
      bindComposingInput(el, (value) => setState({ search: value }));
    }
    if (action === 'manual-compare-names') {
      bindComposingInput(el, (value) => {
        app.manualCompareNames = value;
      });
    }
    if (action === 'set-count') {
      el.addEventListener('change', (event) => {
        const profile = normalizeProfile({ ...app.profile, count: event.target.value });
        const result = generateNames(profile);
        setState({ profile, analysis: result.analysis, names: result.names, search: '' });
      });
    }
    if (action === 'toggle-favorite') {
      el.addEventListener('click', () => {
        const name = findName(app, el.dataset.name);
        if (!name) return;
        const exists = app.favorites.some((item) => item.name.fullName === name.fullName);
        const favorites = exists
          ? app.favorites.filter((item) => item.name.fullName !== name.fullName)
          : [createFavorite(name), ...app.favorites].slice(0, 40);
        setState({ favorites, toast: exists ? '已取消收藏' : '已收藏' });
      });
    }
    if (action === 'remove-favorite') {
      el.addEventListener('click', () => {
        setState({
          favorites: app.favorites.filter((item) => item.name.fullName !== el.dataset.name),
          toast: '已移除'
        });
      });
    }
    if (action === 'toggle-select-name') {
      el.addEventListener('change', () => {
        const name = findName(app, el.dataset.name);
        if (!name) return;
        const exists = app.selectedNames.some((item) => item.fullName === name.fullName);
        if (!exists && app.selectedNames.length >= 6) {
          setState({ toast: '最多同时选择 6 个名字' });
          return;
        }
        const selectedNames = exists
          ? app.selectedNames.filter((item) => item.fullName !== name.fullName)
          : [...app.selectedNames, name];
        setState({
          selectedName: selectedNames[0] || null,
          selectedNames,
          toast: selectedNames.length ? `已选择 ${selectedNames.length} 个名字` : '已清空待对比名字'
        });
      });
    }
    if (action === 'use-compare') {
      el.addEventListener('click', () => {
        const name = findName(app, el.dataset.name);
        const selectedNames = name ? [name] : [];
        setState({
          selectedName: name,
          selectedNames,
          compareResult: null,
          toast: name ? `已选择 ${name.fullName} 作为推荐名` : ''
        });
        go('compare');
      });
    }
    if (action === 'compare-selected') {
      el.addEventListener('click', () => {
        if (!app.selectedNames.length) return;
        setState({
          selectedName: app.selectedNames[0],
          compareResult: null,
          toast: `已带入 ${app.selectedNames.length} 个名字`
        });
        go('compare');
      });
    }
    if (action === 'remove-selected-name') {
      el.addEventListener('click', () => {
        const selectedNames = app.selectedNames.filter((item) => item.fullName !== el.dataset.name);
        setState({
          selectedName: selectedNames[0] || null,
          selectedNames,
          compareResult: null,
          toast: selectedNames.length ? '已移除待对比名字' : '已清空待对比名字'
        });
      });
    }
    if (action === 'quick-compare') {
      el.addEventListener('click', () => {
        const form = el.closest('form');
        const profile = form ? readProfileForm(form, app.profile) : app.profile;
        setState({ profile, compareResult: null });
        go('compare');
      });
    }
    if (action === 'load-recent') {
      el.addEventListener('click', () => {
        const recent = app.recent.find((item) => item.key === el.dataset.key);
        if (!recent) return;
        const profile = normalizeProfile(recent.profile);
        const result = generateNames(profile);
        setState({ profile, analysis: result.analysis, names: result.names, search: '', toast: '已载入最近推演' });
        go('workshop');
      });
    }
    if (action === 'clear-favorites') {
      el.addEventListener('click', () => setState({ favorites: [], toast: '收藏已清空' }));
    }
    if (action === 'clear-recent') {
      el.addEventListener('click', () => setState({ recent: [], toast: '最近推演已清除' }));
    }
  });
}

function readProfileForm(form, base = {}) {
  const data = new FormData(form);
  return normalizeProfile({
    ...base,
    surname: data.get('surname'),
    gender: data.get('gender'),
    birthDate: data.get('birthDate'),
    birthHour: data.get('birthHour'),
    style: data.get('style'),
    generationChar: data.get('generationChar'),
    count: data.get('count') || base.count || 20,
    originalName: data.get('originalName') || base.originalName || ''
  });
}

function bindComposingInput(el, onCommit) {
  el.addEventListener('compositionstart', () => {
    el.dataset.composing = 'true';
  });
  el.addEventListener('compositionend', (event) => {
    delete el.dataset.composing;
    onCommit(event.target.value);
  });
  el.addEventListener('input', (event) => {
    if (event.isComposing || el.dataset.composing === 'true') return;
    onCommit(event.target.value);
  });
}

function findName(app, fullName) {
  return app.names.find((item) => item.fullName === fullName) ||
    app.favorites.find((item) => item.name.fullName === fullName)?.name ||
    app.compareResult?.alternatives.find((item) => item.fullName === fullName) ||
    app.compareResult?.targets?.find((item) => item.fullName === fullName) ||
    (app.compareResult?.target?.fullName === fullName ? app.compareResult.target : null) ||
    (app.compareResult?.original?.fullName === fullName ? app.compareResult.original : null);
}

function filterNames(names, keyword) {
  const value = keyword.trim();
  if (!value) return names;
  return names.filter((item) => item.fullName.includes(value) || item.meaning.includes(value) || item.elements.includes(value));
}

function persist(app) {
  saveState({
    profile: app.profile,
    favorites: app.favorites,
    recent: app.recent
  });
}

function getRoute() {
  const hash = window.location.hash.replace('#/', '').replace('#', '');
  return ['home', 'workshop', 'compare', 'favorites'].includes(hash) ? hash : 'home';
}

function titleFor(route) {
  const titles = {
    home: '明理起名工作台',
    workshop: '命名工作台',
    compare: '原名对比',
    favorites: '收藏名字'
  };
  return titles[route] || titles.home;
}

function navButton(route, label, active) {
  return `<button type="button" data-route="${route}" class="${route === active ? 'active' : ''}">${escapeHtml(label)}</button>`;
}

function option(value, label, selected) {
  return `<option value="${escapeAttr(value)}" ${String(value) === String(selected) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
}

function hourOptions(selected) {
  const hours = [
    [23, '子时 23:00-00:59'],
    [1, '丑时 01:00-02:59'],
    [3, '寅时 03:00-04:59'],
    [5, '卯时 05:00-06:59'],
    [7, '辰时 07:00-08:59'],
    [9, '巳时 09:00-10:59'],
    [11, '午时 11:00-12:59'],
    [13, '未时 13:00-14:59'],
    [15, '申时 15:00-16:59'],
    [17, '酉时 17:00-18:59'],
    [19, '戌时 19:00-20:59'],
    [21, '亥时 21:00-22:59']
  ];
  return hours.map(([value, label]) => option(String(value), label, String(selected))).join('');
}

function metric(label, value) {
  return `
    <div>
      <span>${label}</span>
      <b>${value}</b>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value);
}
