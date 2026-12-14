# 0001: Android-first PWA

**Context.** The app must work fully offline on her phone, which runs Android. A native app would mean two codebases and store reviews; iPhone Safari limits offline storage and background sync.

**Decision.** Build a Progressive Web App targeted at Chrome on Android, installed from GitHub Pages. No iPhone-specific workarounds for now.

**Consequences.** One web codebase with fast updates and free hosting. Persistent storage, background sync and install prompts behave reliably. iPhone support would need extra work later (storage eviction, no background sync).
