---
description: PlantUML CLI export rule on Windows to prevent Oracle javapath hangs and sandbox jarfile errors
---

# PlantUML Export on Windows (Anti-Hang Rule)

When exporting `.puml` diagrams to `.svg` or `.png` on this Windows machine:

1. **NEVER run bare `java -jar ...`** — `java` on `PATH` resolves to `C:\Program Files\Common Files\Oracle\Java\javapath\java.exe`, which hangs indefinitely (0 output, infinite background task) inside the Windows sandbox.
2. **NEVER run `Get-ChildItem -Recurse` across `$env:USERPROFILE` or `C:\Program Files`** to locate `plantuml.jar`.
3. **Always invoke the real JDK 22 binary directly** with `BypassSandbox: true` (required because `plantuml.jar` lives under `~/.vscode/extensions/` outside the workspace), quoted JVM `-D` flags (Windows PowerShell 5.1 splits unquoted `-Dfoo.bar`), `WaitMsBeforeAsync: 10000`, and `NotificationTimeoutSeconds: 15`:

```powershell
& "C:\Program Files\Java\jdk-22\bin\java.exe" "-XX:-UsePerfData" "-Djava.awt.headless=true" -jar "C:\Users\maria\.vscode\extensions\jebbs.plantuml-2.18.1\plantuml.jar" -tsvg -charset UTF-8 "<path-to-diagram.puml>"
```
