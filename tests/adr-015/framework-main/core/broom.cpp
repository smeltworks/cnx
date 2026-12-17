// Calls the C names of two scope functions; one is private to its file
void Broom__ready(void);
void Broom__finish(void);

void broomEntry(void)
{
    Broom__ready();
    Broom__finish();
}
