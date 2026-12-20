# SendGrid OTP Delivery Integration Notes

Verified from official SendGrid documentation on 2026-08-14.

SendGrid accepts transactional email through `POST https://api.sendgrid.com/v3/mail/send` with an API key supplied in an `Authorization: Bearer <API_KEY>` header. OTP messages must include recipients through `personalizations`, a verified `from` address, a subject, and at least one content block.

For a non-sending credential check, SendGrid documents `GET https://api.sendgrid.com/v3/user/profile` using the same Bearer API-key authentication. Production delivery also requires a verified sender identity or authenticated domain.
