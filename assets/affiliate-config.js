(function (root, factory) {
  const config = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = config;
  }
  root.TENSHOKU_AFFILIATE_CONFIG = config;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /**
   * A8.net 承認後に本ファイルのみ差し替えて即ONにできるPR・関連リンク設定。
   * 初期状態は enabled: false（宣伝表示・外部リンク一切なし）。
   */
  return {
    enabled: false,
    prDisclosure: '※以下にはアフィリエイト広告（PR）が含まれます。',
    analytics: {
      enabled: false,
      onEvent: null,
    },
    guideLink: {
      enabled: false,
      title: '後悔しない転職のリアル 比較ガイド',
      description: '年収交渉・求人選びの判断基準をまとめた関連ガイドをご覧いただけます。',
      url: 'https://real-guide-hub.github.io/koukai-tenshoku-site/',
    },
    slots: {
      takehome: {
        enabled: false,
        badge: 'PR',
        title: '年収アップの実績が豊富な転職エージェントを比較する',
        description: '自分の市場価値と提示年収の妥当性を、複数社の求人票で客観的に確認できます。',
        ctaLabel: '詳細を見る',
        url: '',
      },
      gap: {
        enabled: false,
        badge: 'PR',
        title: '在職中の転職活動をサポートする相談窓口を確認する',
        description: '空白期間を作らずに進めるスケジュール設計や、非公開求人の紹介を受けられます。',
        ctaLabel: '詳細を見る',
        url: '',
      },
      breakeven: {
        enabled: false,
        badge: 'PR',
        title: '賞与・条件交渉に強いハイクラス向けエージェントを見る',
        description: '入社時期の調整やサインオンボーナス交渉など、初期コストを抑える選択肢を探せます。',
        ctaLabel: '詳細を見る',
        url: '',
      },
    },
  };
});
