import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { diffSelectors, SelectorEntry } from "../src/Generator/SelectorDiff.js";

describe("selector diff", () => {
  it("classifies add, replace, remove, and unchanged entries", () => {
    const oldEntries: SelectorEntry[] = [
      entry("OldFacet", "oldOnly", "oldOnly()", "0x00000001"),
      entry("OldFacet", "replaceMe", "replaceMe()", "0x00000002"),
      entry("SameFacet", "same", "same()", "0x00000003"),
    ];
    const newEntries: SelectorEntry[] = [
      entry("NewFacet", "newOnly", "newOnly()", "0x00000004"),
      entry("NewFacet", "replaceMe", "replaceMe()", "0x00000002"),
      entry("SameFacet", "same", "same()", "0x00000003"),
    ];

    const diff = diffSelectors(oldEntries, newEntries);
    assert.deepEqual(diff.add.map((item) => item.selector), ["0x00000004"]);
    assert.deepEqual(diff.replace.map((item) => item.selector), ["0x00000002"]);
    assert.deepEqual(diff.remove.map((item) => item.selector), ["0x00000001"]);
    assert.deepEqual(diff.unchanged.map((item) => item.selector), ["0x00000003"]);
  });
});

function entry(
  facet: string,
  name: string,
  signature: string,
  selector: `0x${string}`,
): SelectorEntry {
  return { facet, name, signature, selector };
}
