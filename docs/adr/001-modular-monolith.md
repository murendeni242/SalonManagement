# ADR-001: Modular monolith

Status: Accepted

## Context
One developer, one deployable, no paying users yet. The domain (bookings,
staff, sales, stock) is tightly related.

## Decision
Keep one ASP.NET Core API and one database. Separate modules by folder and
namespace inside the existing Domain / Application / Infrastructure layers.

## Consequences
+ Simple to build, test and deploy. Cheap to run.
- Modules can couple if we are careless. Revisit splitting only if scale
  or team size demands it.