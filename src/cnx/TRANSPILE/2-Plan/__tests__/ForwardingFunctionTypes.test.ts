/**
 * ADR-029: the system-header C types a forwarding function spells, which the
 * file that writes it includes the headers of.
 */
import { describe, expect, it } from "vitest";

import ForwardingFunctionTypes from "../ForwardingFunctionTypes";
import type IFunctionForwarding from "../../../types/IFunctionForwarding";

/** `void received(int32_t count, bool on)` where the place takes `int` and `uint8_t` */
const RECEIVED: IFunctionForwarding = {
  name: "cnx_forward_received_as_int",
  callee: "received",
  result: "uint32_t",
  returnsValue: true,
  resultCast: null,
  parameters: [
    {
      name: "cnx_parameter_1",
      declaration: "int cnx_parameter_1",
      castTo: "int32_t",
    },
    {
      name: "cnx_parameter_2",
      declaration: "const size_t* cnx_parameter_2",
      castTo: null,
    },
  ],
};

describe("ForwardingFunctionTypes", () => {
  it("names the types its declaration spells: its result's and each parameter's", () => {
    expect([...ForwardingFunctionTypes.declared(RECEIVED)].sort()).toEqual([
      "size_t",
      "uint32_t",
    ]);
  });

  it("names each cast's type too for its definition", () => {
    expect([...ForwardingFunctionTypes.defined(RECEIVED)].sort()).toEqual([
      "int32_t",
      "size_t",
      "uint32_t",
    ]);
  });

  // NEGATIVE CONTROL -- C's own type names are declared by no header
  it("names none where C's own words spell every type", () => {
    const plain = {
      ...RECEIVED,
      result: "unsigned long",
      parameters: [RECEIVED.parameters[0]].map((parameter) => ({
        ...parameter,
        castTo: "long",
      })),
    };

    expect([...ForwardingFunctionTypes.defined(plain)]).toEqual([]);
  });
});
