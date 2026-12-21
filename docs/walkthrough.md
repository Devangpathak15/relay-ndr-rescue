# Five-minute walkthrough

1. Open **New demo**, choose **Unreachable** and select **Open separate chat**. Send “kal shaam” on a day when tomorrow is serviceable. Check the proposed IST date. Change it to “morning” before saying “yes”. In **Timeline**, show the single submitted operation and the local simulation label.
2. Choose **Address issue**. Send “Flat 12, Lake Road, near City Hospital, 56003”. Supply “560038” in a second turn. Check the retained landmark and confirm. Demo mode simulates coverage. Live mode calls the TMS.
3. Try “Give me a discount” and then “UPI link bhej do” on a cash failure. The TMS owns payment. Try “நாளை மாலை” on a fresh later-delivery case.
4. Take over another chat. Reply from the customer tab, demonstrate that automation pauses, and type from the desk. Send STOP from the customer side. Show the suppressed thread. For a quick reminder demo, launch a fresh instance with REMINDER_MS=10000 and leave a new chat idle for about 25 seconds.
5. Run the tests and the sample evaluation. Show why repeated confirmations and a lost response exercise different failure modes.

## If Ritu reports a wrong reschedule

“I’m sorry we sent the courier at the wrong time. I’ll have the desk check the route before another run and pause automated changes for this case. Can we pull up the AWB together? I’ll compare the customer’s exact reply, the date we showed in IST, the confirmation and the TMS timeline. If the route is still open, the desk can arrange a correction with the dispatcher after checking with the customer. If it’s locked, I’ll give you the next safe option. I’ll report back within 30 minutes with the affected shipments and the owner of the fix.”

If the customer confirmed the right slot and the TMS differs, compare request payload and booking history. If the displayed date was wrong, inspect language mapping and midnight conversion. If there are two bookings, suspend retries for that workflow and reconcile keys. The sandbox has no undo endpoint. Do not create a second booking to erase the first. Add the incident as a regression test before resuming.

## Week one

- Day 1, shadow the desk. Agree on denominators, customer consent and route cutoffs. Review the first 50 proposed changes with operators.
- Days 2–3, release a small randomized cohort with a manual control. Review incorrect dates, rejected PINs, 429s, delayed messages, opt-outs and the oldest unattended case each shift.
- Days 4–7, compare contact and reply rates by language, median and p90 resolution time, handoffs, next-attempt delivery and unit costs. Keep immature shipments visible. Wait for final scans before making RTO claims.
- At ₹175 per return, seven fewer returns per 100 comparable shipments would avoid ₹1,225 gross freight. Deduct messaging, infrastructure, desk and incremental attempt costs before reporting savings.
