#!/usr/bin/env python3
"""Decode After Effects .ffx animation presets (RIFX container) into plain JSON.

Format facts verified on Victor's 11 presets (see docs/FINDINGS.md):
  RIFX big-endian, 'FaFX' form. Top 'LIST besc': 'tdsp' lists name the effect chain (tdmn = match names),
  'tdbs' lists hold one property each: tdsn (name, 'Utf8'+len+text), tdb4 (header), cdat (static value, big-endian
  doubles), 'list'>lhd3/ldat (keyframes, 48 bytes each for 1-D), tdum/tduM (min/max).
  Third-party effects use 'sspc' blocks (parT = parameter table incl. 'pdnm' popup items, 'tdgp' = values).
  Animation presets only store animated properties; presets saved from a full effect store all of them.
  Popup values are 1-based indexes into the pdnm '|' list.
Usage: python3 tools/ffx_decode.py FILE.ffx [--json]
Never commit .ffx files; commit only the decoded numbers/specs.
"""
import json
import struct
import sys


def _walk(d, s, e, depth, out):
    while s + 8 <= e:
        t = d[s:s + 4].decode('latin1')
        sz = struct.unpack('>I', d[s + 4:s + 8])[0]
        f = s + 8
        if f + sz > e:
            return
        if t == 'LIST':
            out.append(dict(d=depth, t='LIST', sub=d[f:f + 4].decode('latin1')))
            _walk(d, f + 4, f + sz, depth + 1, out)
        else:
            out.append(dict(d=depth, t=t, sub='', raw=d[f:f + sz]))
        s = f + sz + (sz & 1)


def parse(data):
    if data[:4] != b'RIFX':
        raise ValueError('not a RIFX file')
    out = []
    _walk(data, 12, len(data), 0, out)
    return out


def _cstr(b):
    return b.split(b'\x00')[0].decode('latin1')


def _dbls(b):
    n = len(b) // 8
    return list(struct.unpack('>%dd' % n, b[:n * 8]))


def decode(data):
    out = parse(data)
    n = len(out)
    chain = []
    popups = {}
    rows = []
    last_match = None
    in_part = False
    for k, o in enumerate(out):
        t = o['t']
        if t == 'LIST' and o['sub'] == 'parT':
            in_part = True
        if t == 'LIST' and o['sub'] == 'tdgp' and o['d'] == 2:
            in_part = False
        if t == 'tdmn':
            last_match = _cstr(o['raw'])
        if in_part and t == 'pdnm':
            txt = o['raw'][8:].split(b'\x00')[0].decode('utf8', 'replace') if o['raw'][:4] == b'Utf8' else ''
            if '|' in txt:
                popups[last_match] = [x.strip() for x in txt.split('|')]
        if t == 'LIST' and o['sub'] == 'tdsp':
            j, names = k + 1, []
            while j < n and out[j]['d'] > o['d']:
                if out[j]['t'] == 'tdmn':
                    names.append(_cstr(out[j]['raw']))
                j += 1
            chain.append(names)
        if t == 'LIST' and o['sub'] == 'tdbs':
            p = dict(match=last_match, name=None, static=None, min=None, max=None, keyframes=None)
            j, lhd, ldat = k + 1, None, None
            while j < n and out[j]['d'] > o['d']:
                b = out[j]
                if b['d'] == o['d'] + 1:
                    if b['t'] == 'tdsn':
                        p['name'] = b['raw'][8:].split(b'\x00')[0].decode('utf8', 'replace')
                    elif b['t'] == 'cdat':
                        p['static'] = [x for x in _dbls(b['raw'])[:4]]
                    elif b['t'] == 'tdum':
                        p['min'] = _dbls(b['raw'])[0]
                    elif b['t'] == 'tduM':
                        p['max'] = _dbls(b['raw'])[0]
                if b['t'] == 'ldat':
                    ldat = b['raw']
                if b['t'] == 'lhd3':
                    lhd = b['raw']
                j += 1
            if ldat is not None:
                cnt = max(struct.unpack('>I', lhd[8:12])[0], 1) if lhd else 1
                sz = len(ldat) // cnt
                kfs = []
                for i in range(cnt):
                    it = ldat[i * sz:(i + 1) * sz]
                    kfs.append(dict(time_raw=struct.unpack('>I', it[:4])[0],
                                    interp_in_out=[it[4], it[5]],
                                    value=struct.unpack('>d', it[8:16])[0] if len(it) >= 16 else None))
                p['keyframes'] = kfs
            rows.append(p)
    return dict(chain=chain, popups=popups, params=rows)


def label(pop, p, v):
    opts = pop.get(p['match'])
    if opts and v is not None and 1 <= int(round(v)) <= len(opts):
        return opts[int(round(v)) - 1]
    return None


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    r = decode(open(sys.argv[1], 'rb').read())
    if '--json' in sys.argv:
        print(json.dumps(r, indent=1))
    else:
        print('chain:', [c[1:] for c in r['chain'] if len(c) > 1])
        for p in r['params']:
            if not p['name']:
                continue
            v = p['static'][0] if p['static'] else None
            lab = label(r['popups'], p, v)
            print('%-34s %s %s%s' % (p['name'], v, ('=' + lab) if lab else '',
                                      ' KF ' + str([(k['time_raw'], k['value']) for k in p['keyframes']]) if p['keyframes'] else ''))
