# Security & Credential Protection

## Secret Management
- **Never Expose Secrets**: Never log, hardcode, or echo MT5 login IDs, account passwords, broker server addresses, MongoDB connection strings, Flutterwave keys, or JWT secrets in code or commit history.
- **Environment Variables Only**: All credentials, database URIs, and API tokens must be read strictly from environment variables (`process.env` in Next.js, `os.environ` in Python) or `.env.local`.
- **Sanitize Logs & Responses**: Ensure API responses and client error messages never leak database query strings, stack traces, or internal server paths.
- **Git Protection**: Never stage or commit `.env`, `.env.local`, or any private key files.
