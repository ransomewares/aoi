"""Stop a disposable worker if the desktop process exits unexpectedly."""
import ctypes
import os
import runpy
import sys
import threading

kernel = ctypes.WinDLL("kernel32")
kernel.OpenProcess.restype = ctypes.c_void_p
parent = kernel.OpenProcess(0x00100000, False, int(os.environ["AOI_PARENT"]))


def watch():
    kernel.WaitForSingleObject(ctypes.c_void_p(parent), 0xffffffff)
    os._exit(1)


if not parent:
    sys.exit(1)
threading.Thread(target=watch, daemon=True).start()
sys.argv.pop(0)
runpy.run_path(sys.argv[0], run_name="__main__")
