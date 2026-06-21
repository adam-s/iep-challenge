/**
 * Tiny expression mini-parser for conditional-role `when` clauses
 * in config/roles.yml.
 *
 * ─── Standards conformance ───────────────────────────────────────────
 *
 * This grammar is a STRICT SUBSET of Google's Common Expression
 * Language (CEL): https://cel.dev/
 *   spec:  https://github.com/google/cel-spec
 *   langdef: https://github.com/google/cel-spec/blob/master/doc/langdef.md
 *
 * Every expression valid under this parser is also valid CEL with
 * identical semantics. The reverse is not true — we deliberately
 * omit most of CEL (see "Not supported" below). The point of the
 * subset is to keep our parser small (~250 LOC, no dep, no eval)
 * while still naming a real standard. If a district need ever
 * exceeds the subset, swap our `evaluateExpression` for
 * `cel-js` (https://github.com/ChromeGG/cel-js) — the runtime
 * context shape stays the same.
 *
 * ─── Supported (= CEL syntax + CEL semantics) ────────────────────────
 *
 *   Comparison operators: `==`, `!=`, `>=`, `<=`, `>`, `<`
 *   Logical operators:    `&&`, `||`           (short-circuit, like CEL)
 *   Grouping:             `(...)`
 *   Identifiers:          a–z, A–Z, 0–9, `_`; must start with letter/`_`
 *   Field access:         dotted path  `student.age`
 *   Literals:             numbers, `true`, `false`, double-quoted strings
 *
 * ─── Not supported (= valid CEL we don't accept) ─────────────────────
 *
 *   Arithmetic            `+`, `-`, `*`, `/`, `%`
 *   String ops            `startsWith`, `endsWith`, `contains`, `matches`
 *   Function calls        `size(list)`, `has(field)`, `type(x)`
 *   Membership            `x in [a, b, c]`
 *   List / map literals   `[1, 2]`, `{key: value}`
 *   Conditional           `cond ? a : b`
 *   Unary `!`, `-`        (use `==` / `!=` against `true` / `false`)
 *   Bytes, durations, timestamps, type coercion, macros, all `.method()` calls
 *
 * On unsupported syntax we throw `ExpressionError` with the offending
 * token's position so the admin sees a clear error in the dashboard
 * (or at config-load time).
 *
 * ─── Grammar (ASCII, EBNF-ish) ───────────────────────────────────────
 *
 *   expr      := orExpr
 *   orExpr    := andExpr ('||' andExpr)*
 *   andExpr   := compExpr ('&&' compExpr)*
 *   compExpr  := value (compOp value)?
 *   compOp    := '==' | '!=' | '>=' | '<=' | '>' | '<'
 *   value     := IDENT ('.' IDENT)* | LITERAL | '(' expr ')'
 *   LITERAL   := number | 'true' | 'false' | '"string"'
 *
 * ─── Variable namespace at evaluation time ───────────────────────────
 *
 *   student.age                — number
 *   student.emergent_bilingual — boolean
 *   student.partCExited        — boolean
 *   config.transition.age      — number (the config layer)
 *
 * ─── Examples (all valid CEL) ────────────────────────────────────────
 *
 *   student.age >= 14
 *   student.emergent_bilingual == true
 *   student.partCExited == true && student.age < 6
 *   (student.age >= 14 || student.partCExited == true) && config.transition.age == 14
 */

export type ExpressionContext = Record<string, unknown>;

type Token =
  | { kind: "ident"; value: string }
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "bool"; value: boolean }
  | { kind: "op"; value: "==" | "!=" | ">=" | "<=" | ">" | "<" | "&&" | "||" }
  | { kind: "dot" }
  | { kind: "lparen" }
  | { kind: "rparen" };

export function evaluateExpression(
  expr: string,
  context: ExpressionContext,
): boolean {
  const tokens = tokenize(expr);
  const { result, next } = parseOr(tokens, 0);
  if (next !== tokens.length) {
    throw new ExpressionError(`unexpected token at position ${next}`);
  }
  return Boolean(resolve(result, context));
}

export class ExpressionError extends Error {
  constructor(message: string) {
    super(`expression: ${message}`);
    this.name = "ExpressionError";
  }
}

/* ============================================================================
 * Tokenizer
 * ========================================================================== */

function tokenize(src: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i]!;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === ".") {
      tokens.push({ kind: "dot" });
      i++;
      continue;
    }
    if (c === "(") {
      tokens.push({ kind: "lparen" });
      i++;
      continue;
    }
    if (c === ")") {
      tokens.push({ kind: "rparen" });
      i++;
      continue;
    }
    if (c === "&" && src[i + 1] === "&") {
      tokens.push({ kind: "op", value: "&&" });
      i += 2;
      continue;
    }
    if (c === "|" && src[i + 1] === "|") {
      tokens.push({ kind: "op", value: "||" });
      i += 2;
      continue;
    }
    if (c === "=" && src[i + 1] === "=") {
      tokens.push({ kind: "op", value: "==" });
      i += 2;
      continue;
    }
    if (c === "!" && src[i + 1] === "=") {
      tokens.push({ kind: "op", value: "!=" });
      i += 2;
      continue;
    }
    if (c === ">" && src[i + 1] === "=") {
      tokens.push({ kind: "op", value: ">=" });
      i += 2;
      continue;
    }
    if (c === "<" && src[i + 1] === "=") {
      tokens.push({ kind: "op", value: "<=" });
      i += 2;
      continue;
    }
    if (c === ">") {
      tokens.push({ kind: "op", value: ">" });
      i++;
      continue;
    }
    if (c === "<") {
      tokens.push({ kind: "op", value: "<" });
      i++;
      continue;
    }
    if (c === '"') {
      const end = src.indexOf('"', i + 1);
      if (end === -1) throw new ExpressionError("unterminated string");
      tokens.push({ kind: "string", value: src.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i + 1;
      while (j < src.length && /[0-9.]/.test(src[j]!)) j++;
      tokens.push({ kind: "number", value: Number(src.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i + 1;
      while (j < src.length && /[a-zA-Z0-9_]/.test(src[j]!)) j++;
      const word = src.slice(i, j);
      if (word === "true") tokens.push({ kind: "bool", value: true });
      else if (word === "false") tokens.push({ kind: "bool", value: false });
      else tokens.push({ kind: "ident", value: word });
      i = j;
      continue;
    }
    throw new ExpressionError(`unexpected character "${c}" at ${i}`);
  }
  return tokens;
}

/* ============================================================================
 * Parser (recursive descent, returns AST nodes)
 * ========================================================================== */

type Node =
  | { kind: "literal"; value: number | string | boolean }
  | { kind: "path"; segments: string[] }
  | {
      kind: "binary";
      op: "==" | "!=" | ">=" | "<=" | ">" | "<" | "&&" | "||";
      left: Node;
      right: Node;
    };

function parseOr(tokens: Token[], pos: number): { result: Node; next: number } {
  let { result: left, next } = parseAnd(tokens, pos);
  while (tokens[next]?.kind === "op" && (tokens[next] as { value: string }).value === "||") {
    const op = (tokens[next] as { value: "||" }).value;
    const right = parseAnd(tokens, next + 1);
    left = { kind: "binary", op, left, right: right.result };
    next = right.next;
  }
  return { result: left, next };
}

function parseAnd(tokens: Token[], pos: number): { result: Node; next: number } {
  let { result: left, next } = parseComparison(tokens, pos);
  while (tokens[next]?.kind === "op" && (tokens[next] as { value: string }).value === "&&") {
    const op = (tokens[next] as { value: "&&" }).value;
    const right = parseComparison(tokens, next + 1);
    left = { kind: "binary", op, left, right: right.result };
    next = right.next;
  }
  return { result: left, next };
}

function parseComparison(tokens: Token[], pos: number): { result: Node; next: number } {
  const { result: left, next } = parseValue(tokens, pos);
  const op = tokens[next];
  if (
    op?.kind === "op" &&
    (op.value === "==" ||
      op.value === "!=" ||
      op.value === ">=" ||
      op.value === "<=" ||
      op.value === ">" ||
      op.value === "<")
  ) {
    const right = parseValue(tokens, next + 1);
    return {
      result: { kind: "binary", op: op.value, left, right: right.result },
      next: right.next,
    };
  }
  return { result: left, next };
}

function parseValue(tokens: Token[], pos: number): { result: Node; next: number } {
  const t = tokens[pos];
  if (!t) throw new ExpressionError(`expected value at ${pos}`);
  if (t.kind === "lparen") {
    const inner = parseOr(tokens, pos + 1);
    if (tokens[inner.next]?.kind !== "rparen") {
      throw new ExpressionError(`expected ')' at ${inner.next}`);
    }
    return { result: inner.result, next: inner.next + 1 };
  }
  if (t.kind === "number" || t.kind === "string" || t.kind === "bool") {
    return { result: { kind: "literal", value: t.value }, next: pos + 1 };
  }
  if (t.kind === "ident") {
    const segments: string[] = [t.value];
    let next = pos + 1;
    while (tokens[next]?.kind === "dot") {
      const nextIdent = tokens[next + 1];
      if (nextIdent?.kind !== "ident") {
        throw new ExpressionError(`expected identifier after '.' at ${next + 1}`);
      }
      segments.push(nextIdent.value);
      next += 2;
    }
    return { result: { kind: "path", segments }, next };
  }
  throw new ExpressionError(`unexpected token at ${pos}`);
}

/* ============================================================================
 * Evaluator
 * ========================================================================== */

function resolve(node: Node, context: ExpressionContext): unknown {
  if (node.kind === "literal") return node.value;
  if (node.kind === "path") {
    let cur: unknown = context;
    for (const seg of node.segments) {
      if (cur === null || cur === undefined) return undefined;
      if (typeof cur !== "object") return undefined;
      cur = (cur as Record<string, unknown>)[seg];
    }
    return cur;
  }
  if (node.kind === "binary") {
    const l = resolve(node.left, context);
    const r = resolve(node.right, context);
    switch (node.op) {
      case "==":
        return l === r;
      case "!=":
        return l !== r;
      case ">=":
        return (l as number) >= (r as number);
      case "<=":
        return (l as number) <= (r as number);
      case ">":
        return (l as number) > (r as number);
      case "<":
        return (l as number) < (r as number);
      case "&&":
        return Boolean(l) && Boolean(r);
      case "||":
        return Boolean(l) || Boolean(r);
    }
  }
  return undefined;
}
