/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).
   스테이지별 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */
(function () {
  const PK = (window.PK = window.PK || {});
  PK.TUNING = { "1": { "hpTune": 1.267, "goldMul": 1.007 }, "2": { "hpTune": 1.632, "goldMul": 1.044 }, "3": { "hpTune": 0.749, "goldMul": 0.945 }, "4": { "hpTune": 1.082, "goldMul": 1.226, "bossMul": 0.206 }, "5": { "hpTune": 1.815, "goldMul": 1.56, "bossMul": 0.319 }, "6": { "hpTune": 1.017, "goldMul": 1.198, "bossMul": 0.336 }, "7": { "hpTune": 1.369, "goldMul": 1.372, "bossMul": 0.423 }, "8": { "hpTune": 1.59, "goldMul": 1.449, "bossMul": 0.555 }, "9": { "hpTune": 0.962, "goldMul": 1.566, "bossMul": 0.874 }, "10": { "hpTune": 1.105, "goldMul": 1.407, "bossMul": 0.227 }, "11": { "hpTune": 0.973, "goldMul": 1.323, "bossMul": 0.197 }, "12": { "hpTune": 1.017, "goldMul": 1.258, "bossMul": 1.058 }, "13": { "hpTune": 0.83, "goldMul": 1.214 }, "14": { "hpTune": 0.704, "goldMul": 0.983 }, "15": { "hpTune": 0.948, "goldMul": 1.044 }, "16": { "hpTune": 0.378, "goldMul": 0.798, "bossMul": 1.874 }, "17": { "hpTune": 0.783, "goldMul": 0.834 }, "18": { "hpTune": 0.649, "goldMul": 0.622, "bossMul": 1.005 }, "19": { "hpTune": 0.49, "goldMul": 0.638 }, "20": { "hpTune": 0.864, "goldMul": 0.578 }, "21": { "hpTune": 0.52, "goldMul": 0.49 }, "22": { "hpTune": 0.317, "goldMul": 0.417 }, "23": { "hpTune": 0.534, "goldMul": 0.403 }, "24": { "hpTune": 0.376, "goldMul": 0.35, "bossMul": 0.544 } };
  for (const st of PK.STAGES) {
    const t = PK.TUNING[st.id];
    if (!t) continue;
    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;
  }
})();
