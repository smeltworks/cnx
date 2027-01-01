#include "callback-same-number-host.h"

unsigned long long same_host_ticks(void) { return 5000000000ULL; }

unsigned long long same_host_other_ticks(void) { return 6000000000ULL; }

long long same_host_scaled(long long value, const char *label) {
    return (label[0] == 'x') ? (value * 2LL) : value;
}

unsigned long long same_host_call(same_host_source_t source) { return source(); }

unsigned long long same_host_call_inline(unsigned long long (*source)(void)) {
    return source();
}

long long same_host_apply(long long (*step)(long long value), long long value) {
    return step(value);
}
