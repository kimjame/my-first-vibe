## Security notes

### Data at rest
- By default, habits are stored locally (browser storage).
- Enabling **App Lock** encrypts habits at rest using WebCrypto (`AES-GCM`) with a key derived via `PBKDF2`.

### Operational security
- Run `npm audit` regularly (or in CI).
- Keep dependencies updated.
- Do not store secrets in this repo.
- For production hosting, set strict security headers (see `public/_headers` as a template; exact mechanism depends on your hosting platform).

### Limitations
No app can be guaranteed “100% vulnerability-free.” The goal is to reduce risk with defense-in-depth, audits, and timely updates.

