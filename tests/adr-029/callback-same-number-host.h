#ifndef CALLBACK_SAME_NUMBER_HOST_H
#define CALLBACK_SAME_NUMBER_HOST_H

// x86-64 gcc makes uint64_t an unsigned long and int64_t a long, so each
// `long long` here is another C type of the same 64 bits
unsigned long long same_host_ticks(void);
unsigned long long same_host_other_ticks(void);
long long same_host_scaled(long long value, const char *label);

typedef unsigned long long (*same_host_source_t)(void);
unsigned long long same_host_call(same_host_source_t source);
// A parameter of a function-pointer type written inline, not a typedef's
unsigned long long same_host_call_inline(unsigned long long (*source)(void));
long long same_host_apply(long long (*step)(long long value), long long value);

#endif
