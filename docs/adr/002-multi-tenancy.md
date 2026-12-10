# ADR-002: Shared database, shared schema, TenantId column

Status: Accepted

## Context
The product may serve many salons. Salon A must never see Salon B's data.

## Decision
A Tenants table, and a TenantId on every tenant-owned table. The tenant is
resolved server-side: from the user's token for staff, and from the salon
slug for public pages. Never from a client-supplied TenantId.
EF Core global query filters are a second layer of protection, not the only one.

## Consequences
+ Cheapest to run and operate.
- One bug in tenant scoping can leak data, so isolation tests are mandatory.