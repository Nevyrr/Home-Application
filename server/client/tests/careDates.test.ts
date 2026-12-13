import assert from "node:assert/strict";
import { test } from "node:test";
import { withinNext30Days } from "../src/utils/dateUtils.ts";

test("Échéances de santé du jour à J+30 inclus, même au changement d’heure", () => {
  const today = new Date(2027, 2, 27, 12);
  assert.equal(withinNext30Days(new Date(2027, 2, 26), today), false);
  assert.equal(withinNext30Days(new Date(2027, 2, 27), today), true);
  assert.equal(withinNext30Days(new Date(2027, 3, 26, 23, 59), today), true);
  assert.equal(withinNext30Days(new Date(2027, 3, 27), today), false);
});
