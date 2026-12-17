// A function-try-block's handler may run after any call in its body
void brace(void);
void strike(void);

void tryEntry(void)
try {
    brace();
    strike();
} catch (...) {
}
