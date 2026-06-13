import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { BPMN_PATH } from "../config.js";

describe("forward generation CLI", () => {
  it("regenerates generated files, preserves custom code, and repoints selectors", () => {
    const outputDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "chorpiler-generate-"),
    );
    const sourceBpmn = path.join(BPMN_PATH, "diamond", "custom-task.bpmn");
    const changedBpmn = path.join(outputDir, "changed.bpmn");

    runGenerate(sourceBpmn, outputDir);

    const originalCustomFacet = path.join(
      outputDir,
      "contracts/custom/TaxFacet.sol",
    );
    fs.writeFileSync(originalCustomFacet, "// developer implementation\n");
    const staleGenerated = path.join(
      outputDir,
      "contracts/generated/Stale.sol",
    );
    fs.writeFileSync(staleGenerated, "stale");
    fs.writeFileSync(
      changedBpmn,
      fs
        .readFileSync(sourceBpmn, "utf8")
        .replace('value="TaxFacet"', 'value="ApprovalFacet"'),
    );

    runGenerate(changedBpmn, outputDir);

    assert.equal(
      fs.readFileSync(originalCustomFacet, "utf8"),
      "// developer implementation\n",
    );
    assert.ok(
      fs.existsSync(path.join(outputDir, "contracts/custom/ApprovalFacet.sol")),
    );
    assert.equal(fs.existsSync(staleGenerated), false);

    const diff = JSON.parse(
      fs.readFileSync(
        path.join(
          outputDir,
          "contracts/generated/deployment/selector-diff.json",
        ),
        "utf8",
      ),
    );
    assert.ok(
      diff.replace.some(
        (entry: { facet: string; signature: string }) =>
          entry.facet === "ApprovalFacet" &&
          entry.signature === "calculateTax()",
      ),
    );

    runGenerate(
      path.join(BPMN_PATH, "diamond", "no-custom-task.bpmn"),
      outputDir,
    );

    assert.equal(
      fs.existsSync(
        path.join(outputDir, "contracts/generated/ICustomTasks.sol"),
      ),
      false,
    );
    assert.equal(
      fs.readFileSync(originalCustomFacet, "utf8"),
      "// developer implementation\n",
    );
    assert.ok(
      fs.existsSync(path.join(outputDir, "contracts/custom/ApprovalFacet.sol")),
    );

    const removalDiff = JSON.parse(
      fs.readFileSync(
        path.join(
          outputDir,
          "contracts/generated/deployment/selector-diff.json",
        ),
        "utf8",
      ),
    );
    assert.ok(
      removalDiff.remove.some(
        (entry: { signature: string }) => entry.signature === "calculateTax()",
      ),
    );
  });
});

function runGenerate(bpmnPath: string, outputDir: string) {
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx/esm",
      "src/cli.ts",
      "generate",
      "--bpmn",
      bpmnPath,
      "--out",
      outputDir,
      "--events",
    ],
    {
      cwd: process.cwd(),
      stdio: "pipe",
    },
  );
}
