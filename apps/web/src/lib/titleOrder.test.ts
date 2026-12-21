import { expect, it } from "vitest";
import { titleOrder } from "./titleOrder.js";

it("同一源内完整书名优先，保留标点、同级顺序和原始缓存", () => {
  const group = ["C", "学习C++", "Ｃ＋＋", "c ++ 入门", "C#"];
  const order = titleOrder("c++", (name: string) => name);
  expect(order.group(group).items).toEqual(["Ｃ＋＋", "学习C++", "c ++ 入门", "C", "C#"]);
  expect(group[0]).toBe("C");
  expect(titleOrder("  ", (name: string) => name).group(group).items).toEqual(group);
});
