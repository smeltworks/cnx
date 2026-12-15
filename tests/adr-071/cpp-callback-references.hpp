// Helper (not a test): C++ references to a pointer to a function type
#pragma once
#include <stdint.h>

typedef void Handler(int32_t);
typedef void (*HandlerPointer)(int32_t);

inline int32_t &seenSlot() {
    static int32_t value = 0;
    return value;
}

inline int32_t lastSeen() { return seenSlot(); }

inline void record(int32_t value) { seenSlot() = value; }

inline void recordTwice(int32_t value) { seenSlot() = value * 2; }

// Reseats the caller's pointer
inline void replace(Handler *&slot) { slot = recordTwice; }

// Calls through the caller's pointer, and cannot reseat it
inline void observe(Handler *const &slot) { slot(5); }
