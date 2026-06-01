import Mustache from "mustache";
import { InteractionNet } from "../Parser/InteractionNet.js";
import util from "util";
import * as fs from "fs";
import { CaseVariable } from "./Encoding/Encoding.js";
import { INetEncoder } from "./Encoder.js";
import { MustacheEncoding } from "./Encoding/MustacheEncoding.js";
import { TriggerEncoding } from "./Encoding/TriggerEncoding.js";
import {
  GeneratedFileSet,
  generatedSol,
} from "./GeneratedFile.js";

const readFile = util.promisify(fs.readFile);

export interface CompileOptions {
  unfoldSubNets: boolean; // If true, sub choreographies are "folded" into the main choreography, i.e.,
  // they are treated as visual option only with no consequence for the generated contract
  loopProtection: boolean; // adds a NOOP operation (ID=0), which is necessary to process looping behaviour, should be set to true.
  events: boolean; // emit Events on task execution
  debug: boolean; // add Hardhat's console.log debug info
}

export interface CompileOptionsInput {
  unfoldSubNets?: boolean;
  loopProtection?: boolean;
  events?: boolean;
  debug?: boolean;
}

export interface ITemplateEngine {
  addCaseVariable(variable: CaseVariable): void;
  deleteCaseVariable(variableName: string): boolean;
  getCaseVariable(variableName: string): CaseVariable | undefined;
  compile(
    options?: CompileOptionsInput,
  ): Promise<{ target: string; encoding: TriggerEncoding }>;
  compileFiles(options?: CompileOptionsInput): Promise<GeneratedFileSet>;
  setTemplatePath(path: string): void;
  getTemplate(): Promise<string>;
}

export abstract class TemplateEngine implements ITemplateEngine {
  protected addressList = new Map<string, string>();

  constructor(
    public iNet: InteractionNet,
    private templatePath: string,
    protected caseVariables = new Map<string, CaseVariable>(),
    protected templatePartials = new Array<{ partial: string; path: string }>(),
    private isInstanced: boolean = false,
  ) {}

  async compile(_options?: CompileOptionsInput) {
    const { iNet, gen } = this.buildEncoding(_options);
    const template: string = await this.getTemplate();
    const partials = this.templatePartials.reduce(
      (acc: Record<string, string>, partial) => {
        acc[partial.partial] = fs.readFileSync(partial.path).toString();
        return acc;
      },
      {},
    );

    return {
      target: Mustache.render(
        template,
        MustacheEncoding.fromEncoding(gen),
        partials,
      ),
      encoding: TriggerEncoding.fromEncoding(gen),
    };
  }

  async compileFiles(options?: CompileOptionsInput): Promise<GeneratedFileSet> {
    const compiled = await this.compile(options);
    return {
      files: [
        generatedSol(`${this.iNet.id || "Process"}.sol`, compiled.target),
      ],
      encoding: compiled.encoding,
    };
  }

  protected resolveCompileOptions(_options?: CompileOptionsInput): CompileOptions {
    return {
      unfoldSubNets: _options?.unfoldSubNets ?? false,
      loopProtection: _options?.loopProtection ?? true,
      events: _options?.events ?? false,
      debug: _options?.debug ?? false,
    };
  }

  protected buildEncoding(_options?: CompileOptionsInput): {
    iNet: InteractionNet;
    gen: ReturnType<INetEncoder["generate"]>;
  } {
    const options = this.resolveCompileOptions(_options);
    if (this.iNet.initial == null || this.iNet.end == null) {
      throw new Error("Invalid InteractionNet");
    }
    const iNet: InteractionNet = { ...this.iNet };
    const encoder = new INetEncoder();
    const gen = encoder.generate(iNet, options, this.isInstanced);
    gen.caseVariables = this.caseVariables;
    for (const message of iNet.namedMessages.values()) {
      for (const [name, variable] of gen.caseVariables) {
        if (name == message.label) {
          variable.linkedMessage = message;
          message.caseVariable = variable;
        }
      }
    }

    if (gen.callList.size != this.addressList.size) {
      throw new Error(
        "Some call contracts have not been assigned addresses, use addCallAddress(callID: string, address: string).",
      );
    }

    for (const [callID, address] of this.addressList.entries()) {
      const call = gen.callList.get(callID);
      if (call != undefined) {
        call.address = address;
      }
    }

    return { iNet, gen };
  }

  addCaseVariable(variable: CaseVariable) {
    this.caseVariables.set(variable.name, variable);
  }
  deleteCaseVariable(variableName: string) {
    return this.caseVariables.delete(variableName);
  }
  getCaseVariable(variableName: string) {
    return this.caseVariables.get(variableName);
  }
  addCallAddress(callID: string, address: string) {
    if (!this.iNet.callList.has(callID))
      throw new Error(
        `Call Choreography with ID ${callID} does not exist in the InteractionNet`,
      );
    this.addressList.set(callID, address);
  }
  deleteCallAddress(callID: string) {
    this.addressList.delete(callID);
  }
  getCallAddress(callID: string) {
    this.addressList.get(callID);
  }
  setTemplatePath(path: string): void {
    this.templatePath = path;
  }
  async getTemplate(): Promise<string> {
    return (await readFile(this.templatePath)).toString();
  }
}
