"""Generate a staging-only AI binding after a read-only Workers plan check."""
import json
import os
from pathlib import Path
import re
from urllib.request import Request, urlopen


def free_workers(response):
    # Accept only an unpaginated, complete subscription list with no Workers plan.
    # The existing separate R2 subscription does not enable paid Workers AI.
    plans = response.get("result")
    meta = response.get("result_info") or {}
    return (response.get("success") is True and isinstance(plans, list)
            and meta.get("total_count", len(plans)) == len(plans)
            and meta.get("total_pages", 1) <= 1
            and all(plan.get("rate_plan", {}).get("id") == "r2_paid" for plan in plans))


def verified():
    account = os.getenv("CLOUDFLARE_ACCOUNT_ID", "")
    token = os.getenv("CLOUDFLARE_API_TOKEN")
    if not token or not re.fullmatch("[a-f0-9]{32}", account):
        return False
    try:
        req = Request(f"https://api.cloudflare.com/client/v4/accounts/{account}/subscriptions",
                      headers={"Authorization": f"Bearer {token}"})
        with urlopen(req, timeout=10) as response:
            return free_workers(json.load(response))
    except (OSError, ValueError, TypeError, AttributeError):
        return False


if __name__ == "__main__":
    config = Path("wrangler.jsonc").read_text()
    if verified():
        print("Workers Free verified for this deployment. Enabling bounded AI Stylist.")
        config = config.replace('"vars": {', '"ai": {"binding": "AI"},\n  "vars": {\n    "STYLIST_PLAN": "workers-free",')
    else:
        print("Workers Free not verified. No AI binding for this deployment.")
    Path("wrangler.staging.generated.jsonc").write_text(config)
