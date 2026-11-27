"""Build build/RapDraft.rbxlx from src/ without Rojo (mirrors default.project.json).

Usage: python3 tools/build_place.py [out_path]
"""
import sys
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
_ref = 0


def ref():
    global _ref
    _ref += 1
    return f"RBX{_ref:08X}"


def item(cls, name, children="", source=None):
    props = f'<string name="Name">{escape(name)}</string>'
    if source is not None:
        props += f'<ProtectedString name="Source"><![CDATA[{source.replace("]]>", "]]]]><![CDATA[>")}]]></ProtectedString>'
    return f'<Item class="{cls}" referent="{ref()}"><Properties>{props}</Properties>{children}</Item>'


def script_class(path):
    n = path.name
    if n.endswith(".server.luau"):
        return "Script", n[: -len(".server.luau")]
    if n.endswith(".client.luau"):
        return "LocalScript", n[: -len(".client.luau")]
    return "ModuleScript", n[: -len(".luau")]


def build_dir(path, name):
    """Directory -> Folder, or a script if it has an init file (Rojo semantics)."""
    init = None
    for cand in ("init.server.luau", "init.client.luau", "init.luau"):
        if (path / cand).exists():
            init = path / cand
    kids = []
    for child in sorted(path.iterdir()):
        if child == init:
            continue
        if child.is_dir():
            kids.append(build_dir(child, child.name))
        elif child.suffix == ".luau":
            cls, nm = script_class(child)
            kids.append(item(cls, nm, source=child.read_text()))
    body = "".join(kids)
    if init:
        cls, _ = script_class(init)
        return item(cls, name, body, init.read_text())
    return item("Folder", name, body)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "build" / "RapDraft.rbxlx"
    out.parent.mkdir(parents=True, exist_ok=True)
    services = [
        item("Workspace", "Workspace"),
        item("ReplicatedStorage", "ReplicatedStorage", build_dir(SRC / "shared", "Shared")),
        item("ServerScriptService", "ServerScriptService", build_dir(SRC / "server", "Server")),
        item(
            "StarterPlayer",
            "StarterPlayer",
            item("StarterPlayerScripts", "StarterPlayerScripts", build_dir(SRC / "client", "Client")),
        ),
    ]
    out.write_text('<roblox version="4">' + "".join(services) + "</roblox>")
    print(f"wrote {out} ({out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
