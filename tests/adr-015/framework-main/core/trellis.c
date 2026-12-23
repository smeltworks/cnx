// espalierHook() hands bend() to a pointer as a value
void bend(void);
void (*whenBent)(void);

void espalierHook(void)
{
    whenBent = bend;
}
