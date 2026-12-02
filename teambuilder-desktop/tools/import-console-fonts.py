"""Builds the console-safe number font list (fonts the Team Builder website
saves) from a JAGTOOL gallery: JAGTOOL_GALLERY.txt plus its previews/ folder.

  python tools/import-console-fonts.py <folder with JAGTOOL_GALLERY.txt> [--textures <folder of NUM_Array .dds>]

Writes src/data/console-fonts.json and src/assets/console-previews/NN.jpg
(the jersey renders, cropped to the chest and shrunk to 240 px wide).
Each line of the gallery file is: <nn> TAB <font texture path> TAB <preview png>.

The listed paths are search hints, not exact paths: names can be cut short
(..._NUM_Arra), differ in capitals, or sit under content/ instead of
ContentShared/. Each one is matched against the font paths the app already
knows from real team files (catalog, number previews, tint maps) and the real
path is used ("verified": "path"). Otherwise, if the file name is in the
gallery folder's FONT_PROFILES_CHECKLIST.md (names from real uniform files),
or matches a texture file in --textures, that spelling is used with the
listed folder ("verified": "name"). Anything
else keeps the hint with a repaired ending ("verified": false), and the app
marks it as unconfirmed.
"""
import json
import os
import re
import sys

from PIL import Image

# List entries that name a different file than the one the render shows.
# Checked by eye against the gallery render before adding.
ALIASES = {
    'RICE_Jersey_2023_NUM_Array': 'RICE_Jersey_2021_NUM_Array',  # Rice render = the 2021 texture (notched 8)
}

SCHOOLS = {
    'UAB': 'UAB', 'ODU': 'Old Dominion', 'KENT': 'Kent State', 'CCAR': 'Coastal Carolina', 'LOU': 'Louisville',
    'RICE': 'Rice', 'TXST': 'Texas State', 'JVST': 'Jacksonville State', 'KU': 'Kansas', 'LT': 'Louisiana Tech',
    'FIU': 'FIU', 'UTSA': 'UTSA', 'ARST': 'Arkansas State', 'LIB': 'Liberty', 'BALL': 'Ball State', 'MRSH': 'Marshall',
    'MSU': 'Michigan State',
}
NIKE = {
    'AllLeague': 'All-League', 'AllLeagueShadow': 'All-League Shadow', 'Boulder': 'Boulder', 'Boulder2': 'Boulder 2',
    'Bureau2': 'Bureau 2', 'FullBlock': 'Full Block', 'FullBlock4': 'Full Block 4', 'MichiganState2': 'Michigan State 2',
    'Vapor_Strike': 'Vapor Strike', 'WideAllLeague': 'Wide All-League', 'WideFullBlock': 'Wide Full Block',
}


def label(name):
    """Readable name for a font texture, e.g. 'Kent State (2023)'."""
    if name.startswith('Nike_Jersey_2025_Stroked'):
        key = name[len('Nike_Jersey_2025_Stroked'):].split('_NUM_')[0]
        return f'Nike Stroked {NIKE.get(key, key)}'
    parts = name.split('_')
    if parts[0].lower() == 'standard':  # Standard_jersey_2021_BALL / standard_Jersey_2023_MSU_Stroked
        school = SCHOOLS.get(parts[3].upper(), parts[3])
        extra = ', stroked' if 'Stroked' in parts else ''
        return f'{school} standard ({parts[2]}{extra})'
    school = SCHOOLS.get(parts[0].upper(), parts[0])
    year = parts[2]
    alt = ', alternate' if len(parts) > 3 and parts[3].isdigit() else ''
    return f'{school} ({year}{alt})'


def known_paths(root):
    """Real font texture paths, keyed by lower case, from the app's own data."""
    data = json.load(open(os.path.join(root, 'src', 'data', 'tb-data.json'), encoding='utf-8'))
    extra = json.load(open(os.path.join(root, 'src', 'data', 'extra-fonts.json'), encoding='utf-8'))
    previews = json.load(open(os.path.join(root, 'src', 'assets', 'number-previews', 'index.json'), encoding='utf-8'))
    found = {}
    nf = data['catalog']['numberFonts']
    for f in nf['jersey'] + nf.get('alts', []) + extra.get('fonts', []):
        found.setdefault(f['path'].replace('/uniforms/comp/', '/uniforms/').lower(), f['path'].replace('/uniforms/comp/', '/uniforms/'))
    for key in list(previews) + list(data['numberFontTintChannels']):
        found.setdefault(key.lower(), key)  # lower case only; a catalog spelling wins
    return found


def checklist_names(folder, textures=None):
    """Known font file names, keyed by lower case: the gallery's
    FONT_PROFILES_CHECKLIST.md, then the .dds files in textures (their exact
    spelling wins)."""
    names = {}
    try:
        text = open(os.path.join(folder, 'FONT_PROFILES_CHECKLIST.md'), encoding='utf-8').read()
        names.update({n.lower(): n for n in re.findall(r'`([A-Za-z0-9_]+_NUM_Array)`', text, flags=re.I)})
    except OSError:
        pass
    if textures:
        for f in os.listdir(textures):
            if f.lower().endswith('.dds'):
                names[f[:-4].lower()] = f[:-4]
    return names


def resolve(hint, known, names):
    """(real path, how it was confirmed) for a listed path."""
    name = hint.split('/')[-1]
    name = re.sub(r'_num_arr?a?y?$', '_NUM_Array', name, flags=re.I)  # cut-off endings
    name = next((v for k, v in ALIASES.items() if k.lower() == name.lower()), name)
    folder = hint.rsplit('/', 1)[0]
    tails = [folder]
    for a, b in (('ContentShared/', 'content/'), ('content/', 'ContentShared/')):
        if folder.startswith(a):
            tails.append(b + folder[len(a):])
    for f in tails:
        hit = known.get(f'{f}/{name}'.lower())
        if hit:
            # Some sources only have lower case; keep a readable spelling then.
            if hit == hit.lower():
                hit = f'{f}/{names.get(name.lower(), name)}'
            return hit, 'path'
    if name.lower() in names:
        return f'{folder}/{names[name.lower()]}', 'name'
    return f'{folder}/{name}', False


def main(folder, textures=None):
    root = os.path.join(os.path.dirname(__file__), '..')
    known = known_paths(root)
    names = checklist_names(folder, textures)
    out_dir = os.path.join(root, 'src', 'assets', 'console-previews')
    os.makedirs(out_dir, exist_ok=True)
    fonts = []
    with open(os.path.join(folder, 'JAGTOOL_GALLERY.txt'), encoding='utf-8') as fh:
        for line in fh:
            if not line.strip():
                continue
            nn, hint, preview = line.rstrip('\r\n').split('\t')
            path, verified = resolve(hint, known, names)
            img = Image.open(os.path.join(folder, preview)).convert('RGBA')
            flat = Image.new('RGB', img.size, (255, 255, 255))
            flat.paste(img, mask=img.split()[3])
            w, h = flat.size
            # The renders are a whole jersey; the numbers sit in the middle.
            crop = flat.crop((int(w * 0.18), int(h * 0.22), int(w * 0.82), int(h * 0.74)))
            crop.thumbnail((240, 240), Image.LANCZOS)
            file = f'{nn}.jpg'
            crop.save(os.path.join(out_dir, file), quality=82, optimize=True)
            name = path.split('/')[-1]
            fonts.append({'displayName': name, 'path': path, 'label': label(name), 'preview': file, 'verified': verified, 'listedAs': hint})
    with open(os.path.join(root, 'src', 'data', 'console-fonts.json'), 'w', encoding='utf-8') as fh:
        json.dump({'source': 'JAGTOOL gallery (fonts the Team Builder website saves)', 'fonts': fonts}, fh, indent=1)
    print(f'{len(fonts)} console fonts')
    for f in fonts:
        changed = '' if f['path'] == f['listedAs'] else f"   (listed as {f['listedAs'].split('/')[-1]})"
        mark = {'path': 'path', 'name': 'name', False: '??  '}[f['verified']]
        print(f"  {mark:<5}{f['label']:<40} {f['path']}{changed}")
    count = lambda v: sum(f['verified'] == v for f in fonts)
    print(f"{count('path')} matched a known path, {count('name')} a known file name; {count(False)} unconfirmed (kept as listed, ending repaired)")


if __name__ == '__main__':
    args = sys.argv[1:]
    tex = None
    if '--textures' in args:
        i = args.index('--textures')
        tex = args[i + 1]
        del args[i:i + 2]
    if len(args) != 1:
        sys.exit('usage: python tools/import-console-fonts.py <folder with JAGTOOL_GALLERY.txt> [--textures <folder>]')
    main(args[0], tex)
