import { ELEMENTS, ELEMENT_COLORS, STYLE_LABELS } from './data.js';
import { PROVINCE_CITY_DATA } from './places.js';
import { analyzeProfile, compareName, generateNames, getZodiacNamingAdvice, normalizeProfile, numberElement, getNumberMeaning } from './engine.js';
import { createFavorite, loadState, saveState, upsertRecent } from './storage.js';
import { LunarYear } from 'lunar-javascript';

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
    compareSecondaryPreference: 'none',
    comparePreferenceMix: 70,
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
        <main class="main" id="main-content">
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
            <span>出生日期（农历）</span>
            <div class="date-selects">${renderBirthDateSelects(profile.birthDate)}</div>
          </label>
          <label>
            <span>出生时段</span>
            <select name="birthHour">
              ${hourOptions(profile.birthHour)}
            </select>
          </label>
          <label>
            <span>排盘时制</span>
            <select name="useTrueSolarTime">
              ${timeModeOptions(profile.useTrueSolarTime)}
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
            <span>避讳长辈名</span>
            <input name="ancestorNames" value="${escapeAttr(profile.ancestorNames)}" placeholder="多个用逗号分隔，可空" />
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
              <span>出生日期（农历）</span>
              <div class="date-selects">${renderBirthDateSelects(app.profile.birthDate)}</div>
            </label>
            <label>
              <span>出生时段</span>
              <select name="birthHour">
                ${hourOptions(app.profile.birthHour)}
              </select>
            </label>
            <label>
              <span>排盘时制</span>
              <select name="useTrueSolarTime">
                ${timeModeOptions(app.profile.useTrueSolarTime)}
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
            <label>
              <span>次偏好</span>
              <select name="compareSecondaryPreference" data-action="set-compare-secondary-preference" data-testid="compare-secondary-preference">
                ${option('none', '不叠加', app.compareSecondaryPreference)}
                ${option('steady', '偏稳妥', app.compareSecondaryPreference)}
                ${option('element', '偏补命局', app.compareSecondaryPreference)}
                ${option('daily', '偏日常顺口', app.compareSecondaryPreference)}
                ${option('business', '偏商务正式', app.compareSecondaryPreference)}
              </select>
            </label>
            <label>
              <span>偏好权重</span>
              <div class="mix-control">
                <strong data-testid="compare-preference-mix-label">${renderMixLabel(app.comparePreferenceMix)}</strong>
                <input
                  type="range"
                  min="50"
                  max="90"
                  step="10"
                  name="comparePreferenceMix"
                  value="${escapeAttr(String(app.comparePreferenceMix))}"
                  data-action="set-compare-preference-mix"
                  data-testid="compare-preference-mix"
                />
              </div>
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
              ? renderCompareResult({
                ...result,
                preference: app.comparePreference,
                secondaryPreference: app.compareSecondaryPreference,
                preferenceMix: app.comparePreferenceMix
              })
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
  const summary = buildCompareSummary(
    result.original,
    targets,
    result.preference || 'balanced',
    result.secondaryPreference || 'none',
    Number.isFinite(Number(result.preferenceMix)) ? Number(result.preferenceMix) : 70
  );
  return `
    <div class="section-title">
      <h2>对比结果</h2>
    </div>
    <p class="verdict">${escapeHtml(result.verdict)}</p>
    ${result.original && targets.length ? renderCompareRadar(result.original, targets[0]) : ''}
    ${summary ? renderCompareSummary(summary) : ''}
    <div class="actions compare-actions">
      <button type="button" data-action="print-report" data-testid="print-report">打印专业报告</button>
      <button type="button" data-action="export-compare" data-testid="export-compare">导出文本报告</button>
    </div>
    ${targets.length > 1 ? renderCompareRanking(result.original, targets) : ''}
    <div class="compare-pair">
      ${result.original ? renderCompareNameResult('用户原名', result.original, result.analysis, null) : ''}
      ${targets
        .map((target, index) => renderCompareNameResult(index === 0 ? '当前推荐名' : `推荐名 ${index + 1}`, target, result.analysis, result.original))
        .join('')}
    </div>
  `;
}

function renderCompareSummary(summary) {
  const showScenarios = Boolean(summary.showScenarios);
  return `
    <section class="compare-summary" data-testid="compare-summary">
      <div class="compare-summary-head">
        <strong>决策总结</strong>
        <span>当前按${escapeHtml(comparePreferenceComboLabel(summary.preference, summary.secondaryPreference, summary.preferenceMix))}视角给出建议。${escapeHtml(summary.conclusion)}</span>
      </div>
      ${renderPreferenceWeights(summary.weightModel, summary.weightHint)}
      <div class="compare-summary-grid">
        ${summary.highlights.map((item) => `
          <article>
            <span>${escapeHtml(item.label)}</span>
            <strong>${escapeHtml(item.name.fullName)}</strong>
            <p>${escapeHtml(item.reason)}</p>
          </article>
        `).join('')}
      </div>
      ${showScenarios ? `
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
      ` : ''}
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
              <div class="fit-row">
                <span>偏好命中 ${item.fit}%</span>
                <i><b style="width:${item.fit}%"></b></i>
              </div>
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

function renderCompareNameResult(label, name, analysis, baselineName = null) {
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
        ${renderConfidenceTag(name)}
      </div>
      ${renderSelectionReasons(name, analysis)}
      ${baselineName ? renderCompareDelta(name, baselineName) : ''}
      <p class="meaning">${colorElementsInText(name.meaning)}</p>
      ${renderWuge(name)}
      ${renderAssessment(name)}
    </article>
  `;
}

function renderCompareDelta(name, baseline) {
  const rows = [
    ['总分', name.score - baseline.score],
    ['五行', name.breakdown.element - baseline.breakdown.element],
    ['音律', name.breakdown.phonetic - baseline.breakdown.phonetic],
    ['数理', name.breakdown.strokes - baseline.breakdown.strokes],
    ['寓意', name.breakdown.meaning - baseline.breakdown.meaning],
    ['字形', name.breakdown.shape - baseline.breakdown.shape]
  ];
  const sign = (value) => value > 0 ? `+${value}` : `${value}`;
  return `
    <div class="compare-delta">
      <span>维度差值（相对原名）</span>
      <div class="compare-delta-grid">
        ${rows.map(([label, value]) => `<b>${label}${sign(value)}</b>`).join('')}
      </div>
    </div>
  `;
}

function renderSelectionReasons(name, analysis) {
  const reasons = [];
  const matched = analysis?.needs?.slice(0, 2).filter((element) => name.elements.includes(element)) || [];
  const lucky = name.wugeLucky?.lucky || 0;
  if (matched.length) reasons.push(`命局补${matched.join('、')}`);
  if (name.sancaiEval?.label) reasons.push(`三才${name.sancaiEval.label}`);
  reasons.push(`五格吉数${lucky}/${name.wugeLucky?.total || 5}`);
  if (name.confidence < 100) reasons.push(`字库置信${name.confidence}%`);
  if (name.estimatedChars?.length) reasons.push(`含估算字${name.estimatedChars.join('、')}`);
  return `<div class="reason-row">${reasons.map((item) => `<span class="reason-tag">${colorElementsInText(item)}</span>`).join('')}</div>`;
}

function buildCompareSummary(original, targets, preference = 'balanced', secondaryPreference = 'none', preferenceMix = 70) {
  if (!targets?.length) return null;
  const showScenarios = targets.length > 4;
  const ranked = rankTargetsByPreference(targets, preference, secondaryPreference, preferenceMix);
  const preferenceModel = buildPreferenceModel(preference, secondaryPreference, preferenceMix);
  const preferenceScores = targets.map((name) => ({ name, value: preferenceModel.scorer(name) }));
  const maxPreferenceScore = Math.max(...preferenceScores.map((item) => item.value), 1);
  const fitByName = new Map(
    preferenceScores.map((item) => [item.name.fullName, Math.round((item.value / maxPreferenceScore) * 100)])
  );
  const fitDetailsByName = new Map(
    targets.map((name) => [name.fullName, buildPreferenceHitText(name, preferenceModel.merged)])
  );
  const topOverall = ranked[0];
  const topElement = [...targets].sort((a, b) => b.breakdown.element - a.breakdown.element || b.score - a.score)[0];
  const topPhonetic = [...targets].sort((a, b) => b.breakdown.phonetic - a.breakdown.phonetic || b.score - a.score)[0];
  const topStable = [...targets].sort((a, b) => (b.breakdown.strokes + b.breakdown.shape) - (a.breakdown.strokes + a.breakdown.shape) || b.score - a.score)[0];
  const dailyName = [...targets].sort((a, b) => (b.breakdown.phonetic + b.breakdown.shape) - (a.breakdown.phonetic + a.breakdown.shape) || b.score - a.score)[0];
  const businessName = [...targets].sort((a, b) => (b.breakdown.strokes + b.breakdown.phonetic + b.score) - (a.breakdown.strokes + a.breakdown.phonetic + a.score) || a.fullName.localeCompare(b.fullName, 'zh-Hans-CN'))[0];
  const highlights = dedupeHighlights([
    { label: '综合最强', name: topOverall, reason: `${topOverall.score}分，综合维度最完整。${fitDetailsByName.get(topOverall.fullName) || ''}` },
    { label: '最补命局', name: topElement, reason: `五行补益 ${topElement.breakdown.element} 分，更贴近当前命局。${fitDetailsByName.get(topElement.fullName) || ''}` },
    { label: '读感最顺', name: topPhonetic, reason: `音律 ${topPhonetic.breakdown.phonetic} 分，连读更顺。${fitDetailsByName.get(topPhonetic.fullName) || ''}` },
    { label: '数理更稳', name: topStable, reason: `数理与字形合计 ${topStable.breakdown.strokes + topStable.breakdown.shape} 分，落笔更稳。${fitDetailsByName.get(topStable.fullName) || ''}` }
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
      name: dailyName,
      reason: `读感顺、字形稳，适合高频使用与口头称呼。${fitDetailsByName.get(dailyName.fullName) || ''}`
    },
    {
      label: '商务气质',
      name: businessName,
      reason: `数理与读感都更端稳，适合正式场景与名片落款。${fitDetailsByName.get(businessName.fullName) || ''}`
    },
    {
      label: '稳妥优先',
      name: topStable,
      reason: `笔画与结构更稳，整体容错高，适合保守选择。${fitDetailsByName.get(topStable.fullName) || ''}`
    },
    {
      label: '补益优先',
      name: topElement,
      reason: `更贴近当前命局补益方向，适合重视命理补偏。${fitDetailsByName.get(topElement.fullName) || ''}`
    }
  ];
  const finalAdvice = buildFinalAdviceGroups(original, ranked, fitByName, fitDetailsByName);
  const weightModel = buildPreferenceWeightModel(preferenceModel.merged);
  return { highlights, scenarios, showScenarios, conclusion, finalAdvice, weightModel, weightHint: weightModel.text, preference, secondaryPreference, preferenceMix };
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

function buildFinalAdviceGroups(original, ranked, fitByName, fitDetailsByName) {
  const originalScore = original?.score ?? null;
  const best = ranked[0];
  const primary = best ? [{
    name: best,
    fit: fitByName.get(best.fullName) || 0,
    reason: `${buildFinalAdviceReason('首选', best, originalScore, ranked[1])}${fitDetailsByName.get(best.fullName) || ''}`
  }] : [];
  const secondary = ranked.slice(1, 3).map((name) => ({
    name,
    fit: fitByName.get(name.fullName) || 0,
    reason: `${buildFinalAdviceReason('次选', name, originalScore, best)}${fitDetailsByName.get(name.fullName) || ''}`
  }));
  const watch = ranked.slice(3, 6).map((name) => ({
    name,
    fit: fitByName.get(name.fullName) || 0,
    reason: `${buildFinalAdviceReason('保留观察', name, originalScore, best)}${fitDetailsByName.get(name.fullName) || ''}`
  }));
  return { primary, secondary, watch };
}

function buildPreferenceHitText(name, merged) {
  const weights = {
    element: merged.element || 0,
    phonetic: merged.phonetic || 0,
    math: (merged.strokes || 0) + (merged.shape || 0),
    meaning: merged.meaning || 0
  };
  const weighted = {
    element: name.breakdown.element * weights.element,
    phonetic: name.breakdown.phonetic * weights.phonetic,
    math: name.breakdown.strokes * (merged.strokes || 0) + name.breakdown.shape * (merged.shape || 0),
    meaning: name.breakdown.meaning * weights.meaning
  };
  const total = Object.values(weighted).reduce((sum, value) => sum + value, 0);
  if (!total) return '';
  const pct = (value) => Math.round((value / total) * 100);
  return ` 命中占比：命局${pct(weighted.element)}% / 数理${pct(weighted.math)}% / 音律${pct(weighted.phonetic)}% / 寓意${pct(weighted.meaning)}%。`;
}

function buildPreferenceWeightModel(merged) {
  const weights = {
    total: merged.score || 0,
    element: merged.element || 0,
    math: (merged.strokes || 0) + (merged.shape || 0),
    phonetic: merged.phonetic || 0,
    meaning: merged.meaning || 0
  };
  const totalWeight = Object.values(weights).reduce((sum, value) => sum + value, 0) || 1;
  const pct = (value) => Math.round((value / totalWeight) * 100);
  const model = {
    total: pct(weights.total),
    element: pct(weights.element),
    math: pct(weights.math),
    phonetic: pct(weights.phonetic),
    meaning: pct(weights.meaning)
  };
  return {
    ...model,
    text: `综合分${model.total}% / 命局${model.element}% / 数理${model.math}% / 音律${model.phonetic}% / 寓意${model.meaning}%`
  };
}

function renderPreferenceWeights(model, text) {
  if (!model) return `<p class="preference-weights">权重口径：${escapeHtml(text || '')}</p>`;
  const chips = [
    ['综合分', model.total, '当前偏好下，最终总分在排序中的权重占比'],
    ['命局', model.element, '五行补益在排序中的权重占比'],
    ['数理', model.math, '数理与字形在排序中的合并权重占比'],
    ['音律', model.phonetic, '音律读感在排序中的权重占比'],
    ['寓意', model.meaning, '寓意表达在排序中的权重占比']
  ];
  return `
    <div class="preference-weights">
      <span>权重口径：</span>
      <div class="weight-chip-row">
        ${chips.map(([label, value, tip]) => `<span class="weight-chip" title="${escapeAttr(tip)}">${label}${value}%</span>`).join('')}
      </div>
    </div>
  `;
}

function rankTargetsByPreference(targets, preference, secondaryPreference = 'none', preferenceMix = 70) {
  const model = buildPreferenceModel(preference, secondaryPreference, preferenceMix);
  const scorer = model.scorer;
  return [...targets].sort((a, b) =>
    (scorer(b) - scorer(a)) ||
    (b.score - a.score) ||
    a.fullName.localeCompare(b.fullName, 'zh-Hans-CN')
  );
}

function buildPreferenceModel(preference, secondaryPreference = 'none', preferenceMix = 70) {
  const weightMaps = {
    balanced: { score: 0.5, element: 0.2, phonetic: 0.1, strokes: 0.1, shape: 0.05, meaning: 0.05 },
    steady: { score: 0.15, element: 0.05, phonetic: 0.05, strokes: 0.5, shape: 0.2, meaning: 0.05 },
    element: { score: 0.15, element: 0.6, phonetic: 0.05, strokes: 0.15, shape: 0.03, meaning: 0.02 },
    daily: { score: 0.2, element: 0.05, phonetic: 0.55, strokes: 0.05, shape: 0.15, meaning: 0.0 },
    business: { score: 0.2, element: 0.05, phonetic: 0.3, strokes: 0.3, shape: 0.1, meaning: 0.05 }
  };
  const primary = weightMaps[preference] || weightMaps.balanced;
  const secondaryKey = secondaryPreference && secondaryPreference !== preference ? secondaryPreference : 'none';
  const secondary = secondaryKey !== 'none' ? (weightMaps[secondaryKey] || null) : null;
  const ratio = normalizePreferenceMix(preferenceMix);
  const primaryWeight = ratio / 100;
  const secondaryWeight = (100 - ratio) / 100;
  const merged = secondary ? mergeWeightMaps(primary, secondary, primaryWeight, secondaryWeight) : primary;
  return {
    merged,
    ratio,
    scorer: (name) => (
    name.score * merged.score +
    name.breakdown.element * merged.element +
    name.breakdown.phonetic * merged.phonetic +
    name.breakdown.strokes * merged.strokes +
    name.breakdown.shape * merged.shape +
    name.breakdown.meaning * merged.meaning
    )
  };
}

function normalizePreferenceMix(value) {
  const mix = Number(value);
  if (!Number.isFinite(mix)) return 70;
  if (mix < 50) return 50;
  if (mix > 90) return 90;
  return Math.round(mix / 10) * 10;
}

function mergeWeightMaps(primary, secondary, primaryWeight, secondaryWeight) {
  const keys = ['score', 'element', 'phonetic', 'strokes', 'shape', 'meaning'];
  const merged = {};
  for (const key of keys) {
    merged[key] = (primary[key] || 0) * primaryWeight + (secondary[key] || 0) * secondaryWeight;
  }
  return merged;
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
  const hourBasis = renderHourBasis(analysis);
  return `
    <div class="reading">
      <p>${colorElementsInText(analysis.summary, analysis)}</p>
      ${hourBasis ? `<p class="hour-basis">${hourBasis}</p>` : ''}
      <div class="pill-row">
        <span>生肖 ${analysis.bazi.zodiac}</span>
        <span>输入${coloredText(analysis.bazi.inputHourBranch, branchElement(analysis.bazi.inputHourBranch))}时</span>
        <span>${coloredText(analysis.bazi.hourBranch, analysis.bazi.hourElement)}时</span>
        <span>${escapeHtml(analysis.bazi.timeModeLabel)}</span>
        <span>日主 ${renderDayMaster(analysis)}</span>
        <span>${escapeHtml(analysis.bazi.pattern?.pattern || '')}</span>
        <span>旺衰 ${escapeHtml(analysis.bazi.dayStrength?.level || '未判')}</span>
        <span>需补 ${analysis.needs.slice(0, 2).map((element) => elementBadge(element)).join('、')}</span>
      </div>
      ${analysis.bazi.pattern ? `
        <div class="pattern-strip">
          <p>${colorElementsInText(analysis.bazi.pattern.detail, analysis)}</p>
        </div>
      ` : ''}
      ${analysis.yongJi ? `
        <div class="yongji-strip" data-testid="yongji-strip">
          <p>${colorElementsInText(analysis.bazi.dayStrength?.detail || '', analysis)}</p>
          <p>${colorElementsInText(analysis.yongJi.summary, analysis)}</p>
          <div class="yongji-badges">
            <span><i>用</i>${analysis.yongJi.yongShen?.map(e => elementBadge(e)).join('') || '未定'}</span>
            <span><i>喜</i>${analysis.yongJi.xiShen?.map(e => elementBadge(e)).join('') || '—'}</span>
            <span><i>忌</i>${analysis.yongJi.jiShen?.map(e => elementBadge(e)).join('') || '—'}</span>
          </div>
        </div>
      ` : ''}
      ${analysis.namingStrategy ? renderStrategyStrip(analysis.namingStrategy) : ''}
      ${renderBaziChart(analysis)}
      <div class="energy-viz-row">
        ${renderElementBars(analysis.energy)}
        ${renderRadarChart(analysis.energy)}
      </div>
      ${renderZodiacAdvice(analysis)}
    </div>
  `;
}

function renderAnalysisStrip(analysis) {
  return `
    <section class="analysis-strip panel">
      <div>
        <span>农历</span>
        <strong>${escapeHtml(analysis.bazi.lunarDateLabel)}</strong>
      </div>
      <div>
        <span>换算公历</span>
        <strong>${escapeHtml(analysis.bazi.solarDateLabel || '')}</strong>
      </div>
      <div>
        <span>生肖</span>
        <strong>${analysis.bazi.zodiac}</strong>
      </div>
      <div>
        <span>输入时辰</span>
        <strong class="inline-elements">${coloredText(analysis.bazi.inputHourBranch, branchElement(analysis.bazi.inputHourBranch))}</strong>
      </div>
      <div>
        <span>时辰</span>
        <strong class="inline-elements">${coloredText(analysis.bazi.hourBranch, analysis.bazi.hourElement)}</strong>
      </div>
      <div>
        <span>时制</span>
        <strong>${escapeHtml(analysis.bazi.timeModeLabel)}</strong>
      </div>
      <div>
        <span>日元</span>
        <strong class="inline-elements">${renderDayMaster(analysis)}</strong>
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
        <strong class="inline-elements">${['year', 'month', 'day', 'hour'].map((key) => renderNaYin(analysis.bazi.pillars[key].naYin)).join(' · ')}</strong>
      </div>
      <div>
        <span>优先补益</span>
        <strong class="inline-elements">${analysis.needs.slice(0, 2).map((element) => elementBadge(element)).join('、')}</strong>
      </div>
    </section>
  `;
}

function renderHourBasis(analysis) {
  const inputBranch = analysis?.bazi?.inputHourBranch;
  const computedBranch = analysis?.bazi?.hourBranch;
  if (!inputBranch || !computedBranch) return '';
  if (analysis?.bazi?.useTrueSolarTime) {
    const solarHour = Number(analysis?.bazi?.trueSolarHour);
    const timeText = Number.isFinite(solarHour) ? `${solarHour.toFixed(2)}时` : '已校正时刻';
    if (inputBranch !== computedBranch) {
      return `按真太阳时校正：输入${inputBranch}时，换算${timeText}，时柱按${computedBranch}时起。`;
    }
    return `按真太阳时校正：输入${inputBranch}时，换算${timeText}，时柱与输入一致。`;
  }
  return `按标准时排盘：时柱按输入${inputBranch}时起。`;
}

function renderBaziChart(analysis) {
  const pillars = ['year', 'month', 'day', 'hour'].map((key) => analysis.bazi.pillars[key]);
  const stages = analysis.bazi.twelveStages || [];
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
      <div class="pillar-grid-traditional">
        ${pillars.map((pillar) => {
          const stage = stages.find(s => s.pillar === pillar.label);
          return `
          <article class="pillar-card-traditional">
            <span class="pillar-label">${pillar.label}</span>
            <div class="pillar-stems">
              <strong>${coloredText(pillar.stem, pillar.stemElement)}</strong>
              <span>${pillar.tenGod}</span>
            </div>
            <div class="pillar-branches">
              <strong>${coloredText(pillar.branch, pillar.branchElement)}</strong>
              ${stage ? `<span class="pillar-stage">${escapeHtml(stage.stage)}</span>` : ''}
            </div>
            <div class="pillar-meta">
              <small>纳音${renderNaYin(pillar.naYin)}</small>
              <small>空${escapeHtml(pillar.xunKong?.join('') || '')}</small>
              <small>藏${pillar.hiddenStems.map((hidden) => coloredText(hidden.stem, hidden.element)).join('')}</small>
            </div>
          </article>`;
        }).join('')}
      </div>
      <div class="pillar-grid">
        ${pillars.map((pillar) => `
          <article class="pillar-card">
            <span>${pillar.label}</span>
            <strong>${coloredText(pillar.stem, pillar.stemElement)}${coloredText(pillar.branch, pillar.branchElement)}</strong>
            <p>${elementBadge(pillar.stemElement)}干 · ${elementBadge(pillar.branchElement)}支</p>
            <small>纳音${renderNaYin(pillar.naYin)} · ${pillar.tenGod} · 空亡${escapeHtml(pillar.xunKong?.join('') || '')} · 藏干${pillar.hiddenStems.map((hidden) => `${coloredText(hidden.stem, hidden.element)}${hidden.tenGod}`).join('、')}</small>
          </article>
        `).join('')}
      </div>
      ${renderShenSha(analysis.bazi.shenSha)}
      ${renderExtendedShenSha(analysis.bazi.extendedShenSha)}
      ${renderBranchInteractions(analysis.bazi.branchInteractions, analysis.bazi.twelveStages)}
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
      ${profile.currentFlow ? `<p>当前流年：${profile.currentFlow.year} ${renderGanZhi(profile.currentFlow)}（${renderNaYin(profile.currentFlow.naYin)}）</p>` : ''}
      <div class="dayun-list">
        ${profile.daYun.slice(0, 4).map((item) => `
          <div>
            <span>${item.startAge}-${item.endAge}岁</span>
            <strong>${renderGanZhi(item)}</strong>
            <em>${item.startYear}-${item.endYear}</em>
            <small>纳音${renderNaYin(item.naYin)}</small>
          </div>
        `).join('')}
      </div>
      <div class="flow-year-list">
        ${profile.nextFlowYears.map((item) => `<span>${item.year} ${renderGanZhi(item)}</span>`).join('')}
      </div>
      ${profile.tenYearForecast?.length ? `
        <div class="ten-year-forecast">
          <strong>十年流年详批</strong>
          <div class="ten-year-grid">
            ${profile.tenYearForecast.slice(0, 10).map(item => `
              <div class="ten-year-card">
                <span>${item.year}</span>
                <strong>${renderGanZhi(item)}</strong>
                <small>${escapeHtml(item.naYin || '')}</small>
                <em>${item.age}岁</em>
              </div>
            `).join('')}
          </div>
        </div>
      ` : ''}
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
      <div class="shensha-title"><h4>核心神煞</h4></div>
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

function renderExtendedShenSha(shenSha) {
  if (!shenSha?.length) return '';
  return `
    <section class="shensha-panel shensha-extended" data-testid="shensha-extended">
      <div class="shensha-title"><h4>扩展神煞 (25+)</h4></div>
      <div class="shensha-grid">
        ${shenSha.map(item => `
          <div class="shensha-card shensha-${item.type}">
            <strong>${escapeHtml(item.name)}</strong>
            ${item.branch ? `<em>${escapeHtml(item.branch)}</em>` : item.stem ? `<em>${escapeHtml(item.stem)}</em>` : ''}
            <span>${escapeHtml(item.detail)}</span>
          </div>
        `).join('')}
      </div>
    </section>
  `;
}

function renderBranchInteractions(interactions, twelveStages) {
  if (!interactions?.length && !twelveStages?.length) return '';
  return `
    <section class="branch-interactions" data-testid="branch-interactions">
      ${interactions?.length ? `
        <div class="shensha-title"><h4>地支关系</h4></div>
        <div class="interaction-grid">
          ${interactions.map(item => `
            <div class="interaction-card interaction-${item.type}">
              <strong>${item.type === '冲' ? '⚡' : item.type === '合' ? '🤝' : item.type === '害' ? '⚠' : '⚖'} ${item.type}</strong>
              <span>${escapeHtml(item.detail)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
      ${twelveStages?.length ? `
        <div class="shensha-title"><h4>十二运（日干长生）</h4></div>
        <div class="twelve-stage-grid">
          ${twelveStages.map(item => `
            <div class="stage-card stage-${item.type}">
              <strong>${escapeHtml(item.pillar)}${escapeHtml(item.branch)}</strong>
              <em>${escapeHtml(item.stage)}</em>
              <span class="stage-type stage-type-${item.type}">${escapeHtml(item.type)}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}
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

function renderRadarChart(energy) {
  const elements = ['木', '火', '土', '金', '水'];
  const values = elements.map(e => energy[e] || 0);
  const maxVal = Math.max(...values, 1);
  const cx = 88, cy = 88, r = 64;
  const angles = elements.map((_, i) => (Math.PI * 2 * i) / 5 - Math.PI / 2);
  const points = angles.map((a, i) => {
    const ratio = values[i] / maxVal;
    return { x: cx + r * ratio * Math.cos(a), y: cy + r * ratio * Math.sin(a) };
  });
  const gridRings = [0.25, 0.5, 0.75, 1.0];
  const scaleLabels = [Math.round(maxVal * 0.25), Math.round(maxVal * 0.5), Math.round(maxVal * 0.75), maxVal];

  const polyPoints = points.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const axisLines = angles.map((a, i) => {
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#d8d0c0" stroke-width="0.5"/>`;
  }).join('');

  const gridPolygons = gridRings.map(ratio => {
    const pts = angles.map(a => {
      const x = cx + r * ratio * Math.cos(a), y = cy + r * ratio * Math.sin(a);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#e8e0d0" stroke-width="0.5"/>`;
  }).join('');

  const labels = elements.map((el, i) => {
    const x = cx + (r + 20) * Math.cos(angles[i]), y = cy + (r + 20) * Math.sin(angles[i]);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="${ELEMENT_COLORS[el]}">${el}</text>`;
  }).join('');

  const valueDots = points.map((p, i) =>
    `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4" fill="${ELEMENT_COLORS[elements[i]]}" stroke="white" stroke-width="1.5"/>`
  ).join('');

  return `
    <section class="radar-chart" aria-label="五行雷达图">
      <div class="bars-title"><h3>五行分布</h3></div>
      <svg viewBox="0 0 176 176" class="radar-svg">
        ${gridPolygons}
        ${axisLines}
        <polygon points="${polyPoints}" fill="${ELEMENT_COLORS['木']}22" stroke="${ELEMENT_COLORS['木']}" stroke-width="1.5"/>
        ${valueDots}
        ${labels}
      </svg>
      <div class="radar-legend">
        ${elements.map((el, i) => `<span style="color:${ELEMENT_COLORS[el]}">${el} ${values[i]}</span>`).join(' · ')}
      </div>
    </section>
  `;
}

function renderStrategyStrip(strategy) {
  if (!strategy?.primary) return '';
  return `
    <section class="strategy-strip" data-testid="strategy-strip">
      <div class="strategy-head">
        <strong>起名策略：${escapeHtml(strategy.primary.name)}</strong>
        <span>${escapeHtml(strategy.summary)}</span>
      </div>
      <div class="strategy-targets">
        <span>目标元素：${(strategy.primary.targetElements || []).map(e => elementBadge(e)).join(' ')}</span>
        ${strategy.primary.yongJiAlign === 'aligned' ? '<i class="strategy-aligned">✓ 与用神一致</i>' : ''}
      </div>
      ${strategy.alternatives?.length ? `
        <div class="strategy-alt">
          备选策略：${strategy.alternatives.map(s => `<em>${escapeHtml(s.name)}（${escapeHtml(s.reasoning)}）</em>`).join(' · ')}
        </div>
      ` : ''}
    </section>
  `;
}

function renderCompareRadar(original, target) {
  if (!original?.breakdown || !target?.breakdown) return '';
  const dims = [
    { key: 'element', label: '五行' },
    { key: 'phonetic', label: '音律' },
    { key: 'strokes', label: '数理' },
    { key: 'meaning', label: '寓意' },
    { key: 'shape', label: '字形' },
  ];
  const origValues = dims.map(d => original.breakdown[d.key] || 50);
  const targValues = dims.map(d => target.breakdown[d.key] || 50);
  const maxVal = 100;
  const cx = 88, cy = 88, r = 60;
  const angles = dims.map((_, i) => (Math.PI * 2 * i) / dims.length - Math.PI / 2);

  const poly = (values, color, opacity) => {
    const pts = angles.map((a, i) => {
      const ratio = values[i] / maxVal;
      return `${(cx + r * ratio * Math.cos(a)).toFixed(1)},${(cy + r * ratio * Math.sin(a)).toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-width="1.5"/>`;
  };

  const gridPolygons = [0.25, 0.5, 0.75, 1].map(ratio => {
    const pts = angles.map(a => {
      const x = cx + r * ratio * Math.cos(a), y = cy + r * ratio * Math.sin(a);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${pts}" fill="none" stroke="#e0d8c8" stroke-width="0.5"/>`;
  }).join('');

  const axisLines = angles.map(a => {
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#d8d0c0" stroke-width="0.5"/>`;
  }).join('');

  const labels = dims.map((d, i) => {
    const x = cx + (r + 18) * Math.cos(angles[i]), y = cy + (r + 18) * Math.sin(angles[i]);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-size="12" fill="#5a5145">${d.label}</text>`;
  }).join('');

  return `
    <section class="compare-radar" data-testid="compare-radar">
      <div class="compare-radar-title"><h4>六维对比</h4><span>原名 vs 推荐名</span></div>
      <div class="compare-radar-body">
        <svg viewBox="0 0 176 176" class="compare-radar-svg">
          ${gridPolygons}${axisLines}
          ${poly(origValues, '#c2410c', '0.15')}
          ${poly(targValues, '#2f855a', '0.2')}
          ${labels}
        </svg>
        <div class="compare-radar-legend">
          <span><i style="background:#c2410c"></i>原名</span>
          <span><i style="background:#2f855a"></i>推荐名</span>
        </div>
      </div>
    </section>
  `;
}

function renderZodiacAdvice(analysis) {
  const zodiac = analysis.bazi?.zodiac;
  if (!zodiac) return '';
  const advice = getZodiacNamingAdvice(zodiac);
  if (!advice) return '';
  return `
    <section class="zodiac-advice mingli-paper" data-testid="zodiac-advice">
      <div class="paper-title"><span>生肖${zodiac} · 起名喜忌</span></div>
      <div class="zodiac-advice-body">
        <div class="zodiac-likes">
          <strong>宜用偏旁</strong>
          <span>${escapeHtml(advice.likesWhy)}</span>
          <p class="zodiac-rads">${[...advice.likes].map(c => `<i>${c}</i>`).join(' ')}</p>
        </div>
        <div class="zodiac-dislikes">
          <strong>忌用偏旁</strong>
          <span>${escapeHtml(advice.dislikesWhy)}</span>
          <p class="zodiac-rads">${[...advice.dislikes].map(c => `<i>${c}</i>`).join(' ')}</p>
        </div>
      </div>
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
          <h2>${escapeHtml(name.fullName)}<button type="button" class="speak-btn" data-action="speak" data-text="${escapeAttr(name.fullName)}" aria-label="朗读名字" title="朗读">🔊</button></h2>
          <p>${colorElementsInText(name.note)}</p>
        </div>
        <strong class="score">${name.score}</strong>
      </div>
      <div class="tags">
        <span>${name.grade}</span>
        <span class="element-tag">${name.elements.map((element) => elementBadge(element)).join(' / ')}</span>
        <span>${name.strokes.given.join('+')}画</span>
        ${renderConfidenceTag(name)}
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
      ${name.scoringModel?.note ? `<p class="score-model">${escapeHtml(name.scoringModel.note)}</p>` : ''}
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
      ${renderAssessmentQuant(name.assessment.quantModel, name.assessment.quantHint)}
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

function renderAssessmentQuant(model, hint) {
  if (!model) return hint ? `<p class="assessment-quant">${escapeHtml(hint)}</p>` : '';
  const chips = [
    ['命局', `${model.elementHit}%`, '当前名字对命局优先补益的命中比例'],
    ['数理', model.math, '数理与字形的综合稳度'],
    ['音律', model.phonetic, '名字连读与声调节奏评分'],
    ['寓意', model.meaning, '字义和风格匹配评分'],
    ['综合', model.score, '该名字最终综合评分']
  ];
  return `
    <div class="assessment-quant">
      <span>量化口径：</span>
      <div class="weight-chip-row">
        ${chips.map(([label, value, tip]) => `<span class="weight-chip" title="${escapeAttr(tip)}">${label}${escapeHtml(String(value))}</span>`).join('')}
      </div>
    </div>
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
    ['天格', name.wuge.tiange, '祖运'],
    ['人格', name.wuge.renge, '主运'],
    ['地格', name.wuge.dige, '前运'],
    ['外格', name.wuge.waige, '副运'],
    ['总格', name.wuge.zongge, '后运']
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
          ${wugeRows.map(([label, value, domain]) => {
            const meaning = getNumberMeaning(value);
            return `
            <div class="paper-line">
              <span>${label}<em>${domain}</em></span>
              <b class="grid-number">${value}</b>
              ${elementBadge(numberElement(value), 'em')}
              <i class="num-tag ${meaning.lucky ? 'lucky' : 'unlucky'}">${meaning.lucky ? '吉' : '凶'}</i>
            </div>
            <div class="paper-line num-meaning">
              <span>${escapeHtml(meaning.meaning)}</span>
            </div>`;
          }).join('')}
        </div>
        <div class="paper-block sancai-block">
          <strong>三才</strong>
          <div class="sancai-large">${renderSancaiText(name.sancai)}</div>
          ${name.sancaiEval ? `<div class="sancai-eval"><b>${escapeHtml(name.sancaiEval.label)}</b></div>` : ''}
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
      ${name.sancaiEval?.detail ? `<div class="sancai-brief"><b>三才解读：</b><span>${escapeHtml(name.sancaiEval.detail)}</span></div>` : ''}
      ${renderSancaiDetails(name.sancaiEval)}
      ${name.hexagram ? `
        <div class="hexagram-strip">
          <b>${name.hexagram.symbol} ${name.hexagram.name}</b>
          <span>${escapeHtml(name.hexagram.judgment)}</span>
          <i class="hexagram-fortune hexagram-${name.hexagram.fortune}">${name.hexagram.fortune}</i>
          <p>${escapeHtml(name.hexagram.detail)}</p>
        </div>
      ` : ''}
      <p>结论：${colorElementsInText(name.note)}</p>
    </div>
  `;
}

function renderSancaiDetails(sancaiEval) {
  if (!sancaiEval?.tianRen && !sancaiEval?.renDi) return '';
  return `
    <div class="sancai-details">
      ${sancaiEval.tianRen ? `<div class="sancai-detail-line"><b>长辈运：</b><span>${escapeHtml(sancaiEval.tianRen)}</span></div>` : ''}
      ${sancaiEval.renDi ? `<div class="sancai-detail-line"><b>基础运：</b><span>${escapeHtml(sancaiEval.renDi)}</span></div>` : ''}
      ${sancaiEval.tianDi ? `<div class="sancai-detail-line"><b>成功运：</b><span>${escapeHtml(sancaiEval.tianDi)}</span></div>` : ''}
    </div>`;
}

function renderSancaiText(sancai) {
  if (!sancai?.text) return '未定';
  return [...sancai.text].map((element) => elementBadge(element)).join('');
}

function summarizeSancaiDetail(detail) {
  const text = String(detail || '').trim();
  if (!text) return '';
  const parts = text.split('。').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return text;
  return `${parts.slice(0, 2).join('。')}。`;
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

function renderDayMaster(analysis) {
  const stem = analysis?.bazi?.dayStem || '';
  const element = analysis?.bazi?.pillars?.day?.stemElement || '';
  if (!stem || !element) return escapeHtml(analysis?.bazi?.dayMaster || '');
  return `${coloredText(stem, element)}${elementBadge(element)}`;
}

function renderNaYin(text) {
  const naYin = String(text || '').trim();
  const element = detectElementFromNaYin(naYin);
  if (!element) return escapeHtml(naYin);
  return coloredText(naYin, element);
}

function detectElementFromNaYin(text) {
  const value = String(text || '');
  const match = value.match(/[木火土金水](?!.*[木火土金水])/);
  return match ? match[0] : '';
}

const STEM_ELEMENT_MAP = {
  甲: '木', 乙: '木',
  丙: '火', 丁: '火',
  戊: '土', 己: '土',
  庚: '金', 辛: '金',
  壬: '水', 癸: '水'
};

const BRANCH_ELEMENT_MAP = {
  子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火',
  午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水'
};

function branchElement(branch) {
  return BRANCH_ELEMENT_MAP[String(branch || '')] || '';
}

const ELEMENT_CYCLE_MAP = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
const ELEMENT_RESTRAINT_MAP = { 木: '土', 火: '金', 土: '水', 金: '木', 水: '火' };

const TEN_GOD_TERMS = [
  '正印', '偏印', '印绶', '印星', '枭印', '枭神',
  '正官', '七杀', '官杀', '官星',
  '正财', '偏财', '财星',
  '食神', '伤官', '食伤',
  '比肩', '劫财', '比劫'
];

function findElementByProduces(target) {
  return Object.keys(ELEMENT_CYCLE_MAP).find((element) => ELEMENT_CYCLE_MAP[element] === target) || '';
}

function findElementByRestrains(target) {
  return Object.keys(ELEMENT_RESTRAINT_MAP).find((element) => ELEMENT_RESTRAINT_MAP[element] === target) || '';
}

function elementForTenGod(term, dayElement) {
  if (!dayElement) return '';
  if (['比肩', '劫财', '比劫'].includes(term)) return dayElement;
  if (['食神', '伤官', '食伤'].includes(term)) return ELEMENT_CYCLE_MAP[dayElement] || '';
  if (['正印', '偏印', '印绶', '印星', '枭印', '枭神'].includes(term)) return findElementByProduces(dayElement);
  if (['正财', '偏财', '财星'].includes(term)) return ELEMENT_RESTRAINT_MAP[dayElement] || '';
  if (['正官', '七杀', '官杀', '官星'].includes(term)) return findElementByRestrains(dayElement);
  return '';
}

function colorElementsInText(text, analysis = null) {
  const NA_YIN_TERMS = [
    '海中金', '炉中火', '大林木', '路旁土', '剑锋金', '山头火', '涧下水', '城头土', '白蜡金', '杨柳木',
    '泉中水', '屋上土', '霹雳火', '松柏木', '长流水', '砂中金', '山下火', '平地木', '壁上土', '金箔金',
    '覆灯火', '天河水', '大驿土', '钗钏金', '桑柘木', '大溪水', '沙中土', '天上火', '石榴木', '大海水'
  ];
  const dayElement = analysis?.bazi?.dayElement || '';
  const tenGodPattern = [...TEN_GOD_TERMS].sort((a, b) => b.length - a.length).join('|');
  const source = String(text ?? '');
  if (!source) return '';
  const terms = [...NA_YIN_TERMS].sort((a, b) => b.length - a.length);
  const placeholders = [];
  const mark = (html) => {
    const token = `@@C${placeholders.length}@@`;
    placeholders.push({ token, html });
    return token;
  };

  let transformed = source;

  // 1) 纳音整词优先
  for (const term of terms) {
    const element = detectElementFromNaYin(term);
    if (!element) continue;
    transformed = transformed.replaceAll(term, mark(coloredText(term, element)));
  }

  // 2) 干支+五行组合（如 戊土）
  transformed = transformed.replace(/([甲乙丙丁戊己庚辛壬癸])([金木水火土])/g, (_, stem, element) => (
    mark(coloredText(`${stem}${element}`, element))
  ));

  // 3) 时辰（如 申时）统一着色
  transformed = transformed.replace(/([子丑寅卯辰巳午未申酉戌亥])时/g, (_, branch) => {
    const element = BRANCH_ELEMENT_MAP[branch];
    if (!element) return `${branch}时`;
    return mark(coloredText(`${branch}时`, element));
  });

  // 4) 支位术语（如 月支酉）
  transformed = transformed.replace(/(年支|月支|日支|时支)([子丑寅卯辰巳午未申酉戌亥])/g, (_, prefix, branch) => {
    const element = BRANCH_ELEMENT_MAP[branch];
    if (!element) return `${prefix}${branch}`;
    return `${prefix}${mark(coloredText(branch, element))}`;
  });

  // 5) 命理语境中的天干序列（如 宜取丙、癸）
  transformed = transformed.replace(
    /(宜取|调候宜取)(\s*)([甲乙丙丁戊己庚辛壬癸](?:[、，\/+＋\s]+[甲乙丙丁戊己庚辛壬癸])+)/g,
    (_, prefix, space, sequence) => {
      const html = [...sequence].map((char) => {
        const element = STEM_ELEMENT_MAP[char];
        return element ? coloredText(char, element) : escapeHtml(char);
      }).join('');
      return `${prefix}${space}${mark(`<span class="element-seq">${html}</span>`)}`;
    }
  );

  // 6) 命理语境中的天干着色
  transformed = transformed.replace(
    /(日干|日主为|日主|年干|月干|时干|主气|宜取|调候宜取)(\s*)([甲乙丙丁戊己庚辛壬癸])/g,
    (_, prefix, space, stem) => {
      const element = STEM_ELEMENT_MAP[stem];
      if (!element) return `${prefix}${space}${stem}`;
      return `${prefix}${space}${mark(coloredText(stem, element))}`;
    }
  );

  // 7) 五行组合段（如 金、水 或 木/火）
  transformed = transformed.replace(/[金木水火土](?:[、，\/+＋\s]+[金木水火土])+/g, (segment) => {
    const html = [...segment].map((char) => (
      '金木水火土'.includes(char) ? elementBadge(char) : escapeHtml(char)
    )).join('');
    return mark(`<span class="element-seq">${html}</span>`);
  });

  // 8) 十神术语按日主五行统一着色（如 伤官/印星/财星/官星）
  if (dayElement) {
    transformed = transformed.replace(new RegExp(`(${tenGodPattern})`, 'g'), (term) => {
      const element = elementForTenGod(term, dayElement);
      return element ? mark(coloredText(term, element)) : term;
    });
  }

  // 9) 语义上下文中的单个五行
  transformed = transformed.replace(
    /(局势偏向|偏向|需补|喜|忌|用神取|用神|调候宜取|调候取|已取|属|优先补益)(\s*)([金木水火土])(?=[，。、；：,\s]|$)/g,
    (_, prefix, space, element) => {
      const phrase = `${prefix}${space}${element}`;
      return mark(coloredText(phrase, element));
    }
  );

  let result = escapeHtml(transformed);
  for (const { token, html } of placeholders) {
    result = result.replaceAll(token, html);
  }
  return result;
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
      role: index === 0 ? '名一' : index === 1 ? '名二' : '名三',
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
          <small>${escapeHtml(formatLunarInputDisplay(item.profile.birthDate))}</small>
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
      const compareSecondaryPreference = compareForm.elements.compareSecondaryPreference?.value || app.compareSecondaryPreference;
      const comparePreferenceMix = Number(compareForm.elements.comparePreferenceMix?.value || app.comparePreferenceMix || 70);
      const result = compareName({
        ...profile,
        compareTargetNames: [...selectedNames.map((name) => name.fullName), manualCompareNames]
      });
      setState({
        profile,
        comparePreference,
        compareSecondaryPreference,
        comparePreferenceMix: normalizePreferenceMix(comparePreferenceMix),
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
    if (action === 'set-compare-secondary-preference') {
      el.addEventListener('change', (event) => {
        setState({ compareSecondaryPreference: event.target.value });
      });
    }
    if (action === 'set-compare-preference-mix') {
      const apply = (event) => {
        setState({ comparePreferenceMix: normalizePreferenceMix(event.target.value) });
      };
      el.addEventListener('input', apply);
      el.addEventListener('change', apply);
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
    if (action === 'print-report') {
      el.addEventListener('click', () => {
        const result = app.compareResult || app.namesResult;
        if (!result) { setState({ toast: '当前没有可打印的报告' }); return; }
        printReport(app, result);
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
    if (action === 'speak') {
      el.addEventListener('click', () => {
        const text = el.dataset.text || '';
        if (!text) return;
        if (typeof speechSynthesis === 'undefined') return;
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = 'zh-CN';
        utt.rate = 0.8;
        const voices = speechSynthesis.getVoices();
        const zhVoice = voices.find(v => v.lang.startsWith('zh')) || voices.find(v => v.lang === 'zh-CN');
        if (zhVoice) utt.voice = zhVoice;
        speechSynthesis.cancel();
        speechSynthesis.speak(utt);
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
        if (el.name === 'birthYear') {
          const previousMonth = monthSelect.value;
          const monthOptions = getLunarMonthOptions(yearSelect.value);
          monthSelect.innerHTML = monthOptions.map((item) => option(item.value, item.label, previousMonth)).join('');
          if (!monthSelect.value) monthSelect.value = monthOptions[0]?.value || '01';
        }
        const previousDay = daySelect.value;
        daySelect.innerHTML = renderDayOptions(yearSelect.value, monthSelect.value, previousDay);
      });
    }
  });
}

function readProfileForm(form, base = {}) {
  const data = new FormData(form);
  const year = data.get('birthYear') || '2024';
  const monthRaw = String(data.get('birthMonth') || '05').toUpperCase();
  const month = monthRaw.startsWith('L') ? `L${monthRaw.slice(1).padStart(2, '0')}` : monthRaw.padStart(2, '0');
  const day = String(data.get('birthDay') || '20').padStart(2, '0');
  return normalizeProfile({
    ...base,
    surname: data.get('surname'),
    gender: data.get('gender'),
    birthDate: `${year}-${month}-${day}`,
    birthHour: data.get('birthHour'),
    useTrueSolarTime: data.get('useTrueSolarTime') !== 'false',
    birthProvince: data.get('birthProvince') || base.birthProvince || '',
    birthCity: data.get('birthCity') || base.birthCity || '',
    style: data.get('style'),
    generationChar: data.get('generationChar'),
    count: data.get('count') || base.count || 20,
    originalName: data.get('originalName') || base.originalName || '',
    ancestorNames: data.get('ancestorNames') || base.ancestorNames || ''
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

function printReport(app, result) {
  const analysis = result.analysis;
  const names = result.names || (result.targets?.length ? [result.original, ...result.targets].filter(Boolean) : []);
  if (!analysis || !names.length) return;

  const summary = analysis.namingStrategy?.summary || analysis.summary || '';
  const pattern = analysis.bazi?.pattern?.pattern || '';
  const zodiac = analysis.bazi?.zodiac || '';
  const elements = analysis.needs?.slice(0, 3).join('、') || '';

  const nameCards = names.slice(0, 5).map(n => {
    const wuge = n.wuge || {};
    const hx = n.hexagram || {};
    return `
      <div class="print-name">
        <h3>${n.fullName} <span class="print-score">${n.score}分 · ${n.grade || ''}</span></h3>
        <p>五行：${(n.elements || []).join(' / ')} | 三才：${n.sancaiEval?.label || ''} | 五格吉数：${n.wugeLucky?.lucky || 0}/${n.wugeLucky?.total || 5}</p>
        <p>卦象：${hx.symbol || ''} ${hx.name || ''}（${hx.fortune || ''}）— ${hx.detail || ''}</p>
        <p>音律：${n.breakdown?.phonetic || ''}分 | 寓意：${n.meaning || ''}</p>
        <p>评估：${n.assessment?.focus || ''}</p>
    </div>`;
  }).join('');

  const html = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>命名报告 — ${names[0]?.fullName || ''}</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: "PingFang SC","Microsoft YaHei",sans-serif; color: #3a3226; line-height: 1.8; padding: 40px; max-width: 800px; margin: 0 auto; }
  h1 { font-size: 22px; text-align: center; margin-bottom: 8px; color: #185f67; }
  h2 { font-size: 16px; border-bottom: 2px solid #185f67; padding-bottom: 4px; margin: 24px 0 12px; color: #185f67; }
  h3 { font-size: 18px; }
  .print-score { font-size: 14px; color: #185f67; }
  .print-name { margin: 12px 0; padding: 12px; border: 1px solid #d8cbb7; border-radius: 6px; }
  .print-name p { font-size: 13px; color: #5a5145; margin: 4px 0; }
  .meta { text-align: center; font-size: 12px; color: #8a7b63; margin-bottom: 16px; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 24px; font-size: 13px; }
  .info-grid strong { color: #185f67; }
  .print-pillars { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 8px 0; }
  .print-pillar { text-align: center; padding: 8px; border: 1px solid #d8cbb7; border-radius: 4px; }
  .print-pillar strong { font-size: 18px; display: block; }
  .print-pillar span { font-size: 11px; color: #8a7b63; }
  @media print { body { padding: 20px; } }
</style></head><body>
<h1>🎋 明历命名工作室 · 专业命名报告</h1>
<p class="meta">生成时间：${new Date().toLocaleString('zh-CN')} | 生肖：${zodiac} | 格局：${pattern}</p>

<h2>一、命局概要</h2>
<div class="info-grid">
  <div><strong>农历：</strong>${analysis.bazi?.lunarDateLabel || ''}</div>
  <div><strong>公历：</strong>${analysis.bazi?.solarDateLabel || ''}</div>
  <div><strong>日主：</strong>${analysis.bazi?.dayMaster || ''}（${analysis.bazi?.dayStrength?.level || ''}）</div>
  <div><strong>格局：</strong>${pattern} · ${analysis.bazi?.dayStrength?.detail || ''}</div>
  <div><strong>需补五行：</strong>${elements}</div>
  <div><strong>时制：</strong>${analysis.bazi?.timeModeLabel || ''}</div>
  <div><strong>起名策略：</strong>${summary}</div>
  <div><strong>用神：</strong>${analysis.yongJi?.yongShen?.join('、') || ''}</div>
</div>

<h2>二、四柱命盘</h2>
<div class="print-pillars">
  ${['year','month','day','hour'].map(k => {
    const p = analysis.bazi?.pillars?.[k];
    return p ? `<div class="print-pillar"><span>${p.label}</span><strong>${p.stem}${p.branch}</strong><span>${p.tenGod} · 纳音${p.naYin}</span></div>` : '';
  }).join('')}
</div>
<p style="font-size:12px;color:#8a7b63">${analysis.bazi?.calculationNote || ''}</p>

<h2>三、推荐名字（前5个）</h2>
${nameCards}

<h2>四、综合建议</h2>
<p style="font-size:13px">以上名字均基于康熙字典笔画、八字命局分析和传统姓名学五格三才理论生成。建议最终选择时结合家族偏好、方言读音、书写便利性等因素综合考量。</p>
<p style="font-size:11px;color:#aaa;text-align:center;margin-top:24px">本报告由明历命名工作室自动生成 · 仅供参考</p>
</body></html>`;

  const w = window.open('', '_blank', 'width=800,height=700');
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => w.print(), 500);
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
  const baziLines = buildExportBaziMetaLines(app.profile, app.analysis);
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
      `   ${name.scoringModel?.note || ''}`,
      `   ${name.assessment?.quantHint || ''}`,
      `   结论：${name.note}`,
      `   入选依据：${reasons}`
    ].join('\n');
  });
  return [
    '明理起名工作台候选导出',
    `姓氏：${app.profile.surname}`,
    ...baziLines,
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
  const baziLines = buildExportBaziMetaLines(app.profile, result.analysis || app.analysis);
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  const summary = buildCompareSummary(
    result.original,
    targets,
    app.comparePreference,
    app.compareSecondaryPreference,
    app.comparePreferenceMix
  );
  const nameBlock = (title, name, baseline = null) => [
    `${title}：${name.fullName}  ${name.score}分  ${name.grade}`,
    `五行：${name.elements.join(' / ')}   三才：${name.sancaiEval?.label || '未定'}   五格吉数：${name.wugeLucky?.lucky || 0}/${name.wugeLucky?.total || 5}`,
    `维度：五行${name.breakdown.element} / 音律${name.breakdown.phonetic} / 数理${name.breakdown.strokes} / 寓意${name.breakdown.meaning} / 字形${name.breakdown.shape}`,
    baseline ? `维度差值（相对原名）：总分${signed(name.score - baseline.score)} / 五行${signed(name.breakdown.element - baseline.breakdown.element)} / 音律${signed(name.breakdown.phonetic - baseline.breakdown.phonetic)} / 数理${signed(name.breakdown.strokes - baseline.breakdown.strokes)} / 寓意${signed(name.breakdown.meaning - baseline.breakdown.meaning)} / 字形${signed(name.breakdown.shape - baseline.breakdown.shape)}` : '',
    `${name.scoringModel?.note || ''}`,
    `${name.assessment?.quantHint || ''}`,
    `结论：${name.note}`,
    `适用建议：${name.assessment?.advice || '未提供'}`
  ].join('\n');
  const summaryLines = summary ? summary.highlights.map((item) => `${item.label}：${item.name.fullName}｜${item.reason}`) : [];
  const scenarioLines = summary?.showScenarios ? summary.scenarios.map((item) => `${item.label}：${item.name.fullName}｜${item.reason}`) : [];
  return [
    '明理起名工作台对比报告',
    `姓氏：${app.profile.surname}`,
    ...baziLines,
    `风格：${STYLE_LABELS[app.profile.style] || app.profile.style}`,
    `决策偏好：${comparePreferenceComboLabel(app.comparePreference, app.compareSecondaryPreference, app.comparePreferenceMix)}`,
    summary?.weightHint ? `权重口径：${summary.weightHint}` : '',
    '',
    `总评：${result.verdict}`,
    summary ? `决策总结：${summary.conclusion}` : '',
    ...summaryLines,
    ...scenarioLines,
    '',
    result.original ? nameBlock('用户原名', result.original) : '',
    ...targets.map((name, index) => nameBlock(index === 0 ? '当前推荐名' : `推荐名 ${index + 1}`, name, result.original))
  ].filter(Boolean).join('\n\n');
}

function signed(value) {
  return value > 0 ? `+${value}` : `${value}`;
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
  const baziLines = buildExportBaziMetaLines(app.profile, result.analysis || app.analysis);
  const targets = result.targets?.length ? result.targets : result.target ? [result.target] : [];
  const summary = buildCompareSummary(
    result.original,
    targets,
    app.comparePreference,
    app.compareSecondaryPreference,
    app.comparePreferenceMix
  );
  if (!summary) return '当前没有可导出的最终建议。';
  return [
    '明理起名工作台最终建议单',
    `姓氏：${app.profile.surname}`,
    ...baziLines,
    `风格：${STYLE_LABELS[app.profile.style] || app.profile.style}`,
    `决策偏好：${comparePreferenceComboLabel(app.comparePreference, app.compareSecondaryPreference, app.comparePreferenceMix)}`,
    `权重口径：${summary.weightHint}`,
    '',
    `总建议：${summary.conclusion}`,
    '',
    ...summary.highlights.map((item) => `${item.label}\n${item.name.fullName}\n${item.reason}`),
    '',
    ...(summary.showScenarios ? summary.scenarios.map((item) => `${item.label}\n${item.name.fullName}\n${item.reason}`) : []),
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

function buildExportBaziMetaLines(profile, analysis) {
  const lines = [
    `出生（农历输入）：${formatLunarInputDisplay(profile.birthDate)} ${profile.birthHour}时`
  ];
  if (!analysis?.bazi) {
    lines.push(`时制：${timeModeLabel(profile.useTrueSolarTime)}`);
    return lines;
  }
  if (analysis.bazi.lunarDateLabel) lines.push(`排盘农历：${analysis.bazi.lunarDateLabel}`);
  if (analysis.bazi.solarDateLabel) lines.push(`换算公历：${analysis.bazi.solarDateLabel}`);
  const inputHour = analysis.bazi.inputHourBranch ? `${analysis.bazi.inputHourBranch}时` : '';
  const calculatedHour = analysis.bazi.hourBranch ? `${analysis.bazi.hourBranch}时` : '';
  if (inputHour || calculatedHour) {
    lines.push(`时辰：输入${inputHour || '未定'} / 排盘${calculatedHour || '未定'}`);
  }
  lines.push(`时制：${analysis.bazi.timeModeLabel || timeModeLabel(profile.useTrueSolarTime)}`);
  return lines;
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
    none: '不叠加',
    balanced: '综合平衡',
    steady: '偏稳妥',
    element: '偏补命局',
    daily: '偏日常顺口',
    business: '偏商务正式'
  }[value] || '综合平衡';
}

function comparePreferenceComboLabel(primary, secondary, mix = 70) {
  const normalizedMix = normalizePreferenceMix(mix);
  if (!secondary || secondary === 'none' || secondary === primary) return comparePreferenceLabel(primary);
  return `${comparePreferenceLabel(primary)} + ${comparePreferenceLabel(secondary)}（${normalizedMix}/${100 - normalizedMix}）`;
}

function renderMixLabel(mix) {
  const normalized = normalizePreferenceMix(mix);
  return `主/次 ${normalized}/${100 - normalized}`;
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

function timeModeOptions(useTrueSolarTime) {
  const selected = useTrueSolarTime === false ? 'false' : 'true';
  return [
    option('true', '真太阳时（按经度校正）', selected),
    option('false', '标准时（按输入时段）', selected)
  ].join('');
}

function timeModeLabel(useTrueSolarTime) {
  return useTrueSolarTime === false ? '标准时' : '真太阳时';
}

function renderBirthDateSelects(dateStr) {
  const { year, month, day } = parseLunarInputDate(dateStr);
  const monthOptions = getLunarMonthOptions(year);
  const monthValue = formatLunarMonthValue(month);
  const years = [];
  for (let i = 2100; i >= 1900; i--) years.push(i);

  return `
    <select name="birthYear" aria-label="年" data-action="sync-birth-date">${years.map((v) => option(String(v), `${v}年`, String(year))).join('')}</select>
    <select name="birthMonth" aria-label="月" data-action="sync-birth-date">${monthOptions.map((item) => option(item.value, item.label, monthValue)).join('')}</select>
    <select name="birthDay" aria-label="日">${renderDayOptions(year, monthValue, day)}</select>
  `;
}

function renderDayOptions(year, month, selectedDay) {
  const maxDay = daysInLunarMonth(year, month);
  const day = Math.min(Number(selectedDay) || 1, maxDay);
  const days = [];
  for (let i = 1; i <= maxDay; i++) days.push(String(i).padStart(2, '0'));
  return days.map((value) => option(value, `${parseInt(value, 10)}日`, String(day).padStart(2, '0'))).join('');
}

function daysInLunarMonth(year, monthValue) {
  const month = parseLunarMonthValue(monthValue);
  const lunarYear = LunarYear.fromYear(Number(year));
  const monthInfo = lunarYear.getMonth(month);
  return monthInfo ? monthInfo.getDayCount() : 30;
}

function getLunarMonthOptions(year) {
  const lunarYear = LunarYear.fromYear(Number(year));
  const leapMonth = lunarYear.getLeapMonth();
  const options = [];
  for (let month = 1; month <= 12; month++) {
    options.push({ value: formatLunarMonthValue(month), label: `${month}月` });
    if (leapMonth === month) {
      options.push({ value: formatLunarMonthValue(-month), label: `闰${month}月` });
    }
  }
  return options;
}

function formatLunarMonthValue(month) {
  const value = Number(month);
  if (value < 0) return `L${String(Math.abs(value)).padStart(2, '0')}`;
  return String(value || 1).padStart(2, '0');
}

function parseLunarMonthValue(monthValue) {
  const value = String(monthValue || '01').toUpperCase();
  if (value.startsWith('L')) return -Number(value.slice(1));
  return Number(value);
}

function parseLunarInputDate(dateStr) {
  const text = String(dateStr || '').trim().toUpperCase();
  const match = text.match(/^(\d{4})-(L?\d{2})-(\d{2})$/);
  if (!match) {
    return { year: 2024, month: 5, day: 20 };
  }
  const year = Number(match[1]);
  const monthToken = match[2];
  const day = Number(match[3]);
  const month = monthToken.startsWith('L') ? -Number(monthToken.slice(1)) : Number(monthToken);
  return { year, month, day };
}

function formatLunarInputDisplay(dateStr) {
  const { year, month, day } = parseLunarInputDate(dateStr);
  if (!year || !month || !day) return String(dateStr || '');
  const prefix = month < 0 ? `闰${Math.abs(month)}` : String(month);
  return `${year}年${prefix}月${day}日`;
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

function renderConfidenceTag(name) {
  const value = Number(name?.confidence);
  if (!Number.isFinite(value)) return '';
  if (value >= 100) return `<span class="confidence-tag">字库置信高</span>`;
  return `<span class="confidence-tag">字库置信${value}%</span>`;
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
