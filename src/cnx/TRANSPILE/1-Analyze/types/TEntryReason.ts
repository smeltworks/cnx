/**
 * ADR-015: why a function is an entry point -- it is `main`; nothing else in
 * the program starts it; only functions no started function reaches start
 * it; or a file the build compiles uses its name in a way the reader did
 * not follow
 */
type TEntryReason = "main" | "notStarted" | "notReached" | "unfollowed";

export default TEntryReason;
