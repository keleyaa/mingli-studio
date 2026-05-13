import { ELEMENTS, ELEMENT_COLORS, STYLE_LABELS } from './data.js';
import { PROVINCE_CITY_DATA } from './places.js';
import { analyzeProfile, compareName, generateNames, normalizeProfile, numberElement } from './engine.js';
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
    workshopSort: 'overall',
    workshopGrade: 'all',
    workshopNeed: 'all',
    workshopSancai: 'all',
    workshopEstimated: 'all',
    workshopLength: 'all',
    comparePreference: 'balanced',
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
  const preview = safeAnalyzeProfile(profile);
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
            <div class="date-selects">${renderBirthDateSelects(profile.birthDate)}</div>
          </label>
          <label>
            <span>出生时段</span>
            <select name="birthHour">
              ${hourOptions(profile.birthHour)}
            </select>
          </label>
          <label>
            <span>出生地</span>
            <div class="place-selects">${renderPlaceSelects(profile)}</div>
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
        ${preview.error ? `<div class="empty">${escapeHtml(preview.error)}</div>` : renderAnalysis(preview.analysis)}
      </section>
    </section>
  `;
}

function renderWorkshop(app) {
  const profile = app.profile;
  const filtered = getVisibleWorkshopNames(app);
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
          <label class="inline-control">
            <span>排序视角</span>
            <select data-action="set-workshop-sort" data-testid="workshop-sort">
              ${option('overall', '综合优先', app.workshopSort)}
              ${option('element', '五行补益', app.workshopSort)}
              ${option('strokes', '数理稳度', app.workshopSort)}
              ${option('phonetic', '音律顺口', app.workshopSort)}
              ${option('shape', '字形书写', app.workshopSort)}
              ${option('meaning', '寓意表达', app.workshopSort)}
            </select>
          </label>
          <label class="inline-control">
            <span>候选档位</span>
            <select data-action="set-workshop-grade" data-testid="workshop-grade">
              ${option('all', '全部', app.workshopGrade)}
              ${option('top', '只看优选', app.workshopGrade)}
              ${option('steady', '稳妥及以上', app.workshopGrade)}
              ${option('usable', '可用及以上', app.workshopGrade)}
            </select>
          </label>
          <button type="button" data-action="compare-selected" data-testid="compare-selected" ${app.selectedNames.length ? '' : 'disabled'}>
            对比已选 ${app.selectedNames.length}
          </button>
          <button type="button" data-action="shortlist-visible" data-testid="shortlist-visible" ${filtered.length ? '' : 'disabled'}>
            精选 6 个
          </button>
          <button type="button" data-action="export-visible" data-testid="export-visible" ${filtered.length ? '' : 'disabled'}>
            导出结果
          </button>
          <button class="primary generate-button" type="button" data-action="generate" data-testid="generate">生成名字</button>
        </div>
      </div>
      ${app.analysis ? renderWorkshopFilters(app.analysis, app) : ''}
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
              <div class="date-selects">${renderBirthDateSelects(app.profile.birthDate)}</div>
            </label>
            <label>
              <span>出生时段</span>
              <select name="birthHour">
                ${hourOptions(app.profile.birthHour)}
              </select>
            </label>
            <label>
              <span>出生地</span>
              <div class="place-selects">${renderPlaceSelects(app.profile)}</div>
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
            <label>
              <span>决策偏好</span>
              <select name="comparePreference" data-action="set-compare-preference" data-testid="compare-preference">
                ${option('balanced', '综合平衡', app.comparePreference)}
                ${option('steady', '偏稳妥', app.comparePreference)}
                ${option('element', '偏补命局', app.comparePreference)}
                ${option('daily', '偏日常顺口', app.comparePreference)}
                ${option('business', '偏商务正式', app.comparePreference)}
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
              ? renderCompareResult({ ...result, preference: app.comparePreference })
              : `<div class="empty">填写原名后开始对比。</div>`
          }
        </section>
      </div>
      ${result?.alternatives?.length ? renderCompareAlternatives(result.alternatives, app) : ''}
    </section>
  `;
}

function renderWorkshopFilters(analysis, app) {
  const needOptions = [
    ['all', '全部补益'],
    ...analysis.needs.slice(0, 5).map((element, index) => [element, index < 2 ? `优先补${element}` : `兼看${element}`])
  ];
  return `
    <section class="workshop-filters">
      <label class="inline-control">
        <span>命局补益</span>
        <select data-action="set-workshop-need" data-testid="workshop-need">
          ${needOptions.map(([value, label]) => option(value, label, app.workshopNeed)).join('')}
        </select>
      </label>
      <label class="inline-control">
        <span>三才等级</span>
        <select data-action="set-workshop-sancai" data-testid="workshop-sancai">
          ${option('all', '全部等级', app.workshopSancai)}
          ${option('great', '大吉优先', app.workshopSancai)}
          ${option('good', '吉及以上', app.workshopSancai)}
          ${option('safe', '平及以上', app.workshopSancai)}
        </select>
      </label>
      <label class="inline-control">
        <span>估算字</span>
        <select data-action="set-workshop-estimated" data-testid="workshop-estimated">
          ${option('all', '全部保留', app.workshopEstimated)}
          ${option('exclude', '排除估算字', app.workshopEstimated)}
        </select>
      </label>
      <label class="inline-control">
        <span>名字字数</span>
        <select data-action="set-workshop-length" data-testid="workshop-length">
          ${option('all', '单双都看', app.workshopLength)}
          ${option('double', '只看双名', app.workshopLength)}
          ${option('single', '只看单名', app.workshopLength)}
        </select>
      </label>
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
  const summary = buildCompareSummary(result.original, targets, result.preference || 'balanced');
  return `
    <div class="section-title">
      <h2>对比结果</h2>
    </div>
    <p class="verdict">${escapeHtml(result.verdict)}</p>
    ${summary ? renderCompareSummary(summary) : ''}
    <div class="actions compare-actions">
      <button type="button" data-action="export-compare" data-testid="export-compare">导出对比报告</button>
      <button type="button" data-action="export-final-advice" data-testid="export-final-advice">导出最终建议</button>
    </div>
    ${targets.length > 1 ? renderCompareRanking(result.original, targets) : ''}
    <div class="compare-pair">
      ${result.original ? renderCompareNameResult('用户原名', result.original, result.analysis) : ''}
      ${targets
        .map((target, index) => renderCompareNameResult(index === 0 ? '当前推荐名' : `推荐名 ${index + 1}`, target, result.analysis))
        .join('')}
    </div>
  `;
}

function renderCompareSummary(summary) {
  return `
    <section class="compare-summary" data-testid="compare-summary">
      <div class="compare-summary-head">
        <strong>决策总结</strong>
        <span>当前按${escapeHtml(comparePreferenceLabel(summary.preference))}视角给出建议。${escapeHtml(summary.conclusion)}</span>
      </div>
      <div class="compare-summary-grid">
        ${summary.highlights.map((item) => `
          <article>
            <span>${escapeHtml(item.label)}</span>
            <strong>${escapeHtml(item.name.fullName)}</strong>
            <p>${escapeHtml(item.reason)}</p>
          </article>
        `).join('')}
      </div>
      <div class="compare-summary-head scenario-head">
        <strong>场景建议</strong>
        <span>按不同使用侧重点给出更直接的选择建议。</span>
      </div>
      <div class="compare-summary-grid">
        ${summary.scenarios.map((item) => `
          <article>
            <span>${escapeHtml(item.label)}</span>
            <strong>${escapeHtml(item.name.fullName)}</strong>
            <p>${escapeHtml(item.reason)}</p>
          </article>
        `).join('')}
      </div>
      <div class="compare-summary-head scenario-head">
        <strong>最终建议</strong>
        <span>把当前候选直接分成首选、次选和保留观察，方便最后拍板。</span>
      </div>
      ${renderFinalAdviceBoard(summary.finalAdvice)}
    </section>
  `;
}

function renderFinalAdviceBoard(finalAdvice) {
  return `
    <div class="final-advice-board" data-testid="final-advice-board">
      ${renderFinalAdviceColumn('首选', finalAdvice.primary)}
      ${renderFinalAdviceColumn('次选', finalAdvice.secondary)}
      ${renderFinalAdviceColumn('保留观察', finalAdvice.watch)}
    </div>
  `;
}

function renderFinalAdviceColumn(label, items) {
  return `
    <section class="final-advice-column">
      <strong>${label}</strong>
      ${
        items.length
          ? items.map((item) => `
            <article>
              <h4>${escapeHtml(item.name.fullName)}</h4>
              <p>${escapeHtml(item.reason)}</p>
            </article>
          `).join('')
          : `<p class="muted">当前暂无建议。</p>`
      }
    </section>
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

function renderCompareNameResult(label, name, analysis) {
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
      ${renderSelectionReasons(name, analysis)}
      <p class="meaning">${colorElementsInText(name.meaning)}</p>
      ${renderWuge(name)}
      ${renderAssessment(name)}
    </article>
  `;
}

function renderSelectionReasons(name, analysis) {
  const reasons = [];
  const matched = analysis?.needs?.slice(0, 2).filter((element) => name.elements.includes(element)) || [];
  const lucky = name.wugeLucky?.lucky || 0;
  if (matched.length) reasons.push(`命局补${matched.join('、')}`);
  if (name.sancaiEval?.label) reasons.push(`三才${name.sancaiEval.label}`);
  reasons.push(`五格吉数${lucky}/${name.wugeLucky?.total || 5}`);
  if (name.estimatedChars?.length) reasons.push(`含估算字${name.estimatedChars.join('、')}`);
  return `<div class="reason-row">${reasons.map((item) => `<span class="reason-tag">${colorElementsInText(item)}</span>`).join('')}</div>`;
}

function buildCompareSummary(original, targets, preference = 'balanced') {
  if (!targets?.length) return null;
  const ranked = rankTargetsByPreference(targets, preference);
  const topOverall = ranked[0];
  const topElement = [...targets].sort((a, b) => b.breakdown.element - a.breakdown.element || b.score - a.score)[0];
  const topPhonetic = [...targets].sort((a, b) => b.breakdown.phonetic - a.breakdown.phonetic || b.score - a.score)[0];
  const topStable = [...targets].sort((a, b) => (b.breakdown.strokes + b.breakdown.shape) - (a.breakdown.strokes + a.breakdown.shape) || b.score - a.score)[0];
  const highlights = dedupeHighlights([
    { label: '综合最强', name: topOverall, reason: `${topOverall.score}分，综合维度最完整。` },
    { label: '最补命局', name: topElement, reason: `五行补益 ${topElement.breakdown.element} 分，更贴近当前命局。` },
    { label: '读感最顺', name: topPhonetic, reason: `音律 ${topPhonetic.breakdown.phonetic} 分，连读更顺。` },
    { label: '数理更稳', name: topStable, reason: `数理与字形合计 ${topStable.breakdown.strokes + topStable.breakdown.shape} 分，落笔更稳。` }
  ]);
  const diff = original ? topOverall.score - original.score : null;
  const conclusion = original
    ? diff > 0
      ? `${topOverall.fullName} 当前比原名高 ${diff} 分，可优先进入最终筛选。`
      : diff === 0
        ? `${topOverall.fullName} 与原名总分接近，建议结合使用场景再定。`
        : `当前候选未明显超过原名，可继续保留原名或重新筛选。`
    : `${topOverall.fullName} 当前最值得优先细看。`;
  const scenarios = [
    {
      label: '日常使用',
      name: [...targets].sort((a, b) => (b.breakdown.phonetic + b.breakdown.shape) - (a.breakdown.phonetic + a.breakdown.shape) || b.score - a.score)[0],
      reason: '读感顺、字形稳，适合高频使用与口头称呼。'
    },
    {
      label: '商务气质',
      name: [...targets].sort((a, b) => (b.breakdown.strokes + b.breakdown.phonetic + b.score) - (a.breakdown.strokes + a.breakdown.phonetic + a.score) || a.fullName.localeCompare(b.fullName, 'zh-Hans-CN'))[0],
      reason: '数理与读感都更端稳，适合正式场景与名片落款。'
    },
    {
      label: '稳妥优先',
      name: topStable,
      reason: '笔画与结构更稳，整体容错高，适合保守选择。'
    },
    {
      label: '补益优先',
      name: topElement,
      reason: '更贴近当前命局补益方向，适合重视命理补偏。'
    }
  ];
  const finalAdvice = buildFinalAdviceGroups(original, ranked);
  return { highlights, scenarios, conclusion, finalAdvice, preference };
}

function dedupeHighlights(items) {
  const seen = new Set();
  const result = [];
  for (const item of items) {
    if (!item?.name?.fullName || seen.has(item.name.fullName)) continue;
    seen.add(item.name.fullName);
    result.push(item);
  }
  return result;
}

function buildFinalAdviceGroups(original, ranked) {
  const originalScore = original?.score ?? null;
  const best = ranked[0];
  const primary = best ? [{
    name: best,
    reason: buildFinalAdviceReason('首选', best, originalScore, ranked[1])
  }] : [];
  const secondary = ranked.slice(1, 3).map((name) => ({
    name,
    reason: buildFinalAdviceReason('次选', name, originalScore, best)
  }));
  const watch = ranked.slice(3, 6).map((name) => ({
    name,
    reason: buildFinalAdviceReason('保留观察', name, originalScore, best)
  }));
  return { primary, secondary, watch };
}

function rankTargetsByPreference(targets, preference) {
  const scorer = (name) => {
    if (preference === 'steady') return name.breakdown.strokes * 0.5 + name.breakdown.shape * 0.35 + name.score * 0.15;
    if (preference === 'element') return name.breakdown.element * 0.6 + name.score * 0.25 + name.breakdown.strokes * 0.15;
    if (preference === 'daily') return name.breakdown.phonetic * 0.55 + name.breakdown.shape * 0.25 + name.score * 0.2;
    if (preference === 'business') return name.breakdown.strokes * 0.35 + name.breakdown.phonetic * 0.3 + name.breakdown.meaning * 0.15 + name.score * 0.2;
    return name.score;
  };
  return [...targets].sort((a, b) =>
    (scorer(b) - scorer(a)) ||
    (b.score - a.score) ||
    a.fullName.localeCompare(b.fullName, 'zh-Hans-CN')
  );
}

function buildFinalAdviceReason(tier, name, originalScore, benchmark) {
  const diffOriginal = originalScore == null ? null : name.score - originalScore;
  const diffBest = benchmark ? benchmark.score - name.score : 0;
  if (tier === '首选') {
    if (diffOriginal != null && diffOriginal > 0) return `当前较原名高 ${diffOriginal} 分，综合表现最完整，可优先定稿。`;
    if (diffOriginal === 0) return '与原名总分接近，但综合表现更均衡，可优先细看。';
    return '当前综合维度最完整，适合作为第一备选。';
  }
  if (tier === '次选') {
    if (diffOriginal != null && diffOriginal >= 0) return `与原名相比不弱，且仅比首选低 ${diffBest} 分，可作为第二梯队。`;
    return `综合表现接近首选，保留作风格备选更合适。`;
  }
  return diffOriginal != null && diffOriginal >= 0
    ? `虽然排序靠后，但仍不弱于原名，适合继续观察使用场景。`
    : `当前分数略低，建议保留观察，不急于进入最终定稿。`;
}

function renderAnalysis(analysis) {
  if (analysis.error) return `<div class="empty error">${escapeHtml(analysis.error)}</div>`;
  return `
    <div class="reading">
      <p>${escapeHtml(analysis.summary)}</p>
      <div class="pill-row">
        <span>生肖 ${analysis.bazi.zodiac}</span>
        <span>${analysis.bazi.hourBranch}时</span>
        <span>日主 ${analysis.bazi.dayMaster}</span>
        <span>${escapeHtml(analysis.bazi.pattern?.pattern || '')}</span>
        <span>旺衰 ${escapeHtml(analysis.bazi.dayStrength?.level || '未判')}</span>
        <span>需补 ${analysis.needs.slice(0, 2).join('、')}</span>
      </div>
      ${analysis.bazi.pattern ? `
        <div class="pattern-strip">
          <p>${escapeHtml(analysis.bazi.pattern.detail)}</p>
        </div>
      ` : ''}
      ${analysis.yongJi ? `
        <div class="yongji-strip" data-testid="yongji-strip">
          <p>${escapeHtml(analysis.bazi.dayStrength?.detail || '')}</p>
          <p>${escapeHtml(analysis.yongJi.summary)}</p>
        </div>
      ` : ''}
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
        <span>格局</span>
        <strong>${escapeHtml(analysis.bazi.pattern?.pattern || '未判')}</strong>
      </div>
      <div>
        <span>旺衰</span>
        <strong>${escapeHtml(analysis.bazi.dayStrength?.level || '未判')}</strong>
      </div>
      <div>
        <span>四柱</span>
        <strong class="inline-elements">${['year', 'month', 'day', 'hour'].map((key) => renderPillarInline(analysis.bazi.pillars[key])).join(' ')}</strong>
      </div>
      <div>
        <span>节令</span>
        <strong>${escapeHtml(analysis.bazi.solarTerms.prevJie.name)} → ${escapeHtml(analysis.bazi.solarTerms.nextJie.name)}</strong>
      </div>
      <div>
        <span>纳音</span>
        <strong>${['year', 'month', 'day', 'hour'].map((key) => escapeHtml(analysis.bazi.pillars[key].naYin)).join(' · ')}</strong>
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
      <div class="solar-term-strip">
        <span>上一节：${escapeHtml(analysis.bazi.solarTerms.prevJie.name)} ${escapeHtml(analysis.bazi.solarTerms.prevJie.at)}</span>
        <span>下一节：${escapeHtml(analysis.bazi.solarTerms.nextJie.name)} ${escapeHtml(analysis.bazi.solarTerms.nextJie.at)}</span>
        ${analysis.bazi.solarTerms.current ? `<span>当日节气：${escapeHtml(analysis.bazi.solarTerms.current)}</span>` : ''}
      </div>
      <div class="pillar-grid">
        ${pillars.map((pillar) => `
          <article class="pillar-card">
            <span>${pillar.label}</span>
            <strong>${coloredText(pillar.stem, pillar.stemElement)}${coloredText(pillar.branch, pillar.branchElement)}</strong>
            <p>${elementBadge(pillar.stemElement)}干 · ${elementBadge(pillar.branchElement)}支</p>
            <small>纳音${escapeHtml(pillar.naYin)} · ${pillar.tenGod} · 空亡${escapeHtml(pillar.xunKong?.join('') || '')} · 藏干${pillar.hiddenStems.map((hidden) => `${hidden.stem}${hidden.tenGod}`).join('、')}</small>
          </article>
        `).join('')}
      </div>
      ${renderShenSha(analysis.bazi.shenSha)}
      ${renderFortunePanel(analysis.bazi.fortunes)}
    </section>
  `;
}

function renderFortunePanel(fortunes) {
  if (!fortunes?.profiles?.length) return '';
  return `
    <section class="fortune-panel" data-testid="fortune-panel">
      <button type="button" class="fortune-toggle" data-action="toggle-fortune" aria-expanded="false">
        <div class="fortune-title">
          <h4>大运流年</h4>
          <span>${fortunes.mode === 'dual' ? '当前为中性偏向，暂列男命/女命两套参考。' : '按当前性别偏向排布。'}</span>
        </div>
        <span class="fortune-arrow" aria-hidden="true">▶</span>
      </button>
      <div class="fortune-body" hidden>
        <div class="fortune-grid">
          ${fortunes.profiles.map((profile) => renderFortuneProfile(profile)).join('')}
        </div>
      </div>
    </section>
  `;
}

function renderFortuneProfile(profile) {
  return `
    <article class="fortune-card">
      <div class="fortune-card-head">
        <strong>${escapeHtml(profile.label)}</strong>
        <span>${profile.forward ? '顺行' : '逆行'} · 起运 ${escapeHtml(profile.startAgeText)}</span>
      </div>
      <p>起运时间：${escapeHtml(profile.startAt)}</p>
      ${profile.currentFlow ? `<p>当前流年：${profile.currentFlow.year} ${renderGanZhi(profile.currentFlow)}</p>` : ''}
      <div class="dayun-list">
        ${profile.daYun.slice(0, 4).map((item) => `
          <div>
            <span>${item.startAge}-${item.endAge}岁</span>
            <strong>${renderGanZhi(item)}</strong>
            <em>${item.startYear}-${item.endYear}</em>
            <small>纳音${escapeHtml(item.naYin)}</small>
          </div>
        `).join('')}
      </div>
      <div class="flow-year-list">
        ${profile.nextFlowYears.map((item) => `<span>${item.year} ${renderGanZhi(item)}</span>`).join('')}
      </div>
    </article>
  `;
}

function renderGanZhi(item) {
  return `${coloredText(item.stem, item.stemElement)}${coloredText(item.branch, item.branchElement)}`;
}

function renderShenSha(shenSha) {
  if (!shenSha?.length) return '';
  return `
    <section class="shensha-panel" data-testid="shensha-panel">
      <div class="shensha-title"><h4>神煞</h4></div>
      <div class="shensha-grid">
        ${shenSha.map(item => `
          <div class="shensha-card shensha-${item.type}">
            <strong>${escapeHtml(item.name)}</strong>
            <em>${escapeHtml(item.branch)}</em>
            <span>${escapeHtml(item.detail)}</span>
          </div>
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
              ${elementBadge(numberElement(value), 'em')}
            </div>
          `).join('')}
        </div>
        <div class="paper-block sancai-block">
          <strong>三才</strong>
          <div class="sancai-large">${renderSancaiText(name.sancai)}</div>
          ${name.sancaiEval ? `<div class="sancai-eval"><b>${escapeHtml(name.sancaiEval.label)}</b><span>${escapeHtml(name.sancaiEval.detail)}</span></div>` : ''}
          <div class="paper-line"><span>天</span>${elementBadge(name.sancai?.tiange || '未', 'b')}<em>${name.wuge.tiange}</em></div>
          <div class="paper-line"><span>人</span>${elementBadge(name.sancai?.renge || '未', 'b')}<em>${name.wuge.renge}</em></div>
          <div class="paper-line"><span>地</span>${elementBadge(name.sancai?.dige || '未', 'b')}<em>${name.wuge.dige}</em></div>
        </div>
      </div>
      <div class="paper-summary">
        <span>命五行：${name.elements.map((element) => elementBadge(element)).join('')}</span>
        <span>五格吉数：${lucky.lucky}/${lucky.total}</span>
        <span>总格${name.wuge.zongge}属${elementBadge(numberElement(name.wuge.zongge))}</span>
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
      element: numberElement(name.strokes.surname)
    },
    ...[...name.givenName].map((char, index) => ({
      role: index === 0 ? '名一' : '名二',
      char,
      strokes: name.strokes.given[index] || 1,
      element: name.elements[index] || numberElement(name.strokes.given[index] || 1)
    }))
  ];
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
      let profile;
      try {
        profile = validateProfile(readProfileForm(profileForm));
      } catch (error) {
        setState({ toast: error instanceof Error ? error.message : '出生日期无效，请重新选择。' });
        return;
      }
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
      let profile;
      try {
        profile = validateProfile(readProfileForm(compareForm, app.profile));
      } catch (error) {
        setState({ toast: error instanceof Error ? error.message : '出生日期无效，请重新选择。' });
        return;
      }
      const selectedNames = app.selectedNames.length ? app.selectedNames : app.selectedName ? [app.selectedName] : [];
      const manualCompareNames = compareForm.elements.manualCompareNames?.value || '';
      const comparePreference = compareForm.elements.comparePreference?.value || app.comparePreference;
      const result = compareName({
        ...profile,
        compareTargetNames: [...selectedNames.map((name) => name.fullName), manualCompareNames]
      });
      setState({
        profile,
        comparePreference,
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
        let profile;
        try {
          profile = validateProfile(normalizeProfile(app.profile));
        } catch (error) {
          setState({ toast: error instanceof Error ? error.message : '出生日期无效，请重新选择。' });
          return;
        }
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
        let profile;
        try {
          profile = validateProfile(normalizeProfile({ ...app.profile, count: event.target.value }));
        } catch (error) {
          setState({ toast: error instanceof Error ? error.message : '出生日期无效，请重新选择。' });
          return;
        }
        const result = generateNames(profile);
        setState({ profile, analysis: result.analysis, names: result.names, search: '' });
      });
    }
    if (action === 'set-workshop-sort') {
      el.addEventListener('change', (event) => {
        setState({ workshopSort: event.target.value });
      });
    }
    if (action === 'set-workshop-grade') {
      el.addEventListener('change', (event) => {
        setState({ workshopGrade: event.target.value });
      });
    }
    if (action === 'set-workshop-need') {
      el.addEventListener('change', (event) => {
        setState({ workshopNeed: event.target.value });
      });
    }
    if (action === 'set-workshop-sancai') {
      el.addEventListener('change', (event) => {
        setState({ workshopSancai: event.target.value });
      });
    }
    if (action === 'set-workshop-estimated') {
      el.addEventListener('change', (event) => {
        setState({ workshopEstimated: event.target.value });
      });
    }
    if (action === 'set-workshop-length') {
      el.addEventListener('change', (event) => {
        setState({ workshopLength: event.target.value });
      });
    }
    if (action === 'set-compare-preference') {
      el.addEventListener('change', (event) => {
        setState({ comparePreference: event.target.value });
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
    if (action === 'shortlist-visible') {
      el.addEventListener('click', () => {
        const selectedNames = getVisibleWorkshopNames(app).slice(0, 6);
        setState({
          selectedName: selectedNames[0] || null,
          selectedNames,
          toast: selectedNames.length ? `已精选 ${selectedNames.length} 个名字` : '当前没有可精选的名字'
        });
      });
    }
    if (action === 'export-visible') {
      el.addEventListener('click', () => {
        const visible = getVisibleWorkshopNames(app);
        if (!visible.length) {
          setState({ toast: '当前没有可导出的名字' });
          return;
        }
        exportWorkshopNames(app, visible);
        setState({ toast: `已导出 ${visible.length} 个候选名` });
      });
    }
    if (action === 'export-compare') {
      el.addEventListener('click', () => {
        if (!app.compareResult) {
          setState({ toast: '当前还没有可导出的对比结果' });
          return;
        }
        exportCompareReport(app, app.compareResult);
        setState({ toast: '已导出对比报告' });
      });
    }
    if (action === 'export-final-advice') {
      el.addEventListener('click', () => {
        if (!app.compareResult) {
          setState({ toast: '当前还没有可导出的最终建议' });
          return;
        }
        exportFinalAdvice(app, app.compareResult);
        setState({ toast: '已导出最终建议单' });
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
        let profile;
        try {
          profile = form ? validateProfile(readProfileForm(form, app.profile)) : validateProfile(app.profile);
        } catch (error) {
          setState({ toast: error instanceof Error ? error.message : '出生日期无效，请重新选择。' });
          return;
        }
        setState({ profile, compareResult: null });
        go('compare');
      });
    }
    if (action === 'load-recent') {
      el.addEventListener('click', () => {
        const recent = app.recent.find((item) => item.key === el.dataset.key);
        if (!recent) return;
        let profile;
        try {
          profile = validateProfile(normalizeProfile(recent.profile));
        } catch (error) {
          setState({ toast: error instanceof Error ? error.message : '最近记录中的日期无效。' });
          return;
        }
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
    if (action === 'toggle-fortune') {
      el.addEventListener('click', () => {
        const body = el.nextElementSibling;
        const expanded = el.getAttribute('aria-expanded') === 'true';
        el.setAttribute('aria-expanded', String(!expanded));
        if (body) body.hidden = !body.hidden;
      });
    }
    if (action === 'change-province') {
      el.addEventListener('change', () => {
        const provinceName = el.value;
        const province = PROVINCE_CITY_DATA.find(p => p.name === provinceName);
        const cities = province ? province.cities : [];
        const citySelect = el.parentElement.querySelector('select[name="birthCity"]');
        if (citySelect) {
          citySelect.innerHTML = '<option value="">选择城市</option>' +
            cities.map(c => `<option value="${escapeAttr(c.name)}">${escapeHtml(c.name)}</option>`).join('');
        }
      });
    }
    if (action === 'sync-birth-date') {
      el.addEventListener('change', () => {
        const form = el.closest('form');
        if (!form) return;
        const yearSelect = form.querySelector('select[name="birthYear"]');
        const monthSelect = form.querySelector('select[name="birthMonth"]');
        const daySelect = form.querySelector('select[name="birthDay"]');
        if (!yearSelect || !monthSelect || !daySelect) return;
        const previousDay = daySelect.value;
        daySelect.innerHTML = renderDayOptions(yearSelect.value, monthSelect.value, previousDay);
      });
    }
  });
}

function readProfileForm(form, base = {}) {
  const data = new FormData(form);
  const year = data.get('birthYear') || '2024';
  const month = String(data.get('birthMonth') || '5').padStart(2, '0');
  const day = String(data.get('birthDay') || '20').padStart(2, '0');
  return normalizeProfile({
    ...base,
    surname: data.get('surname'),
    gender: data.get('gender'),
    birthDate: `${year}-${month}-${day}`,
    birthHour: data.get('birthHour'),
    birthProvince: data.get('birthProvince') || base.birthProvince || '',
    birthCity: data.get('birthCity') || base.birthCity || '',
    style: data.get('style'),
    generationChar: data.get('generationChar'),
    count: data.get('count') || base.count || 20,
    originalName: data.get('originalName') || base.originalName || ''
  });
}

function safeAnalyzeProfile(profile) {
  try {
    return { analysis: analyzeProfile(profile), error: '' };
  } catch (error) {
    return {
      analysis: null,
      error: error instanceof Error ? error.message : '命局信息暂时无法解析。'
    };
  }
}

function validateProfile(profile) {
  const analysis = analyzeProfile(profile);
  if (analysis?.error) throw new RangeError(analysis.error);
  return profile;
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

function getVisibleWorkshopNames(app) {
  return getWorkshopNames(app.names, {
    keyword: app.search,
    sortMode: app.workshopSort,
    gradeFilter: app.workshopGrade,
    needFilter: app.workshopNeed,
    sancaiFilter: app.workshopSancai,
    estimatedFilter: app.workshopEstimated,
    lengthFilter: app.workshopLength
  });
}

function getWorkshopNames(names, filters) {
  const filtered = filterNames(names, filters.keyword)
    .filter((item) => matchGradeFilter(item, filters.gradeFilter))
    .filter((item) => matchNeedFilter(item, filters.needFilter))
    .filter((item) => matchSancaiFilter(item, filters.sancaiFilter))
    .filter((item) => matchEstimatedFilter(item, filters.estimatedFilter))
    .filter((item) => matchLengthFilter(item, filters.lengthFilter));
  if (filters.sortMode === 'overall') return filtered;
  const keyMap = {
    element: 'element',
    strokes: 'strokes',
    phonetic: 'phonetic',
    shape: 'shape',
    meaning: 'meaning'
  };
  const key = keyMap[filters.sortMode];
  if (!key) return filtered;
  return [...filtered].sort((a, b) =>
    (b.breakdown[key] - a.breakdown[key]) ||
    (b.score - a.score) ||
    a.fullName.localeCompare(b.fullName, 'zh-Hans-CN')
  );
}

function matchGradeFilter(item, gradeFilter) {
  if (gradeFilter === 'top') return item.grade === '优选';
  if (gradeFilter === 'steady') return item.grade === '优选' || item.grade === '稳妥';
  if (gradeFilter === 'usable') return item.grade !== '备选';
  return true;
}

function matchNeedFilter(item, needFilter) {
  if (!needFilter || needFilter === 'all') return true;
  return item.elements.includes(needFilter);
}

function matchSancaiFilter(item, sancaiFilter) {
  const label = item.sancaiEval?.label || '';
  if (!sancaiFilter || sancaiFilter === 'all') return true;
  if (sancaiFilter === 'great') return label === '大吉';
  if (sancaiFilter === 'good') return label === '大吉' || label === '吉';
  if (sancaiFilter === 'safe') return ['大吉', '吉', '半吉', '平'].includes(label);
  return true;
}

function matchEstimatedFilter(item, estimatedFilter) {
  if (!estimatedFilter || estimatedFilter === 'all') return true;
  if (estimatedFilter === 'exclude') return !item.estimatedChars?.length;
  return true;
}

function matchLengthFilter(item, lengthFilter) {
  const length = [...item.givenName].length;
  if (!lengthFilter || lengthFilter === 'all') return true;
  if (lengthFilter === 'double') return length === 2;
  if (lengthFilter === 'single') return length === 1;
  return true;
}

function exportWorkshopNames(app, names) {
  const text = buildWorkshopExportText(app, names);
  const filename = `${app.profile.surname}-${app.profile.birthDate}-候选名.txt`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function buildWorkshopExportText(app, names) {
  const filters = [
    `排序视角：${workshopSortLabel(app.workshopSort)}`,
    `候选档位：${workshopGradeLabel(app.workshopGrade)}`,
    `命局补益：${workshopNeedLabel(app.workshopNeed)}`,
    `三才等级：${workshopSancaiLabel(app.workshopSancai)}`,
    `估算字：${workshopEstimatedLabel(app.workshopEstimated)}`,
    `名字字数：${workshopLengthLabel(app.workshopLength)}`
  ];
  const lines = names.map((name, index) => {
    const reasons = stripHtml(renderSelectionReasons(name, app.analysis)).replace(/\s+/g, ' ').trim();
    return [
      `${index + 1}. ${name.fullName}  ${name.score}分  ${name.grade}`,
      `   五行：${name.elements.join(' / ')}   三才：${name.sancaiEval?.label || '未定'}   五格吉数：${name.wugeLucky?.lucky || 0}/${name.wugeLucky?.total || 5}`,
      `   维度：五行${name.breakdown.element} / 音律${name.breakdown.phonetic} / 数理${name.breakdown.strokes} / 寓意${name.breakdown.meaning} / 字形${name.breakdown.shape}`,
      `   结论：${name.note}`,
      `   入选依据：${reasons}`
    ].join('\n');
  });
  return [
    '明理起名工作台候选导出',
    `姓氏：${app.profile.surname}`,
    `出生：${app.profile.birthDate} ${app.profile.birthHour}时`,
    `风格：${STYLE_LABELS[app.profile.style] || app.profile.style}`,
    `当前筛选：${filters.join(' ｜ ')}`,
    `结果数量：${names.length}`,
    '',
    ...lines
  ].join('\n');
}

function exportCompareReport(app, result) {
  const text = buildCompareReportText(app, result);
  const filename = `${app.profile.surname}-${app.profile.birthDate}-对比报告.txt`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function buildCompareReportText(app, result) {
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  const summary = buildCompareSummary(result.original, targets, app.comparePreference);
  const nameBlock = (title, name) => [
    `${title}：${name.fullName}  ${name.score}分  ${name.grade}`,
    `五行：${name.elements.join(' / ')}   三才：${name.sancaiEval?.label || '未定'}   五格吉数：${name.wugeLucky?.lucky || 0}/${name.wugeLucky?.total || 5}`,
    `维度：五行${name.breakdown.element} / 音律${name.breakdown.phonetic} / 数理${name.breakdown.strokes} / 寓意${name.breakdown.meaning} / 字形${name.breakdown.shape}`,
    `结论：${name.note}`,
    `适用建议：${name.assessment?.advice || '未提供'}`
  ].join('\n');
  const summaryLines = summary ? summary.highlights.map((item) => `${item.label}：${item.name.fullName}｜${item.reason}`) : [];
  const scenarioLines = summary ? summary.scenarios.map((item) => `${item.label}：${item.name.fullName}｜${item.reason}`) : [];
  return [
    '明理起名工作台对比报告',
    `姓氏：${app.profile.surname}`,
    `出生：${app.profile.birthDate} ${app.profile.birthHour}时`,
    `风格：${STYLE_LABELS[app.profile.style] || app.profile.style}`,
    `决策偏好：${comparePreferenceLabel(app.comparePreference)}`,
    '',
    `总评：${result.verdict}`,
    summary ? `决策总结：${summary.conclusion}` : '',
    ...summaryLines,
    ...scenarioLines,
    '',
    result.original ? nameBlock('用户原名', result.original) : '',
    ...targets.map((name, index) => nameBlock(index === 0 ? '当前推荐名' : `推荐名 ${index + 1}`, name))
  ].filter(Boolean).join('\n\n');
}

function exportFinalAdvice(app, result) {
  const text = buildFinalAdviceText(app, result);
  const filename = `${app.profile.surname}-${app.profile.birthDate}-最终建议单.txt`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function buildFinalAdviceText(app, result) {
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  const summary = buildCompareSummary(result.original, targets, app.comparePreference);
  if (!summary) return '当前没有可导出的最终建议。';
  return [
    '明理起名工作台最终建议单',
    `姓氏：${app.profile.surname}`,
    `出生：${app.profile.birthDate} ${app.profile.birthHour}时`,
    `风格：${STYLE_LABELS[app.profile.style] || app.profile.style}`,
    `决策偏好：${comparePreferenceLabel(app.comparePreference)}`,
    '',
    `总建议：${summary.conclusion}`,
    '',
    ...summary.highlights.map((item) => `${item.label}\n${item.name.fullName}\n${item.reason}`),
    '',
    ...summary.scenarios.map((item) => `${item.label}\n${item.name.fullName}\n${item.reason}`),
    '',
    '首选',
    ...summary.finalAdvice.primary.map((item) => `${item.name.fullName}\n${item.reason}`),
    '',
    '次选',
    ...(summary.finalAdvice.secondary.length
      ? summary.finalAdvice.secondary.map((item) => `${item.name.fullName}\n${item.reason}`)
      : ['当前暂无建议。']),
    '',
    '保留观察',
    ...(summary.finalAdvice.watch.length
      ? summary.finalAdvice.watch.map((item) => `${item.name.fullName}\n${item.reason}`)
      : ['当前暂无建议。'])
  ].filter(Boolean).join('\n\n');
}

function workshopSortLabel(value) {
  return {
    overall: '综合优先',
    element: '五行补益',
    strokes: '数理稳度',
    phonetic: '音律顺口',
    shape: '字形书写',
    meaning: '寓意表达'
  }[value] || '综合优先';
}

function workshopGradeLabel(value) {
  return {
    all: '全部',
    top: '只看优选',
    steady: '稳妥及以上',
    usable: '可用及以上'
  }[value] || '全部';
}

function workshopNeedLabel(value) {
  if (!value || value === 'all') return '全部补益';
  return value;
}

function workshopSancaiLabel(value) {
  return {
    all: '全部等级',
    great: '大吉优先',
    good: '吉及以上',
    safe: '平及以上'
  }[value] || '全部等级';
}

function workshopEstimatedLabel(value) {
  return {
    all: '全部保留',
    exclude: '排除估算字'
  }[value] || '全部保留';
}

function workshopLengthLabel(value) {
  return {
    all: '单双都看',
    double: '只看双名',
    single: '只看单名'
  }[value] || '单双都看';
}

function comparePreferenceLabel(value) {
  return {
    balanced: '综合平衡',
    steady: '偏稳妥',
    element: '偏补命局',
    daily: '偏日常顺口',
    business: '偏商务正式'
  }[value] || '综合平衡';
}

function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent || '';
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

function renderBirthDateSelects(dateStr) {
  const [y, m, d] = String(dateStr || '').split('-').map(Number);
  const year = y || 2024;
  const month = String(m || 5).padStart(2, '0');
  const day = String(d || 20).padStart(2, '0');
  const years = [];
  for (let i = 2100; i >= 1900; i--) years.push(i);
  const months = [];
  for (let i = 1; i <= 12; i++) months.push(String(i).padStart(2, '0'));

  return `
    <select name="birthYear" aria-label="年" data-action="sync-birth-date">${years.map((v) => option(String(v), `${v}年`, String(year))).join('')}</select>
    <select name="birthMonth" aria-label="月" data-action="sync-birth-date">${months.map((v) => option(v, `${parseInt(v, 10)}月`, month)).join('')}</select>
    <select name="birthDay" aria-label="日">${renderDayOptions(year, month, day)}</select>
  `;
}

function renderDayOptions(year, month, selectedDay) {
  const maxDay = daysInMonth(year, month);
  const day = Math.min(Number(selectedDay) || 1, maxDay);
  const days = [];
  for (let i = 1; i <= maxDay; i++) days.push(String(i).padStart(2, '0'));
  return days.map((value) => option(value, `${parseInt(value, 10)}日`, String(day).padStart(2, '0'))).join('');
}

function daysInMonth(year, month) {
  return new Date(Number(year), Number(month), 0).getDate();
}

function renderPlaceSelects(profile) {
  const prov = profile.birthProvince || '北京市';
  const city = profile.birthCity || '';
  const selectedProvince = PROVINCE_CITY_DATA.find(p => p.name === prov) || PROVINCE_CITY_DATA[0];
  const cities = selectedProvince.cities || [];

  return `
    <select name="birthProvince" aria-label="省份" data-action="change-province">
      ${PROVINCE_CITY_DATA.map(p => option(p.name, p.name, prov)).join('')}
    </select>
    <select name="birthCity" aria-label="城市">
      <option value="">选择城市</option>
      ${cities.map(c => option(c.name, c.name, city)).join('')}
    </select>
  `;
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
