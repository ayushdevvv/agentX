#!/usr/bin/env python3
"""Point both Vercel config locations at the new HTTPS Lightsail API origin."""
from __future__ import annotations
import json
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit("Usage: python aws-lightsail/update-vercel-proxy.py https://YOUR-AWS-API-HOST")
origin = sys.argv[1].strip().rstrip("/")
if not origin.startswith("https://") or "/" in origin[len("https://"):]:
    raise SystemExit("Provide only an HTTPS origin, e.g. https://1.2.3.4.sslip.io")
root = Path(__file__).resolve().parents[1]
configs = [root / "vercel.json", root / "frontend" / "vercel.json"]
for path in configs:
    if not path.exists():
        continue
    data = json.loads(path.read_text(encoding="utf-8"))
    data["rewrites"] = [
        {"source": "/api/:path*", "destination": f"{origin}/api/:path*"},
        {"source": "/health", "destination": f"{origin}/health"},
    ]
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print("Updated", path.relative_to(root))
