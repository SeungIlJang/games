/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).
   스테이지별 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */
(function () {
  const PK = (window.PK = window.PK || {});
  PK.TUNING = { "1": { "hpTune": 1.267, "goldMul": 1.007 }, "2": { "hpTune": 1.626, "goldMul": 1.056 }, "3": { "hpTune": 0.749, "goldMul": 0.956 }, "4": { "hpTune": 0.957, "goldMul": 1.226, "bossMul": 0.334 }, "5": { "hpTune": 1.815, "goldMul": 1.56, "bossMul": 0.508 }, "6": { "hpTune": 1.017, "goldMul": 1.207, "bossMul": 0.406 }, "7": { "hpTune": 1.369, "goldMul": 1.372, "bossMul": 0.796 }, "8": { "hpTune": 1.59, "goldMul": 1.449, "bossMul": 0.756 }, "9": { "hpTune": 0.962, "goldMul": 1.566, "bossMul": 1.926 }, "10": { "hpTune": 1.105, "goldMul": 1.407, "bossMul": 0.274 }, "11": { "hpTune": 0.928, "goldMul": 1.323, "bossMul": 0.227 }, "12": { "hpTune": 1.017, "goldMul": 1.176, "bossMul": 1.206 }, "13": { "hpTune": 0.735, "goldMul": 1.21 }, "14": { "hpTune": 0.704, "goldMul": 0.983 }, "15": { "hpTune": 0.928, "goldMul": 1.057 }, "16": { "hpTune": 0.378, "goldMul": 0.798, "bossMul": 1.988 }, "17": { "hpTune": 0.783, "goldMul": 0.838 }, "18": { "hpTune": 0.649, "goldMul": 0.622, "bossMul": 1.625 }, "19": { "hpTune": 0.49, "goldMul": 0.644 }, "20": { "hpTune": 0.804, "goldMul": 0.583 }, "21": { "hpTune": 0.49, "goldMul": 0.497 }, "22": { "hpTune": 0.309, "goldMul": 0.418 }, "23": { "hpTune": 0.534, "goldMul": 0.406 }, "24": { "hpTune": 0.376, "goldMul": 0.312, "bossMul": 0.406 } };
  for (const st of PK.STAGES) {
    const t = PK.TUNING[st.id];
    if (!t) continue;
    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;
  }
})();
