// A call through a namespace names that namespace's function
namespace Vendor {
void prepare(void);
}
void serve(void);

void vendorEntry(void)
{
    Vendor::prepare();
    serve();
}
