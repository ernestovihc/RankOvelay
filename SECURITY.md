# Security

This project processes public player IDs only. Do not post API keys or credential material in GitHub issues, commits, URLs, or screenshots.

Report vulnerabilities privately using GitHub's private vulnerability reporting if enabled; otherwise contact the repository owner without posting sensitive details publicly. Include reproduction steps with redacted secrets.

Operators must store keys as Cloudflare Secrets, rotate any exposed key, restrict upstream traffic, review provider rules, and monitor quotas. The present preview uses per-location rate limiting, not a hard global spending/usage cap. Keep the Worker on the Free plan while testing and avoid publishing the service as production until live tests and terms reviews are complete.
