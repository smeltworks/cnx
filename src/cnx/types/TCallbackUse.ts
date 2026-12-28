import type IWrittenName from "./IWrittenName";

/**
 * A place one file names a function where a C callback could be expected
 * (#1825): ADR-029's per-file half, collected by 1.3 Declare.
 *
 * No shape is a callback yet. Whether it is one needs the C header's typedef,
 * and what the name is needs every file's declarations (#1544) and the locals
 * in view where it is written, so 1.4 Resolve decides. A use holds the name as
 * written (#1601): 1.3 does not say which function it is. The uses are kept in
 * source order, because a later use of a function wins the typedef it is
 * recorded against.
 *
 * A declared type that names a function (`onTick handler;`) is no use here.
 * 1.4 settles every declared type and keeps the ones it settled as a callback.
 */
type TCallbackUse =
  /** `PointCallback cb <- my_handler;` */
  | {
      readonly kind: "initializer";
      readonly written: IWrittenName;
      /** The declared type, as written. */
      readonly typeName: string;
    }
  /** `global.widget_set_flush_cb(w, my_flush);` (#895) */
  | {
      readonly kind: "argument";
      readonly written: IWrittenName;
      /** What is called, as written before the call's arguments. */
      readonly callee: IWrittenName;
      readonly argIndex: number;
    }
  /** `c.handler <- my_handler;` -- placed by assignment (ADR-071) */
  | {
      readonly kind: "assignment";
      readonly written: IWrittenName;
    };

export default TCallbackUse;
