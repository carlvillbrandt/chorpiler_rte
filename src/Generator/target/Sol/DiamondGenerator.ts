import fs from "fs";
import Mustache from "mustache";
import path from "path";
import { fileURLToPath } from "url";
import { InteractionNet } from "../../../Parser/InteractionNet.js";
import { CaseVariable } from "../../Encoding/Encoding.js";
import { MustacheEncoding } from "../../Encoding/MustacheEncoding.js";
import { TriggerEncoding } from "../../Encoding/TriggerEncoding.js";
import {
  customSol,
  GeneratedFile,
  GeneratedFileSet,
  generatedSol,
  jsonFile,
  typescriptFile,
} from "../../GeneratedFile.js";
import {
  selectorForSignature,
  toSignatureString,
} from "../../SoliditySignature.js";
import {
  diffSelectors,
  SelectorDiff,
  SelectorEntry,
} from "../../SelectorDiff.js";
import { CompileOptionsInput, TemplateEngine } from "../../TemplateEngine.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const templateDir = path.join(__dirname, "..", "..", "templates", "diamond");
const scriptTemplateDir = path.join(
  __dirname,
  "..",
  "..",
  "templates",
  "scripts",
);

interface CustomTaskView {
  taskId: string;
  taskName: string;
  functionName: string;
  facetName: string;
  signature: string;
  selector: `0x${string}`;
}

export interface DiamondCompileOptions extends CompileOptionsInput {
  previousSelectors?: SelectorEntry[];
}

export default class SolDiamondContractGenerator extends TemplateEngine {
  constructor(
    _iNet: InteractionNet,
    _caseVariables?: Map<string, CaseVariable>,
  ) {
    super(
      _iNet,
      path.join(templateDir, "ProcessLogicFacet.sol.mustache"),
      _caseVariables,
    );
  }

  async compile(options?: DiamondCompileOptions) {
    const fileSet = await this.compileFiles(options);
    return {
      target: fileSet.files
        .filter((file) => file.kind === "solidity")
        .map((file) => `// ${file.path}\n${file.contents}`)
        .join("\n\n"),
      encoding: fileSet.encoding,
    };
  }

  async compileFiles(
    options?: DiamondCompileOptions,
  ): Promise<GeneratedFileSet> {
    const { gen } = this.buildEncoding(options);
    const view = MustacheEncoding.fromEncoding(gen);
    const encoding = TriggerEncoding.fromEncoding(gen);
    const selectorEntries = this.buildSelectorEntries(view);
    this.assertNoDuplicateSelectors(selectorEntries);
    const selectorMetadata = this.buildSelectorMetadata(
      view.modelID,
      selectorEntries,
    );
    const selectorDiff = options?.previousSelectors
      ? diffSelectors(options.previousSelectors, selectorEntries)
      : emptySelectorDiff();

    const files: GeneratedFile[] = [
      generatedSol(
        "contracts/generated/IDiamondCut.sol",
        await this.renderTemplate("IDiamondCut.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/IERC165.sol",
        await this.renderTemplate("IERC165.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/IDiamondLoupe.sol",
        await this.renderTemplate("IDiamondLoupe.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/LibDiamond.sol",
        await this.renderTemplate("LibDiamond.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/Diamond.sol",
        await this.renderTemplate("Diamond.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/DiamondCutFacet.sol",
        await this.renderTemplate("DiamondCutFacet.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/DiamondLoupeFacet.sol",
        await this.renderTemplate("DiamondLoupeFacet.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/DiamondInit.sol",
        await this.renderTemplate("DiamondInit.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/ProcessStorage.sol",
        await this.renderTemplate("ProcessStorage.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/IProcessLogicFacet.sol",
        await this.renderTemplate("IProcessLogicFacet.sol.mustache", view),
      ),
      generatedSol(
        "contracts/generated/ProcessLogicFacet.sol",
        await this.renderTemplate("ProcessLogicFacet.sol.mustache", view),
      ),
      jsonFile(
        "contracts/generated/deployment/selectors.json",
        `${JSON.stringify(selectorMetadata, null, 2)}\n`,
      ),
      jsonFile(
        `contracts/generated/${view.modelID}.trigger-encoding.json`,
        `${JSON.stringify(TriggerEncoding.toJSON(encoding), null, 2)}\n`,
      ),
      typescriptFile(
        "contracts/generated/deployment/diamondCut.generated.ts",
        await this.renderScriptTemplate("deployDiamond.ts.mustache", {
          modelID: view.modelID,
          loupeSelectors: JSON.stringify(
            selectorMetadata.facets.DiamondLoupeFacet,
          ),
          processSelectors: JSON.stringify(
            selectorMetadata.facets.ProcessLogicFacet,
          ),
          customFacets: this.customFacetDeployments(selectorMetadata.facets),
          hasCustomFacets: view.hasCustomTasks(),
        }),
      ),
      typescriptFile(
        "contracts/generated/deployment/upgradeDiamond.generated.ts",
        await this.renderScriptTemplate("upgradeDiamond.ts.mustache", {
          modelID: view.modelID,
          facetDeployments: this.facetDeploymentsForDiff(selectorDiff),
          addCuts: this.selectorCuts(selectorDiff.add, 0),
          replaceCuts: this.selectorCuts(selectorDiff.replace, 1),
          removeCuts: this.removeSelectorCuts(selectorDiff.remove),
        }),
      ),
      jsonFile(
        "contracts/generated/deployment/selector-diff.json",
        `${JSON.stringify(selectorDiff, null, 2)}\n`,
      ),
    ];

    if (view.hasCustomTasks()) {
      files.push(
        generatedSol(
          "contracts/generated/ICustomTasks.sol",
          await this.renderTemplate("ICustomTasks.sol.mustache", view),
        ),
      );

      for (const [facetName, tasks] of this.groupCustomTasks(
        view.customTasks,
      )) {
        files.push(
          customSol(
            `contracts/custom/${facetName}.sol`,
            await this.renderTemplate("CustomFacet.sol.mustache", {
              customFacetName: facetName,
              customInterfaceName: view.customInterfaceName,
              tasks,
            }),
          ),
        );
      }
    }

    return { files, encoding };
  }

  private async renderTemplate(
    templateName: string,
    view: object,
    partials: Record<string, string> = {},
  ): Promise<string> {
    const template = fs.readFileSync(
      path.join(templateDir, templateName),
      "utf8",
    );
    return Mustache.render(template, view, partials);
  }

  private async renderScriptTemplate(
    templateName: string,
    view: object,
  ): Promise<string> {
    const template = fs.readFileSync(
      path.join(scriptTemplateDir, templateName),
      "utf8",
    );
    return Mustache.render(template, view);
  }

  private buildSelectorEntries(view: MustacheEncoding): SelectorEntry[] {
    const entries: SelectorEntry[] = [
      this.selectorEntry(
        "DiamondCutFacet",
        "diamondCut",
        "diamondCut((address,uint8,bytes4[])[],address,bytes)",
      ),
      this.selectorEntry("DiamondLoupeFacet", "facets", "facets()"),
      this.selectorEntry(
        "DiamondLoupeFacet",
        "facetFunctionSelectors",
        "facetFunctionSelectors(address)",
      ),
      this.selectorEntry(
        "DiamondLoupeFacet",
        "facetAddresses",
        "facetAddresses()",
      ),
      this.selectorEntry(
        "DiamondLoupeFacet",
        "facetAddress",
        "facetAddress(bytes4)",
      ),
      this.selectorEntry(
        "DiamondLoupeFacet",
        "supportsInterface",
        "supportsInterface(bytes4)",
      ),
      this.selectorEntry("ProcessLogicFacet", "enact", "enact(uint256)"),
      this.selectorEntry(
        "ProcessLogicFacet",
        "getTokenState",
        "getTokenState()",
      ),
    ];

    for (const variable of view.caseVariables) {
      entries.push(
        this.selectorEntry(
          "ProcessLogicFacet",
          variable.name,
          toSignatureString({
            name: variable.name,
            inputs: [],
            outputs: [{ type: variable.type }],
          }),
        ),
      );
      if (variable.setters) {
        entries.push(
          this.selectorEntry(
            "ProcessLogicFacet",
            variable.functionName,
            toSignatureString({
              name: variable.functionName,
              inputs: [{ name: variable.name, type: variable.type }],
              outputs: [],
            }),
          ),
        );
      }
    }

    for (const task of view.customTasks as CustomTaskView[]) {
      entries.push({
        facet: task.facetName,
        name: task.functionName,
        signature: task.signature,
        selector: task.selector,
      });
    }

    return entries;
  }

  private selectorEntry(
    facet: string,
    name: string,
    signature: string,
  ): SelectorEntry {
    return {
      facet,
      name,
      signature,
      selector: selectorForSignature(signature),
    };
  }

  private buildSelectorMetadata(
    modelID: string,
    selectorEntries: SelectorEntry[],
  ) {
    const facets: Record<string, `0x${string}`[]> = {};
    for (const entry of selectorEntries) {
      facets[entry.facet] ??= [];
      facets[entry.facet].push(entry.selector);
    }
    for (const selectors of Object.values(facets)) {
      selectors.sort();
    }
    return {
      modelID,
      facets,
      functions: selectorEntries.sort((a, b) =>
        a.signature.localeCompare(b.signature),
      ),
    };
  }

  private groupCustomTasks(
    tasks: CustomTaskView[],
  ): Map<string, CustomTaskView[]> {
    const grouped = new Map<string, CustomTaskView[]>();
    for (const task of tasks) {
      const group = grouped.get(task.facetName) ?? [];
      group.push(task);
      grouped.set(task.facetName, group);
    }
    return grouped;
  }

  private assertNoDuplicateSelectors(entries: SelectorEntry[]) {
    const seen = new Map<string, SelectorEntry>();
    for (const entry of entries) {
      const previous = seen.get(entry.selector);
      if (previous) {
        throw new Error(
          `Duplicate selector ${entry.selector} for ${previous.signature} and ${entry.signature}`,
        );
      }
      seen.set(entry.selector, entry);
    }
  }

  private customFacetDeployments(facets: Record<string, `0x${string}`[]>) {
    return Object.entries(facets)
      .filter(
        ([facetName]) =>
          facetName !== "DiamondCutFacet" &&
          facetName !== "DiamondLoupeFacet" &&
          facetName !== "ProcessLogicFacet",
      )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([facetName, selectors]) => ({
        facetName,
        varName: this.facetVariableName(facetName),
        selectors: JSON.stringify(selectors),
      }));
  }

  private facetDeploymentsForDiff(diff: SelectorDiff) {
    const facetNames = new Set<string>();
    for (const entry of [...diff.add, ...diff.replace]) {
      facetNames.add(entry.facet);
    }
    return [...facetNames]
      .sort((a, b) => a.localeCompare(b))
      .map((facetName) => ({
        facetName,
        varName: this.facetVariableName(facetName),
      }));
  }

  private selectorCuts(entries: SelectorEntry[], action: 0 | 1) {
    const grouped = this.groupSelectorsByFacet(entries);
    return [...grouped.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([facetName, selectors]) => ({
        facetName,
        varName: this.facetVariableName(facetName),
        action,
        selectors: JSON.stringify(selectors.sort()),
      }));
  }

  private removeSelectorCuts(entries: SelectorEntry[]) {
    const grouped = this.groupSelectorsByFacet(entries);
    return [...grouped.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([facetName, selectors]) => ({
        facetName,
        action: 2,
        selectors: JSON.stringify(selectors.sort()),
      }));
  }

  private groupSelectorsByFacet(entries: SelectorEntry[]) {
    const grouped = new Map<string, `0x${string}`[]>();
    for (const entry of entries) {
      const selectors = grouped.get(entry.facet) ?? [];
      selectors.push(entry.selector);
      grouped.set(entry.facet, selectors);
    }
    return grouped;
  }

  private facetVariableName(facetName: string) {
    const withoutFacetSuffix = facetName.replace(/Facet$/, "");
    return `${withoutFacetSuffix.charAt(0).toLowerCase()}${withoutFacetSuffix.slice(1)}Facet`;
  }
}

function emptySelectorDiff(): SelectorDiff {
  return {
    add: [],
    replace: [],
    remove: [],
    unchanged: [],
  };
}
