#ifndef SHAPE_H
#define SHAPE_H
#include <stdint.h>
typedef struct point_t { uint16_t x; uint16_t y; } point_t;
typedef void (*value_cb_t)(point_t);      /* control: typedef of a function pointer */
typedef void value_fn_t(point_t);         /* a function type */
typedef value_fn_t *value_fn_ptr_t;       /* typedef of a pointer to the function type */
static inline void set_control(value_cb_t cb) { point_t p = {5, 0}; cb(p); }
static inline void set_fn_itself(value_fn_t cb) { point_t p = {5, 0}; cb(p); }
static inline void set_fn_ptr_typedef(value_fn_ptr_t cb) { point_t p = {5, 0}; cb(p); }
static inline void set_fn_ptr_typedef_const(const value_fn_ptr_t cb) { point_t p = {5, 0}; cb(p); }
static inline void set_fn_type_ptr(value_fn_t *cb) { point_t p = {5, 0}; cb(p); }
static inline void set_raw(void (*cb)(point_t)) { point_t p = {5, 0}; cb(p); }
#endif
