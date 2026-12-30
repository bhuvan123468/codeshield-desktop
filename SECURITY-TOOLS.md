# Standalone security tools

Added to the existing Security Dashboard and command palette. The editor, terminal, Java compiler, model-name preservation, patch diff, review gate, and existing backend request flow remain in place.

- Scan project: checks saved Java files under the opened folder. Skips build/dependency folders and unsaved tabs. Cancel keeps completed results and shows skipped/failed files.
- Scan on save: opt-in checkbox; waits for active security work, then scans a saved Java tab without invoking AI.
- Explain / Ignore: controls beside each finding. An ignore requires a reason and matches a SHA-256 fingerprint of the file, type, line and source-line text. Changed findings must be reviewed again. Ignoring affects visible diagnostics, not the score or exported findings.
- Scan history: up to 100 local snapshots with unique IDs, file/project paths, findings, score and compiler outcome. Stored in this app profile; not MySQL scan-history tables. Older scans may be trimmed to keep storage bounded.
- Before / after: compares the last two recorded scans for the active file.
- Export CSV: native Save dialog exports the active file's latest scan, findings and patch decisions. Spreadsheet formula prefixes are neutralized. PDF export is not included.
- Patch history: up to 100 applied/discarded decisions, including score and compiler outcome; source code is not persisted in history.
- Undo last fix: session-only backup. Refuses to overwrite later editor or disk changes; otherwise uses the normal editor undo stack, saves and re-scans.
- Severity summary: counts visible critical/high/medium/low findings for the current file. Existing detailed compiler and patch validation cards remain intact.

Backups of changed existing files: `.security-tools-backup-20261106/`.

Checks: `npm run check`, `npm run test:engine`, `node --test tests/security-tools.test.cjs`, `npm run build`. The isolated UI check uses fixture backend responses and a temporary profile; it is not a live Ollama quality test. It exercises scan, ignore/restore, project traversal, CSV, comparison, scan-on-save, existing patch apply, undo, cancellation, and restart persistence.

Restart CodeShield IDE normally to load the updated build. Normal closing preserves its existing session/draft recovery behavior.

## Interactive dashboard
Click a severity card to filter findings. Search by type, line or description, sort by risk/line/type, and use All findings to reset. The score ring shows the current saved-file result. Select a timeline bar to inspect a historical scan. Workspace tools and existing validation cards remain available. Compact layouts stack panels; reduced-motion preferences are respected. Dashboard backups: .dashboard-backup-20261106.

