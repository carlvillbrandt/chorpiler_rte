import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import {
  customFacetNameForProcess,
  customFunctionNameForTask,
  interfaceNameForCustomTasks,
  sanitizeSolidityIdentifier,
} from "../src/Generator/NameUtils.js";
import {
  selectorForSignature,
  toSignatureString,
} from "../src/Generator/SoliditySignature.js";

describe("Solidity naming and signatures", () => {
  it("sanitizes names for Solidity identifiers", () => {
    assert.equal(sanitizeSolidityIdentifier("Calculate Tax", "fallback"), "calculateTax");
    assert.equal(sanitizeSolidityIdentifier("tax-rate", "fallback"), "taxRate");
    assert.equal(sanitizeSolidityIdentifier("", "fallback name"), "fallbackName");
    assert.equal(sanitizeSolidityIdentifier("123 start", "fallback"), "_123Start");
    assert.equal(sanitizeSolidityIdentifier("contract", "fallback"), "contract_");
  });

  it("derives custom names from process and task metadata", () => {
    assert.equal(customFacetNameForProcess("Order Process"), "OrderProcessCustomFacet");
    assert.equal(interfaceNameForCustomTasks("Order Process"), "IOrderProcessCustomTasks");
    assert.equal(customFunctionNameForTask("Calculate Tax", "Task_1"), "calculateTax");
    assert.equal(customFunctionNameForTask("", "Task_1"), "task1");
  });

  it("renders selector signatures and selectors", () => {
    assert.equal(
      toSignatureString({
        name: "calculateTax",
        inputs: [
          { name: "amount", type: "uint" },
          { name: "name", type: "string" },
        ],
        outputs: [{ type: "bool" }],
      }),
      "calculateTax(uint256,string)",
    );
    assert.equal(selectorForSignature("supportsInterface(bytes4)"), "0x01ffc9a7");
    assert.match(
      selectorForSignature(
        "diamondCut((address,uint8,bytes4[])[],address,bytes)",
      ),
      /^0x[0-9a-f]{8}$/,
    );
  });
});
