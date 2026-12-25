# Dellivery NDR Rescue | Pilot decision note

**Decision.** Pilot a chat-first desk on a small set of consenting brands. Start with rescheduling and address repair. Preserve the desk’s authority over exceptions. Expand after checking actual delivery outcomes against a contemporaneous control.

## Who needs what

Customers need to correct a failed delivery in their language without repeating information. Couriers need one accurate instruction before the next route leaves. The 40-person Gurugram desk needs a queue of exceptions and a readable record when it intervenes. Brand managers need fewer returns at a defensible cost.

Around 18% of COD shipments fail on the first attempt. Today the desk works through a spreadsheet and reaches about 35% by phone. Some callbacks arrive after the return decision. Each RTO costs the brand ₹150–200. Confirm the denominator behind the separately reported 31% RTO baseline with operations before comparing rates.

## What the pilot data changes

Among 2,000 events, 757 are unreachable, 462 have address issues, 270 request later delivery, 266 are refusals and 245 lack cash. Scheduling covers the first and third groups, together 51.35% of events. Addresses are the next largest opportunity. For 613 records with no preferred language, start in English and adapt to the reply. Review these chats separately for abandonment.

Poll the open feed and deduplicate by tenant and NDR. Offer a concrete choice within 30 minutes of failure. Require the customer to confirm a date and slot, a serviceable address with landmark, a prepaid switch or a return. A refused scan alone cannot authorize a return. Ask once, then respect the answer. On silence remind once after 30 minutes and hand off after another 30. Close abuse politely. On STOP acknowledge once and suppress further contact immediately.

## Four-week scorecard

| Measure | Definition and target |
| --- | --- |
| RTO | Final RTOs divided by mature eligible pilot shipments, using the agreed baseline cohort. Reduce 31% to below 24%. |
| Reattempt success | Delivered on the next attempt divided by completed reattempts. Target above 70%. Report missing scans separately. |
| Speed | Median first outreach to confirmed outcome under two hours. Track failure-to-first-message separately, aiming for every eligible event within 30 minutes. |
| Economics | Messaging, infrastructure and desk time divided by incremental deliveries versus control. Review with finance above ₹10. |
| Safety | Zero duplicate bookings and post-opt-out messages. Audit incorrect slots, human overrides and disputed returns daily. |

The dashboard counts accepted rescue actions. Join courier delivery and return scans before claiming avoided RTOs. Keep unanswered shipments in the cohort. Randomize within brand, failure reason and region to avoid attributing a change in mix to the agent.

## Boundaries and risks

The pilot uses a web chat and the sandbox. Payment collection and link delivery stay with the TMS. The optional voice adapter stays disabled for the dataset. No refund decisions, promotions, route planning or cross-city moves. Verify route cutoffs, consent, data retention, regional language preferences and the live PIN-to-city contract before rollout.

For dropped writes, persist the confirmed payload and retry with the same key. Escalate uncertain results. For delayed feeds, monitor the oldest open event and repeat full scans. For ambiguous language, ask for clarification and allow desk takeover. Pause the affected workflow immediately on a duplicate booking, disputed unauthorized change or message after opt-out.
