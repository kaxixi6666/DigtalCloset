import unittest

from blockers import blockers


def issue(n, *labels):
    return {"number": n, "labels": [{"name": label} for label in labels]}


class ReleaseTests(unittest.TestCase):
    def test_confirmation_and_priority_are_independent_across_pages(self):
        confirmed = "status:confirmed"
        pages = [[issue(1, "priority:P0", "status:unverified"),
                  issue(2, "priority:P2", confirmed), issue(3, "priority:P3", confirmed)],
                 [issue(4, "priority:P1", confirmed), issue(5, "priority:p0", confirmed),
                  dict(issue(6, "priority:P1", confirmed), pull_request={})]]
        self.assertEqual(list(blockers(pages)), [4, 5])

    def test_confirmed_issue_requires_one_valid_priority(self):
        pages = [[issue(7, "status:confirmed"),
                  issue(8, "status:confirmed", "priority:P2", "priority:P3")]]
        self.assertEqual(list(blockers(pages)), [7, 8])

    def test_failed_listing_is_not_an_empty_backlog(self):
        self.assertEqual(list(blockers([[]])), [])
        for data in ([], {"message": "denied"}, [[{}]]):
            with self.assertRaises((ValueError, KeyError)):
                list(blockers(data))
