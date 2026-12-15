// Helper (not a test): a header pointer, and parameters that read a pointer
// or may store a new one through its address
#pragma once
#include <stdio.h>

extern const char *c_text;
void reset_text(const char **slot);
void use_text(const char *text);
void peek_text(const char *const *slot);
const char *find_text(void);

void file_use(FILE *file);
void file_reopen(FILE **slot);
void file_peek(FILE *const *slot);
