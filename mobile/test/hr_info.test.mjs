import assert from "node:assert/strict";
import { test } from "node:test";
import { hrInfo } from "../hr_info.js";

test("dinlenirken aralık ve sınırlar", () => {
  for (const hr of [59.6, 60, 80, 100, 100.4]) assert.match(hrInfo(hr, "dinlenme"), /olağan aralıkta/);
  for (const hr of [57, 59, 101, 103]) assert.match(hrInfo(hr, "dinlenme"), /sınırında/);
  for (const hr of [104, 180]) assert.match(hrInfo(hr, "dinlenme"), /üstünde.*sağlık kuruluşuna/);
  for (const hr of [42, 56]) assert.match(hrInfo(hr, "dinlenme"), /altında.*sağlık kuruluşuna/);
});

test("hareket ve spordan sonra dinlenme aralığıyla yorum yapılmaz", () => {
  for (const c of ["hareket", "spor"]) for (const hr of [50, 80, 140]) {
    assert.ok(hrInfo(hr, c));
    assert.doesNotMatch(hrInfo(hr, c), /olağan/i);
  }
});

test("durum seçilmediyse ya da değer yoksa bilgi yok", () => {
  for (const c of [undefined, null, "", "toString"]) assert.equal(hrInfo(80, c), "");
  assert.equal(hrInfo(NaN, "dinlenme"), "");
});
