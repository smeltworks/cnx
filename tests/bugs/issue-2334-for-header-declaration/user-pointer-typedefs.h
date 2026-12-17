#ifndef USER_POINTER_TYPEDEFS_H
#define USER_POINTER_TYPEDEFS_H
/* #2334: a C typedef that names a pointer type */
typedef void *vhandle_t;
typedef vhandle_t vh2_t; /* a typedef OF a pointer typedef: no `*` of its own */
typedef int *intp_t;
typedef void (*isr_t)(void);

static int user_slot;
static void user_isr(void) {}
static inline vhandle_t user_handle(void) { return &user_slot; }
static inline intp_t user_int(void) { return &user_slot; }
static inline isr_t user_pick_isr(void) { return user_isr; }
#endif
