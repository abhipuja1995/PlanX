# Review and tests: email key in logs (2026-11-30)

Tests were added first. The failing run showed fetch's error repeating the
made-up key. After the fix all tests passed (98 of 98). The NUL case was
removed: a setting cannot hold one.

Security review: no critical, high or medium finding.

| Finding | Outcome |
|---|---|
| Low: no test for a lone carriage return | Added |
| Low: a key with a zero-width or control character is reported as queued, then each send fails; nothing leaks | Not changed; outside the criteria |
| Low: `lib/plane-client.ts` checks the trimmed Plane key but sends the untrimmed one, so a very unusual paste could still log it | Not changed; older code, needs its own approval |

Not verified: a real send, the key set on the server, Node 20.
