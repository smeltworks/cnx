// The entry names clip() only as a declarator after another one, in
// `Tool (shear)(void), clip(void);`, whose type `Tool` a typedef names, so
// it declares both functions again and calls neither; then it calls comb()
// again and again
void clip(void);
void comb(void);

typedef void Tool;

int shearingEntry(void)
{
    Tool (shear)(void), clip(void);
    for (;;) {
        comb();
    }
    return 0;
}
