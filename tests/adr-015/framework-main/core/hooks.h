/* A hook a handler is given to, and a macro naming the handler */
#ifndef HOOKS_H
#define HOOKS_H

void hook(void (*handler)(void));
void rinse(void);
#define RINSE_HANDLER rinse

#endif
