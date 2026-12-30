import json, os, re, sys, urllib.request

log_path, rc, repo, sha = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
raw = open(log_path, encoding="utf-8", errors="ignore").read()
# Keep PASS/FAIL lines and TOTAL summary cleanly
lines = [l for l in raw.splitlines() if re.search(r"^(PASS:|FAIL:|TOTAL:|Error:|AssertionError|.*emulator)", l)]
body = "\n".join(lines[-80:]) if lines else raw[-3000:]
msg = f"### Official Firestore Emulator v4.1.0 Results (exit={rc})\n\n```\n{body}\n```"
url = f"https://api.github.com/repos/{repo}/commits/{sha}/comments"
req = urllib.request.Request(
    url,
    data=json.dumps({"body": msg}).encode("utf-8"),
    headers={
        "Authorization": f"Bearer {os.environ['GH_TOKEN']}",
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "brahmin-ekta-ci",
    },
    method="POST",
)
with urllib.request.urlopen(req, timeout=20) as resp:
    print("POSTED_COMMENT_STATUS:", resp.status)
