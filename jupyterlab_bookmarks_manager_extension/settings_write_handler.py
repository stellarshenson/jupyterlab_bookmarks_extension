"""POST settings-write: save the panel's settings text only while the file holds the writer's base."""
import json
import os
import tempfile
from pathlib import Path
from typing import Any

import tornado
from jupyter_server.base.handlers import APIHandler

PLUGIN_ID = "@stellarshenson/jupyterlab-bookmarks-manager-extension:plugin"

# The answer to a write while the file holds text the settings API cannot answer.
UNREADABLE = 422


def _settings(lab: Any) -> dict:
    """The lab's settings API answer for the panel's plugin, `raw` and `schema` among its keys."""
    # jupyterlab_server comes with the lab; the package itself imports without it.
    from jupyterlab_server.settings_utils import get_settings

    result, _warnings = get_settings(
        lab.app_settings_dir,
        lab.schemas_dir,
        lab.user_settings_dir,
        schema_name=PLUGIN_ID,
        labextensions_path=lab.extra_labextensions_path + lab.labextensions_path,
    )
    return result


def saved_raw(lab: Any) -> str:
    """The panel's settings text as the lab's settings API answers it.

    Args:
        lab: The lab application, from `web_app.settings["lab"]`.

    Returns:
        The file's text, or `{}` when the file is absent, empty or rejected by the schema.
    """
    return _settings(lab)["raw"]


def settings_path(lab: Any) -> Path:
    """The panel's settings file, where jupyterlab_server reads and writes it."""
    package, plugin = PLUGIN_ID.split(":")
    return Path(lab.user_settings_dir, package, f"{plugin}.jupyterlab-settings")


def unreadable(lab: Any) -> bool:
    """Whether the file holds text the settings API does not answer: not JSON5, or rejected by the
    schema, which the API answers as `{}` like an absent or empty file."""
    try:
        text = settings_path(lab).read_text(encoding="utf-8")
        return bool(text) and saved_raw(lab) != text
    except FileNotFoundError:
        return False
    except (ValueError, tornado.web.HTTPError):
        # Not UTF-8, or not JSON5: the settings API answers 500.
        return True


def replace_file(path: Path, text: str) -> None:
    """Write `text` to a temporary file beside `path` and rename it over `path`, so a stop during the
    write leaves the old text or the new one, never a part of it or an empty file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    descriptor, temporary = tempfile.mkstemp(dir=path.parent, prefix=path.name)
    try:
        with os.fdopen(descriptor, "w", encoding="utf-8") as handle:
            handle.write(text)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary, path)
    finally:
        Path(temporary).unlink(missing_ok=True)


class SettingsWriteHandler(APIHandler):
    """Saves `{"base": <text read>, "raw": <new text>}`: 204 saved, 409 the file holds another text,
    422 the file holds text the settings API cannot answer, so it stays as it is.

    The lab's own PUT has no such check, so two writers that read the same text lose one write.
    The settings API answers `{}` for a file the schema rejects, so a write built on that answer
    would replace every bookmark the file holds. The method is synchronous: no other request of
    this server runs between the compare and the write.
    """

    @tornado.web.authenticated
    def post(self) -> None:
        import json5
        from jsonschema import Draft7Validator, ValidationError

        try:
            body = json.loads(self.request.body)
            base, raw = body["base"], body["raw"]
        except (ValueError, KeyError, TypeError):
            raise tornado.web.HTTPError(400, "Body must be JSON with base and raw")
        if not isinstance(base, str) or not isinstance(raw, str):
            raise tornado.web.HTTPError(400, "base and raw must be strings")
        lab = self.settings["lab"]
        path = settings_path(lab)
        if unreadable(lab):
            raise tornado.web.HTTPError(
                UNREADABLE,
                f"{path} cannot be read: it is not JSON5 or the settings schema rejects it, so "
                "nothing was saved and the file was not changed. Correct the file, then try again.",
            )
        saved = _settings(lab)
        if saved["raw"] != base:
            self.set_status(409)
            self.finish()
            return
        try:
            # A text UTF-8 cannot encode is refused here, before the temporary file is written.
            raw.encode("utf-8")
            Draft7Validator(saved["schema"]).validate(json5.loads(raw))
        except (ValueError, ValidationError) as error:
            raise tornado.web.HTTPError(400, f"The settings text was refused: {error}")
        replace_file(path, raw)
        self.set_status(204)
        self.finish()
