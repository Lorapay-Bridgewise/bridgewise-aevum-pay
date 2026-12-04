# Demo Video Shot List (Silent Recording)

Record Loom capturing both scrcpy windows + browser tabs.
No narration needed — just perform each action slowly enough to read on camera.
Pause 2 seconds between shots so we have clean cut points.

## Layout
- Left window: **PAYER - Horizonpay K11** (offline, signs vouchers)
- Right window: **PAYEE/GATEWAY - Samsung A7** (has internet, relays to agent)
- Browser tab ready: `https://agent.lorapay.io/activity`
- Browser tab ready: Aevum explorer with a pre-loaded tx hash

---

## SHOT 1 — Hook: No Signal (5 seconds)
**Screen:** Payer phone (K11) only
**Action:**
1. Pull down notification shade, show WiFi and cellular are ON
2. Toggle Airplane Mode ON — show the status bar change to airplane icon / "No Service"
3. Return to home screen showing the Aevum Pay app icon

---

## SHOT 2 — Architecture Diagram (8 seconds)
**Screen:** Switch Loom to capture browser showing README on GitHub
**Action:**
1. Scroll slowly through the Mermaid architecture diagram
2. Briefly pause on each layer: Phones → Agent → Aevum testnet

---

## SHOT 3 — Setup & Onboarding (15 seconds)
**Screen:** Payer phone (K11)
**Action:**
1. Open the Aevum Pay app
2. Show the home screen loading — balance appearing in dollars ($2.00 from starter money)
3. Navigate to Limits/Settings screen — show per-payment cap ($5) and daily cap ($10)
4. Navigate back to home screen

---

## SHOT 4 — Confirmation of Payee (8 seconds)
**Screen:** Both phones side by side
**Action:**
1. On Payee phone (Samsung): Open app, navigate to Receive screen — show the QR code
2. On Payer phone (K11): Tap Scan button, point camera at Samsung's QR code
3. Show the K11 screen displaying the payee's registered name matching the QR

---

## SHOT 5 — Offline Payment (20 seconds)
**Screen:** Both phones side by side
**Action:**
1. Verify K11 (Payer) shows Airplane Mode ON in status bar
2. On K11: Enter amount "$1.00" on the payment screen
3. Tap Confirm/Pay
4. Show the fingerprint prompt appearing
5. Touch fingerprint sensor — show the success animation
6. Show the voucher being created — any "sending via mesh" or pending indicator
7. On Samsung (Payee): Show any incoming notification or pending state

---

## SHOT 6 — Mesh Relay & Agent Settlement (15 seconds)
**Screen:** Switch to browser showing agent activity page
**Action:**
1. Have `https://agent.lorapay.io/activity` open
2. Show the page refreshing or new events appearing (VoucherSettled)
3. Click into one event to show details if possible
4. Switch browser tab to Aevum block explorer — show a transaction page with status "Success"
5. Point at the tx hash, gas used, contract address

---

## SHOT 7 — Receipt Arrives (8 seconds)
**Screen:** Payer phone (K11)
**Action:**
1. Return to app — airplane mode still ON
2. Show the payment status changing from "pending" to "confirmed" or receipt appearing
3. Show the balance updating (from $2.00 to ~$0.99 after $1 payment + fee)

---

## SHOT 8 — Edge Case: Replay Blocked (8 seconds)
**Screen:** Payer phone (K11) or browser
**Action:**
1. Attempt to submit the same voucher again
2. Show the error/rejection state — red banner or failure UI
3. Hold on the rejection for 2 seconds so it reads clearly

---

## SHOT 9 — Edge Case: Over Cap Blocked (8 seconds)
**Screen:** Payer phone (K11)
**Action:**
1. Try entering an amount over the per-payment cap (e.g., $80 when cap is $5)
2. Show the validation error before fingerprint even appears
3. Hold on the error message for 2 seconds

---

## SHOT 10 — Edge Case: Revoked Session (8 seconds)
**Screen:** Payer phone (K11)
**Action:**
1. Navigate to Safety/Security settings
2. Show the Revoke button or toggle
3. Tap Revoke — show confirmation
4. Try to make a payment — show it fails because session is revoked

---

## SHOT 11 — Allowance Agent (10 seconds)
**Screen:** Payer phone (K11)
**Action:**
1. Navigate to Limits screen
2. Type or show the text input: "$10 a day this week"
3. Show the proposed limits appearing (per-payment cap, daily cap, days)
4. Show the Approve button — tap it
5. Show fingerprint prompt for approval

---

## SHOT 12 — Activity Page & Close (10 seconds)
**Screen:** Browser showing agent activity page, then both phones
**Action:**
1. Scroll through the activity page showing multiple events
2. Show the totals (settled count, volume, fees)
3. Switch to both phones side by side showing home screens — hold 3 seconds as final frame

---

## Recording Tips

- **Resolution:** Record at 1080p minimum so text on phones is readable
- **Pacing:** Move slowly. Each tap should be deliberate with a 1-second pause after
- **Transitions:** When switching between phones and browser, do a smooth Loom window switch
- **Total raw footage target:** ~2.5 minutes of action (expands to ~3 min with voiceover)
- **File format:** Export as MP4 from Loom
- **Payment amount:** Use $1.00 (not $5) — each phone only has $2 from starter money

---

## After Recording

Share the Loom link or download the MP4. Then:
1. I will generate the voiceover audio using text-to-speech
2. I will give you the exact prompt to paste into CapCut/Descript/Runway to merge video + audio and compress to 3:00

</content>