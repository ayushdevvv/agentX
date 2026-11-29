# Vercel proxy and persistent sessions (AWS Lightsail backend)

The browser should call the API through the Vercel origin. Vercel then forwards
`/api/*` server-to-server to the HTTPS Lightsail API hostname. This keeps the
browser's HttpOnly session cookie same-origin with the Vercel application.

## Configure after Lightsail is live

From the repository root, run:

```bash
python aws-lightsail/update-vercel-proxy.py https://YOUR-LIGHTSAIL-API-HOST
```

This updates both root `vercel.json` and `frontend/vercel.json`. Commit and push
both files, then let Vercel redeploy. Remove `VITE_API_URL` from Vercel environment
variables; production React uses relative `/api` requests.

## Lightsail backend environment

The bootstrap script writes `/etc/agentx/agentx.env` on the server with mode `0600`.
It sets:

- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=lax`
- `CORS_ORIGINS=https://agentxnavkalp.vercel.app`
- local AWS PostgreSQL `DATABASE_URL`
- Groq API key, model and request limits
- a generated random `JWT_SECRET_KEY`

The Vercel origin must be allowed even though browser requests are same-origin:
the backend's CSRF middleware sees the original browser `Origin` header after the
Vercel rewrite. For a different Vercel hostname, pass that origin as the second
argument to `bootstrap-ubuntu.sh` and update the runtime env file accordingly.

## Verify

1. Open the Vercel site and DevTools → Network.
2. Register or sign in.
3. Confirm browser requests go to `https://YOUR-VERCEL-DOMAIN/api/auth/login`,
   not directly to the Lightsail hostname.
4. Confirm `/api/auth/me` and `/api/dashboard` return 200 after authentication.
5. Check that `agentx_session` belongs to the Vercel domain and has HttpOnly,
   Secure, Path `/`, and SameSite=Lax.
