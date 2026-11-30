# Understanding evaluation

What this measures: how a technician's line is understood once it is text (typed, or a speech
engine's transcript). Each line goes through the real conversation engine on a fresh demo shop,
with internet search and WhatsApp off. It scores the intent (help, finished job, part sale, bill
to a number, question about past cases), the machine, the fix, the amount, and the parts said to
be already checked.

What it does not measure: speech-to-text itself (audio to words). That needs recorded audio and
the Sarvam key, neither of which this evaluation has. No claim about speech accuracy is made here.

Run it: `npm run eval` (prints the tables and every miss).

## Results, 30 Nov 2026

**Main set** (96 lines, 16 per language). This set was used to find and fix misses, so its
"after" score is not an independent measure.

| Language | Before (main, 59d7890) | After |
|---|---|---|
| English | 12/16 | 16/16 |
| Hinglish | 11/16 | 16/16 |
| Hindi | 12/16 | 16/16 |
| Gujarati | 10/16 | 16/16 |
| Marathi | 12/16 | 16/16 |
| Kannada | 12/16 | 16/16 |
| **All** | **69/96** | **96/96** |

**Held-out set** (48 lines, 8 per language), written after those fixes and never used to change
the app. Measured once:

| Language | Before (main, 59d7890) | After |
|---|---|---|
| English | 4/8 | 8/8 |
| Hinglish | 5/8 | 7/8 |
| Hindi | 5/8 | 8/8 |
| Gujarati | 5/8 | 8/8 |
| Marathi | 5/8 | 8/8 |
| Kannada | 5/8 | 7/8 |
| **All** | **29/48** | **46/48** |

By field (held-out, after): intent 47/48, machine 46/47, fix 23/23, amount 24/24, already
checked 6/6. The two misses are questions about past cases: "kitni baar aaya hai fridge thanda
nahi kar raha wala case?" (answered, but the machine was not kept) and the Kannada "ಎಷ್ಟು ಸಲ …
ಬಂದಿದೆ?" (taken as a request for help).

Part of the "before" gap is new behaviour rather than better recognition: the earlier version had
no answer for "have we seen this before?" (6 of the 48 held-out lines) and no part sales.

What the misses taught (main set): a bill number was read as the amount ("bill 98765 43210" as
₹98,765); "send" in Gujarati and Kannada script was not matched; "ACનું" (Latin joined to
Gujarati) was one unknown word; the Gujarati "ભર્યો" (refilled) was missing; TV parts such as
"LCD display" were unknown in an appliance shop.
