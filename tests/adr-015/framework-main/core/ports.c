// Names tether() as a C framework may: a member of a typedef'd structure, as
// ST's USB host library's usbh_def.h names setup, and a declaration's
// parameter. Names drift() as a function's parameter and a local. A call at
// file scope reaches none of them, beside an entry that calls tether() and
// then drift().
typedef struct {
    int kind;
    int tether;
} Control;

void configure(int tether);
void tether(void);
void drift(void);

int scaled(int drift)
{
    return drift * 2;
}

int counted(void)
{
    int total = 0;
    for (int drift = 0; drift < 4; drift++) {
        total += drift;
    }
    return total;
}

int portsEntry(void)
{
    tether();
    for (;;) {
        drift();
    }
    return 0;
}
