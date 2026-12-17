// Hands flow() to a function as a value, which may call it at any time
void flow(void);
void hook(void (*handler)(void));

void hookFlow(void)
{
    hook(flow);
}
