# Vercel → Render API proxy and persistent sessions

The browser must call the API through the Vercel origin. Direct browser calls from
`agentxnavkalp.vercel.app` to `agentx-drpz.onrender.com` make the HttpOnly auth
cookie cross-site, which browsers may block.

## Included configuration

Both repository-root `vercel.json` and `frontend/vercel.json` proxy `/api/*` to
`https://agentx-drpz.onrender.com/api/*`. The duplicate locations cover either Vercel
project layout: repository root, or `frontend` as the Vercel Root Directory.

The production frontend also hardcodes `/api` as its API base. A mistakenly retained
`VITE_API_URL` pointing directly to Render will not bypass the proxy in production.

## Vercel

1. Deploy this updated source to the Vercel project serving
   `https://agentxnavkalp.vercel.app`.
2. Remove `VITE_API_URL` from Vercel Environment Variables, or set it to `/api`.
3. Redeploy so the updated rewrite configuration is active.

## Render environment

Set these values on the existing `agentx-drpz` service:

- `CORS_ORIGINS=https://agentxnavkalp.vercel.app`
- `COOKIE_SECURE=true`
- `COOKIE_SAMESITE=lax`

Keep `JWT_SECRET_KEY`, `DATABASE_URL`, and `GROQ_API_KEY` as currently configured.
Do not change or regenerate the JWT secret during this fix; doing so invalidates
existing sessions. Save the environment changes and redeploy the Render service.

## Verify

1. Open the Vercel site and DevTools → Network.
2. Register or sign in.
3. Confirm browser requests go to
   `https://agentxnavkalp.vercel.app/api/auth/login` (or `/register`), not directly
   to `agentx-drpz.onrender.com`.
4. Inspect the response cookies / Application → Cookies. The `agentx_session` cookie
   should be stored for `agentxnavkalp.vercel.app`, with HttpOnly, Secure, Path `/`,
   and SameSite=Lax.
5. Confirm `/api/auth/me` and `/api/dashboard` return 200 after authentication.

The browser remains same-origin; Vercel forwards API requests server-to-server to Render.
