import { expect, it } from "vitest";
import { createDemo } from "../src/demo";
import type { Account, Transfer, Page } from "../src/api";
it("aísla visitas, saldos y reintentos con centavos exactos", () => {
  const demo = createDemo(),
    other = createDemo();
  const list = () => demo.request("/accounts") as Account[];
  const [a, b] = list();
  const order = { sourceId: a.id, destinationId: b.id, amount: "0.01" };
  const t = demo.request("/transfers", "POST", order, "test") as Transfer;
  expect(demo.request("/transfers", "POST", order, "test")).toEqual(t);
  expect(demo.request("/transfers/" + t.id)).toEqual(t);
  expect(() =>
    demo.request("/transfers", "POST", { ...order, amount: "1" }, "test"),
  ).toThrow();
  expect(() =>
    demo.request("/transfers", "POST", { ...order, amount: "90000" }, "other"),
  ).toThrow();
  expect(list()[0].balance).toBe((Number(a.balance) - 0.01).toFixed(2));
  expect(list()[1].balance).toBe((Number(b.balance) + 0.01).toFixed(2));
  expect((other.request("/accounts") as Account[])[0].balance).toBe(a.balance);
  expect(() => other.request("/transfers/" + t.id)).toThrow();
  const path = "/accounts/" + a.id;
  expect((demo.request(path + "/movements?q=" + t.id) as Page).items).toEqual([
    t,
  ]);
  expect(demo.request(path + "/report")).toMatchObject({
    outgoingCount: 8,
    incomingCount: 5,
  });
  expect(demo.statement(a.id)).toContain(t.id);
  expect(() => demo.request("/admin/audit")).toThrow();
  expect(demo.request("/me", "PATCH", { displayName: "Ana" })).toMatchObject({
    displayName: "Ana",
  });
  expect(
    demo.request("/accounts", "POST", { name: "Meta", currency: "PEN" }),
  ).toMatchObject({ balance: "1000.00" });
});
