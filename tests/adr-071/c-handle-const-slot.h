/* Helper (not a test): a C handle, and pointers to one the callee stores
   through or does not */
#ifndef C_HANDLE_CONST_SLOT_H
#define C_HANDLE_CONST_SLOT_H

typedef struct Device Device;

Device *device_open(void);

/* Reads the handle, and stores none: the `const` is on the handle */
void device_peek(Device *const *slot);

/* Stores a handle where the caller's is */
void device_reopen(Device **slot);

#endif
