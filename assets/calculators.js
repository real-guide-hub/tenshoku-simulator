(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  root.TenshokuCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function clampNumber(value, min, max, fallback) {
    if (value === '' || value === null || value === undefined) {
      return fallback;
    }
    const num = Number(value);
    if (!Number.isFinite(num)) {
      return fallback;
    }
    if (num < min) return min;
    if (num > max) return max;
    return num;
  }

  function clampInt(value, min, max, fallback) {
    return Math.trunc(clampNumber(value, min, max, fallback));
  }

  /**
   * 共通・日本の手取り概算関数
   * @param {number} grossYen 額面年収（円）
   * @param {'under40'|'over40'} ageGroup 年齢区分
   * @param {number} dependents 扶養人数（0〜5）
   */
  function calcAnnualTakeHome(grossYen, ageGroup, dependents) {
    const gross = Math.round(clampNumber(grossYen, 0, 30_000_000, 0));
    const age = ageGroup === 'over40' ? 'over40' : 'under40';
    const deps = clampInt(dependents, 0, 5, 0);

    // 給与所得控除（標準概算式）
    let salaryDeduction = 0;
    if (gross <= 1_625_000) {
      salaryDeduction = Math.min(gross, 550_000);
    } else if (gross <= 1_800_000) {
      salaryDeduction = Math.round(gross * 0.4 - 100_000);
    } else if (gross <= 3_600_000) {
      salaryDeduction = Math.round(gross * 0.3 + 80_000);
    } else if (gross <= 6_600_000) {
      salaryDeduction = Math.round(gross * 0.2 + 440_000);
    } else if (gross <= 8_500_000) {
      salaryDeduction = Math.round(gross * 0.1 + 1_100_000);
    } else {
      salaryDeduction = 1_950_000;
    }
    salaryDeduction = Math.max(0, Math.min(gross, salaryDeduction));

    // 社会保険料（標準概算）
    const socialRate = age === 'over40' ? 0.1555 : 0.1475;
    const socialCap = age === 'over40' ? 1_950_000 : 1_850_000;
    const socialInsurance = Math.min(socialCap, Math.round(gross * socialRate));

    // 所得税（復興特別所得税 1.021 込み）
    const taxableIncomeTax = Math.max(
      0,
      gross - salaryDeduction - socialInsurance - 480_000 - deps * 380_000
    );
    let baseIncomeTax = 0;
    if (taxableIncomeTax <= 1_950_000) {
      baseIncomeTax = taxableIncomeTax * 0.05;
    } else if (taxableIncomeTax <= 3_300_000) {
      baseIncomeTax = taxableIncomeTax * 0.10 - 97_500;
    } else if (taxableIncomeTax <= 6_950_000) {
      baseIncomeTax = taxableIncomeTax * 0.20 - 427_500;
    } else if (taxableIncomeTax <= 9_000_000) {
      baseIncomeTax = taxableIncomeTax * 0.23 - 636_000;
    } else if (taxableIncomeTax <= 18_000_000) {
      baseIncomeTax = taxableIncomeTax * 0.33 - 1_536_000;
    } else if (taxableIncomeTax <= 40_000_000) {
      baseIncomeTax = taxableIncomeTax * 0.40 - 2_796_000;
    } else {
      baseIncomeTax = taxableIncomeTax * 0.45 - 4_796_000;
    }
    const incomeTax = Math.max(0, Math.round(baseIncomeTax * 1.021));

    // 住民税
    const taxableResidentTax = Math.max(
      0,
      gross - salaryDeduction - socialInsurance - 430_000 - deps * 330_000
    );
    const residentTax =
      taxableResidentTax > 0 ? Math.round(taxableResidentTax * 0.10 + 5_000) : 0;

    const totalDeductions = socialInsurance + incomeTax + residentTax;
    const takeHome = Math.max(0, Math.round(gross - totalDeductions));

    return {
      grossYen: gross,
      ageGroup: age,
      dependents: deps,
      salaryDeduction,
      socialInsurance,
      incomeTax,
      residentTax,
      totalDeductions,
      takeHome,
      monthlyTakeHome: takeHome / 12,
      takeHomeRate: gross > 0 ? (takeHome / gross) * 100 : 0,
    };
  }

  /**
   * Tab 1: 年収アップの実質手取り診断
   */
  function calcTakeHomeComparison(params) {
    const p = params || {};
    const ageGroup = p.ageGroup === 'over40' ? 'over40' : 'under40';
    const dependents = clampInt(p.dependents, 0, 5, 0);
    const current = calcAnnualTakeHome(p.currentGrossYen, ageGroup, dependents);
    const next = calcAnnualTakeHome(p.nextGrossYen, ageGroup, dependents);

    const grossDiff = next.grossYen - current.grossYen;
    const annualTakeHomeDiff = next.takeHome - current.takeHome;
    const monthlyTakeHomeDiff = annualTakeHomeDiff / 12;
    const taxAndSocialDiff = grossDiff - annualTakeHomeDiff;
    const netRetentionRate =
      grossDiff !== 0 ? (annualTakeHomeDiff / grossDiff) * 100 : 0;

    return {
      current,
      next,
      grossDiff,
      annualTakeHomeDiff,
      monthlyTakeHomeDiff,
      taxAndSocialDiff,
      netRetentionRate,
    };
  }

  /**
   * Tab 2: 空白期間キャッシュフロー診断
   */
  function calcGapCashflow(params) {
    const p = params || {};
    const prevMonthlyGrossYen = Math.round(
      clampNumber(p.prevMonthlyGrossYen, 0, 3_000_000, 0)
    );
    const monthlyLivingCostYen = Math.round(
      clampNumber(p.monthlyLivingCostYen, 0, 2_000_000, 0)
    );
    const gapMonths = clampInt(p.gapMonths, 1, 12, 1);
    const quitReason = p.quitReason === 'company' ? 'company' : 'voluntary';
    const currentSavingsYen = Math.round(
      clampNumber(p.currentSavingsYen, 0, 100_000_000, 0)
    );

    const healthInsuranceMonthly = Math.min(
      35_000,
      Math.round(prevMonthlyGrossYen * 0.10)
    );
    const pensionMonthly = 17_000;
    const residentTaxMonthly = Math.round(prevMonthlyGrossYen * 0.05);
    const monthlyTotalExpense =
      monthlyLivingCostYen +
      healthInsuranceMonthly +
      pensionMonthly +
      residentTaxMonthly;
    const totalExpense = monthlyTotalExpense * gapMonths;

    // 失業保険の想定受給額（2025年4月改正の自己都合原則1ヶ月給付制限基準）
    const dailyWage = Math.round((prevMonthlyGrossYen * 6) / 180);
    const basicAllowanceDaily =
      prevMonthlyGrossYen > 0
        ? Math.min(7_500, Math.max(2_200, Math.round(dailyWage * 0.65)))
        : 0;
    const unpaidMonths = quitReason === 'company' ? 0.25 : 1.25;
    const eligibleMonths = Math.max(0, Math.min(3, gapMonths - unpaidMonths));
    const estimatedBenefit = Math.round(
      basicAllowanceDaily * 30 * eligibleMonths
    );

    const netCashBurn = Math.max(0, totalExpense - estimatedBenefit);
    const projectedEndingSavings = currentSavingsYen - netCashBurn;
    const safetyThreshold = monthlyLivingCostYen * 3;

    let safetyStatus = 'danger';
    let safetyLabel = '危険（在職中の転職活動を強く推奨）';
    if (projectedEndingSavings >= safetyThreshold) {
      safetyStatus = 'safe';
      safetyLabel = '余裕あり（安全）';
    } else if (projectedEndingSavings >= 0) {
      safetyStatus = 'caution';
      safetyLabel = '要注意（生活費の圧縮推奨）';
    }

    return {
      prevMonthlyGrossYen,
      monthlyLivingCostYen,
      gapMonths,
      quitReason,
      currentSavingsYen,
      healthInsuranceMonthly,
      pensionMonthly,
      residentTaxMonthly,
      monthlyTotalExpense,
      totalExpense,
      dailyWage,
      basicAllowanceDaily,
      unpaidMonths,
      eligibleMonths,
      estimatedBenefit,
      netCashBurn,
      projectedEndingSavings,
      safetyThreshold,
      safetyStatus,
      safetyLabel,
    };
  }

  /**
   * Tab 3: 現職残留 vs 転職 3年累計損得チェック
   */
  function calcBreakeven3Years(params) {
    const p = params || {};
    const ageGroup = p.ageGroup === 'over40' ? 'over40' : 'under40';
    const dependents = clampInt(p.dependents, 0, 5, 0);
    const current = calcAnnualTakeHome(p.currentGrossYen, ageGroup, dependents);
    const next = calcAnnualTakeHome(p.nextGrossYen, ageGroup, dependents);

    const oneTimeLossYen = Math.round(
      clampNumber(p.oneTimeLossYen, 0, 30_000_000, 0)
    );
    const gapIncomeLossYen = Math.round(
      clampNumber(p.gapIncomeLossYen, 0, 30_000_000, 0)
    );

    const annualTakeHomeDiff = next.takeHome - current.takeHome;
    const monthlyTakeHomeDiff = annualTakeHomeDiff / 12;
    const totalInitialCost = oneTimeLossYen + gapIncomeLossYen;

    let breakevenMonths = null;
    let breakevenStatus = 'no_gain';
    let breakevenMessage = '手取り増なし（条件の再交渉・見直し推奨）';

    if (monthlyTakeHomeDiff > 0 && totalInitialCost > 0) {
      breakevenMonths = Math.ceil(totalInitialCost / monthlyTakeHomeDiff);
      breakevenStatus = 'recoverable';
      breakevenMessage = `約${breakevenMonths}ヶ月で回収見込み`;
    } else if (monthlyTakeHomeDiff > 0 && totalInitialCost === 0) {
      breakevenMonths = 0;
      breakevenStatus = 'immediate';
      breakevenMessage = '0ヶ月（初月からプラス）';
    }

    const netProfit1Year = annualTakeHomeDiff - totalInitialCost;
    const netProfit3Years = annualTakeHomeDiff * 3 - totalInitialCost;
    const current3YearTotal = current.takeHome * 3;
    const next3YearNetTotal = next.takeHome * 3 - totalInitialCost;

    return {
      current,
      next,
      oneTimeLossYen,
      gapIncomeLossYen,
      totalInitialCost,
      annualTakeHomeDiff,
      monthlyTakeHomeDiff,
      breakevenMonths,
      breakevenStatus,
      breakevenMessage,
      netProfit1Year,
      netProfit3Years,
      current3YearTotal,
      next3YearNetTotal,
    };
  }

  return {
    clampNumber,
    clampInt,
    calcAnnualTakeHome,
    calcTakeHomeComparison,
    calcGapCashflow,
    calcBreakeven3Years,
  };
});
