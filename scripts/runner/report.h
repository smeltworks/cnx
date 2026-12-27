#ifndef CNX_TEST_REPORT_H
#define CNX_TEST_REPORT_H

#include <stdint.h>

/* The global main calls this after each test, in the tests' order. */
void report(uint32_t result);

#endif
