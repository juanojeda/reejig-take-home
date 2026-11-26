# 08 — Totals check panel

**What to build:** Replace the table's Released / Allocated / Unallocated footer rows, the verbose "Check: … = 160 ✓" row and the red over-allocation line with a "Totals check" panel directly under the table. It shows a status line ("✓ Totals reconcile" or "✗ Totals don't reconcile") and three line items: Released hours/week, Allocated hours/week, and either "Unallocated" (allocations fit) or "Over-allocated by" (red, positive number). The table ends at the Total row.

Spec: Amendment 2 in `2026-11-26 - Team capacity proposal spec.md` (story 14 amended).

**Blocked by:** 04 — Invalid proposals

**Status:** done

- [x] 24-hour example: ✓ Totals reconcile; Released 24, Allocated 20, Unallocated 4 (usability seam test)
- [x] 12-hour case: ✗ Totals don't reconcile; Released 12, Allocated 20, Over-allocated by 8 (usability seam test)
- [x] Table has no Released / Allocated / Unallocated / Check rows
- [x] Status line is a polite live region; numbers are not
- [x] A server 422 on `allocations` still reaches the manager (in the "Not saved" alert)
