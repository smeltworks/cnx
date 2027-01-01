#ifndef CALLBACK_SAME_NUMBER_REACH_H
#define CALLBACK_SAME_NUMBER_REACH_H

// x86-64 gcc makes uint64_t an unsigned long, so `long long` here is another
// C type of the same 64 bits as the u64 each cnx function in this fixture
// returns
typedef unsigned long long (*same_reach_source_t)(void);

// Reads one source
unsigned long long same_reach_read(same_reach_source_t source);

#endif
