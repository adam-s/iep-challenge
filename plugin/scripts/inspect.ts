/**
 * Inspection demo for @plugin/core.
 *
 * Run via:    pnpm exec tsx scripts/inspect.ts
 *
 * Exercises every primitive the Phase 1 SDK exposes. Prints inspectable
 * state at each step so a human can see what the API actually does.
 *
 * This file is NOT part of the playbook iteration plan — it's an
 * inspection aid. The committed test suite covers the same contracts
 * with assertions; this demo just makes the shapes visible.
 */
import {
  ApiRegistry,
  ExtensionPointRegistry,
  applyOp,
  c,
  createApiRef,
  createExtensionPoint,
  definePlugin,
  type Infer,
  type Op,
  type Plugin,
} from "@plugin/core";

const HR = "─".repeat(72);
function section(title: string): void {
  console.log("\n" + HR);
  console.log("  " + title);
  console.log(HR);
}

function dump(label: string, value: unknown): void {
  console.log(`\n${label}:`);
  console.log(
    typeof value === "string" ? value : JSON.stringify(value, null, 2),
  );
}

// ────────────────────────────────────────────────────────────────────────
// 1. definePlugin — the manifest contract
// ────────────────────────────────────────────────────────────────────────
section("1. definePlugin — the manifest contract");

const gatesPlugin: Plugin = definePlugin({
  id: "gates",
  version: "1.0.0",
  contributes: {
    permissions: ["gates:edit", "gates:view"],
    auditEmitters: ["gate.severity_changed"],
  },
  activate(ctx) {
    ctx.pluginMetadata.getId(); // would log via real host's logger
  },
});

dump("plugin value", gatesPlugin);
console.log("\n.id:                    ", gatesPlugin.id);
console.log(".version:               ", gatesPlugin.version);
console.log(".__plugin (brand):      ", gatesPlugin.__plugin);
console.log("Object.isFrozen(plugin):", Object.isFrozen(gatesPlugin));

// ────────────────────────────────────────────────────────────────────────
// 2. createApiRef + ApiRegistry — cross-plugin DI (services flow IN)
// ────────────────────────────────────────────────────────────────────────
section("2. createApiRef + ApiRegistry — cross-plugin DI");

interface GatesApi {
  eval(oblId: string): "block" | "warn" | "off";
}

const gatesApiRef = createApiRef<GatesApi>({ id: "plugin.gates" });
dump("gatesApiRef", gatesApiRef);

const api = new ApiRegistry();
api.register(gatesApiRef, {
  eval: (oblId) => (oblId === "OBL-007" ? "warn" : "block"),
});

console.log("\napi.get(gatesApiRef).eval('OBL-007') =>", api.get(gatesApiRef).eval("OBL-007"));
console.log("api.get(gatesApiRef).eval('OBL-099') =>", api.get(gatesApiRef).eval("OBL-099"));
console.log("api.ids():                            ", api.ids());

// Try missing ref — should throw
const missingRef = createApiRef<GatesApi>({ id: "plugin.missing" });
try {
  api.get(missingRef);
} catch (e) {
  console.log("\napi.get(missingRef) throws (expected):");
  console.log("  " + (e as Error).message);
}

// ────────────────────────────────────────────────────────────────────────
// 3. createExtensionPoint + ExtensionPointRegistry (contributions flow OUT)
// ────────────────────────────────────────────────────────────────────────
section("3. createExtensionPoint + ExtensionPointRegistry");

interface DocumentProvider {
  kind: string;
  generate(): string;
}
const documentProviderPoint = createExtensionPoint<DocumentProvider>({
  id: "meetings.documentProvider",
});

const ext = new ExtensionPointRegistry();
ext.declarePoint(documentProviderPoint);

// Multiple plugins contribute:
ext.contribute(documentProviderPoint, {
  kind: "prior-written-notice",
  generate: () => "PWN content...",
});
ext.contribute(documentProviderPoint, {
  kind: "meeting-summary",
  generate: () => "Summary content...",
});

const providers = ext.consume(documentProviderPoint);
console.log("\next.consume(documentProviderPoint):");
for (const p of providers) {
  console.log(`  - kind="${p.kind}"  →  generate() = "${p.generate()}"`);
}
console.log("\next.size(documentProviderPoint):", ext.size(documentProviderPoint));

// ────────────────────────────────────────────────────────────────────────
// 4. Schema combinator DSL — one declaration produces type + validator
//    + form descriptor + merger metadata
// ────────────────────────────────────────────────────────────────────────
section("4. Schema combinator DSL (c.*)");

const Gate = c.object({
  obl_id: c.string().identity().label("OBL ID"),
  severity: c.enum(["block", "warn", "off"]).default("block").floor().label("Severity"),
  citation: c.string().optional().widget("textarea"),
});

const Gates = c.list(Gate).merge("keyed").orderable().label("Gates");

// Infer<> derives the TS type
type GateType = Infer<typeof Gate>;
const exampleGate: GateType = {
  obl_id: "OBL-007",
  severity: "warn",
  citation: "34 CFR §300.503",
};
dump("typed value (TS-checked at compile time)", exampleGate);

// validate() — accepts a runtime input, returns a typed value or throws
const validated = Gates.validate([
  { obl_id: "OBL-007", severity: "warn", citation: "34 CFR §300.503" },
  { obl_id: "OBL-008", severity: "block" },
]);
dump("Gates.validate([...]) result", validated);

// describe() — produces pure-data FormDescriptor for the admin UI
dump("Gates.describe() (FormDescriptor for @plugin/ui)", Gates.describe());

// Validation error includes the path
try {
  Gates.validate([{ obl_id: "OBL-007", severity: "loud" }]);
} catch (e) {
  console.log("\nValidation rejects invalid input with path info:");
  console.log("  " + (e as Error).message);
}

// ────────────────────────────────────────────────────────────────────────
// 5. Ops + applyOp (set/unset; list.* land in Phase 2)
// ────────────────────────────────────────────────────────────────────────
section("5. Ops + applyOp (immutable)");

const initial = { gates: [{ obl_id: "OBL-001", severity: "warn" }] };
dump("initial", initial);

const op1: Op = {
  op: "set",
  path: ["gates", 0, "severity"],
  value: "block",
};
console.log("\nop:", op1);
const after1 = applyOp(initial, op1);
dump("after applyOp(initial, op)", after1);
dump("initial (unchanged — immutable)", initial);

const op2: Op = { op: "unset", path: ["gates", 0, "citation"] };
console.log("\nop:", op2);
const after2 = applyOp(after1, op2);
dump("after second applyOp", after2);

// list.* throws — Phase 2 implements
try {
  applyOp(after1, { op: "list.add", path: ["gates"], item: { id: "OBL-002" } });
} catch (e) {
  console.log("\nlist.add throws (Phase 2 stub):");
  console.log("  " + (e as Error).message);
}

// ────────────────────────────────────────────────────────────────────────
// 6. Workspace overview
// ────────────────────────────────────────────────────────────────────────
section("6. Workspace overview");

console.log(`
@plugin/core exports:
  - definePlugin(manifest)                  → Plugin (frozen, branded)
  - createApiRef<T>({ id })                 → ApiRef<T>
  - ApiRegistry  (.register/.get/.getOptional/.has/.ids)
  - createExtensionPoint<T>({ id })         → ExtensionPoint<T>
  - ExtensionPointRegistry  (.declarePoint/.contribute/.consume/.size)
  - c  (.string/.number/.boolean/.enum/.object/.list + annotations)
  - applyOp(value, op), OpError
  - 17 exported types (Plugin, PluginContext, SchemaNode, Op, etc.)

What's NOT yet built (per the playbook):
  - @plugin/runtime — createHost, resolver, mutator, filesystem source     (Phase 2)
  - @plugin/ui — FormRenderer, widgets, ProvenanceChip                     (Phase 4)
  - apps/host — the Next.js host application                               (Phase 5)
  - First & second example plugins                                         (Phases 3 & 6)
  - Drizzle tables, server actions, state machines, realtime, audit       (Phase 7)
  - Migration of one real apps/ feature                                    (Phase 8)
`);
