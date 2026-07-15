# Chorpiler
> 2.0 Pre-Release WIP Version

[![Node.js CI](https://github.com/fstiehle/chorpiler/actions/workflows/node.js.yml/badge.svg)](https://github.com/fstiehle/chorpiler/actions/workflows/node.js.yml)
- A compiler to transform BPMN 2.0 models to efficient smart contract components, based on petri-net reductions.
- Current targets supported: Solidity Smart Contracts, [Algorand TEAL Contracts](https://github.com/fstiehle/chorpiler-algorandvm)(v1)

## Overview

Chorpiler is a tool to transform a BPMN choreography model into a Solidity smart contract that encodes the process. The contract will enforce the order of task execution, the authorisation (correct participant exeucting the task) based on bound blockchain-addresses, and data-based (XOR) decisions.
Chorpiler has additional tools that help with testing and interacting with such contracts. Chorpiler supports the following choreography elements.

| Element            | Supported  |
|--------------------|------------|
| Choreography tasks | ✔          |
| Events             | Start, End |
| Gateways           | XOR, EVENT, AND |
| Sub-Choreographies           | ✔ |
| Call-Choreographies           | ✔ |
| Case Variables  | ✔          |
| Looping behaviour  | ✔          |
| Uncontrolled flow merge  | ✔          |

## Usage

Install and use through [npm](https://www.npmjs.com/package/chorpiler).

```
npm install chorpiler
```

See below example.

Complete example usage to parse and generate.
```js
import * as fs from 'fs';
import chorpiler, { TriggerEncoding } from 'chorpiler';

const parser = new chorpiler.Parser();

const bpmnXML = fs.readFileSync(path.join(BPMN_PATH, 'xor.bpmn'));
// parse BPMN file into petri net
const iNet = await parser.fromXML(bpmnXML);

const contractGenerator = new chorpiler
.generators.sol.DefaultContractGenerator(iNet[0]);

// compile to smart contract
return contractGenerator.compile().then((gen) => {
  fs.writeFileSync(
    "Process.sol",
    gen.target,
    { flag: 'w+' }
  );
  console.log("Process.sol generated.");
  // log encoding of participants and tasks,
  // can also be written to a .json file
  console.log(TriggerEncoding.toJSON(gen.encoding));
})
.catch(err => console.error(err));
```

For usage see also the tests defined in `tests/compiler`. For usage of the resulting smart contracts also see `tests/output`.

### Diamond Forward-Trip Example

This example demonstrates the complete pipeline:

```text
initial BPMN
  -> initial Diamond contracts
  -> automatically customized BPMN copy
  -> regenerated contracts
  -> local Hardhat deployment and process execution
```

Run every command from the local repository directory you cloned:

```bash
cd path/to/chorpiler
```

Use Node.js 20 or newer for this workflow, because the local Hardhat
deployment dependencies require a modern Node runtime.

The example writes its results to `/tmp/chorpiler-forward`. On macOS, `/tmp` is
a system directory outside this repository and may also appear as
`/private/tmp`. After running at least one generation step, open the generated
output in Finder with:

```bash
open /tmp/chorpiler-forward
```

#### 1. Generate the Initial Contracts

Install dependencies and build Chorpiler:

```bash
npm install
npm run build
```

Generate contracts from the included BPMN model, which initially has no custom
task binding:

```bash
node --import tsx/esm src/cli.ts generate \
  --bpmn tests/input/bpmn/diamond/no-custom-task.bpmn \
  --out /tmp/chorpiler-forward \
  --events
```

The important output directories are:

```text
/tmp/chorpiler-forward/contracts/generated/  machine-generated contracts
/tmp/chorpiler-forward/contracts/custom/     developer-owned custom facets
```

Files under `contracts/generated` are replaced during regeneration. Existing
files under `contracts/custom` are preserved.

#### 2. Run the Automatic BPMN Customization

```bash
npm run demo:forward-trip
```

This command is a convenience demo for the evaluation workflow. It both edits a
copy of the BPMN file and immediately runs generation once so that the generated
custom facet scaffold can be inspected.

The script `scripts/example-forward-trip.ts`:

1. Copies `no-custom-task.bpmn` without changing the original file.
2. Adds a custom binding for `Task_Normal`.
3. Binds that task to `ExampleFacet.exampleCustomTask`.
4. Writes `/tmp/chorpiler-forward/example-customized.bpmn`.
5. Runs the generator and creates `contracts/custom/ExampleFacet.sol`.

The resulting relationship is:

```text
BPMN Task_Normal -> ExampleFacet.exampleCustomTask()
```

#### 3. Run the Forward Trip for the Customized BPMN

Regenerate into the same output directory using the customized BPMN as the
source of truth. This is the command to rerun after any later BPMN edit:

```bash
node --import tsx/esm src/cli.ts generate \
  --bpmn /tmp/chorpiler-forward/example-customized.bpmn \
  --out /tmp/chorpiler-forward \
  --events
```

This is the actual forward trip:

```text
customized BPMN -> regenerated Diamond Solidity contracts
```

It rebuilds `contracts/generated`, preserves `ExampleFacet.sol`, creates any
missing custom facet scaffolds, and calculates selector changes required by the
Diamond.

Inspect the result:

```bash
find /tmp/chorpiler-forward/contracts -maxdepth 3 -type f | sort
cat /tmp/chorpiler-forward/contracts/generated/deployment/selector-diff.json
```

#### Traceability Between BPMN and Solidity

Chorpiler uses unidirectional, ID-based traceability. The BPMN task ID is the
stable link carried from the model into the generated contracts and metadata:

```text
BPMN task ID -> encoded task ID -> custom function -> facet selector
```

The generated traceability files include:

- `*.trigger-encoding.json`: maps BPMN task and participant IDs to their numeric
  contract encodings.
- `deployment/selectors.json`: maps Solidity signatures and selectors to their
  facets.
- `deployment/selector-diff.json`: records selectors that were added, replaced,
  removed, or left unchanged after regeneration.

The BPMN remains the source of truth. Editing a custom Solidity facet does not
modify the BPMN.

#### Main Implementation and Test Locations

The forward-only round-trip engineering implementation is spread across these
main files:

- `src/cli.ts`: command-line entry point for `generate`.
- `scripts/example-forward-trip.ts`: demo script that edits a BPMN copy, adds
  custom-task metadata, and runs generation.
- `src/Parser/FastXMLParser.ts` and `src/Parser/Elements/CustomLogic.ts`: parse
  BPMN extension properties for custom tasks.
- `src/Generator/Encoder.ts` and
  `src/Generator/Encoding/MustacheEncoding.ts`: encode BPMN tasks,
  participants, token transitions, and custom bindings for generation.
- `src/Generator/target/Sol/DiamondGenerator.ts`: creates the Diamond contract
  file set, selector metadata, trigger encoding, deployment scripts, and custom
  facet scaffolds.
- `src/Generator/FileSetWriter.ts`: overwrites machine-generated files while
  preserving developer-owned custom facets.
- `src/Generator/SelectorDiff.ts`: classifies selector additions,
  replacements, removals, and unchanged mappings.
- `src/Generator/templates/diamond/`: Solidity templates for the Diamond proxy,
  facets, interfaces, and generated process logic.
- `src/Simulator/Simulator.ts`: compiles, deploys, and executes generated
  Diamond contracts on a local Hardhat network.

The automated RTE test suite is run with `npm run test/rte`. Its test files are
located in `tests/name-utils.test.ts`, `tests/selector-diff.test.ts`,
`tests/file-set-writer.test.ts`, `tests/encoding-custom-logic.test.ts`, and
`tests/diamond/`.

#### 4. Deploy the Generated Contracts on Local Hardhat

The simulator uses the exact customized BPMN and output directory from the
previous steps. It regenerates and compiles the contracts, deploys the Diamond
and all facets, initializes the process, verifies selector routing, and executes
the example process through the Diamond proxy:

```bash
node --import tsx/esm - <<'EOF'
import { Simulator } from "./src/Simulator/Simulator.ts";

const simulator = new Simulator({ logging: { enabled: false } });
const result = await simulator.simulateDiamondExecution({
  bpmnPath: "/tmp/chorpiler-forward/example-customized.bpmn",
  outputDir: "/tmp/chorpiler-forward",
});

console.log(JSON.stringify(result, null, 2));
EOF
```

A successful result contains:

- a `diamondAddress`;
- addresses for `ProcessLogicFacet` and `ExampleFacet`;
- `tracesReplayed: 1` and `eventsReplayed: 1`;
- `finalTokenState: 0`, indicating that the example process completed.

Deployment addresses are also written to:

```bash
cat /tmp/chorpiler-forward/contracts/generated/deployment/addresses.json
```

This is an in-process Hardhat blockchain. Its state disappears when the command
finishes, but the generated files, artifacts, results, and address record remain
under `/tmp/chorpiler-forward`. Rerun the deployment command to create a fresh
local deployment.

#### 5. Run the Forward-Generation Test Suite

```bash
npm run test/rte
```

This command tests the complete forward-engineering pipeline at several levels:

- **BPMN metadata parsing and encoding:** custom facet and function properties
  reach the encoded transition with the original BPMN task ID.
- **Naming and selectors:** generated Solidity names, signatures, and function
  selectors are deterministic and valid.
- **Diamond generation:** all required contracts, interfaces, custom facet
  scaffolds, deployment scripts, and selector metadata are emitted.
- **File ownership:** generated files are replaced, stale generated files are
  removed, and developer-owned custom facets are preserved.
- **Upgrade calculation:** selector additions, replacements, removals, and
  unchanged mappings are classified correctly.
- **Automatic edit script:** the BPMN copy receives the custom metadata and its
  `ExampleFacet` contract is generated.
- **CLI regeneration:** rerunning the forward trip preserves custom code and
  repoints changed selectors to the correct facet.
- **Hardhat runtime:** generated contracts compile, the Diamond and facets
  deploy, selectors route to the expected facets, and a BPMN trace executes
  through the Diamond proxy to completion.

The suite passes only when all reported tests finish with zero failures. It
validates the included supported examples; it is not a guarantee that every
arbitrary BPMN construct is supported.

### Case Variables & Data-Based Decisions

> TODO:
XOR Picture example plus corresponding XML code.

### Interacting with Contracts

> TODO: describe encodings and
isEnabled(), give VIM example

### Advanced: Tools to Help Testing Your Contracts
> TODO:
Simulator howto

### Beta: Sub-Choreographies & Call-Choreographies
> TODO:
Simulator howto

### Petri net generation

Our approach is based on the optimised translation technique presented in Garćıa-Bañuelos et al. [1]: a process model is converted into a Petri net, and
this net is reduced according to well-established equivalence rules. In the smart contract, the process state is then encoded as a bit array. Our approach is based on interaction Petri nets, which are a special kind of labelled Petri nets. Interaction Petri nets have been proposed as the formal basis for BPMN choreographies [2]. As labels, they store the initiator and respondent information, which are essential for the channel construction. After conversion, we apply the same reduction rules as in [1].

In contrast to [1], we must restrict enforcement to certain roles: only initiators are allowed to enforce tasks. Thus, in our approach, we can differentiate between manual and autonomous transitions. Manual transitions correspond to tasks that are initiated by a participant; these must be explicitly executed. Autonomous transitions are the remaining silent transitions. Converting a process model into a Petri net creates silent transitions. While most of them can be deleted through reduction, some can not be removed without creating infinite-loops [1]. These transitions must then be performed by the blockchain autonomously, given that the correct conditions are met. Consequently, these transitions are not bound to a role. The differentiation allows an efficient execution: if the conditions for a manual task are met, it is fired and terminated; further autonomous transitions may be fired, without requiring further manual transitions.

[1]: Garćıa-Bañuelos, L., Ponomarev, A., Dumas, M., Weber, I.: Optimized Execution
of Business Processes on Blockchain. In: BPM. Springer, Cham (2017) 130–146

[2]: Decker, G., Weske, M.: Local enforceability in interaction Petri nets. In: BPM.
Volume 4714 of LNCS., Springer, Cham (2007) 305–319
