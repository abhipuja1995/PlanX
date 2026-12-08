#!/usr/bin/env bash
# Wakes the site, then calls the mailer (specs/features/mailer-reliable-trigger).
# Needs MAILER_URL and MAILER_SECRET. Tests may set WAKE_TRIES, WAKE_SLEEP, RETRY_SLEEP and GITHUB_OUTPUT.
set -u

if [ -z "${MAILER_URL:-}" ] || [ -z "${MAILER_SECRET:-}" ]; then
  echo "❌ Set the MAILER_URL variable and the MAILER_SECRET secret first"; exit 1
fi
# Plain http is allowed only for the local test server, and only as exactly 127.0.0.1:<port>.
if [[ ! "$MAILER_URL" =~ ^https:// && ! "$MAILER_URL" =~ ^http://127\.0\.0\.1:[0-9]+/?$ ]]; then
  echo "❌ MAILER_URL must start with https://"; exit 1
fi
BASE="${MAILER_URL%/}"
OUT="${GITHUB_OUTPUT:-/dev/null}"

# 1. Wake the site (Render's free plan sleeps when idle). The mailer is not called until it answers 200.
awake=""
for i in $(seq 1 "${WAKE_TRIES:-18}"); do
  code=$(curl -s --max-time 30 -o /dev/null -w '%{http_code}' "$BASE/login") || true
  echo "Wake $i: HTTP $code"
  if [ "$code" = "200" ]; then awake=yes; break; fi
  sleep "${WAKE_SLEEP:-10}"
done
if [ -z "$awake" ]; then echo "❌ The site did not wake up. Mailer not called."; echo "http_code=none" >> "$OUT"; exit 1; fi

# 2. Call the mailer. Retry only after 503 (the site was not ready). After 500, 502, 504 or a timeout
#    the mail may already be queued, and a retry could send it twice.
# The reply goes to a file and is never printed: logs of a public repository are public.
BODY_FILE=$(mktemp)
for attempt in 1 2 3; do
  HTTP_CODE=$(curl -s --max-time 240 -o "$BODY_FILE" -w '%{http_code}' \
    -H "Authorization: Bearer $MAILER_SECRET" "$BASE/api/mailer") || true
  echo "Mailer call $attempt: HTTP $HTTP_CODE"
  case "$HTTP_CODE" in 503) [ "$attempt" -lt 3 ] && sleep "${RETRY_SLEEP:-30}" || true ;; *) break ;; esac
done
echo "http_code=$HTTP_CODE" >> "$OUT"

count() { python3 -c 'import sys,json; v=json.load(open(sys.argv[1])).get(sys.argv[2]); print(v if isinstance(v,int) else "?")' "$BODY_FILE" "$1" 2>/dev/null || echo "?"; }
for pair in members:memberCount overdue:overdueEmailsQueued anomaly:anomalyEmailsQueued queued:queued; do
  value=$(count "${pair#*:}")
  echo "${pair%%:*}=$value" >> "$OUT"
  echo "${pair#*:}: $value"
done
rm -f "$BODY_FILE"

if [ "$HTTP_CODE" != "200" ]; then echo "❌ ERROR: HTTP $HTTP_CODE. See the server log."; exit 1; fi
echo "✅ Digests queued"
