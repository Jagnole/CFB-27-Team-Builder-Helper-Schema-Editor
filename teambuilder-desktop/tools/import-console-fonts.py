"""Builds the console-safe number font list (fonts the Team Builder website
saves) from a JAGTOOL gallery: JAGTOOL_GALLERY.txt plus its previews/ folder.

  python tools/import-console-fonts.py <folder with JAGTOOL_GALLERY.txt>

Writes src/data/console-fonts.json and src/assets/console-previews/NN.jpg
(the jersey renders, cropped to the chest and shrunk to 240 px wide).
Each line of the gallery file is: <nn> TAB <font texture path> TAB <preview png>.
Paths are kept exactly as listed; that's what the website accepts.
"""
import json
import os
import sys

from PIL import Image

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


def main(folder):
    root = os.path.join(os.path.dirname(__file__), '..')
    out_dir = os.path.join(root, 'src', 'assets', 'console-previews')
    os.makedirs(out_dir, exist_ok=True)
    fonts = []
    with open(os.path.join(folder, 'JAGTOOL_GALLERY.txt'), encoding='utf-8') as fh:
        for line in fh:
            if not line.strip():
                continue
            nn, path, preview = line.rstrip('\r\n').split('\t')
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
            fonts.append({'displayName': name, 'path': path, 'label': label(name), 'preview': file})
    with open(os.path.join(root, 'src', 'data', 'console-fonts.json'), 'w', encoding='utf-8') as fh:
        json.dump({'source': 'JAGTOOL gallery (fonts the Team Builder website saves)', 'fonts': fonts}, fh, indent=1)
    print(f'{len(fonts)} console fonts')
    for f in fonts:
        print(f"  {f['label']:<36} {f['displayName']}")


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('usage: python tools/import-console-fonts.py <folder with JAGTOOL_GALLERY.txt>')
    main(sys.argv[1])
