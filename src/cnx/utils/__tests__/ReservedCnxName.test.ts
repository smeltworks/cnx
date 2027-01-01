import { describe, it, expect } from "vitest";
import ReservedCnxName from "../ReservedCnxName";

describe("ReservedCnxName", () => {
  describe("isReserved", () => {
    it("rejects an identifier carrying the prefix", () => {
      expect(ReservedCnxName.isReserved("cnx_counter")).toBe(true);
    });

    // ADR-063 part 2: the comparison is case-insensitive because include guards
    // are uppercase by C convention while identifiers are not, so one rule has
    // to cover both spellings.
    it("is case-insensitive", () => {
      expect(ReservedCnxName.isReserved("CNX_LIMIT")).toBe(true);
      expect(ReservedCnxName.isReserved("Cnx_state")).toBe(true);
      expect(ReservedCnxName.isReserved("cNx_state")).toBe(true);
    });

    // Prefix-only: a prefix is all that is needed to keep the namespaces
    // disjoint, so that is all the rule constrains. A substring check here
    // would reject legal user code.
    it("allows the sequence anywhere but the start", () => {
      expect(ReservedCnxName.isReserved("my_cnx_buffer")).toBe(false);
      expect(ReservedCnxName.isReserved("buffer_cnx")).toBe(false);
    });

    it("allows an identifier that merely starts with the letters", () => {
      expect(ReservedCnxName.isReserved("cnxState")).toBe(false);
      expect(ReservedCnxName.isReserved("cnx")).toBe(false);
    });

    it("allows ordinary identifiers", () => {
      expect(ReservedCnxName.isReserved("tick_count")).toBe(false);
      expect(ReservedCnxName.isReserved("_handler")).toBe(false);
      expect(ReservedCnxName.isReserved("")).toBe(false);
    });
  });

  describe("name builders", () => {
    it("builds temporaries carrying the prefix", () => {
      expect(ReservedCnxName.temporary(0)).toBe("cnx_tmp0");
      expect(ReservedCnxName.temporary(17)).toBe("cnx_tmp17");
    });

    it("builds strlen caches carrying the prefix", () => {
      expect(ReservedCnxName.stringLengthCache("message")).toBe(
        "cnx_len_message",
      );
    });

    it("builds a parameter's narrowed local carrying the prefix", () => {
      expect(ReservedCnxName.narrowedParameter("percent")).toBe(
        "cnx_narrowed_percent",
      );
    });

    it("builds a copied parameter's local carrying the prefix", () => {
      expect(ReservedCnxName.copiedParameter("name")).toBe("cnx_copied_name");
    });

    it("builds clamp helpers carrying the prefix", () => {
      expect(ReservedCnxName.overflowHelper("clamp", "add", "u8")).toBe(
        "cnx_clamp_add_u8",
      );
      expect(ReservedCnxName.overflowHelper("clamp", "mul", "i32")).toBe(
        "cnx_clamp_mul_i32",
      );
    });

    // The point of the module: every family it builds must land inside the
    // namespace the analyzer reserves. Issue #1131 is exactly what happens when
    // one of them does not.
    it("produces names that isReserved recognizes", () => {
      const generated = [
        ReservedCnxName.temporary(3),
        ReservedCnxName.stringLengthCache("msg"),
        ReservedCnxName.narrowedParameter("level"),
        ReservedCnxName.copiedParameter("name"),
        ReservedCnxName.overflowHelper("clamp", "sub", "u16"),
        ReservedCnxName.ENUM_CLAMP_HELPER,
        ReservedCnxName.STRING_COPY_HELPER,
        ReservedCnxName.STRING_USED_LENGTH,
        ReservedCnxName.RETURN_BUFFER,
        ReservedCnxName.VALUE_BIT_LENGTH_HELPER,
        ReservedCnxName.VALUE_CHAR_COUNT_HELPER,
        ReservedCnxName.VALUE_CHAR_COUNT_SIGNED_HELPER,
        ReservedCnxName.registerKeywordField("default"),
        ReservedCnxName.includeGuard("SRC_MOTOR"),
      ];

      for (const name of generated) {
        expect(ReservedCnxName.isReserved(name)).toBe(true);
      }
    });

    // ADR-072 ruling 15 spells the field `cnx__<member>`
    it("builds a keyword register member's field as ADR-072 spells it", () => {
      expect(ReservedCnxName.registerKeywordField("default")).toBe(
        "cnx__default",
      );
    });

    // ADR-063 part 2: guards are upper case, so the prefix is too
    it("builds an include guard from a path stem", () => {
      expect(ReservedCnxName.includeGuard("SRC_MOTOR")).toBe("CNX_SRC_MOTOR_H");
    });

    // Regression guard for the shape #1131 produced: two families drawing from
    // one counter must not be able to spell the same name differently.
    it("gives distinct counters distinct temporaries", () => {
      expect(ReservedCnxName.temporary(0)).not.toBe(
        ReservedCnxName.temporary(1),
      );
    });
  });
});

describe("ReservedCnxName.ENUM_CLAMP_HELPER (#2583)", () => {
  // An ADR-044 helper always names a type after its operation
  it("is no overflow helper's name", () => {
    expect(ReservedCnxName.ENUM_CLAMP_HELPER).toBe("cnx_clamp_enum");
    expect(ReservedCnxName.ENUM_CLAMP_HELPER).not.toMatch(
      /^cnx_clamp_[a-z]+_[a-z]\d+$/,
    );
  });

  // #1414: an atomic load helper, named by the C type it reads
  it("names an atomic load helper by its C type, words joined", () => {
    expect(ReservedCnxName.atomicLoadHelper("uint64_t")).toBe(
      "cnx_atomic_load_uint64_t",
    );
    expect(ReservedCnxName.atomicLoadHelper("unsigned long long")).toBe(
      "cnx_atomic_load_unsigned_long_long",
    );
    expect(
      ReservedCnxName.isReserved(ReservedCnxName.atomicLoadHelper("double")),
    ).toBe(true);
  });
});

// ADR-029: the function cnx writes in the type a place takes
describe("ReservedCnxName.forwardingFunction", () => {
  it("names the function it calls, then each number of the place's type", () => {
    expect(ReservedCnxName.forwardingFunction("millis", ["unsigned int"])).toBe(
      "cnx_forward_millis_as_unsigned_int",
    );
    expect(
      ReservedCnxName.forwardingFunction("Radio__heard", [
        "unsigned long long",
        "  long   int ",
        "float",
      ]),
    ).toBe(
      "cnx_forward_Radio__heard_as_unsigned_long_long_and_long_int_and_float",
    );
  });

  it("tells two places apart by where one number ends and the next starts", () => {
    expect(
      ReservedCnxName.forwardingFunction("scale", ["long", "long"]),
    ).not.toBe(ReservedCnxName.forwardingFunction("scale", ["long long"]));
  });

  it("is a name cnx reserves", () => {
    expect(
      ReservedCnxName.isReserved(
        ReservedCnxName.forwardingFunction("millis", ["unsigned int"]),
      ),
    ).toBe(true);
  });
});

describe("ReservedCnxName.forwardedParameter", () => {
  it("names a parameter by its place in the list, from 1", () => {
    expect(ReservedCnxName.forwardedParameter(1)).toBe("cnx_parameter_1");
    expect(ReservedCnxName.forwardedParameter(12)).toBe("cnx_parameter_12");
    expect(
      ReservedCnxName.isReserved(ReservedCnxName.forwardedParameter(1)),
    ).toBe(true);
  });
});
