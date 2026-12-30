(function () {
  'use strict';

  const calc = globalThis.TenshokuCalc;
  const affiliateConfig = globalThis.TENSHOKU_AFFILIATE_CONFIG || {
    enabled: false,
    slots: {},
    guideLink: { enabled: false },
  };

  const VALID_TABS = ['takehome', 'gap', 'breakeven'];
  let activeTab = 'takehome';

  function formatYen(amount) {
    const num = Number.isFinite(amount) ? Math.round(amount) : 0;
    return `${num.toLocaleString('ja-JP')}円`;
  }

  function formatSignedYen(amount) {
    const num = Number.isFinite(amount) ? Math.round(amount) : 0;
    const sign = num > 0 ? '+' : '';
    return `${sign}${num.toLocaleString('ja-JP')}円`;
  }

  function formatMan(amount) {
    const num = Number.isFinite(amount) ? amount : 0;
    const man = num / 10_000;
    return `${man.toFixed(1)}万円`;
  }

  function formatSignedMan(amount) {
    const num = Number.isFinite(amount) ? amount : 0;
    const sign = num > 0 ? '+' : '';
    return `${sign}${(num / 10_000).toFixed(1)}万円`;
  }

  function formatPercent(rate) {
    const num = Number.isFinite(rate) ? rate : 0;
    return `${num.toFixed(1)}%`;
  }

  function setBarWidth(el, value, maxVal) {
    if (!el) return;
    const safeMax = maxVal > 0 ? maxVal : 1;
    const pct = Math.max(0, Math.min(100, (Math.max(0, value) / safeMax) * 100));
    el.style.width = `${pct.toFixed(1)}%`;
  }

  function getNumberInput(id, fallback) {
    const el = document.getElementById(id);
    if (!el) return fallback;
    const raw = el.value.trim();
    if (raw === '') return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function getSelectValue(id, fallback) {
    const el = document.getElementById(id);
    return el ? el.value : fallback;
  }

  function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function renderTakeHome() {
    const currentGrossMan = calc.clampNumber(getNumberInput('th-current-gross', 400), 0, 3000, 0);
    const nextGrossMan = calc.clampNumber(getNumberInput('th-next-gross', 500), 0, 3000, 0);
    const ageGroup = getSelectValue('th-age', 'under40');
    const dependents = calc.clampInt(getSelectValue('th-dependents', '0'), 0, 5, 0);

    const res = calc.calcTakeHomeComparison({
      currentGrossYen: currentGrossMan * 10_000,
      nextGrossYen: nextGrossMan * 10_000,
      ageGroup,
      dependents,
    });

    const heroEl = document.getElementById('th-hero');
    if (heroEl) {
      heroEl.className = 'kpi-hero ' + (res.annualTakeHomeDiff >= 0 ? 'positive' : 'danger');
    }

    setText(
      'th-hero-value',
      `年 ${formatSignedYen(res.annualTakeHomeDiff)}（月 ${formatSignedYen(res.monthlyTakeHomeDiff)}）`
    );
    setText(
      'th-hero-sub',
      `額面差 ${formatSignedMan(res.grossDiff)} に対し、実質手取り率は ${formatPercent(res.netRetentionRate)}（税金・社保の増減 ${formatSignedYen(res.taxAndSocialDiff)}）です。`
    );

    setText('th-cur-annual', formatYen(res.current.takeHome));
    setText('th-cur-monthly', `月額目安 ${formatYen(res.current.monthlyTakeHome)}`);
    setText('th-next-annual', formatYen(res.next.takeHome));
    setText('th-next-monthly', `月額目安 ${formatYen(res.next.monthlyTakeHome)}`);
    setText('th-retention-rate', formatPercent(res.netRetentionRate));
    setText('th-tax-diff', formatSignedYen(res.taxAndSocialDiff));

    const maxBar = Math.max(res.current.takeHome, res.next.takeHome, 1);
    setText('th-bar-cur-val', `${formatYen(res.current.takeHome)}（${formatMan(res.current.takeHome)}）`);
    setText('th-bar-next-val', `${formatYen(res.next.takeHome)}（${formatMan(res.next.takeHome)}）`);
    setBarWidth(document.getElementById('th-bar-cur'), res.current.takeHome, maxBar);
    setBarWidth(document.getElementById('th-bar-next'), res.next.takeHome, maxBar);

    setText(
      'th-breakdown-cur',
      `社保 ${formatYen(res.current.socialInsurance)} / 所得税 ${formatYen(res.current.incomeTax)} / 住民税 ${formatYen(res.current.residentTax)}`
    );
    setText(
      'th-breakdown-next',
      `社保 ${formatYen(res.next.socialInsurance)} / 所得税 ${formatYen(res.next.incomeTax)} / 住民税 ${formatYen(res.next.residentTax)}`
    );
  }

  function renderGapCashflow() {
    const prevMonthlyMan = calc.clampNumber(getNumberInput('gap-prev-monthly', 33), 0, 300, 0);
    const livingCostMan = calc.clampNumber(getNumberInput('gap-living-cost', 20), 0, 200, 0);
    const gapMonths = calc.clampInt(getNumberInput('gap-months', 3), 1, 12, 1);
    const quitReason = getSelectValue('gap-quit-reason', 'voluntary');
    const savingsMan = calc.clampNumber(getNumberInput('gap-savings', 100), 0, 10000, 0);

    const res = calc.calcGapCashflow({
      prevMonthlyGrossYen: prevMonthlyMan * 10_000,
      monthlyLivingCostYen: livingCostMan * 10_000,
      gapMonths,
      quitReason,
      currentSavingsYen: savingsMan * 10_000,
    });

    const heroEl = document.getElementById('gap-hero');
    if (heroEl) {
      const heroTone =
        res.safetyStatus === 'safe'
          ? 'positive'
          : res.safetyStatus === 'caution'
          ? 'caution'
          : 'danger';
      heroEl.className = `kpi-hero ${heroTone}`;
    }

    const badgeEl = document.getElementById('gap-safety-badge');
    if (badgeEl) {
      badgeEl.className = `status-badge ${res.safetyStatus}`;
      badgeEl.textContent = res.safetyLabel;
    }

    setText('gap-hero-value', `実質持ち出し ${formatYen(res.netCashBurn)}`);
    setText(
      'gap-hero-sub',
      `入社時の想定貯蓄残高は ${formatYen(res.projectedEndingSavings)}（生活費3ヶ月目安 ${formatYen(res.safetyThreshold)}）です。`
    );

    setText('gap-total-expense', formatYen(res.totalExpense));
    setText('gap-monthly-expense', `毎月目安 ${formatYen(res.monthlyTotalExpense)}`);
    setText('gap-benefit', formatYen(res.estimatedBenefit));
    setText(
      'gap-benefit-sub',
      `受給対象 約${res.eligibleMonths.toFixed(2)}ヶ月（日額目安 ${formatYen(res.basicAllowanceDaily)}）`
    );
    setText('gap-net-burn', formatYen(res.netCashBurn));
    setText('gap-ending-savings', formatYen(res.projectedEndingSavings));

    const maxBar = Math.max(res.totalExpense, res.estimatedBenefit, res.netCashBurn, 1);
    setText('gap-bar-expense-val', formatYen(res.totalExpense));
    setText('gap-bar-benefit-val', formatYen(res.estimatedBenefit));
    setText('gap-bar-burn-val', formatYen(res.netCashBurn));
    setBarWidth(document.getElementById('gap-bar-expense'), res.totalExpense, maxBar);
    setBarWidth(document.getElementById('gap-bar-benefit'), res.estimatedBenefit, maxBar);
    setBarWidth(document.getElementById('gap-bar-burn'), res.netCashBurn, maxBar);

    setText(
      'gap-breakdown-monthly',
      `生活費 ${formatYen(res.monthlyLivingCostYen)} + 国保等 ${formatYen(res.healthInsuranceMonthly)} + 国民年金 ${formatYen(res.pensionMonthly)} + 住民税 ${formatYen(res.residentTaxMonthly)}`
    );
  }

  function renderBreakeven() {
    const currentGrossMan = calc.clampNumber(getNumberInput('be-current-gross', 400), 0, 3000, 0);
    const nextGrossMan = calc.clampNumber(getNumberInput('be-next-gross', 480), 0, 3000, 0);
    const oneTimeLossMan = calc.clampNumber(getNumberInput('be-onetime-loss', 50), 0, 3000, 0);
    const gapLossMan = calc.clampNumber(getNumberInput('be-gap-loss', 30), 0, 3000, 0);
    const ageGroup = getSelectValue('be-age', 'under40');
    const dependents = calc.clampInt(getSelectValue('be-dependents', '0'), 0, 5, 0);

    const res = calc.calcBreakeven3Years({
      currentGrossYen: currentGrossMan * 10_000,
      nextGrossYen: nextGrossMan * 10_000,
      oneTimeLossYen: oneTimeLossMan * 10_000,
      gapIncomeLossYen: gapLossMan * 10_000,
      ageGroup,
      dependents,
    });

    const heroEl = document.getElementById('be-hero');
    if (heroEl) {
      let tone = 'caution';
      if (res.breakevenStatus === 'no_gain' || res.netProfit3Years < 0) {
        tone = 'danger';
      } else if (res.netProfit3Years >= 0) {
        tone = 'positive';
      }
      heroEl.className = `kpi-hero ${tone}`;
    }

    setText('be-hero-value', res.breakevenMessage);
    setText(
      'be-hero-sub',
      `初期コスト合計 ${formatYen(res.totalInitialCost)} に対し、3年後（36ヶ月）の純損益は ${formatSignedYen(res.netProfit3Years)} です。`
    );

    setText('be-initial-cost', formatYen(res.totalInitialCost));
    setText('be-annual-diff', formatSignedYen(res.annualTakeHomeDiff));
    setText('be-monthly-diff', `月額 ${formatSignedYen(res.monthlyTakeHomeDiff)}`);
    setText('be-profit-1y', formatSignedYen(res.netProfit1Year));
    setText('be-profit-3y', formatSignedYen(res.netProfit3Years));

    const maxBar = Math.max(res.current3YearTotal, res.next3YearNetTotal, 1);
    setText('be-bar-cur-val', `${formatYen(res.current3YearTotal)}（${formatMan(res.current3YearTotal)}）`);
    setText('be-bar-next-val', `${formatYen(res.next3YearNetTotal)}（${formatMan(res.next3YearNetTotal)}）`);
    setBarWidth(document.getElementById('be-bar-cur'), res.current3YearTotal, maxBar);
    setBarWidth(document.getElementById('be-bar-next'), res.next3YearNetTotal, maxBar);
  }

  function renderOptionalSlots() {
    VALID_TABS.forEach(function (tabId) {
      const container = document.getElementById(`pr-slot-${tabId}`);
      if (!container) return;
      container.innerHTML = '';

      if (!affiliateConfig.enabled) return;
      const slot = affiliateConfig.slots && affiliateConfig.slots[tabId];
      if (!slot || !slot.enabled || !slot.url) return;

      const card = document.createElement('aside');
      card.className = 'pr-card';

      const disclosure = document.createElement('p');
      disclosure.className = 'pr-disclosure';
      disclosure.textContent = affiliateConfig.prDisclosure || '※以下にはアフィリエイト広告（PR）が含まれます。';

      const title = document.createElement('h3');
      title.className = 'pr-card-title';
      title.textContent = slot.title || '';

      const desc = document.createElement('p');
      desc.className = 'pr-card-desc';
      desc.textContent = slot.description || '';

      const link = document.createElement('a');
      link.className = 'pr-cta';
      link.href = slot.url;
      link.target = '_blank';
      link.rel = 'sponsored noopener noreferrer';
      link.textContent = slot.ctaLabel || '詳細を見る';

      card.appendChild(disclosure);
      card.appendChild(title);
      card.appendChild(desc);
      card.appendChild(link);
      container.appendChild(card);
    });

    const guideContainer = document.getElementById('guide-link-slot');
    if (guideContainer) {
      guideContainer.innerHTML = '';
      const guide = affiliateConfig.guideLink;
      if (guide && guide.enabled && guide.url) {
        const card = document.createElement('aside');
        card.className = 'pr-card';

        const title = document.createElement('h3');
        title.className = 'pr-card-title';
        title.textContent = guide.title || '関連ガイド';

        const desc = document.createElement('p');
        desc.className = 'pr-card-desc';
        desc.textContent = guide.description || '';

        const link = document.createElement('a');
        link.className = 'pr-cta';
        link.href = guide.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'ガイドを見る';

        card.appendChild(title);
        card.appendChild(desc);
        card.appendChild(link);
        guideContainer.appendChild(card);
      }
    }
  }

  function switchTab(tabId, updateUrl) {
    const nextTab = VALID_TABS.includes(tabId) ? tabId : 'takehome';
    activeTab = nextTab;

    VALID_TABS.forEach(function (id) {
      const btn = document.getElementById(`tab-btn-${id}`);
      const panel = document.getElementById(`panel-${id}`);
      const isSelected = id === nextTab;
      if (btn) btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      if (panel) panel.classList.toggle('active', isSelected);
    });

    if (updateUrl && typeof window !== 'undefined' && window.history && window.history.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('tool', nextTab);
      window.history.replaceState(null, '', url.toString());
    }

    if (
      affiliateConfig.analytics &&
      affiliateConfig.analytics.enabled &&
      typeof affiliateConfig.analytics.onEvent === 'function'
    ) {
      affiliateConfig.analytics.onEvent('tab_switch', { tool: nextTab });
    }
  }

  function copyCurrentTabUrl() {
    const btn = document.getElementById('copy-url-btn');
    const url = new URL(window.location.href);
    url.searchParams.set('tool', activeTab);
    const shareUrl = url.toString();

    function markCopied() {
      if (!btn) return;
      const original = btn.dataset.originalLabel || 'このタブのURLをコピー';
      btn.textContent = 'URLをコピーしました';
      btn.classList.add('copied');
      window.setTimeout(function () {
        btn.textContent = original;
        btn.classList.remove('copied');
      }, 2000);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.setAttribute('readonly', '');
      ta.style.position = 'absolute';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        markCopied();
      } catch (_err) {
        // Clipboard unavailable
      }
      document.body.removeChild(ta);
    }
  }

  function init() {
    if (!calc) return;

    // URL query ?tool=takehome / gap / breakeven
    const params = new URLSearchParams(window.location.search);
    const initialTool = params.get('tool');
    switchTab(VALID_TABS.includes(initialTool) ? initialTool : 'takehome', false);

    VALID_TABS.forEach(function (id) {
      const btn = document.getElementById(`tab-btn-${id}`);
      if (btn) {
        btn.addEventListener('click', function () {
          switchTab(id, true);
        });
      }
    });

    const copyBtn = document.getElementById('copy-url-btn');
    if (copyBtn) {
      copyBtn.dataset.originalLabel = copyBtn.textContent;
      copyBtn.addEventListener('click', copyCurrentTabUrl);
    }

    // Bind live recalculation
    const thInputs = ['th-current-gross', 'th-next-gross', 'th-age', 'th-dependents'];
    thInputs.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', renderTakeHome);
        el.addEventListener('change', renderTakeHome);
      }
    });

    const gapInputs = ['gap-prev-monthly', 'gap-living-cost', 'gap-months', 'gap-quit-reason', 'gap-savings'];
    gapInputs.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', renderGapCashflow);
        el.addEventListener('change', renderGapCashflow);
      }
    });

    const beInputs = ['be-current-gross', 'be-next-gross', 'be-onetime-loss', 'be-gap-loss', 'be-age', 'be-dependents'];
    beInputs.forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', renderBreakeven);
        el.addEventListener('change', renderBreakeven);
      }
    });

    renderTakeHome();
    renderGapCashflow();
    renderBreakeven();
    renderOptionalSlots();
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})();
