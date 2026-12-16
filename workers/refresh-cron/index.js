/**
 * refresh-cron — PBI 60.
 *
 * GitHub drops most `schedule:` runs of refresh.yml (measured 2026-12-16: 11 of 336 slots in
 * 7 days, 3%, gaps up to 21h). Cloudflare Cron Triggers fire reliably, so this Worker starts
 * refresh.yml through its existing `workflow_dispatch` trigger every 15 minutes.
 *
 * Secret (set with `npx wrangler secret put GITHUB_TOKEN`): a fine-grained PAT, this repo only,
 * permission "Actions: read and write" and nothing else. That can start and cancel workflow
 * runs but cannot write code, so a leaked token can't touch main. Give it an expiry; if it
 * lapses, refresh.yml's own schedule is the (slow) backstop and the health check shows the gap.
 */
const URL = 'https://api.github.com/repos/bscharenberg/trackwalk/actions/workflows/refresh.yml/dispatches'

export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(dispatch(env))
  },
}

async function dispatch(env) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'trackwalk-refresh-cron',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    body: JSON.stringify({ ref: 'main' }),
  })
  // 204 is success. Log the status only; anything else shows in `wrangler tail`.
  if (res.status !== 204) console.error('dispatch failed', res.status)
}
