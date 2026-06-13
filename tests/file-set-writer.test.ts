import fs from "fs";
import os from "os";
import path from "path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { TriggerEncoding } from "../src/Generator/Encoding/TriggerEncoding.js";
import {
  customSol,
  GeneratedFileSet,
  generatedSol,
} from "../src/Generator/GeneratedFile.js";
import { writeGeneratedFileSet } from "../src/Generator/FileSetWriter.js";

describe("file-set writer", () => {
  it("overwrites generated files and preserves custom files", () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "chorpiler-writer-"));
    const fileSet = (contents: string): GeneratedFileSet => ({
      encoding: new TriggerEncoding(0),
      files: [
        generatedSol("contracts/generated/A.sol", contents),
        customSol("contracts/custom/B.sol", contents),
      ],
    });

    writeGeneratedFileSet(fileSet("first"), { rootDir });
    fs.writeFileSync(
      path.join(rootDir, "contracts/custom/B.sol"),
      "developer edit",
    );
    const result = writeGeneratedFileSet(fileSet("second"), { rootDir });

    assert.equal(
      fs.readFileSync(path.join(rootDir, "contracts/generated/A.sol"), "utf8"),
      "second",
    );
    assert.equal(
      fs.readFileSync(path.join(rootDir, "contracts/custom/B.sol"), "utf8"),
      "developer edit",
    );
    assert.deepEqual(result.skipped, ["contracts/custom/B.sol"]);
  });

  it("rejects path traversal", () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "chorpiler-writer-"));
    assert.throws(
      () =>
        writeGeneratedFileSet(
          {
            encoding: new TriggerEncoding(0),
            files: [generatedSol("../escape.sol", "")],
          },
          { rootDir },
        ),
      /escapes output root/,
    );
  });

  it("cleans stale generated files without deleting custom facets", () => {
    const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), "chorpiler-writer-"));
    const staleGenerated = path.join(rootDir, "contracts/generated/Stale.sol");
    const customFacet = path.join(rootDir, "contracts/custom/RulesFacet.sol");
    fs.mkdirSync(path.dirname(staleGenerated), { recursive: true });
    fs.mkdirSync(path.dirname(customFacet), { recursive: true });
    fs.writeFileSync(staleGenerated, "stale");
    fs.writeFileSync(customFacet, "developer edit");

    writeGeneratedFileSet(
      {
        encoding: new TriggerEncoding(0),
        files: [generatedSol("contracts/generated/Fresh.sol", "fresh")],
      },
      { rootDir, cleanGenerated: true },
    );

    assert.equal(fs.existsSync(staleGenerated), false);
    assert.equal(
      fs.readFileSync(
        path.join(rootDir, "contracts/generated/Fresh.sol"),
        "utf8",
      ),
      "fresh",
    );
    assert.equal(fs.readFileSync(customFacet, "utf8"), "developer edit");
  });
});
