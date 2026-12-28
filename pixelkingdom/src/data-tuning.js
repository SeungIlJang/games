/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).
   스테이지별 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */
(function () {
  const PK = (window.PK = window.PK || {});
  PK.TUNING = { "1": { "hpTune": 1.267, "goldMul": 1.007 }, "2": { "hpTune": 1.632, "goldMul": 1.044 }, "3": { "hpTune": 0.749, "goldMul": 0.945 }, "4": { "hpTune": 1.347, "goldMul": 1.226, "bossMul": 0.056 }, "5": { "hpTune": 1.815, "goldMul": 1.56, "bossMul": 0.315 }, "6": { "hpTune": 1.017, "goldMul": 1.198, "bossMul": 0.311 }, "7": { "hpTune": 1.375, "goldMul": 1.372, "bossMul": 0.385 }, "8": { "hpTune": 1.59, "goldMul": 1.449, "bossMul": 0.435 }, "9": { "hpTune": 0.962, "goldMul": 1.566, "bossMul": 1.275 }, "10": { "hpTune": 1.105, "goldMul": 1.407, "bossMul": 0.195 }, "11": { "hpTune": 1.04, "goldMul": 1.323, "bossMul": 0.199 }, "12": { "hpTune": 1.257, "goldMul": 1.258, "bossMul": 0.567 }, "13": { "hpTune": 0.83, "goldMul": 1.214 }, "14": { "hpTune": 0.814, "goldMul": 0.983 }, "15": { "hpTune": 0.948, "goldMul": 1.044 }, "16": { "hpTune": 0.436, "goldMul": 0.798, "bossMul": 1.214 }, "17": { "hpTune": 0.783, "goldMul": 0.834 }, "18": { "hpTune": 0.727, "goldMul": 0.622, "bossMul": 0.827 }, "19": { "hpTune": 0.492, "goldMul": 0.638 }, "20": { "hpTune": 0.907, "goldMul": 0.578 }, "21": { "hpTune": 0.52, "goldMul": 0.49 }, "22": { "hpTune": 0.331, "goldMul": 0.417 }, "23": { "hpTune": 0.56, "goldMul": 0.403 }, "24": { "hpTune": 0.383, "goldMul": 0.35, "bossMul": 0.622 } };
  for (const st of PK.STAGES) {
    const t = PK.TUNING[st.id];
    if (!t) continue;
    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;
  }
})();
