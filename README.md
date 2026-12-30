# CodeShield IDE

CodeShield is a Windows desktop IDE for Java. Open a project, scan a saved file or folder, and follow a warning to its source line. The editor shows a proposed fix alongside the original code so you can review it before saving.

Electron and Monaco provide the editor and terminal. The [CodeShield engine](https://github.com/bhuvan123468/codeshield-engine) checks Java source and requests suggested changes from a local Ollama model. The desktop runs javac separately.

## Run locally

Install Node.js 22.12 or later in the 22.x line, npm and JDK 17. Make sure javac is on PATH. Start the engine on localhost port 8080 for security features. From this repository run

```powershell
npm ci
npm run build
npm start
```

Run `npm run check` for syntax checks and `npm test` for desktop tests.

## From a warning to a saved fix

The Phase 1 demonstration uses a deliberately fake password in VulnerableDemo.java.

### 1. Open the source

![Editor with a credential warning on line 4](docs/editor.png)

### 2. Scan the saved file

The Java check passes, but the dashboard reports a credential finding and scores the file 63/100.

![Initial dashboard showing one finding](docs/scan.png)

### 3. Request a fix

Choose **Auto-fix and validate**. The saved score stays visible while the proposal is prepared.

![Generation and validation in progress](docs/progress.png)

### 4. Review the difference

The proposed revision reads a system property. Check the diff and compiler result before choosing **Apply Fix** or **Discard**.

![Side-by-side Java patch review](docs/review.png)

### 5. Check the saved result

After saving, the IDE scans the file again. This example returns 100/100 with zero matches under the five rules. Application behavior still needs separate testing.

![Dashboard after the saved file was rescanned](docs/rescan.png)
