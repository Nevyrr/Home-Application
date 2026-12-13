import assert from "node:assert/strict";
import test from "node:test";
import { outdoorAdvice } from "../src/utils/weather.ts";

test("Pas de conseil solaire à UV 2, ni de parapluie pour la neige", () => {
  assert.deepEqual(outdoorAdvice({ weather_code: 71, uv_index: 2 }), { uv: undefined, advice: "" });
});

test("Les deux conseils se cumulent même si les averses arrivent en fin de prévision", () => {
  const showers = [...Array(12).fill(0), 0.1];
  assert.deepEqual(outdoorAdvice({ weather_code: 0, uv_index: 2.1 }, { showers }), {
    uv: "2,1", advice: "Mets de la crème solaire. Prends un parapluie.",
  });
});

test("Pluie actuelle ou annoncée, même sans indice UV", () => {
  assert.equal(outdoorAdvice({ weather_code: 61 }).advice, "Prends un parapluie.");
  assert.equal(outdoorAdvice({ weather_code: 3 }, { rain: [0, 0.2] }).advice, "Prends un parapluie.");
});
