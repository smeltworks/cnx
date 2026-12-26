#ifndef WRITABLE_TYPEDEF_H
#define WRITABLE_TYPEDEF_H

typedef char plain_char_t;

void put(plain_char_t *text);

/* The `const` is the characters', and `replace_first` writes a pointer to them */
typedef const char *row_t[2];
typedef row_t *row_ref_t;

void replace_first(row_t *row);

#endif
