// The entry calls lash() and then sway() again and again; trellisHook(), in
// the same file, hands lash() to a pointer as a value
void lash(void);
void sway(void);
void (*whenLashed)(void);

void trellisHook(void)
{
    whenLashed = lash;
}

int vineyardEntry(void)
{
    lash();
    for (;;) {
        sway();
    }
    return 0;
}
