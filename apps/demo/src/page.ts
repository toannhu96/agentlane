const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The 60-second promo, uploaded unlisted to YouTube. */
const DEMO_VIDEO_ID = "cefuNPnd-Ew";

export function renderPage(args: { siteKey: string; registry: string }): string {
  const registry = escapeHtml(args.registry);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AgentLane demo</title>
<style>
  :root { color-scheme: light dark; --fg: #16181d; --bg: #fbfaf7; --muted: #5d6470; --line: #d9d6cf; --accent: #0b6e4f; }
  @media (prefers-color-scheme: dark) { :root { --fg: #ecebe6; --bg: #14161a; --muted: #9aa1ad; --line: #2c3038; --accent: #5fd0a5; } }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.55 system-ui, sans-serif; }
  main { max-width: 42rem; margin: 0 auto; padding: 2.5rem 1rem 4rem; }
  h1 { font-size: 1.9rem; line-height: 1.2; margin: 0 0 .5rem; }
  h2 { font-size: 1.1rem; margin: 2.2rem 0 .5rem; }
  p, li { color: var(--muted); } strong { color: var(--fg); }
  code, pre { font: 0.9rem ui-monospace, monospace; }
  pre { border: 1px solid var(--line); border-radius: 8px; padding: .8rem 1rem; overflow-x: auto; }
  form { border: 1px solid var(--line); border-radius: 8px; padding: 1rem; display: grid; gap: .8rem; }
  input, button { font: inherit; padding: .55rem .7rem; border-radius: 6px; border: 1px solid var(--line); background: transparent; color: inherit; }
  button { background: var(--accent); color: var(--bg); border-color: var(--accent); font-weight: 600; cursor: pointer; }
  #result { min-height: 1.5rem; color: var(--fg); }
  a { color: var(--accent); }
  .video { position: relative; aspect-ratio: 16 / 9; margin: 1.5rem 0 .4rem; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; background: #000; }
  .video iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
  .video-note { font-size: .9rem; margin: 0; }
</style>
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
</head>
<body>
<main>
  <h1>One form, two lanes</h1>
  <p>People solve a Turnstile check. Agents that hold an <strong>Agent ID</strong> skip it by signing the request with a key they registered on BNB Chain.</p>
  <div class="video">
    <iframe src="https://www.youtube-nocookie.com/embed/${DEMO_VIDEO_ID}" title="AgentLane in 60 seconds" loading="lazy" allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
  </div>
  <p class="video-note">AgentLane in 60 seconds. <a href="https://youtu.be/${DEMO_VIDEO_ID}" rel="noopener">Watch on YouTube</a></p>

  <h2>Human lane</h2>
  <form id="form">
    <input name="message" placeholder="Say something" required maxlength="200" aria-label="Message">
    <div class="cf-turnstile" data-sitekey="${escapeHtml(args.siteKey)}"></div>
    <button type="submit">Submit</button>
    <div id="result" role="status"></div>
  </form>

  <h2>Agent lane</h2>
  <p>Tell your agent: <strong>follow <a href="/skill.md"><span class="origin"></span>/skill.md</a></strong>. It walks through the steps below and asks you before sending anything.</p>
  <pre>npx agent-id-lane init                 # creates a signing key on this machine
baw wallet address --json              # your Agentic Wallet address
npx agent-id-lane register --ttl 7d --from &lt;address&gt;
                                       # prints a "baw contract-call preview" command; run it
baw contract-call execute --requestId &lt;id&gt; --json
                                       # only after you have checked the preview
npx agent-id-lane status               # want "On-chain: valid"
npx agent-id-lane fetch <span class="origin"></span>/api/submit -d "message=hello"</pre>
  <p>Your wallet must hold an Agent ID and have Developer Mode on in the Binance App. Registration costs only gas, moves no funds and grants no approvals; the preview expires after about five minutes. The signing key never leaves your machine.</p>

  <h2>What the site learns</h2>
  <p>Only a per-site pseudonym for the holder, used for rate limits. This site never looks up or shows an agent's name.</p>

  <h2>Contract</h2>
  <p>Registry: <a href="https://bscscan.com/address/${registry}#code" rel="noopener">${registry}</a>. It has no owner or admin, cannot be upgraded or paused, and holds no funds.</p>
</main>
<script>
  for (const el of document.querySelectorAll(".origin")) el.textContent = location.origin;
  document.getElementById("form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const out = document.getElementById("result");
    out.textContent = "Sending...";
    try {
      const res = await fetch("/api/submit", { method: "POST", body: new FormData(event.target) });
      const data = await res.json();
      out.textContent = res.ok ? "Accepted through the " + data.lane + " lane." : "Rejected: " + data.error;
    } catch { out.textContent = "Network error. Try again."; }
    if (window.turnstile) window.turnstile.reset();
  });
</script>
</body>
</html>`;
}
