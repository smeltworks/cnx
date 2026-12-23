// Calls the program's rise() and rest() by their names at file scope, as `::`
// before each says
void rise(void);
void rest(void);

int scopedEntry(void)
{
    ::rise();
    for (;;) {
        ::rest();
    }
    return 0;
}
