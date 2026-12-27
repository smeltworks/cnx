import { describe, expect, it } from "vitest";

import FunctionReference from "../FunctionReference";
import type IProgram from "../../../../types/IProgram";
import type TSymbol from "../../../../types/symbols/TSymbol";
import QualifiedTypeNames from "../../../../PARSE/3-Declare/cnx/QualifiedTypeNames";

const NONE_WRITTEN = new Map<string, string>();

describe("FunctionReference.candidatesForTypeText", () => {
  // 3-Declare declared `handler` in scope `S` and nothing else
  const declared: Pick<IProgram, "memberOf" | "qualifiedTypeName"> = {
    qualifiedTypeName: (_sourceFile, written) =>
      QualifiedTypeNames.read(NONE_WRITTEN, written),
    memberOf: (_sourceFile, scopePath, name) =>
      scopePath === "S" && name === "handler"
        ? ({ fullyQualifiedCName: "S__handler" } as unknown as TSymbol)
        : undefined,
  };

  it("reads an array spelling as its element type", () => {
    expect(
      FunctionReference.candidatesForTypeText(
        "onDown[4]",
        "",
        "test.cnx",
        declared,
      ),
    ).toEqual(["onDown"]);
  });

  it("binds `this.` to the enclosing scope and nothing else", () => {
    expect(
      FunctionReference.candidatesForTypeText(
        "this.handler",
        "S",
        "test.cnx",
        declared,
      ),
    ).toEqual(["S__handler"]);
    // A member the scope does not declare names nothing either
    expect(
      FunctionReference.candidatesForTypeText(
        "this.other",
        "S",
        "test.cnx",
        declared,
      ),
    ).toEqual([]);
    // Outside a scope, `this.` names nothing -- E0431 is the rule that says so.
    expect(
      FunctionReference.candidatesForTypeText(
        "this.handler",
        "",
        "test.cnx",
        declared,
      ),
    ).toEqual([]);
  });

  it("binds `global.` to the file scope, unqualified", () => {
    expect(
      FunctionReference.candidatesForTypeText(
        "global.onDown",
        "S",
        "test.cnx",
        declared,
      ),
    ).toEqual(["onDown"]);
  });

  it("reads the spelling 1.3 stored for a qualified path", () => {
    const stored: Pick<IProgram, "memberOf" | "qualifiedTypeName"> = {
      memberOf: () => undefined,
      qualifiedTypeName: (_sourceFile, written) =>
        QualifiedTypeNames.read(
          new Map([["TestNS.MyClass", "TestNS::MyClass"]]),
          written,
        ),
    };
    expect(
      FunctionReference.candidatesForTypeText(
        "TestNS.MyClass",
        "",
        "test.cnx",
        stored,
      ),
    ).toEqual(["TestNS::MyClass"]);
  });

  it("treats a qualified path 1.3 did not spell as an internal error", () => {
    expect(() =>
      FunctionReference.candidatesForTypeText(
        "Outer.Inner.h",
        "",
        "test.cnx",
        declared,
      ),
    ).toThrow(/1.3 spells every qualified type/);
  });

  // ADR-057: the enclosing scope's function before the file-scope one. Only a
  // scope and a global sharing a name make the order observable at all.
  it("searches from the enclosing scope for a bare name", () => {
    expect(
      FunctionReference.candidatesForTypeText(
        "handler",
        "S",
        "test.cnx",
        declared,
      ),
    ).toEqual(["S__handler", "handler"]);
  });

  it("has one candidate at file scope, where there is no scope to prefer", () => {
    expect(
      FunctionReference.candidatesForTypeText(
        "handler",
        "",
        "test.cnx",
        declared,
      ),
    ).toEqual(["handler"]);
  });
});
