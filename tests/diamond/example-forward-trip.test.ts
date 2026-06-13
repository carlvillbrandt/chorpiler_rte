import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { INetFastXMLParser } from "../../src/Parser/FastXMLParser.js";
import { Transition } from "../../src/Parser/Elements/Transition.js";

describe("Example forward-trip script", () => {
  it("adds BPMN custom metadata and generates its custom facet", async () => {
    const outputDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "chorpiler-example-forward-"),
    );
    const modifiedBpmn = path.join(outputDir, "customized.bpmn");
    const facetName = "AutomatedExampleFacet";
    const functionName = "runAutomatedExample";

    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx/esm",
        "scripts/example-forward-trip.ts",
        "--bpmn",
        "tests/input/bpmn/diamond/no-custom-task.bpmn",
        "--modified-bpmn",
        modifiedBpmn,
        "--out",
        outputDir,
        "--task",
        "Task_Normal",
        "--facet",
        facetName,
        "--function",
        functionName,
      ],
      { cwd: process.cwd(), encoding: "utf8" },
    );

    assert.equal(result.status, 0, result.stderr);
    assert.ok(fs.existsSync(modifiedBpmn));
    assert.ok(
      fs.existsSync(
        path.join(outputDir, "contracts", "custom", `${facetName}.sol`),
      ),
    );

    const parser = new INetFastXMLParser();
    const [net] = await parser.fromXML(fs.readFileSync(modifiedBpmn));
    const customTask = net.elements.get("Task_Normal");

    assert.ok(customTask instanceof Transition);
    assert.equal(customTask?.customLogic?.facetName, facetName);
    assert.equal(customTask?.customLogic?.functionName, functionName);
  });
});
