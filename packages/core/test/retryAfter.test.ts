import { expect, it } from "vitest";
import { retryAfterDeadline } from "../src/index.js";

it("Retry-After 按秒数与 HTTP 日期解释，忽略无效、过期和溢出的等待时间", () => {
  const now = Date.UTC(2026, 10, 27);
  expect(retryAfterDeadline("3600", now)).toBe(now + 3_600_000);
  expect(retryAfterDeadline("Fri, 27 Nov 2026 01:00:00 GMT", now)).toBe(now + 3_600_000);
  for (const value of [
    null,
    "",
    "invalid",
    "0",
    "Thu, 26 Nov 2026 01:00:00 GMT",
    "99999999999999999",
  ])
    expect(retryAfterDeadline(value, now)).toBeUndefined();
});
