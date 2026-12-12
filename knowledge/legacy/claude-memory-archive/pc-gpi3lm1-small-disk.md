> 보관(2026-12-12, 클로드 기억에서 옮김): 지금 지키는 자리 → knowledge/environment-setup.md "노트북 DESKTOP-GPI3LM1"

---
name: pc-gpi3lm1-small-disk
description: "DESKTOP-GPI3LM1 is an AI-work-only laptop with a 221GB disk; keep media off it, Google Drive should stream not mirror"
metadata:
  node_type: memory
  type: project
  originSessionId: 07891fb3-4615-4fd5-9ee3-e58002e62f65
  modified: 2026-11-24T07:01:34.146Z
---

DESKTOP-GPI3LM1 (LG gram) is used only for AI programs (Claude Code, Antigravity, Codex, Chrome) and web browsing — user said so on 2026-11-24. Its C: drive is only 221GB; on 2026-11-24 it had 5.4GB free, and after removing games (Diablo II, Battle.net, Riot), Anaconda, Android SDK, Cursor, iCloud and caches it reached ~66GB free.

**Why:** the user works on two PCs and wants images/videos/chats shared via Google Drive (same account as Google AI Pro, 5TB). Drive on this PC was in *mirror* mode (G:\내 드라이브.lnk → C:\Users\yunyo\내 드라이브), which copies everything to C: and would refill the disk.

**How to apply:** don't plan anything that stores large media on this PC's C: by default; any shared media archive must use Drive *stream* mode. Never put the git repo itself inside Google Drive (corruption risk). Agent chats should be shared as read-only copies, not by syncing ~/.claude or ~/.gemini live. Related: [[feedback_ask-opus-for-hard-judgments]] (handoff notes carry cross-PC context).
