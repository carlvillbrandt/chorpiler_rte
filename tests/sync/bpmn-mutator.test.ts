import fs from "fs";
import path from "path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { applyCustomBindingsToBpmnWithResult } from "../../src/Sync/BpmnMutator.js";
import { CustomFunctionBinding } from "../../src/Sync/SolidityCustomFacetParser.js";
import { BPMN_PATH } from "../config.js";

describe("BPMN mutator", () => {
  it("adds extension metadata for matching custom bindings", () => {
    const binding: CustomFunctionBinding = {
      filePath: "TaxFacet.sol",
      contractName: "TaxFacet",
      functionName: "calculateTax",
      bindId: "Task_Normal",
      parameters: [{ name: "amount", type: "uint256" }],
      returns: [],
      signature: "calculateTax(uint256)",
      selector: "0x483a9310",
    };
    const result = applyCustomBindingsToBpmnWithResult(
      fs.readFileSync(
        path.join(BPMN_PATH, "diamond", "no-custom-task.bpmn"),
        "utf8",
      ),
      [binding],
    );
    assert.equal(result.tasksUpdated, 1);
    assert.match(result.updatedXml, /customFunction/);
    assert.match(result.updatedXml, /calculateTax/);
    assert.match(result.updatedXml, /customSignature/);
    assert.match(result.updatedXml, /0x483a9310/);
  });
});
