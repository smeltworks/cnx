// A C file names a type `new`, a word only C++ keeps, and its entry declares
// the program's mould() by it, as returning a pointer, without calling it,
// before it calls snuff()
typedef struct Batch new;

void snuff(void);

void chandleryEntry(void)
{
    extern new *mould();
    snuff();
}
