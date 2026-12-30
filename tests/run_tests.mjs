import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const calc = require(path.join(ROOT, 'assets', 'calculators.js'));
const affiliateConfig = require(path.join(ROOT, 'assets', 'affiliate-config.js'));

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
}

// 1. Tab 1 初期値テスト（400万→500万・40歳未満・扶養0）
let tab1Summary = null;
test('Tab 1 default (400万 -> 500万, under40, dep=0)', () => {
  const res = calc.calcTakeHomeComparison({
    currentGrossYen: 4_000_000,
    nextGrossYen: 5_000_000,
    ageGroup: 'under40',
    dependents: 0,
  });
  tab1Summary = res;

  assert.ok(
    res.current.takeHome >= 3_000_000 && res.current.takeHome <= 3_300_000,
    `current takeHome out of range: ${res.current.takeHome}`
  );
  assert.ok(
    res.next.takeHome >= 3_700_000 && res.next.takeHome <= 4_050_000,
    `next takeHome out of range: ${res.next.takeHome}`
  );
  assert.ok(
    res.annualTakeHomeDiff >= 600_000 && res.annualTakeHomeDiff <= 800_000,
    `annualTakeHomeDiff out of range: ${res.annualTakeHomeDiff}`
  );
  assert.equal(res.monthlyTakeHomeDiff, res.annualTakeHomeDiff / 12);
  assert.equal(res.grossDiff, 1_000_000);
  assert.equal(res.taxAndSocialDiff, res.grossDiff - res.annualTakeHomeDiff);
});

// 2. 年齢40歳以上・扶養人数増の挙動確認
test('Age over40 lowers takeHome; more dependents raises takeHome', () => {
  const u40 = calc.calcAnnualTakeHome(5_000_000, 'under40', 0);
  const o40 = calc.calcAnnualTakeHome(5_000_000, 'over40', 0);
  const dep2 = calc.calcAnnualTakeHome(5_000_000, 'under40', 2);

  assert.ok(o40.takeHome < u40.takeHome, 'over40 should have lower takeHome than under40');
  assert.ok(o40.socialInsurance > u40.socialInsurance, 'over40 should pay more social insurance');
  assert.ok(dep2.takeHome > u40.takeHome, 'dependents=2 should have higher takeHome than dependents=0');
});

// 3. Tab 2 初期値テスト＆会社都合比較
let tab2Summary = null;
test('Tab 2 default (月収33万・生活費20万・空白3ヶ月・自己都合・貯蓄100万) & company vs voluntary', () => {
  const vol = calc.calcGapCashflow({
    prevMonthlyGrossYen: 330_000,
    monthlyLivingCostYen: 200_000,
    gapMonths: 3,
    quitReason: 'voluntary',
    currentSavingsYen: 1_000_000,
  });
  tab2Summary = vol;

  assert.equal(vol.healthInsuranceMonthly, 33_000);
  assert.equal(vol.pensionMonthly, 17_000);
  assert.equal(vol.residentTaxMonthly, 16_500);
  assert.equal(vol.monthlyTotalExpense, 266_500);
  assert.equal(vol.totalExpense, 799_500);
  assert.equal(vol.eligibleMonths, 1.75);
  assert.equal(vol.netCashBurn, Math.max(0, vol.totalExpense - vol.estimatedBenefit));
  assert.equal(vol.projectedEndingSavings, 1_000_000 - vol.netCashBurn);
  assert.equal(vol.safetyStatus, 'caution');

  const comp = calc.calcGapCashflow({
    prevMonthlyGrossYen: 330_000,
    monthlyLivingCostYen: 200_000,
    gapMonths: 3,
    quitReason: 'company',
    currentSavingsYen: 1_000_000,
  });
  assert.ok(
    comp.estimatedBenefit > vol.estimatedBenefit,
    'company reason should yield higher benefit during gap'
  );
  assert.equal(comp.safetyStatus, 'safe');
});

// 4. Tab 3 初期値テスト＆減収ケース
let tab3Summary = null;
test('Tab 3 default (400万->480万, 初期コスト50万+30万) & income drop warning', () => {
  const res = calc.calcBreakeven3Years({
    currentGrossYen: 4_000_000,
    nextGrossYen: 4_800_000,
    oneTimeLossYen: 500_000,
    gapIncomeLossYen: 300_000,
    ageGroup: 'under40',
    dependents: 0,
  });
  tab3Summary = res;

  assert.equal(res.totalInitialCost, 800_000);
  assert.equal(res.breakevenStatus, 'recoverable');
  assert.equal(res.breakevenMonths, Math.ceil(800_000 / (res.annualTakeHomeDiff / 12)));
  assert.equal(res.netProfit1Year, res.annualTakeHomeDiff - 800_000);
  assert.equal(res.netProfit3Years, res.annualTakeHomeDiff * 3 - 800_000);
  assert.equal(res.next3YearNetTotal - res.current3YearTotal, res.netProfit3Years);

  // 減収ケース（500万→450万）
  const drop = calc.calcBreakeven3Years({
    currentGrossYen: 5_000_000,
    nextGrossYen: 4_500_000,
    oneTimeLossYen: 500_000,
    gapIncomeLossYen: 300_000,
    ageGroup: 'under40',
    dependents: 0,
  });
  assert.equal(drop.breakevenStatus, 'no_gain');
  assert.equal(drop.breakevenMonths, null);
  assert.ok(drop.breakevenMessage.includes('手取り増なし'));

  // 初期コスト0円＋増収
  const immediate = calc.calcBreakeven3Years({
    currentGrossYen: 4_000_000,
    nextGrossYen: 4_800_000,
    oneTimeLossYen: 0,
    gapIncomeLossYen: 0,
    ageGroup: 'under40',
    dependents: 0,
  });
  assert.equal(immediate.breakevenStatus, 'immediate');
  assert.equal(immediate.breakevenMonths, 0);
});

// 5. 境界値テスト（0円・負数・空文字・極端な高額3000万円）
let boundaryCases = 0;
test('Boundary values never produce NaN or Infinity', () => {
  const values = [0, -100, '', null, undefined, 'abc', 30_000_000, 999_999_999];
  for (const v of values) {
    const t = calc.calcAnnualTakeHome(v, 'under40', v);
    const c = calc.calcTakeHomeComparison({
      currentGrossYen: v,
      nextGrossYen: v,
      ageGroup: 'over40',
      dependents: v,
    });
    const g = calc.calcGapCashflow({
      prevMonthlyGrossYen: v,
      monthlyLivingCostYen: v,
      gapMonths: v,
      quitReason: 'voluntary',
      currentSavingsYen: v,
    });
    const b = calc.calcBreakeven3Years({
      currentGrossYen: v,
      nextGrossYen: v,
      oneTimeLossYen: v,
      gapIncomeLossYen: v,
      ageGroup: 'under40',
      dependents: v,
    });

    for (const obj of [t, c, g, b]) {
      for (const [k, val] of Object.entries(obj)) {
        if (typeof val === 'number') {
          assert.ok(Number.isFinite(val), `Non-finite value for ${k} with input ${String(v)}`);
        }
      }
    }
    boundaryCases += 1;
  }
});

// 6. 静的品質テスト
test('Static asset paths, affiliate default OFF, zero local paths or emails', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="(assets\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 4, 'Expected CSS and JS asset references in index.html');
  for (const rel of refs) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing asset referenced in index.html: ${rel}`);
  }

  assert.equal(affiliateConfig.enabled, false, 'affiliate-config.js must have enabled: false by default');

  const filesToScan = [
    'index.html',
    'README.md',
    'deploy.sh',
    'assets/styles.css',
    'assets/calculators.js',
    'assets/app.js',
    'assets/affiliate-config.js',
  ];
  const localPathPrefix = '/' + 'Users/';
  const emailRegex = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  for (const rel of filesToScan) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.ok(!content.includes(localPathPrefix), `Local path prefix found in ${rel}`);
    assert.ok(!emailRegex.test(content), `Email-like string found in ${rel}`);
  }
});

console.log(
  JSON.stringify(
    {
      status: 'OK',
      passedTests: passed,
      boundaryCases,
      tab1: {
        currentTakeHome: tab1Summary.current.takeHome,
        nextTakeHome: tab1Summary.next.takeHome,
        annualDiff: tab1Summary.annualTakeHomeDiff,
        monthlyDiff: Math.round(tab1Summary.monthlyTakeHomeDiff),
        retentionRate: Number(tab1Summary.netRetentionRate.toFixed(1)),
      },
      tab2: {
        totalExpense: tab2Summary.totalExpense,
        estimatedBenefit: tab2Summary.estimatedBenefit,
        netCashBurn: tab2Summary.netCashBurn,
        projectedEndingSavings: tab2Summary.projectedEndingSavings,
        safetyStatus: tab2Summary.safetyStatus,
      },
      tab3: {
        totalInitialCost: tab3Summary.totalInitialCost,
        annualDiff: tab3Summary.annualTakeHomeDiff,
        breakevenMonths: tab3Summary.breakevenMonths,
        netProfit1Year: tab3Summary.netProfit1Year,
        netProfit3Years: tab3Summary.netProfit3Years,
      },
    },
    null,
    2
  )
);
