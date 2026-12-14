/**
 * The timeout of a test that transpiles a whole run with no cache. A run
 * reads its headers through the system compiler, spawning it several times,
 * which takes past vitest's 5 s default on a loaded runner: on CI one such
 * test took 5129 ms (#2745).
 */
const WHOLE_RUN_TIMEOUT_MS = 30_000;

export default WHOLE_RUN_TIMEOUT_MS;
