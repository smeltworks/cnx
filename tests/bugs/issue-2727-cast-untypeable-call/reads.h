#ifndef READS_H
#define READS_H

static float reads = 0.0f;

/* Counts each evaluation of NEXT_READ() */
static inline float next_read(void)
{
    reads += 1.0f;
    return reads;
}

/* Issue #2727: a function-like macro, whose value cnx cannot type */
#define NEXT_READ() next_read()

#endif
