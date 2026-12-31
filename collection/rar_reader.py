"""Read RAR entries in memory using the host libarchive. Never unpack paths."""
import ctypes as c
import os
import stat


def entries(path, accept, limit):
    lib = c.CDLL('libarchive.so.13')
    ptr, num = c.c_void_p, c.c_int
    def bind(name, result, *args):
        fn = getattr(lib, 'archive_' + name)
        fn.restype, fn.argtypes = result, args
        return fn
    create = bind('read_new', ptr)
    release = bind('read_free', num, ptr)
    begin = bind('read_open_filename', num, ptr, c.c_char_p, c.c_size_t)
    header = bind('read_next_header', num, ptr, c.POINTER(ptr))
    name = bind('entry_pathname', c.c_char_p, ptr)
    kind = bind('entry_filetype', c.c_uint, ptr)
    size = bind('entry_size', c.c_int64, ptr)
    read = bind('read_data', c.c_ssize_t, ptr, ptr, c.c_size_t)
    archive = create()
    if not archive:
        raise ValueError()
    try:
        for fmt in ('rar','rar5'):
            if bind('read_support_format_'+fmt, num, ptr)(archive) < 0:
                raise ValueError()
        if begin(archive, os.fsencode(str(path)), 65536) != 0:
            raise ValueError()
        entry = ptr()
        for index in range(501):
            status = header(archive, c.byref(entry))
            if status == 1:
                return
            if status != 0 or index == 500:
                raise ValueError()
            if not stat.S_ISREG(kind(entry)):
                continue
            suffix = accept(os.fsdecode(name(entry)))
            if not suffix:
                continue
            length = size(entry)
            if length < 0 or length > limit:
                yield suffix, None
                continue
            buf = c.create_string_buffer(length + 1)
            count = read(archive, buf, length + 1)
            if count != length:
                raise ValueError()
            limit -= count
            yield suffix, buf.raw[:count]
    finally:
        release(archive)
