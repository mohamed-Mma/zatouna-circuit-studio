// ==========================================
// Code Simulation — محاكاة الأكواد
// A small, sandboxed interpreter for the Arduino C++ subset that
// sketches use: variables, if/else, for, while, functions and the
// core GPIO/Serial API. No eval, no DOM, no globals: every run gets
// a step budget, so a runaway loop stops instead of freezing the page.
// ==========================================

export type RuntimeValue = number | string | boolean;

export interface BoardIO {
  pinMode: (pin: number, mode: "INPUT" | "OUTPUT" | "INPUT_PULLUP") => void;
  digitalWrite: (pin: number, value: 0 | 1) => void;
  digitalRead: (pin: number) => number;
  analogRead: (pin: number) => number;
  analogWrite: (pin: number, value: number) => void;
  delay: (ms: number) => void;
  millis: () => number;
  micros: () => number;
  pulseIn?: (pin: number, value: number, timeoutUs?: number) => number;
  tone?: (pin: number, hz: number) => void;
}

export interface RuntimeOptions {
  maxSteps?: number;
  /** how many times loop() runs before the run stops */
  loopIterations?: number;
  /** virtual time limit in milliseconds */
  maxTimeMs?: number;
  /** checked between steps so the user can stop a run */
  shouldStop?: () => boolean;
}

export interface RuntimeResult {
  ok: boolean;
  error?: { message: string; line: number };
  serial: string;
  steps: number;
  timeMs: number;
  loopRuns: number;
  /** how many times an interrupt handler ran */
  interruptFires?: number;
  variables: Record<string, RuntimeValue>;
}

// ---------- tokens ----------

type TokenType = "num" | "str" | "ident" | "op" | "punct" | "eof";
interface Token {
  type: TokenType;
  value: string;
  line: number;
}

const PUNCT = "(){}[];,.";
const OPERATORS = [
  "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=",
  "+", "-", "*", "/", "%", "<", ">", "=", "!", "&", "|",
];

export class RuntimeError extends Error {
  line: number;
  constructor(message: string, line: number) {
    super(message);
    this.line = line;
  }
}

export function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let line = 1;
  const text = source.replace(/\r\n/g, "\n");

  while (i < text.length) {
    const ch = text[i];
    if (ch === "\n") {
      line++;
      i++;
      continue;
    }
    if (ch === " " || ch === "\t") {
      i++;
      continue;
    }
    // comments
    if (ch === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      i += 2;
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) {
        if (text[i] === "\n") line++;
        i++;
      }
      i += 2;
      continue;
    }
    // preprocessor lines are stripped, they do not affect the simulation
    if (ch === "#") {
      while (i < text.length && text[i] !== "\n") i++;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(text[i + 1] ?? ""))) {
      let num = "";
      while (i < text.length && /[0-9.]/.test(text[i])) num += text[i++];
      tokens.push({ type: "num", value: num, line });
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      i++;
      let str = "";
      while (i < text.length && text[i] !== quote) {
        if (text[i] === "\\") {
          i++;
          const esc = text[i];
          str += esc === "n" ? "\n" : esc === "t" ? "\t" : esc;
          i++;
          continue;
        }
        str += text[i++];
      }
      i++;
      tokens.push({ type: "str", value: str, line });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let ident = "";
      while (i < text.length && /[A-Za-z0-9_]/.test(text[i])) ident += text[i++];
      tokens.push({ type: "ident", value: ident, line });
      continue;
    }
    const op = OPERATORS.find((candidate) => text.startsWith(candidate, i));
    if (op) {
      tokens.push({ type: "op", value: op, line });
      i += op.length;
      continue;
    }
    if (PUNCT.includes(ch)) {
      tokens.push({ type: "punct", value: ch, line });
      i++;
      continue;
    }
    throw new RuntimeError(`unexpected character "${ch}"`, line);
  }
  tokens.push({ type: "eof", value: "", line });
  return tokens;
}

// ---------- AST ----------

type Expr =
  | { kind: "num"; value: number }
  | { kind: "str"; value: string }
  | { kind: "bool"; value: boolean }
  | { kind: "ident"; name: string; line: number }
  | { kind: "member"; object: string; property: string; line: number }
  | { kind: "call"; callee: Expr; args: Expr[]; line: number }
  | { kind: "unary"; op: string; operand: Expr; line: number }
  | { kind: "binary"; op: string; left: Expr; right: Expr; line: number }
  | { kind: "assign"; name: string; op: string; value: Expr; line: number }
  | { kind: "update"; name: string; op: string; line: number };

type Stmt =
  | { kind: "var"; name: string; value: Expr | null; line: number }
  | { kind: "expr"; expr: Expr; line: number }
  | { kind: "if"; test: Expr; consequent: Stmt[]; alternate: Stmt[] | null; line: number }
  | { kind: "while"; test: Expr; body: Stmt[]; line: number }
  | { kind: "for"; init: Stmt | null; test: Expr | null; update: Expr | null; body: Stmt[]; line: number }
  | { kind: "return"; value: Expr | null; line: number }
  | { kind: "block"; body: Stmt[]; line: number };

interface FunctionDef {
  name: string;
  params: string[];
  body: Stmt[];
}

const KEYWORDS = new Set(["if", "else", "while", "for", "return", "const", "int", "float", "double", "bool", "boolean", "void", "long", "char", "unsigned", "byte", "uint8_t", "String", "true", "false", "HIGH", "LOW", "INPUT", "OUTPUT", "INPUT_PULLUP", "LED_BUILTIN", "CHANGE", "FALLING", "RISING", "volatile", "static", "A0", "A1", "A2", "A3", "A4", "A5"]);

export class Parser {
  private tokens: Token[];
  private pos = 0;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(offset = 0): Token {
    return this.tokens[Math.min(this.pos + offset, this.tokens.length - 1)];
  }

  private next(): Token {
    return this.tokens[this.pos++];
  }

  private expect(value: string): Token {
    const token = this.next();
    if (token.value !== value) throw new RuntimeError(`expected "${value}" but found "${token.value || "end"}"`, token.line);
    return token;
  }

  parseProgram(): { functions: Map<string, FunctionDef>; globals: Stmt[] } {
    const functions = new Map<string, FunctionDef>();
    const globals: Stmt[] = [];
    while (this.peek().type !== "eof") {
      const start = this.pos;
      const fn = this.tryParseFunction();
      if (fn) {
        functions.set(fn.name, fn);
        continue;
      }
      this.pos = start;
      globals.push(this.parseStatement());
    }
    return { functions, globals };
  }

  private tryParseFunction(): FunctionDef | null {
    const save = this.pos;
    try {
      // [type] name ( params ) { body }
      let token = this.peek();
      if (token.type === "ident" && KEYWORDS.has(token.value)) this.next();
      token = this.peek();
      if (token.type !== "ident") {
        this.pos = save;
        return null;
      }
      const name = this.next().value;
      if (this.peek().value !== "(") {
        this.pos = save;
        return null;
      }
      this.next();
      const params: string[] = [];
      while (this.peek().value !== ")") {
        // type then name
        const first = this.next();
        const second = this.peek();
        if (second.type === "ident" && second.value !== ",") {
          params.push(this.next().value);
        } else {
          params.push(first.value);
        }
        if (this.peek().value === ",") this.next();
      }
      this.expect(")");
      if (this.peek().value !== "{") {
        this.pos = save;
        return null;
      }
      const body = this.parseBlock();
      return { name, params, body };
    } catch {
      this.pos = save;
      return null;
    }
  }

  private parseBlock(): Stmt[] {
    this.expect("{");
    const body: Stmt[] = [];
    while (this.peek().value !== "}" && this.peek().type !== "eof") body.push(this.parseStatement());
    this.expect("}");
    return body;
  }

  parseStatement(): Stmt {
    // storage qualifiers carry no meaning for the interpreter
    while (this.peek().value === "volatile" || this.peek().value === "static") this.next();
    const token = this.peek();
    const line = token.line;

    if (token.value === "{") return { kind: "block", body: this.parseBlock(), line };
    if (token.value === ";") {
      this.next();
      return { kind: "block", body: [], line };
    }
    if (token.value === "if") {
      this.next();
      this.expect("(");
      const test = this.parseExpression();
      this.expect(")");
      const consequent = this.parseStatementOrBlock();
      let alternate: Stmt[] | null = null;
      if (this.peek().value === "else") {
        this.next();
        alternate = this.parseStatementOrBlock();
      }
      return { kind: "if", test, consequent, alternate, line };
    }
    if (token.value === "while") {
      this.next();
      this.expect("(");
      const test = this.parseExpression();
      this.expect(")");
      return { kind: "while", test, body: this.parseStatementOrBlock(), line };
    }
    if (token.value === "for") {
      this.next();
      this.expect("(");
      let init: Stmt | null = null;
      if (this.peek().value !== ";") init = this.parseSimpleStatement(false);
      this.expect(";");
      const test = this.peek().value === ";" ? null : this.parseExpression();
      this.expect(";");
      const update = this.peek().value === ")" ? null : this.parseExpression();
      this.expect(")");
      return { kind: "for", init, test, update, body: this.parseStatementOrBlock(), line };
    }
    if (token.value === "return") {
      this.next();
      const value = this.peek().value === ";" ? null : this.parseExpression();
      this.expect(";");
      return { kind: "return", value, line };
    }

    const statement = this.parseSimpleStatement();
    return statement;
  }

  private parseStatementOrBlock(): Stmt[] {
    if (this.peek().value === "{") return this.parseBlock();
    return [this.parseStatement()];
  }

  private parseSimpleStatement(consumeSemicolon = true): Stmt {
    const token = this.peek();
    const line = token.line;
    // declaration: type [*] name [= expr] ;
    if (token.type === "ident" && KEYWORDS.has(token.value) && token.value !== "true" && token.value !== "false" && this.peek(1).type === "ident") {
      this.next();
      const name = this.next().value;
      let value: Expr | null = null;
      if (this.peek().value === "=") {
        this.next();
        value = this.parseExpression();
      }
      if (consumeSemicolon) this.expect(";");
      return { kind: "var", name, value, line };
    }
    const expr = this.parseExpression();
    if (consumeSemicolon) this.expect(";");
    return { kind: "expr", expr, line };
  }

  parseExpression(): Expr {
    return this.parseAssignment();
  }

  private parseAssignment(): Expr {
    const left = this.parseBinary(0);
    const token = this.peek();
    if (["=", "+=", "-=", "*=", "/="].includes(token.value) && left.kind === "ident") {
      this.next();
      const value = this.parseAssignment();
      return { kind: "assign", name: left.name, op: token.value, value, line: token.line };
    }
    return left;
  }

  private static PRECEDENCE: Record<string, number> = {
    "||": 1,
    "&&": 2,
    "==": 3,
    "!=": 3,
    "<": 4,
    ">": 4,
    "<=": 4,
    ">=": 4,
    "+": 5,
    "-": 5,
    "*": 6,
    "/": 6,
    "%": 6,
  };

  private parseBinary(minPrecedence: number): Expr {
    let left = this.parseUnary();
    for (;;) {
      const token = this.peek();
      const precedence = Parser.PRECEDENCE[token.value];
      if (precedence === undefined || precedence < minPrecedence) break;
      this.next();
      const right = this.parseBinary(precedence + 1);
      left = { kind: "binary", op: token.value, left, right, line: token.line };
    }
    return left;
  }

  private parseUnary(): Expr {
    const token = this.peek();
    if (token.value === "!" || token.value === "-" || token.value === "+") {
      this.next();
      return { kind: "unary", op: token.value, operand: this.parseUnary(), line: token.line };
    }
    if (token.value === "++" || token.value === "--") {
      this.next();
      const operand = this.parseUnary();
      if (operand.kind !== "ident") throw new RuntimeError("++ needs a variable", token.line);
      return { kind: "update", name: operand.name, op: token.value, line: token.line };
    }
    return this.parsePostfix();
  }

  private parsePostfix(): Expr {
    let expr = this.parsePrimary();
    for (;;) {
      const token = this.peek();
      if (token.value === "(" && (expr.kind === "ident" || expr.kind === "member")) {
        this.next();
        const args: Expr[] = [];
        while (this.peek().value !== ")") {
          args.push(this.parseExpression());
          if (this.peek().value === ",") this.next();
        }
        this.expect(")");
        expr = { kind: "call", callee: expr, args, line: token.line };
        continue;
      }
      if (token.value === "." && expr.kind === "ident") {
        this.next();
        const property = this.next().value;
        expr = { kind: "member", object: expr.name, property, line: token.line };
        continue;
      }
      if (token.value === "++" || token.value === "--") {
        this.next();
        if (expr.kind !== "ident") throw new RuntimeError("++ needs a variable", token.line);
        expr = { kind: "update", name: expr.name, op: token.value, line: token.line };
        continue;
      }
      break;
    }
    return expr;
  }

  private parsePrimary(): Expr {
    const token = this.next();
    if (token.type === "num") return { kind: "num", value: Number(token.value) };
    if (token.type === "str") return { kind: "str", value: token.value };
    if (token.value === "(") {
      const expr = this.parseExpression();
      this.expect(")");
      return expr;
    }
    if (token.type === "ident") {
      if (token.value === "true" || token.value === "HIGH") return { kind: "bool", value: true };
      if (token.value === "false" || token.value === "LOW") return { kind: "bool", value: false };
      if (token.value === "OUTPUT") return { kind: "num", value: 1 };
      if (token.value === "INPUT") return { kind: "num", value: 0 };
      if (token.value === "INPUT_PULLUP") return { kind: "num", value: 2 };
      if (/^A\d$/.test(token.value)) return { kind: "num", value: Number(token.value.slice(1)) + 14 };
      if (token.value === "LED_BUILTIN") return { kind: "num", value: 13 };
      // interrupt modes: LOW, CHANGE, FALLING, RISING
      if (token.value === "CHANGE") return { kind: "num", value: 1 };
      if (token.value === "FALLING") return { kind: "num", value: 2 };
      if (token.value === "RISING") return { kind: "num", value: 3 };
      return { kind: "ident", name: token.value, line: token.line };
    }
    throw new RuntimeError(`unexpected token "${token.value || "end"}"`, token.line);
  }
}

// ---------- interpreter ----------

class Environment {
  private scopes: Map<string, RuntimeValue>[] = [new Map()];

  push() {
    this.scopes.push(new Map());
  }

  pop() {
    this.scopes.pop();
  }

  define(name: string, value: RuntimeValue) {
    this.scopes[this.scopes.length - 1].set(name, value);
  }

  get(name: string): RuntimeValue | undefined {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      if (this.scopes[i].has(name)) return this.scopes[i].get(name);
    }
    return undefined;
  }

  set(name: string, value: RuntimeValue): boolean {
    for (let i = this.scopes.length - 1; i >= 0; i--) {
      if (this.scopes[i].has(name)) {
        this.scopes[i].set(name, value);
        return true;
      }
    }
    return false;
  }

  flatten(): Record<string, RuntimeValue> {
    const out: Record<string, RuntimeValue> = {};
    for (const scope of this.scopes) for (const [key, value] of scope) out[key] = value;
    return out;
  }
}

const toNumber = (value: RuntimeValue): number => {
  if (typeof value === "number") return value;
  if (typeof value === "boolean") return value ? 1 : 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toText = (value: RuntimeValue): string =>
  typeof value === "number" ? (Number.isInteger(value) ? String(value) : value.toFixed(2)) : String(value);

export class ArduinoRuntime {
  private io: BoardIO;
  private options: Required<RuntimeOptions>;
  private serial = "";
  private steps = 0;
  private timeMs = 0;
  private loopRuns = 0;
  private functions = new Map<string, FunctionDef>();
  /** pin -> interrupt handler, filled by attachInterrupt() */
  private interrupts = new Map<number, { isr: string; mode: number }>();
  private pinState = new Map<number, number>();
  private interruptFires = 0;
  private env = new Environment();
  private returnValue: RuntimeValue = 0;

  constructor(io: BoardIO, options: RuntimeOptions = {}) {
    this.io = io;
    this.options = {
      maxSteps: options.maxSteps ?? 200000,
      loopIterations: options.loopIterations ?? 1,
      maxTimeMs: options.maxTimeMs ?? 60000,
      shouldStop: options.shouldStop ?? (() => false),
    };
  }

  run(source: string): RuntimeResult {
    try {
      const tokens = tokenize(source);
      const { functions, globals } = new Parser(tokens).parseProgram();
      this.functions = functions;
      // globals belong to the root scope so functions can read them later
      this.execBlock(globals, false);

      const setup = functions.get("setup");
      if (setup) this.callFunction(setup, []);

      const loop = functions.get("loop");
      if (loop) {
        for (let i = 0; i < this.options.loopIterations; i++) {
          this.loopRuns++;
          this.checkInterrupts();
          this.callFunction(loop, []);
          if (this.timeMs >= this.options.maxTimeMs) break;
        }
      }

      return {
        ok: true,
        serial: this.serial,
        steps: this.steps,
        timeMs: this.timeMs,
        loopRuns: this.loopRuns,
        interruptFires: this.interruptFires,
        variables: this.env.flatten(),
      };
    } catch (error) {
      const runtimeError = error instanceof RuntimeError ? error : new RuntimeError(String(error), 0);
      return {
        ok: false,
        error: { message: runtimeError.message, line: runtimeError.line },
        serial: this.serial,
        steps: this.steps,
        timeMs: this.timeMs,
        loopRuns: this.loopRuns,
        variables: this.env.flatten(),
      };
    }
  }

  private tick() {
    this.steps++;
    if (this.options.shouldStop()) throw new RuntimeError("تم إيقاف التنفيذ بواسطة المستخدم", 0);
    if (this.steps > this.options.maxSteps) throw new RuntimeError("step budget exceeded (possible infinite loop)", 0);
    if (this.timeMs > this.options.maxTimeMs) throw new RuntimeError("virtual time limit exceeded", 0);
  }

  /**
   * Sample every pin with a handler attached and run the ISR when the level
   * matches the requested mode: CHANGE = 1, FALLING = 2, RISING = 3, LOW = 0.
   */
  private checkInterrupts(): void {
    for (const [pin, handler] of this.interrupts) {
      const now = this.io.digitalRead(pin) ? 1 : 0;
      const before = this.pinState.get(pin);
      this.pinState.set(pin, now);
      if (before === undefined) continue;
      const fired =
        (handler.mode === 1 && now !== before) ||
        (handler.mode === 3 && before === 0 && now === 1) ||
        (handler.mode === 2 && before === 1 && now === 0) ||
        (handler.mode === 0 && now === 0);
      if (!fired) continue;
      const fn = this.functions.get(handler.isr);
      if (!fn) continue;
      this.interruptFires++;
      this.callFunction(fn, []);
    }
  }

  private execBlock(statements: Stmt[], scoped = true) {
    if (scoped) this.env.push();
    try {
      for (const statement of statements) {
        const returned = this.exec(statement);
        if (returned !== undefined) return returned;
      }
    } finally {
      if (scoped) this.env.pop();
    }
    return undefined;
  }

  private exec(statement: Stmt): RuntimeValue | "return" | undefined {
    this.tick();
    switch (statement.kind) {
      case "var": {
        const value = statement.value ? this.evaluate(statement.value) : 0;
        this.env.define(statement.name, value);
        return undefined;
      }
      case "expr":
        this.evaluate(statement.expr);
        return undefined;
      case "block":
        return this.execBlock(statement.body);
      case "if": {
        const test = this.evaluate(statement.test);
        if (toNumber(test)) return this.execBlock(statement.consequent);
        if (statement.alternate) return this.execBlock(statement.alternate);
        return undefined;
      }
      case "while": {
        let guard = 0;
        while (toNumber(this.evaluate(statement.test))) {
          this.tick();
          const returned = this.execBlock(statement.body);
          if (returned !== undefined) return returned;
          if (++guard > this.options.maxSteps) throw new RuntimeError("while loop did not finish", statement.line);
        }
        return undefined;
      }
      case "for": {
        this.env.push();
        try {
          if (statement.init) this.exec(statement.init);
          let guard = 0;
          while (statement.test ? toNumber(this.evaluate(statement.test)) : true) {
            this.tick();
            const returned = this.execBlock(statement.body);
            if (returned !== undefined) return returned;
            if (statement.update) this.evaluate(statement.update);
            if (++guard > this.options.maxSteps) throw new RuntimeError("for loop did not finish", statement.line);
          }
        } finally {
          this.env.pop();
        }
        return undefined;
      }
      case "return": {
        this.returnValue = statement.value ? this.evaluate(statement.value) : 0;
        return "return";
      }
      default:
        return undefined;
    }
  }

  private evaluate(expr: Expr): RuntimeValue {
    this.tick();
    switch (expr.kind) {
      case "num":
        return expr.value;
      case "str":
        return expr.value;
      case "bool":
        return expr.value;
      case "ident": {
        const value = this.env.get(expr.name);
        if (value !== undefined) return value;
        // a function used as a value (an interrupt handler, for instance)
        if (this.functions.has(expr.name)) return 0;
        throw new RuntimeError(`unknown name "${expr.name}"`, expr.line);
      }
      case "member":
        throw new RuntimeError(`"${expr.object}.${expr.property}" is not a value`, expr.line);
      case "assign": {
        const value = this.evaluate(expr.value);
        const current = this.env.get(expr.name);
        let next = value;
        if (expr.op !== "=") {
          const left = toNumber(current ?? 0);
          const right = toNumber(value);
          next = expr.op === "+=" ? left + right : expr.op === "-=" ? left - right : expr.op === "*=" ? left * right : left / right;
        }
        if (!this.env.set(expr.name, next)) this.env.define(expr.name, next);
        return next;
      }
      case "update": {
        const current = toNumber(this.env.get(expr.name) ?? 0);
        const next = expr.op === "++" ? current + 1 : current - 1;
        this.env.set(expr.name, next);
        return next;
      }
      case "unary": {
        const value = this.evaluate(expr.operand);
        if (expr.op === "!") return !toNumber(value);
        if (expr.op === "-") return -toNumber(value);
        return toNumber(value);
      }
      case "binary": {
        if (expr.op === "&&") return toNumber(this.evaluate(expr.left)) ? Boolean(toNumber(this.evaluate(expr.right))) : false;
        if (expr.op === "||") return toNumber(this.evaluate(expr.left)) ? true : Boolean(toNumber(this.evaluate(expr.right)));
        const left = this.evaluate(expr.left);
        const right = this.evaluate(expr.right);
        switch (expr.op) {
          case "+":
            if (typeof left === "string" || typeof right === "string") return toText(left) + toText(right);
            return toNumber(left) + toNumber(right);
          case "-":
            return toNumber(left) - toNumber(right);
          case "*":
            return toNumber(left) * toNumber(right);
          case "/": {
            const divisor = toNumber(right);
            if (divisor === 0) throw new RuntimeError("division by zero", expr.line);
            return toNumber(left) / divisor;
          }
          case "%":
            return toNumber(left) % toNumber(right);
          case "<":
            return toNumber(left) < toNumber(right);
          case ">":
            return toNumber(left) > toNumber(right);
          case "<=":
            return toNumber(left) <= toNumber(right);
          case ">=":
            return toNumber(left) >= toNumber(right);
          case "==":
            return toText(left) === toText(right);
          case "!=":
            return toText(left) !== toText(right);
          default:
            return 0;
        }
      }
      case "call":
        return this.call(expr);
      default:
        return 0;
    }
  }

  private call(expr: Extract<Expr, { kind: "call" }>): RuntimeValue {
    const args = expr.args.map((arg) => this.evaluate(arg));

    if (expr.callee.kind === "member") {
      if (expr.callee.object === "Serial") {
        switch (expr.callee.property) {
          case "begin":
            return 0;
          case "print":
            this.serial += args.map(toText).join("");
            return 0;
          case "println":
            this.serial += `${args.map(toText).join("")}\n`;
            return 0;
          case "available":
            return 0;
          case "read":
            return -1;
          default:
            return 0;
        }
      }
      throw new RuntimeError(`"${expr.callee.object}.${expr.callee.property}" is not callable`, expr.line);
    }

    if (expr.callee.kind !== "ident") throw new RuntimeError("unsupported call", expr.line);
    const name = expr.callee.name;

    if (name === "attachInterrupt") {
      const pinArg = expr.args[0];
      const isrArg = expr.args[1];
      const modeArg = expr.args[2];
      const pin = pinArg ? toNumber(this.evaluate(pinArg)) : 0;
      const mode = modeArg ? toNumber(this.evaluate(modeArg)) : 1;
      const isr = isrArg && isrArg.kind === "ident" ? isrArg.name : "";
      if (isr) this.interrupts.set(pin, { isr, mode });
      return 0;
    }
    if (name === "detachInterrupt") {
      this.interrupts.delete(toNumber(args[0] ?? 0));
      return 0;
    }
    if (name === "digitalPinToInterrupt") {
      return toNumber(args[0] ?? 0);
    }

    const user = this.functions.get(name);
    if (user) return this.callFunction(user, args);

    const n = (index: number) => toNumber(args[index] ?? 0);

    switch (name) {
      case "pinMode":
        this.io.pinMode(n(0), n(1) === 1 ? "OUTPUT" : n(1) === 2 ? "INPUT_PULLUP" : "INPUT");
        return 0;
      case "digitalWrite":
        this.io.digitalWrite(n(0), toNumber(args[1]) ? 1 : 0);
        return 0;
      case "digitalRead":
        return this.io.digitalRead(n(0));
      case "analogRead":
        return this.io.analogRead(n(0));
      case "analogWrite":
        this.io.analogWrite(n(0), n(1));
        return 0;
      case "delay":
        this.timeMs += Math.max(0, n(0));
        this.io.delay(n(0));
        return 0;
      case "delayMicroseconds":
        this.timeMs += Math.max(0, n(0)) / 1000;
        return 0;
      case "millis":
        return Math.floor(this.timeMs);
      case "micros":
        return Math.floor(this.timeMs * 1000);
      case "pulseIn":
        return this.io.pulseIn ? this.io.pulseIn(n(0), n(1), n(2)) : 0;
      case "tone":
        this.io.tone?.(n(0), n(1));
        return 0;
      case "noTone":
        return 0;
      case "map":
        return Math.trunc(((n(0) - n(1)) * (n(4) - n(3))) / (n(2) - n(1) || 1) + n(3));
      case "constrain":
        return Math.min(Math.max(n(0), n(1)), n(2));
      case "min":
        return Math.min(n(0), n(1));
      case "max":
        return Math.max(n(0), n(1));
      case "abs":
        return Math.abs(n(0));
      case "sqrt":
        return Math.sqrt(Math.max(0, n(0)));
      case "pow":
        return Math.pow(n(0), n(1));
      case "random":
        return args.length > 1 ? Math.floor(Math.random() * (n(1) - n(0))) + n(0) : Math.floor(Math.random() * n(0));
      default:
        throw new RuntimeError(`unknown function "${name}"`, expr.line);
    }
  }

  private callFunction(fn: FunctionDef, args: RuntimeValue[]): RuntimeValue {
    const previous = this.returnValue;
    this.returnValue = 0;
    this.env.push();
    try {
      fn.params.forEach((param, i) => this.env.define(param, args[i] ?? 0));
      for (const statement of fn.body) {
        const returned = this.exec(statement);
        if (returned === "return") break;
      }
      return this.returnValue;
    } finally {
      this.env.pop();
      this.returnValue = previous;
    }
  }
}

/** Convenience: run a sketch against a board IO and return the result. */
export function runSketch(source: string, io: BoardIO, options?: RuntimeOptions): RuntimeResult {
  return new ArduinoRuntime(io, options).run(source);
}
