// The entry calls rubricate() through a declaration of a variadic function,
// which no function cnx writes is: in C++ it is another function by the
// name. Then it calls transcribe() again and again.
void rubricate(...);
void transcribe(void);

int scriptoriumEntry(void)
{
    rubricate();
    for (;;) {
        transcribe();
    }
    return 0;
}
