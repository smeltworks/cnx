#ifndef CALLBACK_SAME_NUMBER_PARTS_H
#define CALLBACK_SAME_NUMBER_PARTS_H

// x86-64 gcc makes uint64_t an unsigned long, so each `long long` here is
// another C type of the same 64 bits
unsigned long long same_parts_ticks(void);

typedef unsigned long long (*same_parts_source_t)(void);
unsigned long long same_parts_call(same_parts_source_t source);

#endif
