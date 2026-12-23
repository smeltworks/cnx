#include <string.h>
#include "namer.h"
void c_fill_name(char out[17]) { strcpy(out, "c"); }
const char *c_name(void) { return "c"; }
