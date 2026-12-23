// The entry calls harrow() through a declaration of a variadic function,
// which C23 allows with no parameter before its `...`, and then plough()
// again and again. C has no overloads, so the name means the program's
// function.
void harrow(...);
void plough(void);

int seedbedEntry(void)
{
    harrow();
    for (;;) {
        plough();
    }
    return 0;
}
