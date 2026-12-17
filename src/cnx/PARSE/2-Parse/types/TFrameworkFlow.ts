import type IFrameworkCall from "./IFrameworkCall";
import type IFrameworkGroup from "./IFrameworkGroup";
import type IFrameworkLabel from "./IFrameworkLabel";
import type IFrameworkLoop from "./IFrameworkLoop";
import type IFrameworkMark from "./IFrameworkMark";
import type IFrameworkSwitch from "./IFrameworkSwitch";

/**
 * ADR-015: the ways through a C or C++ function, as far as they make calls
 * of the program's functions
 */
type TFrameworkFlow =
  | IFrameworkCall
  | IFrameworkGroup
  | IFrameworkLoop
  | IFrameworkSwitch
  | IFrameworkMark
  | IFrameworkLabel;

export default TFrameworkFlow;
