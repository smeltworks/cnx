/**
 * Where a chain stands in a header's object, as C types it (#1609): a member
 * reached through a pointer is `->` in C.
 */
import { describe, expect, it } from "vitest";
import type IForeignSymbolLookup from "../../types/IForeignSymbolLookup";
import type IHeaderPlace from "../../types/IHeaderPlace";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";
import HeaderPlace from "../HeaderPlace";

const variable = (type: string, ...arrayDimensions: number[]) => ({
  kind: "variable",
  type,
  isArray: arrayDimensions.length > 0,
  arrayDimensions,
});
const typedef = (type: string, ...arrayDimensions: number[]) => ({
  kind: "type",
  type,
  arrayDimensions,
});

const SYMBOLS: Record<string, object> = {
  node_ref: typedef("struct node*"),
  nodes_t: typedef("node_ref", 2),
  handler_t: typedef("void (*)(int)"),
  loop_t: typedef("loop_t"),
  plain: variable("struct node"),
  head: variable("volatile struct node*const"),
  named: variable("node_ref"),
  both: variable("nodes_t"),
  slots: variable("struct node*", 2),
  rows: variable("struct node**"),
  handler: variable("handler_t"),
  looped: variable("loop_t"),
  get_node: { kind: "function", type: "struct node*" },
};
const FIELDS: Record<string, Map<string, object>> = {
  node: new Map<string, object>([
    ["id", { type: "uint32_t" }],
    ["next", { type: "node_ref" }],
    ["others", { type: "struct node*", arrayDimensions: [2] }],
  ]),
};
const lookup = {
  getCSymbol: (name: string) => SYMBOLS[name],
  getCppSymbol: () => undefined,
  getStructFields: (name: string) => FIELDS[name],
} as unknown as IForeignSymbolLookup;

const steps: Record<string, TPostfixOpSyntax> = {
  "[]": { kind: "subscript" } as TPostfixOpSyntax,
  "()": { kind: "call" } as TPostfixOpSyntax,
};

/** Where `ops` lead from the header's variable or function `name` */
function reach(name: string, ...ops: string[]): IHeaderPlace | null {
  return ops.reduce<IHeaderPlace | null>(
    (place, op) =>
      place === null
        ? null
        : HeaderPlace.after(
            place,
            steps[op] ?? ({ kind: "member", name: op } as TPostfixOpSyntax),
            lookup,
          ),
    HeaderPlace.ofVariable(name, lookup) ?? HeaderPlace.ofResult(name, lookup),
  );
}

describe("HeaderPlace", () => {
  it.each<[string, string[], boolean]>([
    ["head", [], true],
    ["named", [], true],
    ["plain", [], false],
    ["plain", ["next"], true],
    ["plain", ["next", "next"], true],
    ["plain", ["next", "id"], false],
    ["plain", ["others"], false],
    ["plain", ["others", "[]"], true],
    ["both", [], false],
    ["both", ["[]"], true],
    ["both", ["[]", "[]"], false],
    ["slots", [], false],
    ["slots", ["[]"], true],
    ["rows", ["[]"], true],
    ["rows", ["[]", "[]"], false],
    ["get_node", [], true],
    ["get_node", ["next"], true],
    ["handler", [], false],
    ["looped", [], false],
  ])("%s %j holds a pointer: %s", (name, ops, expected) => {
    const place = reach(name, ...ops);
    expect(place).not.toBeNull();
    expect(HeaderPlace.isPointer(place!, lookup)).toBe(expected);
  });

  it.each<[string, string[]]>([
    ["nothing", []],
    ["plain", ["missing"]],
    ["plain", ["[]"]],
    ["plain", ["id", "id"]],
    ["both", ["id"]],
    ["handler", ["()"]],
  ])("%s %j is no place C's headers type", (name, ops) => {
    expect(reach(name, ...ops)).toBeNull();
  });
});
