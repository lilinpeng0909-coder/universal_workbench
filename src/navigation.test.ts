import { expect, it } from "vitest";
import { resolveModule } from "./navigation";

it("opens the performance module only at its own address", () => {
  expect(resolveModule("#/performance")).toBe("performance");
  for (const hash of ["", "#", "#/", "#/accounting", "#/notes"]) {
    expect(resolveModule(hash)).toBe("home");
  }
});
