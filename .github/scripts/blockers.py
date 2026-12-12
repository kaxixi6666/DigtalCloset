"""Read gh api --paginate --slurp output. Never log private issue contents."""
import json
import sys


def blockers(pages):
    if not isinstance(pages, list) or not pages or not all(isinstance(p, list) for p in pages):
        raise ValueError("Missing issue pages")
    for page in pages:
        for issue in page:
            if "pull_request" in issue:
                continue
            labels = {label["name"].casefold() for label in issue["labels"]}
            priorities = labels & {"priority:p0", "priority:p1", "priority:p2", "priority:p3"}
            if "status:confirmed" in labels and (len(priorities) != 1 or priorities & {"priority:p0", "priority:p1"}):
                yield int(issue["number"])


if __name__ == "__main__":
    try:
        numbers = list(blockers(json.load(sys.stdin)))
    except (ValueError, KeyError, TypeError, AttributeError):
        sys.exit("Cannot validate issue data")
    if numbers:
        sys.exit("Release blocked by " + ", ".join(f"#{n}" for n in numbers))
