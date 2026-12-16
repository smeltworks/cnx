/**
 * ADR-015: why a function is an entry point -- nothing else in the program
 * starts it; only functions no started function reaches start it; or a file
 * the build compiles uses its name in a way the reader did not follow
 */
type TEntryReason = "notStarted" | "notReached" | "unfollowed";

export default TEntryReason;
