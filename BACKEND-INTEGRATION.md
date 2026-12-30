
# CodeShield backend integration

The native desktop IDE in D:\codeshield-desktop connects to D:\codeshield-engine. The engine now collects detector findings in memory, validates proposals without persistence, and transactionally replaces saved-file findings. Database configuration is unchanged; H2 and Spring Boot test dependencies are test-scoped.

## Use it

1. Open a Java file.
2. Click the shield icon in the activity bar to open Security Dashboard.
3. Click Scan file. The IDE saves that file and scans its absolute path.
4. Findings show line, type, severity, CVSS and CWE. Click a finding to jump to its squiggled line. Findings also appear in Problems and the status bar.
5. Click Auto-fix and validate, or use the CodeShield quick fix on a diagnostic. The highest-CVSS finding from the fresh scan is targeted.
6. Review original and proposed code in the diff. The card shows the engine's safety score (0–100), status and Java compiler result.
7. Apply Fix saves the proposed file and re-scans. Ctrl+Z restores the previous editor contents. Discard keeps the original unchanged. Patches needing review use Apply Anyway and require confirmation.

Edits clear outdated security diagnostics. Results and patch suggestions are not restored across IDE restarts; scan again after reopening. The shared editor model keeps split panes synchronized.

Settings (Ctrl+,) has a CodeShield connection section:

- Backend URL: http://127.0.0.1:8080
- Ollama URL: http://127.0.0.1:11434
- Timeout: 120 seconds, configurable from 5 to 600
- AI provider: Local Ollama for the current backend; Backend-managed API skips the Ollama preflight when the backend is changed to another provider.

These settings are saved locally in the IDE user-data directory as codeshield-connection.json. No API keys or passwords are stored in the IDE source. Backend requests run in Electron's main process; renderer CSP and context isolation remain enabled. Cancellation aborts the IDE's HTTP requests; a Spring/Ollama task already started on the server may still finish.

## API flow

- Connection: GET /api/vulnerabilities
- Scan: GET baseline findings, POST /api/scan, GET /api/vulnerabilities
- Fix: optional Ollama GET /api/tags with a 2.5-second timeout, fresh scan, POST /api/generate-fix with the whole file, POST /api/validate-patch
- Normal Apply Fix requires SAFE, a valid numeric score from 80 through 100, confirmation that the original vulnerability is fixed, exactly zero remaining findings, and a passing javac check of the proposed full file. Any remaining finding uses Apply Anyway with explicit confirmation, including a legacy SAFE response with score 82 and one finding. Missing or invalid scores/counts also require review.

The current backend asks the model for a full file, so this integration reviews/replaces the full document, not an inferred statement range. Changes are applied through Monaco's undo stack.

## Backend compatibility findings

ScanService parses and collects all five detectors’ findings before changing stored results. A successful saved-file scan deletes previous findings for that exact path and saves the new set in one transaction; a clean scan clears that path’s previous findings. Parse/read failures preserve the last successful scan, and persistence failures roll back replacement. The IDE still compares before/after IDs, normalizes paths, and deduplicates type + line for compatibility with older backends. Concurrent clients still need scan IDs or per-scan queries for reliable result attribution.

/api/smart-fix now reads the current findings after a successful persisted scan for its path. The IDE uses its fresh-scan findings with generate-fix and validate-patch.

PatchValidationService scans proposal source in memory without creating temporary files or reading/writing repository findings. Malformed Java returns ERROR with score 0. A proposal with any remaining finding cannot receive SAFE: it receives NEEDS REVIEW, or UNSAFE when the score is below 50. For example, one remaining medium XSS finding can still score 82/100, but requires review. A clean proposal receives SAFE and 100/100. The IDE separately checks javac. These scores reflect the configured syntax rules and do not prove security or runtime correctness; project dependency resolution remains limited to the IDE's existing simple-Java support.

Separate follow-ups remain: reduce XSS false positives (the rule currently also matches standard-output logging), enforce approved workspace paths and authentication on the backend, and improve Java resolution on Windows. Other backend improvements include a health endpoint, scan IDs/per-scan queries, generation-failure propagation in combined endpoints, and server-side AI timeouts/cancellation.

## Start and verify

Earlier live checks recorded below used the actual MySQL service, compiled Spring backend, and installed llama3.2 model. Those are historical results. The 25 November 2026 patch verification used isolated H2 integration tests and simulated desktop interfaces; it did not verify native Electron UI or the live Spring HTTP → MySQL/Ollama flow.

The backend was launched from its existing target/classes and cached Maven runtime dependencies, using the local file D:\codeshield-desktop\.engine-runtime\java.args. Runtime logs and arguments are ignored by source control. If it is stopped, on this laptop you can run:

    cd D:\codeshield-engine
    java '@D:/codeshield-desktop/.engine-runtime/java.args'

This command uses existing compiled classes. After editing backend sources, build/run CodeShieldApplication through Eclipse or your normal backend workflow instead. Alternatively, in Eclipse open CodeShieldApplication.java and choose Run As > Java Application. Do not start another backend while port 8080 is already occupied.

For the IDE:

    cd D:\codeshield-desktop
    npm run check
    npm run test:engine
    npm test
    npm run build
    npm start

Run `mvn package` in D:\codeshield-engine to compile for Java 17, run the eight H2 integration tests, and package the engine. Select an installed JDK directly for JAVA_HOME/PATH if the Windows Java shim fails. H2 tests never use the configured MySQL database.

The reusable desktop tests are in tests/*.test.cjs and tests/security-workspace.test.mjs; `npm test` runs all of them. The renderer test simulates DOM, Monaco, compiler and backend interfaces while exercising the real patch preview and apply handlers. The local live check .verify-engine-live.cjs uses an isolated IDE profile and disposable Java files. It exercises the real database/API and can leave sample finding rows whose file paths are under .engine-smoke-*.

## Files

Added: electron/engine-client.cjs, electron/engine.cjs, src/security-workspace.js, tests/engine-client.test.cjs, BACKEND-INTEGRATION.md.
Updated: electron/main.cjs, electron/preload.cjs, src/main.js, src/workbench-controls.js, src/style.css, package.json, README.md, .gitignore.

Historical live verification passed with the Java compiler gate enabled: real MySQL findings, severity squiggles, repeat-scan filtering, review/discard of bad model output, successful Ollama patch generation and validation, compiler pass, Apply and clean re-scan, Ctrl+Z recovery, and offline recovery. The model can still return poor suggestions; review remains required.


## Generated Java filename preservation
The exact reported issue was an AI patch declaring public class SecureDemo for VulnerableDemo.java. A copy reproduced the javac filename error; preserving VulnerableDemo removed it. The IDE now normalizes the generated top-level name and corresponding Java identifiers before backend validation. Strings/comments are preserved; duplicate or ambiguous top-level types are rejected. Both diff panes show the destination filename, and review reasons appear beside Apply Anyway and on the Dashboard. Discarding or starting another scan clears the old score. Tests passed for constructors/references, comments/text blocks, helper types, validation ordering and the real compiler-checked Apply Fix UI. No backend source changes were needed.


## AI errors and saved-file re-scoring
AI compiler diagnostics now appear as clickable messages and squiggles on the proposed side of the patch diff. The proposal score remains separate from a new Current saved file score card. Every manual Scan file action and automatic post-Apply scan calls scan plus validate-patch on the saved source, then checks Java compilation. It does not invoke Ollama. Scores are cleared when the editor changes; the original vulnerability type is retained as the validation reference after applying its fix. A real sample verified 63/100 with one finding before Apply, 100/100 with zero findings afterward, and a fresh 100/100 on another manual scan. That earlier saved-file scoring check did not change backend source; the engine patch described above was applied afterward.

