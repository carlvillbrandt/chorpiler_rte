import fs from "fs";
import Mustache from "mustache";
import path from "path";
import { fileURLToPath } from "url";
import { GeneratedFile, typescriptFile } from "../../GeneratedFile.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const scriptTemplateDir = path.join(
  __dirname,
  "..",
  "..",
  "templates",
  "scripts",
);

export interface DeployGeneratorOptions {
  modelID: string;
  loupeSelectors: `0x${string}`[];
  processSelectors: `0x${string}`[];
  upgradeCut?: unknown[];
}

export class DeployGenerator {
  generate(options: DeployGeneratorOptions): GeneratedFile[] {
    return [
      typescriptFile(
        "contracts/generated/deployment/diamondCut.generated.ts",
        this.render("deployDiamond.ts.mustache", {
          modelID: options.modelID,
          loupeSelectors: JSON.stringify(options.loupeSelectors),
          processSelectors: JSON.stringify(options.processSelectors),
        }),
      ),
      typescriptFile(
        "contracts/generated/deployment/upgradeDiamond.generated.ts",
        this.render("upgradeDiamond.ts.mustache", {
          modelID: options.modelID,
          cutJson: JSON.stringify(options.upgradeCut ?? []),
        }),
      ),
    ];
  }

  private render(templateName: string, view: object): string {
    const template = fs.readFileSync(
      path.join(scriptTemplateDir, templateName),
      "utf8",
    );
    return Mustache.render(template, view);
  }
}
