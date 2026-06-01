import fs from "fs";
import path from "path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { parseCustomFacetFile } from "../../src/Sync/SolidityCustomFacetParser.js";

describe("Solidity custom facet parser", () => {
  it("extracts NatSpec bindings and signatures", () => {
    const filePath = path.join(
      "tests",
      "input",
      "solidity",
      "custom",
      "TaxFacet.sol",
    );
    const [binding] = parseCustomFacetFile(
      filePath,
      fs.readFileSync(filePath, "utf8"),
    );
    assert.equal(binding.bindId, "Task_CalculateTax");
    assert.equal(binding.functionName, "calculateTax");
    assert.equal(binding.signature, "calculateTax(uint256)");
    assert.equal(binding.selector, "0x483a9310");
  });
});
