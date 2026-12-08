#!/usr/bin/env python3
"""Read-only FFX evidence inventory. Never infer controls from opaque payloads."""
import argparse
import hashlib
import json
import re
from pathlib import Path

ASCII = re.compile(rb'[\x20-\x7e]{5,}')
UTF16 = {byteorder: re.compile(pattern) for byteorder, pattern in (
    ('utf-16-be', rb'(?:\x00[\x20-\x7e]){5,}'),
    ('utf-16-le', rb'(?:[\x20-\x7e]\x00){5,}'))}


def inspect(data):
    out = {'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data),
           'form': None, 'chunks': [], 'warnings': [], 'candidate_strings': []}
    endian = {b'RIFF': 'little', b'RIFX': 'big'}.get(data[:4])

    def walk(start, end, parent, depth=0):
        if depth > 32:
            out['warnings'].append(f'Container nesting limit reached at {start}')
            return
        while start + 8 <= end:
            tag = data[start:start + 4].decode('ascii', 'replace')
            size = int.from_bytes(data[start + 4:start + 8], endian)
            first = start + 8
            limit = first + size
            if limit > end:
                out['warnings'].append(f'Chunk {tag!r} at {start} exceeds parent bounds')
                return
            subtype = data[first:first + 4].decode('ascii', 'replace') if tag == 'LIST' and size >= 4 else None
            out['chunks'].append({'id': tag, 'offset': start, 'size': size, 'parent_offset': parent, 'form': subtype})
            if subtype is not None:
                walk(first + 4, limit, start, depth + 1)
            start = limit + (size & 1)
        if start != end:
            out['warnings'].append(f'Unparsed bytes or missing padding at container end {end}')

    if endian and len(data) >= 12:
        out['form'] = data[8:12].decode('ascii', 'replace')
        declared_end = 8 + int.from_bytes(data[4:8], endian)
        if declared_end != len(data):
            out['warnings'].append(f'Declared end {declared_end} differs from file size {len(data)}')
        if declared_end >= 12:
            walk(12, min(len(data), declared_end), None)
    else:
        out['warnings'].append('Not a complete RIFF/RIFX header; reporting candidate strings only')
    for label, rx in {'ascii': ASCII, **UTF16}.items():
        for m in rx.finditer(data):
            out['candidate_strings'].append({'offset': m.start(), 'encoding': label, 'text': m.group().decode(label)})
    out['candidate_strings'].sort(key=lambda r: (r['offset'], r['encoding']))
    return out


def compare(a, b):
    ranges = []
    for i in range(min(len(a), len(b))):
        if a[i] != b[i]:
            if ranges and ranges[-1][1] == i:
                ranges[-1][1] += 1
            else:
                ranges.append([i, i + 1])
    return {'same_size': len(a) == len(b), 'identical': a == b,
            'differing_aligned_ranges': ranges, 'unpaired_tail_bytes': abs(len(a) - len(b))}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('files', nargs='+', type=Path)
    p.add_argument('--compare', action='store_true', help='compare two files by aligned byte offset')
    args = p.parse_args()
    if args.compare and len(args.files) != 2:
        p.error('--compare needs exactly two files')
    raw = [f.read_bytes() for f in args.files]
    obj = {'files': [{'file': f.name, **inspect(data)} for f, data in zip(args.files, raw)]}
    if args.compare:
        obj['compare'] = compare(*raw)
    print(json.dumps(obj, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
