# Review: Temporary admin password sign-in (2026-11-28)

Security reviewer: no critical, high or medium findings; no sign-in bypass,
session-lifetime bypass, credential leak or open redirect found.

| Low finding | Outcome |
|---|---|
| Non-text values skipped the delay and the failure count | Fixed, with a test |
| The attempt limit is per full address, so many addresses get many tries | Accepted: matches BR-004; a long random password is the main defence |
| The attempt list has no hard size limit under a large flood | Accepted for this temporary feature |

Notes: sign-out does not revoke a copied token (it expires 8 hours after
sign-in); failed sign-ins are not logged.
