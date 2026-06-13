import fs from "fs";
import path from "path";
import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { INetEncoder } from "../src/Generator/Encoder.js";
import { INetFastXMLParser } from "../src/Parser/FastXMLParser.js";
import { BPMN_PATH } from "./config.js";

describe("custom logic encoding", () => {
  it("carries parser metadata into transition encoding", async () => {
    const parser = new INetFastXMLParser();
    const [iNet] = await parser.fromXML(
      fs.readFileSync(
        path.join(BPMN_PATH, "edgecases", "shouldsucceed", "custom-task.bpmn"),
      ),
    );
    const encoding = new INetEncoder().generate(iNet, {
      unfoldSubNets: false,
      loopProtection: true,
      events: false,
      debug: false,
    });
    const transition = encoding.transitions.get("Task_CalculateTax");
    assert.equal(transition?.customLogic?.requiresCustomLogic, true);
    assert.equal(transition?.customLogic?.facetName, "TaxFacet");
    assert.equal(transition?.customLogic?.functionName, "calculateTax");
    assert.equal(transition?.customLogic?.taskId, "Task_CalculateTax");

    const [plainNet] = await parser.fromXML(
      fs.readFileSync(
        path.join(
          BPMN_PATH,
          "edgecases",
          "shouldsucceed",
          "no-custom-task.bpmn",
        ),
      ),
    );
    const plainEncoding = new INetEncoder().generate(plainNet, {
      unfoldSubNets: false,
      loopProtection: true,
      events: false,
      debug: false,
    });
    assert.equal(
      plainEncoding.transitions.get("Task_Normal")?.customLogic,
      null,
    );
  });
});
