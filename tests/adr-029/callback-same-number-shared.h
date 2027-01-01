#ifndef CALLBACK_SAME_NUMBER_SHARED_H
#define CALLBACK_SAME_NUMBER_SHARED_H

// x86-64 gcc makes uint64_t an unsigned long, so each `long long` here is
// another C type of the same 64 bits
typedef unsigned long long (*same_shared_source_t)(void);

// Holds one source, and lets go of it only for the source it holds: 1 when
// it did, 0 when it holds another
void same_shared_attach(same_shared_source_t source);
int same_shared_detach(same_shared_source_t source);

// `unsigned long` is what uint64_t is here: C tells it from `long long`
unsigned long same_shared_ticks(void);

#endif
