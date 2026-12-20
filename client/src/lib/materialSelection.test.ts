import { describe, expect, it } from "vitest";
import { selectActiveMaterial } from "./materialSelection";

const materials = [
  { id: 90001, title: "Deleted material" },
  { id: 120001, title: "Remaining material" },
];

describe("active material selection", () => {
  it("moves away from an in-flight deleted material before dependent queries run", () => {
    expect(selectActiveMaterial(materials, null, 90001)).toEqual({
      id: 120001,
      title: "Remaining material",
    });
  });

  it("returns no active material when the only material is pending deletion", () => {
    expect(selectActiveMaterial([materials[0]], 90001, 90001)).toBeUndefined();
  });

  it("honors an explicit selection when it remains available", () => {
    expect(selectActiveMaterial(materials, 120001, null)).toEqual({
      id: 120001,
      title: "Remaining material",
    });
  });
});
