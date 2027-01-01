#ifndef CALLBACK_SAME_NUMBER_COMPARED_H
#define CALLBACK_SAME_NUMBER_COMPARED_H

// x86-64 gcc makes uint64_t an unsigned long, so each `long long` here is
// another C type of the same 64 bits as a cnx u64
unsigned long long same_compared_wide(void);
unsigned long long same_compared_other(void);

// `unsigned long` is what uint64_t is here: a u64 callback's own C type
unsigned long same_compared_plain(void);

#endif
