import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { getAddress } from "viem/utils";
import { Simulator } from "../../src/Simulator/Simulator.js";
import { BPMN_PATH } from "../config.js";

describe("Diamond runtime", () => {
  it("simulator deploys the generated Diamond and replays through the proxy", async () => {
    const outputDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "chorpiler-diamond-runtime-"),
    );
    const simulator = new Simulator({ logging: { enabled: false } });

    const result = await simulator.simulateDiamondExecution({
      bpmnPath: path.join(BPMN_PATH, "diamond", "custom-task.bpmn"),
      outputDir,
    });

    assert.equal(result.tracesReplayed, 1);
    assert.equal(result.eventsReplayed, 1);
    assert.equal(result.finalTokenState, 0);
    assert.doesNotThrow(() => getAddress(result.diamondAddress));
    assert.doesNotThrow(() => getAddress(result.facets.ProcessLogicFacet));
    assert.doesNotThrow(() => getAddress(result.facets.TaxFacet));
    assert.ok(fs.existsSync(path.join(outputDir, "contracts", "generated")));
    assert.ok(
      fs.existsSync(
        path.join(outputDir, "contracts", "generated", "deployment", "addresses.json"),
      ),
    );
  });
});
