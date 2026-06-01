import fs from "fs";
import path from "path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { selectorForSignature } from "../../src/Generator/SoliditySignature.js";
import SolDiamondContractGenerator from "../../src/Generator/target/Sol/DiamondGenerator.js";
import { INetFastXMLParser } from "../../src/Parser/FastXMLParser.js";
import { BPMN_PATH } from "../config.js";

describe("Diamond generator", () => {
  it("emits generated files, selector metadata, and custom scaffolds", async () => {
    const parser = new INetFastXMLParser();
    const [iNet] = await parser.fromXML(
      fs.readFileSync(path.join(BPMN_PATH, "diamond", "custom-task.bpmn")),
    );
    const fileSet = await new SolDiamondContractGenerator(iNet).compileFiles();
    const paths = fileSet.files.map((file) => file.path);

    assert.ok(paths.includes("contracts/generated/Diamond.sol"));
    assert.ok(paths.includes("contracts/generated/ProcessStorage.sol"));
    assert.ok(paths.includes("contracts/generated/ProcessLogicFacet.sol"));
    assert.ok(paths.includes("contracts/generated/ICustomTasks.sol"));
    assert.ok(paths.includes("contracts/custom/TaxFacet.sol"));

    const storage = fileSet.files.find((file) =>
      file.path.endsWith("ProcessStorage.sol"),
    )?.contents;
    assert.match(storage ?? "", /library ProcessStorage/);
    assert.match(storage ?? "", /STORAGE_SLOT/);
    assert.match(storage ?? "", /struct Layout/);
    assert.match(storage ?? "", /participants/);
    assert.match(storage ?? "", /tokenState/);

    const selectors = JSON.parse(
      fileSet.files.find((file) => file.path.endsWith("selectors.json"))
        ?.contents ?? "{}",
    );
    assert.equal(selectors.modelID, "DiamondCustomTaskProcess");
    assert.ok(selectors.facets.ProcessLogicFacet.includes("0x5e9cc2a9"));
    assert.ok(selectors.facets.TaxFacet.includes("0xb9b2735c"));

    const deployScript =
      fileSet.files.find((file) =>
        file.path.endsWith("diamondCut.generated.ts"),
      )?.contents ?? "";
    assert.match(deployScript, /deployContract\("TaxFacet"\)/);
    assert.match(deployScript, /functionSelectors: \["0xb9b2735c"\]/);
    assert.match(deployScript, /addresses\.json/);
  });

  it("emits selector diff metadata and upgrade cuts when previous selectors are supplied", async () => {
    const parser = new INetFastXMLParser();
    const [iNet] = await parser.fromXML(
      fs.readFileSync(path.join(BPMN_PATH, "diamond", "custom-task.bpmn")),
    );
    const fileSet = await new SolDiamondContractGenerator(iNet).compileFiles({
      previousSelectors: [
        {
          facet: "ProcessLogicFacetV0",
          name: "enact",
          signature: "enact(uint256)",
          selector: selectorForSignature("enact(uint256)"),
        },
        {
          facet: "OldFacet",
          name: "retired",
          signature: "retired()",
          selector: selectorForSignature("retired()"),
        },
      ],
    });

    const diff = JSON.parse(
      fileSet.files.find((file) => file.path.endsWith("selector-diff.json"))
        ?.contents ?? "{}",
    );
    assert.ok(
      diff.add.some(
        (entry: { signature: string }) => entry.signature === "calculateTax()",
      ),
    );
    assert.ok(
      diff.replace.some(
        (entry: { signature: string }) => entry.signature === "enact(uint256)",
      ),
    );
    assert.ok(
      diff.remove.some(
        (entry: { signature: string }) => entry.signature === "retired()",
      ),
    );

    const upgradeScript =
      fileSet.files.find((file) =>
        file.path.endsWith("upgradeDiamond.generated.ts"),
      )?.contents ?? "";
    assert.match(upgradeScript, /action: 0/);
    assert.match(upgradeScript, /action: 1/);
    assert.match(upgradeScript, /action: 2/);
  });
});
