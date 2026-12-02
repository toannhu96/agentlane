# v2 review pack

Sheets: one frame per second, 20 frames per sheet (5 across × 4 down), read left-to-right, top-to-bottom.
sheet_01 = 0–19 s, sheet_02 = 20–39 s, sheet_03 = 40–59 s. Total length 60 s, 1920×1080, 30 fps.
The full video is at /Users/mac/Projects/agentlane/promo-video/out/AgentLane-promo-v2.mp4 if you can extract frames yourself (ffmpeg is installed).

## Narration with measured word timings (seconds into the video)
2.4 "Your AI agent just hit a **wall**."
3.8 "Traffic from AI agents grew nearly **eighty times** (5.8) in a single year. They **book** (8.2), they **buy** (9.0), they **fill out forms** (9.8), for real people (11.0)."
12.8 "Agents are **users** now. But the web still treats them like **attackers** (15.9)."
17.2 "Meet **AgentLane** (17.4). The fast lane for verified AI agents."
21.4 "Your wallet holds an **Agent ID** (22.5). With **one transaction** (23.9) on **BNB Chain** (24.9), it registers your agent's signing key. **Just gas** (28.3)."
29.4 "From then on, **every request** (30.3) is **signed** (31.5), with the open **Web Bot Auth** (32.6) standard."
34.4 "The site checks the **signature** (35.1), and the **key on chain** (36.2). **Status two hundred** (37.4). **No CAPTCHA** (38.9)."
40.2 "Humans still get **Turnstile** (41.0). **Verified agents** (42.2) get their own lane."
44.4 "Sites only see a **pseudonym** (45.4), **never your wallet** (46.2). **Revoke** (47.5) the key, and **access ends** (48.6) within a minute."
50.6 "It's live today, at **agentid.mermail.app** (51.8). **AgentLane** (54.6). Let the good agents in."

## Audio
Voice (cloned ElevenLabs voice), instrumental music bed whose drop (17.3 s) lands on "AgentLane", ducked under speech; SFX: impact on "wall", on the drop, on "No CAPTCHA" and on the end card; whooshes on scene cuts; success chimes on "BNB Chain" and "Status two hundred"; keyboard typing under terminal scenes.

## What is real
- 0–3.6 s: BscScan's real Cloudflare "Performing security verification" page, captured in the owner's Chrome.
- 21–29 s: the real registration transaction on BscScan (Success, block 136055869), captured in the owner's Chrome.
- 29–40 s: terminal text is verbatim output captured from the live service on 2026-12-01 (`agentlane sign`, an unsigned `curl` getting HTTP/2 403, `agentlane fetch` getting HTTP 200 with `"lane":"agent"`).
- 40–44 s: the live demo page in the owner's Chrome, with a real Turnstile "Success!" for a human.
- 44–50 s: real agentRef pseudonym and real key-directory responses.
- 50–54 s: the real skill.md page served by the live site.
- The 79× / +7,851% figure is from HUMAN Security's 2026 State of AI Traffic & Cyberthreat Benchmark Report (shown on screen as the source).

## Captions
Sentence captions with the current word highlighted appear from 21 s onward (earlier scenes use full-screen kinetic type of the spoken line instead).
