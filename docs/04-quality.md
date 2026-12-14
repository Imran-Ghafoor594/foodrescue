# Non-functional requirements

- Integrity. PostgreSQL constraints enforce positive amounts and bounded remaining stock. All claim mutations lock the parent donation row before rereading state. The database transaction includes notices and audit events.
- Access. Passwords use bcrypt cost 12. Sessions expire after eight hours. Logout invalidates the account's current session version. Production requires a matching Origin on writes. Login and registration share a 35-attempt window per IP every 15 minutes.
- Usability. Browser-local times are converted to UTC instants. Status text supplements color. Tables stack on small screens. Maps supplement addresses.
- Privacy. Documents and proof require the uploader or an administrator. Listing images are public. Uploads have a 5 MiB limit and signature, extension and MIME checks. Add malware scanning and a retention process before opening uploads to untrusted audiences.
- Capacity. Lists page at 25 records. Analytics currently aggregate in application memory. Benchmark before high-volume use and move expensive aggregates into SQL when needed.
- Recovery. Back up PostgreSQL and Cloudinary assets together and test restoration. Real-time messages prompt a reload of persisted data. No availability or throughput SLA has been measured.
