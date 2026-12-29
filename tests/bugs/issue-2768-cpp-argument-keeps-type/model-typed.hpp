#ifndef ISSUE_2768_MODEL_TYPED_HPP
#define ISSUE_2768_MODEL_TYPED_HPP

/* A value of a type the target's data model sizes: 64 bits on every target,
 * and a `uint64_t` only where that is an `unsigned long long` too */
inline unsigned long long modelWide() { return 2ULL; }

#endif
