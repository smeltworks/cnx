#ifndef CALLBACK_OVERLOADS_PICKED_H
#define CALLBACK_OVERLOADS_PICKED_H
#include <stdint.h>
/* Overloads, which only C++ compiles: cnx reads the header as C, since
   nothing in it is C++ syntax, and a C++ run takes each parameter list as an
   overload (#2780) */
uint64_t overloads_picked_first(void);
uint64_t overloads_picked_first(int which);
uint64_t overloads_picked_second(void);
uint64_t overloads_picked_second(int which);
/* One function: a name nothing need pick */
uint64_t overloads_picked_single(void);
/* A pointer to a function, by a typedef and by its own declarator */
typedef uint64_t (*overloads_picked_hook_t)(void);
extern overloads_picked_hook_t overloads_picked_hook;
extern uint64_t (*overloads_picked_bare_hook)(void);
#endif
