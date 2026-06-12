"""Walk every payment intent with auto-pagination.

    export PLATICO_API_KEY=sk_test_...
    python examples/04_pagination_walk.py
"""

import os

from platico import Platico

client = Platico(os.environ["PLATICO_API_KEY"])

# Iterate lazily across all pages — only one page is held in memory at a time.
# Break out of the loop and no further pages are fetched.
count = 0
for pi in client.payment_intents.list({"status": "succeeded"}):
    count += 1
    print(f"{pi['id']}  {pi['amount']} {pi['currency']}")
    if count >= 100:
        break

print(f"Walked {count} succeeded payment intents.")

# Or grab a bounded slice in one expression (limit is required):
recent = client.payment_intents.list().auto_paging_to_list(limit=10)
print(f"Most recent {len(recent)} intents fetched.")
