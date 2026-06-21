// currentStateOf — flat state-name extraction from an xstate snapshot.
//
// Every machine in plugins/ stamps its current state value back into
// the workflow row's `state` column as a string. xstate's snapshot
// .value is a string for flat machines and a nested object for parallel
// /compound machines; we flatten via String() so the column always
// holds a SQL-queryable scalar.
//
// Callers: every plugin's advance() helper after sendAndPersist,
// every test that asserts on machine state.

export function currentStateOf(snapshot: { readonly value: unknown }): string {
  return typeof snapshot.value === "string"
    ? snapshot.value
    : String(snapshot.value);
}
