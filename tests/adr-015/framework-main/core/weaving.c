// The file keeps a pointer to a function named warp, its name in parentheses;
// the entry calls it and then weft() again and again
typedef void (*Shuttle)(void);
void weft(void);

static void heddle(void) {}
static Shuttle (warp) = heddle;

int weavingEntry(void)
{
    warp();
    for (;;) {
        weft();
    }
    return 0;
}
