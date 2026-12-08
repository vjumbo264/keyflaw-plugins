"""Repository categories and their shared Keyflaw shelf mapping."""
import json
import re

from .common import REPO
from .kfplug import CATS as PLUGIN_CATEGORIES


def load_categories():
    categories = json.loads((REPO / 'categories.json').read_text(encoding='utf-8'))
    for slug, info in categories.items():
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', slug) or not info.get('name'):
            raise SystemExit(f'Invalid category: {slug!r}')
        if slug == 'utilities':
            if info['keyflaw'] is not None:
                raise SystemExit('Utilities cannot be importable')
        elif info['keyflaw'] not in PLUGIN_CATEGORIES:
            raise SystemExit(f'{slug}: invalid Keyflaw category {info["keyflaw"]!r}')
    return categories
