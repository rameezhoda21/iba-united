import { test, expect } from "@playwright/test";
import {
  shapes,
  encodeFormation,
  decodeFormation,
  isIbaGround,
} from "../app/formats";
test("IBA Ground and formation compatibility", () => {
  expect(isIbaGround("  iBa   GROUND ")).toBe(true);
  expect(isIbaGround("Other IBA Ground")).toBe(false);
  for (const format of ["11-a-side", "10-a-side", "Futsal"] as const) {
    for (const shape of ["", ...shapes[format]]) {
      expect(decodeFormation(encodeFormation(format, shape))).toEqual({
        format,
        shape,
      });
      if (shape && format === "10-a-side")
        expect(shape.split("-").reduce((n, x) => n + Number(x), 1)).toBe(10);
    }
  }
  expect(encodeFormation("11-a-side", "4-3-3")).toBe("4-3-3");
  expect(decodeFormation("Futsal: 2-2").format).toBe("Futsal");
});
