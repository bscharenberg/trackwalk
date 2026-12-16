/**
 * refresh-cron — PBI 60.
 *
 * GitHub drops most `schedule:` runs of refresh.yml (measured 2026-12-16: 11 of 336 slots in
 * 7 days, 3%, gaps up to 21h). Cloudflare Cron Triggers fire reliably, so this Worker asks
 * GitHub to run the refresh via `repository_dispatch` every 15 minutes.
 *
 * Secret (set with `npx wrangler secret put GITHUB_TOKEN`): a fine-grained PAT, this repo
 * only, permission "Contents: read and write" (repository_dispatch needs it). Nothing else.
 *
 * It only triggers the workflow. It never sees feed data and has no other GitHub access.
 */
const REPO = 'bscharenberg/trackwalk'

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(dispatch(env))
  },
}

async function dispatch(env) {
  const res = await fetch(`https://api.github.com/repos/${REPO}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'trackwalk-refresh-cron',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ event_type: 'refresh-cache' }),
  })
  // 204 is success. Anything else shows in `wrangler tail` and the Worker's logs.
  if (res.status !== 204) console.error('dispatch failed', res.status, await res.text())
}
