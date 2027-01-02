/**
 * A typedef of this header's own that GCC's `mode` attribute types: one
 * byte wide, whatever `unsigned int` says.
 */
#ifndef MODE_ATTRIBUTE_VALUE_H
#define MODE_ATTRIBUTE_VALUE_H

typedef unsigned int mode_small_t __attribute__((__mode__(__QI__)));

extern mode_small_t mode_level;

/* One more than `mode_level` */
mode_small_t mode_next(void);

#endif /* MODE_ATTRIBUTE_VALUE_H */
