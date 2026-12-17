// Calls hoist() only when the left operand of || is false
extern int raised;
void hoist(void);
void lower(void);

void hoistEntry(void)
{
    raised || hoist();
    lower();
}
