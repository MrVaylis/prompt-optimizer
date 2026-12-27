"""Build the Russian site without moving historical Markdown sources or depending on symlinks."""

from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory

from mkdocs.plugins import event_priority

_stage = None


@event_priority(100)
def on_config(config):
    global _stage
    source = Path(config.config_file_path).resolve().parent / "docs"
    if _stage is not None and Path(config.docs_dir) == Path(_stage.name):
        return config

    if _stage is not None:
        _stage.cleanup()
    _stage = TemporaryDirectory(prefix="prompt-optimizer-docs-")
    destination = Path(_stage.name)
    # Keep /en/ paths in Git for tagged releases and raw in-app imports. MkDocs
    # sees one physical source per locale, including on Windows without symlinks.
    for original, locale in (("en", "ru"), ("zh", "zh"), ("assets", "assets")):
        folder = source / original
        if folder.is_symlink() or any(item.is_symlink() for item in folder.rglob("*")):
            raise ValueError(
                f"Only regular documentation sources are supported: {original}"
            )
        copytree(folder, destination / locale)
    config.docs_dir = str(destination)
    if str(source) not in config.watch:
        config.watch.append(str(source))
    return config
