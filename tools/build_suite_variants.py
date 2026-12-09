#!/usr/bin/env python3
"""Generate the two 1.4.9 suite variants missing from the historical category releases."""
import argparse
import json
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads(path.read_text())


def write(path, doc):
    path.write_text(json.dumps(doc, indent=2) + '\n')


def param(p):
    t = p['type'].upper()
    out = dict(key=p['id'], label=p['label'], type=t, default=p['default'], group=p['group'])
    if t == 'CHOICE':
        out.update(options=p['options'], min=0, max=len(p['options'])-1, step=1)
    elif t == 'BOOL':
        out.update(min=0, max=1, step=1)
    else:
        out.update(min=p['min'], max=p['max'], step=10**-p.get('decimals', 3))
    return out


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f'expected exactly one match: {old!r}')
    return text.replace(old, new, 1)


def inferno_shader(i, text):
    # No second sampler in .kfpack. Put heat/spark in RG and the separable halo in B.
    if i == 1:
        text = text.replace('uSrcTexelSize', 'uTexelSize')
    if i in (1, 2):
        if i == 2:
            text = replace_once(text, ')).r;', ')).b;')
        return replace_once(text, 'vec4(h / 25.0, 0.0, 0.0, 1.0)',
                            'vec4(texture2D(uTexture, clamp(vTex, 0.0, 1.0)).rg, h / 25.0, 1.0)')
    if i == 3:
        lines = text.splitlines(keepends=True)
        text = ''.join(line for line in lines if not any(k in line for k in ('uAmount', 'uniform sampler2D uPrev;', 'uniform sampler2D uInput;')))
        text = replace_once(text, 'texture2D(uPrev,', 'texture2D(uTexture,')
        return replace_once(text, ')).r;', ')).b;')
    return text


def make(out, category, slug, suite_id, version, effect_id, legacy_id):
    plugin = ROOT / 'packs' / category / slug.removesuffix('-suite')
    manifest = read(plugin / 'source/manifest.json')
    source = plugin / 'source/effects' / effect_id
    pack = out / slug
    dst = pack / 'source/effects' / legacy_id
    if pack.exists():
        shutil.rmtree(pack)
    dst.mkdir(parents=True)
    effect = read(source / 'effect.json')
    meta = dict(id=legacy_id, name=effect['name'], category=effect['category'], expandBounds=0.25,
                parameters=[param(p) for p in effect['params'] if p['id'] != 'amount'], passes=[])
    for i, p in enumerate(effect['passes']):
        name = p['shader'].replace('.frag', '.glsl')
        meta['passes'].append(name)
        text = (source / p['shader']).read_text()
        if effect_id == "ms_crimsonfx" and i == 0:
            text = replace_once(text, "texture2D(uTexture, vTex).a", "crAlphaAt(hp, asp)")
        (dst / name).write_text(inferno_shader(i, text) if effect_id == 'ms_infernofx' else text)
    write(dst / 'effect.json', meta)
    ids = [legacy_id]
    tests = read(plugin / 'test.json')
    tests['effects'][legacy_id] = cfg = tests['effects'].pop(effect_id)
    for v in cfg['states'].values():
        v.pop('amount', None)
    cfg['animation']['state'] = 'default'
    if effect_id == 'ms_crimsonfx':
        # Preserve the original 1.0.0 version of Low JPEG including its effect and parameter IDs.
        for name in ('effect.json', 'shader.glsl'):
            rel = f'packs/stylize/motionsalt-stylize/source/effects/MS_lowjpeg/{name}'
            lowjpeg = dst.parent / 'MS_lowjpeg'
            lowjpeg.mkdir(exist_ok=True)
            (lowjpeg / name).write_bytes(subprocess.check_output(['git', 'show', f'{ROOT_TAG}:{rel}'], cwd=ROOT))
        ids.insert(0, 'MS_lowjpeg')
        tests['allowBlank'] = [item.replace(effect_id, legacy_id) for item in tests['allowBlank']]
    write(pack / 'source/suite.json', dict(id=suite_id, name=manifest['name'], category=effect['category'],
          version=version, author=manifest['author'], description=manifest['description'], minAppVersion='1.4.9', effects=ids))
    write(pack / 'test.json', tests)


ROOT_TAG = 'motionsalt-stylize-v1.0.0'

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output', type=Path, help='scratch directory for generated suite source and tests')
    out = parser.parse_args().output.resolve()
    if (ROOT / 'packs') in (out, *out.parents):
        parser.error('refusing to write generated compatibility source into the canonical packs tree')
    make(out, 'stylize', 'motionsalt-stylize-suite', 'com.motionsalt.stylize', '1.1.0', 'ms_crimsonfx', 'MS_crimsonfx')
    make(out, 'generators', 'motionsalt-generators-suite', 'com.motionsalt.generators', '1.0.0', 'ms_infernofx', 'MS_infernofx')
