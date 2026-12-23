// The entry names crush() only as a declarator after another one, in
// `void wash(), crush();`, which declares both functions again and calls
// neither; then it calls wring() again and again
void crush(void);
void wring(void);

int pressingEntry(void)
{
    void wash(), crush();
    for (;;) {
        wring();
    }
    return 0;
}
