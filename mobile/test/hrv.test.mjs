import assert from "node:assert/strict";
import { test } from "node:test";
import { findPeaks, hrvFromBvp, stressLevel, stressScore } from "../hrv.js";
import { preprocessBvp } from "../dsp.js";

// Bilinen atım zamanlarından nabız benzeri dalga (her atımda dar tepe), 30 Hz
function pulses(ibisMs, fs = 30) {
  const beats = [0.5];
  for (const v of ibisMs) beats.push(beats.at(-1) + v / 1000);
  const n = Math.ceil((beats.at(-1) + 0.5) * fs);
  return Array.from({ length: n }, (_, i) => {
    const t = i / fs;
    return beats.reduce((a, b) => a + Math.exp(-0.5 * ((t - b) / 0.08) ** 2), 0);
  });
}
const rmssdOf = (ibi) => Math.sqrt(ibi.slice(1).reduce((a, v, k) => a + (v - ibi[k]) ** 2, 0) / (ibi.length - 1));

test("düzenli 75 BPM: tepe sayısı ve RMSSD ~0", () => {
  const ibi = Array(20).fill(800);
  const x = preprocessBvp(pulses(ibi));
  assert.equal(findPeaks(x, 30, 75).length, 21);
  const r = hrvFromBvp(x, 30, 75);
  assert.ok(r && r.rmssd < 8, `rmssd ${r?.rmssd}`);
});

test("değişken IBI: RMSSD gerçeğe yakın (alt-örnek tepe)", () => {
  const ibi = Array.from({ length: 24 }, (_, k) => 820 + (k % 2 ? 40 : -40) + 15 * Math.sin(k));
  const r = hrvFromBvp(preprocessBvp(pulses(ibi)), 30, 73);
  const truth = rmssdOf(ibi);
  assert.ok(r, "sonuç yok");
  assert.ok(Math.abs(r.rmssd - truth) < 0.25 * truth, `rmssd ${r.rmssd.toFixed(1)} gerçek ${truth.toFixed(1)}`);
});

test("gürültü ya da kısa kayıtta sonuç yok", () => {
  let s = 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  assert.equal(hrvFromBvp(preprocessBvp(Array.from({ length: 600 }, rnd))), null);
  assert.equal(hrvFromBvp(preprocessBvp(pulses(Array(5).fill(800)))), null);
});

test("stres düzeyi ve puanı", () => {
  assert.equal(stressLevel(55).key, "dusuk");
  assert.equal(stressLevel(30).key, "orta");
  assert.equal(stressLevel(12).key, "yuksek");
  assert.equal(stressLevel(NaN), null);
  assert.equal(stressScore(100), 0);
  assert.equal(stressScore(5), 1);
  assert.ok(stressScore(20) > stressScore(40));
});
