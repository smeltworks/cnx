// A body with a label: the order its calls run in is not its text's
void wake(void);
void work(void);

void jumpEntry(void)
{
    wake();
again:
    work();
    goto again;
}
