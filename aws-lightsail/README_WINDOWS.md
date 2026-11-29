# Windows notes for the AgentX Lightsail deployment

You do not need Docker Desktop, WSL or a local PostgreSQL installation to run the AWS server setup. Use Lightsail's browser-based SSH terminal.

Before connecting, push the latest AgentX repository (including `aws-lightsail/`) to GitHub. Then clone it from the Lightsail browser terminal and follow `README.md`.

To update the Vercel rewrite from Windows PowerShell after the API hostname is known:

```powershell
python .\aws-lightsail\update-vercel-proxy.py https://YOUR-API-DOMAIN

git add vercel.json frontend/vercel.json
git commit -m "chore: point Vercel API proxy to AWS Lightsail"
git push origin main
```

The Render External Database URL is requested on the Lightsail terminal with hidden input. Do not put that URL in source files, screenshots or GitHub.
