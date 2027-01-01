#include "callback-same-number-parts.h"

unsigned long long same_parts_ticks(void) { return 5000000000ULL; }

unsigned long long same_parts_call(same_parts_source_t source) { return source(); }
