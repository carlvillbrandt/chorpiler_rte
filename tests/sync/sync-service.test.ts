import fs from "fs";
import os from "os";
import path from "path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { INetFastXMLParser } from "../../src/Parser/FastXMLParser.js";
import { syncCustomFacetsToBpmn } from "../../src/Sync/SyncService.js";
import { BPMN_PATH } from "../config.js";

describe("sync service", () => {
  it("syncs custom facet NatSpec back into BPMN metadata", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "chorpiler-sync-"));
    const bpmnPath = path.join(tempDir, "model.bpmn");
    const customDir = path.join(tempDir, "custom");
    fs.mkdirSync(customDir);
    fs.copyFileSync(
      path.join(BPMN_PATH, "diamond", "custom-task.bpmn"),
      bpmnPath,
    );
    fs.copyFileSync(
      path.join("tests", "input", "solidity", "custom", "TaxFacet.sol"),
      path.join(customDir, "TaxFacet.sol"),
    );

    const result = await syncCustomFacetsToBpmn({ bpmnPath, customDir });
    assert.equal(result.bindingsFound, 1);
    assert.equal(result.tasksUpdated, 1);
    const [iNet] = await new INetFastXMLParser().fromXML(
      fs.readFileSync(bpmnPath),
    );
    const customTask = iNet.elements.get("Task_CalculateTax");
    assert.equal(customTask?.customLogic?.functionName, "calculateTax");
    assert.equal(customTask?.customLogic?.selector, "0x483a9310");
  });
});
