// relight() calls billow() with an argument, through a declaration with no
// prototype, though the program's billow() has no parameter; the entry
// calls billow() and then scour() again and again
void billow();
void scour(void);

void relight(void)
{
    billow(1);
}

int chimneyEntry(void)
{
    billow();
    for (;;) {
        scour();
    }
    return 0;
}
