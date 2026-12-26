#ifndef STATES_H
#define STATES_H

typedef enum { state_ready, state_starting, state_stopping, busy } state_t;

enum { off = 9 };

/* A constant that is also a macro of its own name, as glibc declares some */
enum { paused = 7 };
#define paused paused

static const unsigned int running = 4;

#endif
