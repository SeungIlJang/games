/* data-tuning.js — tools/sim.js --tune 이 만든 파일(직접 고치지 말 것).
   판마다의 적 체력(hpTune)·현상금(goldMul)·보스 체력(bossMul) 보정값. */
(function () {
  const PK = (window.PK = window.PK || {});
  PK.TUNING = { "1": { "hpTune": 1.874, "goldMul": 1.157, "bossMul": 0.169 }, "2": { "hpTune": 1.308, "goldMul": 1.186 }, "3": { "hpTune": 2.67, "goldMul": 1.117 }, "4": { "hpTune": 2.256, "goldMul": 1.152 }, "5": { "hpTune": 1.777, "goldMul": 1.458 }, "6": { "hpTune": 1.647, "goldMul": 1.428, "bossMul": 0.208 }, "7": { "hpTune": 2.694, "goldMul": 1.36, "bossMul": 0.214 }, "8": { "hpTune": 3.242, "goldMul": 1.423 }, "9": { "hpTune": 1.854, "goldMul": 1.361, "bossMul": 0.235 }, "10": { "hpTune": 2.64, "goldMul": 1.51, "bossMul": 0.14 }, "11": { "hpTune": 2.132, "goldMul": 1.5, "bossMul": 0.288 }, "12": { "hpTune": 1.307, "goldMul": 1.066 }, "13": { "hpTune": 1.755, "goldMul": 1.461 }, "14": { "hpTune": 1.907, "goldMul": 1.347 }, "15": { "hpTune": 1.106, "goldMul": 1.225 }, "16": { "hpTune": 1.58, "goldMul": 1.177, "bossMul": 0.399 }, "17": { "hpTune": 1.493, "goldMul": 1.11, "bossMul": 0.587 }, "18": { "hpTune": 0.941, "goldMul": 1.058, "bossMul": 1.148 }, "19": { "hpTune": 1.208, "goldMul": 0.842, "bossMul": 0.351 }, "20": { "hpTune": 1.747, "goldMul": 1.055 }, "21": { "hpTune": 1.671, "goldMul": 0.959 }, "22": { "hpTune": 0.981, "goldMul": 0.722 }, "23": { "hpTune": 1.255, "goldMul": 0.91 }, "24": { "hpTune": 1.664, "goldMul": 0.863 }, "25": { "hpTune": 1.764, "goldMul": 0.826, "bossMul": 0.786 } };
  for (const st of PK.STAGES) {
    const t = PK.TUNING[st.id];
    if (!t) continue;
    st.hpTune = t.hpTune; st.goldMul = t.goldMul; st.bossMul = t.bossMul || 1; st._waves = null;
  }
})();
