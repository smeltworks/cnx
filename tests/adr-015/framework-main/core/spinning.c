// The file declares ply() with its name in parentheses, which declares the
// program's function, beside an entry that calls ply() and then skein() again
// and again
void (ply)(void);
void skein(void);

int spinningEntry(void)
{
    ply();
    for (;;) {
        skein();
    }
    return 0;
}
