#!/usr/bin/env python3
"""Patch shared player defects without changing generated story or animation data.

Safe for release directories cloned with cp -al: writes always replace an inode.
Usage: python3 deploy/patch-player-runtime.py [scene-app-directory]
"""
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile


CAMERA_HELPER = '''  function cameraFrames(cameraDirection) {
    const validTransform = (value) => typeof value === "string" && CSS.supports("transform", value);
    const from = validTransform(cameraDirection?.from) ? cameraDirection.from : "none";
    const to = validTransform(cameraDirection?.to) ? cameraDirection.to : from;
    return [{ offset: 0, transform: from }, { offset: 1, transform: to }];
  }
'''
MOBILE_STYLE = '<style id="dianjing-mobile-return-space">@media(max-width:700px){body{padding-top:46px;box-sizing:border-box}}</style>'
FAVICON = '<link rel="icon" href="data:," />'


def replace_file(path, contents):
    descriptor, temporary = tempfile.mkstemp(prefix=path.name + ".patch-", dir=str(path.parent))
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as output:
            output.write(contents)
        os.chmod(temporary, path.stat().st_mode & 0o777)
        os.replace(temporary, str(path))
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)


def patch_script(original):
    first_line, separator, runtime = original.partition("\n")
    if not separator:
        return original
    # Every player keeps its DATA declaration untouched, including approved rigs.
    patched = runtime.replace(
        "[{ transform: scene.camera.from }, { transform: scene.camera.to }]",
        "cameraFrames(scene.camera)",
    ).replace("scene.camera.easing)", "scene.camera?.easing)")
    patched = patched.replace(
        "[{offset:0,transform:s.camera.from},{offset:1,transform:s.camera.to}]",
        "cameraFrames(s.camera)",
    ).replace("s.camera.easing||'ease-in-out'", "s.camera?.easing||'ease-in-out'")
    if patched != runtime and "function cameraFrames(" not in patched:
        if "  function runAnimation(" in patched:
            patched = patched.replace("  function runAnimation(", CAMERA_HELPER + "  function runAnimation(", 1)
        elif "function animate(" in patched:
            patched = patched.replace("function animate(", CAMERA_HELPER + "function animate(", 1)
        else:
            raise ValueError("Camera call found without a recognized runtime insertion point")
    result = first_line + separator + patched
    assert hashlib.sha256(first_line.encode()).digest() == hashlib.sha256(result.partition("\n")[0].encode()).digest()
    return result


def patch_html(original):
    patched = original
    if not re.search(r'<link\b[^>]*\brel=["\'](?:shortcut )?icon["\']', patched, re.I):
        patched = patched.replace("</head>", FAVICON + "\n</head>", 1)
    if 'id="dianjing-return"' in patched and 'id="dianjing-mobile-return-space"' not in patched:
        patched = patched.replace("</head>", MOBILE_STYLE + "\n</head>", 1)
    return patched


def main():
    app = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent
    changed = []
    inspected = 0
    for folder in ("generated-shadowplays", "shadow-experiences"):
        public_folder = app / "public" / folder
        if not public_folder.exists():
            continue
        for path in sorted(public_folder.rglob("*")):
            if not path.is_file() or path.name not in ("script.js", "index.html"):
                continue
            inspected += 1
            original = path.read_text(encoding="utf-8")
            patched = patch_script(original) if path.name == "script.js" else patch_html(original)
            if patched != original:
                replace_file(path, patched)
                changed.append(str(path.relative_to(app)))
    print(json.dumps({"inspected": inspected, "changed": changed}, ensure_ascii=False))


if __name__ == "__main__":
    main()
