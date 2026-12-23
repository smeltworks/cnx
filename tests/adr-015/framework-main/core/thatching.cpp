// The file declares bundle() a second time with its name in parentheses, which
// declares the same function, beside an entry that calls bundle() and then
// ridge() again and again
void bundle(void);
void ridge(void);

void (bundle)(void);

int thatchingEntry(void)
{
    bundle();
    for (;;) {
        ridge();
    }
    return 0;
}
