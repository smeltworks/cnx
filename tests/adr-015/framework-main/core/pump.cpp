// Calls pump() and then flow() as whole statements of its body
void pump(void);
void flow(void);

void pumpTask(void)
{
    pump();
    flow();
}
