import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { XMLBuilder, XMLParser } from "fast-xml-parser";

interface Options {
  bpmnPath: string;
  outDir: string;
  modifiedBpmnPath?: string;
  taskId?: string;
  facetName: string;
  functionName: string;
}

type OrderedXmlNode = Record<string, unknown>;

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDir, "..");

function parseArgs(args: string[]): Options {
  const options: Options = {
    bpmnPath: "tests/input/bpmn/diamond/no-custom-task.bpmn",
    outDir: "/tmp/chorpiler-forward",
    facetName: "ExampleFacet",
    functionName: "exampleCustomTask",
  };

  for (let index = 0; index < args.length; index++) {
    const argument = args[index];
    if (argument === "--bpmn")
      options.bpmnPath = requiredValue(args, ++index, argument);
    else if (argument === "--out")
      options.outDir = requiredValue(args, ++index, argument);
    else if (argument === "--modified-bpmn") {
      options.modifiedBpmnPath = requiredValue(args, ++index, argument);
    } else if (argument === "--task") {
      options.taskId = requiredValue(args, ++index, argument);
    } else if (argument === "--facet") {
      options.facetName = requiredValue(args, ++index, argument);
    } else if (argument === "--function") {
      options.functionName = requiredValue(args, ++index, argument);
    } else if (argument === "--help" || argument === "-h") {
      printUsage();
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  return options;
}

function requiredValue(
  args: string[],
  index: number,
  argument: string,
): string {
  const value = args[index];
  if (!value || value.startsWith("--")) {
    throw new Error(`${argument} requires a value`);
  }
  return value;
}

function localName(name: string): string {
  return name.includes(":") ? name.slice(name.indexOf(":") + 1) : name;
}

function findElement(
  nodes: OrderedXmlNode[],
  elementName: string,
  id?: string,
): OrderedXmlNode | undefined {
  for (const node of nodes) {
    for (const [name, value] of Object.entries(node)) {
      if (localName(name) === elementName) {
        const attributes = node[":@"] as Record<string, string> | undefined;
        if (!id || attributes?.["@_id"] === id) return node;
      }
      if (Array.isArray(value)) {
        const found = findElement(value as OrderedXmlNode[], elementName, id);
        if (found) return found;
      }
    }
  }
  return undefined;
}

function elementChildren(
  node: OrderedXmlNode,
  elementName: string,
): OrderedXmlNode[] {
  const entry = Object.entries(node).find(
    ([name]) => localName(name) === elementName,
  );
  if (!entry || !Array.isArray(entry[1])) {
    throw new Error(`Malformed ${elementName} element`);
  }
  return entry[1] as OrderedXmlNode[];
}

function ensureCamundaNamespace(document: OrderedXmlNode[]): void {
  const definitions = findElement(document, "definitions");
  if (!definitions) throw new Error("BPMN definitions element not found");

  const attributes = (definitions[":@"] ?? {}) as Record<string, string>;
  attributes["@_xmlns:camunda"] ??= "http://camunda.org/schema/1.0/bpmn";
  definitions[":@"] = attributes;
}

function applyCustomBinding(
  document: OrderedXmlNode[],
  options: Pick<Options, "taskId" | "facetName" | "functionName">,
): string {
  const task = findElement(document, "choreographyTask", options.taskId);
  if (!task) {
    throw new Error(
      options.taskId
        ? `Choreography task '${options.taskId}' not found`
        : "No choreography task found",
    );
  }

  const taskAttributes = task[":@"] as Record<string, string> | undefined;
  const selectedTaskId = taskAttributes?.["@_id"];
  if (!selectedTaskId) throw new Error("Selected choreography task has no id");

  const taskChildren = elementChildren(task, "choreographyTask");
  let extension = taskChildren.find((node) =>
    Object.keys(node).some((name) => localName(name) === "extensionElements"),
  );
  if (!extension) {
    extension = { "bpmn:extensionElements": [] };
    taskChildren.unshift(extension);
  }

  const extensionChildren = elementChildren(extension, "extensionElements");
  let properties = extensionChildren.find((node) =>
    Object.keys(node).some((name) => localName(name) === "properties"),
  );
  if (!properties) {
    properties = { "camunda:properties": [] };
    extensionChildren.unshift(properties);
  }

  const propertyChildren = elementChildren(properties, "properties");
  const values = new Map([
    ["customFacet", "true"],
    ["customFacetName", options.facetName],
    ["customFunction", options.functionName],
  ]);

  for (const [name, value] of values) {
    const existing = propertyChildren.find((node) => {
      const propertyKey = Object.keys(node).find(
        (key) => localName(key) === "property",
      );
      const attributes = node[":@"] as Record<string, string> | undefined;
      return propertyKey && attributes?.["@_name"] === name;
    });

    if (existing) {
      const attributes = existing[":@"] as Record<string, string>;
      attributes["@_value"] = value;
    } else {
      propertyChildren.push({
        "camunda:property": [],
        ":@": { "@_name": name, "@_value": value },
      });
    }
  }

  return selectedTaskId;
}

function printUsage(): void {
  console.log(`Usage:
  npm run demo:forward-trip -- [options]

Options:
  --bpmn PATH           Source BPMN file
  --out PATH            Generated contract project root
  --modified-bpmn PATH  Destination for the edited BPMN copy
  --task ID             Choreography task to customize (default: first task)
  --facet NAME          Custom facet name (default: ExampleFacet)
  --function NAME       Custom function name (default: exampleCustomTask)

The source BPMN is never overwritten.`);
}

function main(): void {
  const options = parseArgs(process.argv.slice(2));
  const bpmnPath = path.resolve(options.bpmnPath);
  const outDir = path.resolve(options.outDir);
  const modifiedBpmnPath = path.resolve(
    options.modifiedBpmnPath ?? path.join(outDir, "example-customized.bpmn"),
  );

  if (bpmnPath === modifiedBpmnPath) {
    throw new Error(
      "The modified BPMN path must differ from the source BPMN path",
    );
  }

  const parser = new XMLParser({
    ignoreAttributes: false,
    preserveOrder: true,
    commentPropName: "#comment",
  });
  const builder = new XMLBuilder({
    ignoreAttributes: false,
    preserveOrder: true,
    commentPropName: "#comment",
    format: true,
  });

  const document = parser.parse(
    fs.readFileSync(bpmnPath, "utf8"),
  ) as OrderedXmlNode[];
  ensureCamundaNamespace(document);
  const taskId = applyCustomBinding(document, options);

  fs.mkdirSync(path.dirname(modifiedBpmnPath), { recursive: true });
  fs.writeFileSync(modifiedBpmnPath, `${builder.build(document)}\n`, "utf8");

  console.log(`Wrote customized BPMN: ${modifiedBpmnPath}`);
  console.log(
    `Bound task ${taskId} to ${options.facetName}.${options.functionName}`,
  );

  const result = spawnSync(
    process.execPath,
    [
      "--import",
      "tsx/esm",
      path.join(projectRoot, "src/cli.ts"),
      "generate",
      "--bpmn",
      modifiedBpmnPath,
      "--out",
      outDir,
      "--events",
    ],
    { cwd: projectRoot, stdio: "inherit" },
  );

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `Contract generation failed with exit code ${result.status}`,
    );
  }

  console.log(
    `Custom facet: ${path.join(outDir, "contracts/custom", `${options.facetName}.sol`)}`,
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
