"""Anonymous Windows Job Object: ownership of helpers and every inherited descendant."""
import ctypes
from ctypes import wintypes
import os
import subprocess


class Limits(ctypes.Structure):
    _fields_ = [("process_time", ctypes.c_longlong), ("job_time", ctypes.c_longlong),
                ("flags", wintypes.DWORD), ("min_working_set", ctypes.c_size_t),
                ("max_working_set", ctypes.c_size_t), ("active_limit", wintypes.DWORD),
                ("affinity", ctypes.c_size_t), ("priority", wintypes.DWORD), ("scheduling", wintypes.DWORD)]


class IoCounters(ctypes.Structure):
    _fields_ = [(name, ctypes.c_ulonglong) for name in ("read_ops", "write_ops", "other_ops", "read_bytes", "write_bytes", "other_bytes")]


class ExtendedLimits(ctypes.Structure):
    _fields_ = [("basic", Limits), ("io", IoCounters), ("process_memory", ctypes.c_size_t),
                ("job_memory", ctypes.c_size_t), ("peak_process_memory", ctypes.c_size_t), ("peak_job_memory", ctypes.c_size_t)]


class Accounting(ctypes.Structure):
    _fields_ = [(name, ctypes.c_longlong) for name in ("user", "kernel", "period_user", "period_kernel")] + [
        (name, wintypes.DWORD) for name in ("faults", "total", "active", "terminated")]


def kernel_api():
    if os.name != "nt":
        raise OSError("Windows process ownership is required")
    api = ctypes.WinDLL("kernel32", use_last_error=True)
    api.CreateJobObjectW.argtypes = [ctypes.c_void_p, wintypes.LPCWSTR]
    api.CreateJobObjectW.restype = wintypes.HANDLE
    api.SetInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD]
    api.QueryInformationJobObject.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p, wintypes.DWORD, ctypes.c_void_p]
    api.AssignProcessToJobObject.argtypes = [wintypes.HANDLE, wintypes.HANDLE]
    api.GetCurrentProcess.restype = wintypes.HANDLE
    api.TerminateJobObject.argtypes = [wintypes.HANDLE, wintypes.UINT]
    api.CloseHandle.argtypes = [wintypes.HANDLE]
    return api


def join_inherited_job(handle):
    """Join before starting a service. Parent keeps the only surviving Job handle."""
    api = kernel_api()
    try:
        if not api.AssignProcessToJobObject(handle, api.GetCurrentProcess()):
            raise OSError("Cannot establish service ownership")
    finally:
        api.CloseHandle(handle)


class WindowsJob:
    def __init__(self):
        self.api = kernel_api()
        self.handle = self.api.CreateJobObjectW(None, None)
        if not self.handle:
            raise OSError("Cannot create service job")
        limits = ExtendedLimits()
        limits.basic.flags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        if not self.api.SetInformationJobObject(self.handle, 9, ctypes.byref(limits), ctypes.sizeof(limits)):
            self.close()
            raise OSError("Cannot protect service job")

    def spawn(self, arguments, **kwargs):
        startup = subprocess.STARTUPINFO()
        startup.lpAttributeList = {"handle_list": [self.handle]}
        os.set_handle_inheritable(self.handle, True)
        try:
            return subprocess.Popen(arguments + ["--job-handle", str(self.handle)], startupinfo=startup,
                                    close_fds=True, creationflags=subprocess.CREATE_NEW_PROCESS_GROUP, **kwargs)
        finally:
            os.set_handle_inheritable(self.handle, False)

    def active_count(self):
        if self.handle is None:
            return 0
        info = Accounting()
        if not self.api.QueryInformationJobObject(self.handle, 1, ctypes.byref(info), ctypes.sizeof(info), None):
            raise OSError("Cannot inspect owned service job")
        return info.active

    def terminate(self):
        if self.handle is not None and not self.api.TerminateJobObject(self.handle, 1):
            raise OSError("Cannot terminate owned service job")

    def close(self):
        if self.handle is not None:
            self.api.CloseHandle(self.handle)
            self.handle = None
