# FINDINGS

Append-only log of discoveries, failures (exact errors) and decisions. Newest at the bottom.

## 2026-12-05 session 1
- Skill upload `keyflaw-effect-builder.zip` contains a single file, `keyflaw-effect-builder/SKILL.md` (71 KB). No separate scripts: `kfpack_build.py` and `kfplug_build.py` exist only as code blocks inside SKILL.md (sections 8 and P8).
- Repo `vjumbo264/keyflaw-plugins` did not exist (HTTP 404); created public via `POST /user/repos` (HTTP 201). Token verified with `GET /user` -> login `vjumbo264`.
- DECISION: the build prompt delivered to me contains the live PAT. `docs/BUILD_PROMPT.md` is stored with that line redacted.
- Sandbox: Python 3.12, Node 22, root, Xvfb + Mesa EGL/GLES libs present, network limited to github/npm/pypi/ubuntu mirrors.
