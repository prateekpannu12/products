# Offer B · Quote follow-up

Run `python render.py` with Pillow, DejaVu Sans and FFmpeg with libx264. Each MP3 passes directly to the AAC encoder with no filters or edits. Each cut uses the nearest 30 fps frame to the absolute JSON start. Within each slide, the highlight advances in equal steps.

The software renderer projects shaded cuboid faces from 3D coordinates with a changing camera angle at each step. Garden shows trees and patio pavers, desk shows a laptop, paper shows a quote, mail and tray show an envelope in a mail tray. Blocks represent roles or test cases. The phone, pause symbol and gift mark the call, stop and sample. IDs and clock times are illustrative.

## Short

Start (s) | 3D model | Scene and focus sequence
---|---|---
0.000 | desk | **Another job?** — Draft written → Find the quote → Check replies → Remember to send
5.737 | garden | **Landscaping** — AI wrote the email → Find the estimate → Read the thread → Send it yourself
14.632 | mail | **Two days later** — Quote sent → Wait two days → Customer replied → Stop and notify owner
23.527 | paper | **Owner review** — Use original quote → To Alex → Patio repair   $800 → Approve exact text
31.411 | tray | **Send once** — Recheck inbox → No changes → Approved email sent → Message #512 logged
36.812 | gift | **AI Automation Quiz** — Take the free quiz → Enter your email → Get the sample

## Long

Start (s) | 3D model | Scene and focus sequence
---|---|---
0.000 | desk | **Another job?** — Draft written → Find the quote → Check replies → Remember to send
6.116 | garden | **Maya’s landscaping** — To Alex → Patio repair   $800 → Sent Monday morning → Check on Wednesday
18.632 | desk | **Before the prompt** — Write a reminder? → Find due quotes → Locate Alex’s thread → Check for a reply
30.264 | blocks | **Who does what?** — Goal   Clear outcome → Software tracks dates → AI drafts the wording → Maya decides
43.243 | paper | **Quote sent** — Customer   Alex → Thread   Patio repair → Monday   9:00 AM → Check in two days
54.033 | mail | **Wednesday inbox** — Does the price → include hauling away → the old stone? → Skip the reminder
65.412 | pause | **Pause here** — Reminder stopped → Show Maya the question
68.875 | phone | **No email reply?** — Read quote status → Accepted by phone? → Close the reminder → Missing data? Review
83.202 | paper | **An open quote** — Alex   /   Patio repair → Quoted price   $800 → Two sentences only → No deals or promises
97.612 | desk | **A first reminder** — Hi Alex, did you get my → $800 patio repair quote? → Happy to answer → any questions.
108.570 | paper | **Maya checks** — To Alex   /   Quote 024 → Patio repair   $800 → Remove “incl. materials” → Approve revised text
124.960 | mail | **One last check** — Reread thread + quote → New reply from Alex → Cancel pending send → Show Maya the update
139.076 | tray | **No changes** — Approved email sent → #512   /   Wed 9:12 AM → Complete   /   Skip next → Unsure? Check Sent
153.866 | blocks | **A dry run** — Three test quotes → 01   Replied → Stop → 02   No price → Review → 03   Ready → Approval
167.771 | gift | **AI Automation Pack** — Email triage → Lead follow-up drafts → Review replies → After quiz, enter email
182.729 | gift | **AI Automation Quiz** — Take the free quiz → Enter your email → Get the sample

## Verification

Both H.264/AAC files decoded in full with FFmpeg -xerror. The progress indicator in every decoded frame confirmed all 22 scene starts against the timing files.

- Short · 1080×1920 · 30 fps · 1,204 frames. Checked landscaping at 8 s, reply at 21 s and send log at 35 s.
- Long · 1920×1080 · 30 fps · 5,588 frames. Checked the patio quote at 12 s, stone removal question at 61 s, draft correction at 120 s and send log at 146 s.
