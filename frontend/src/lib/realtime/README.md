# realtime

Live updates between the screens.

`sessionEvents.ts` listens for one table visit, using Server-Sent Events as PROPOSED in
[the API contract](../../../docs/customer-api-proposal.md). Messages only announce what changed, after
which the screen refetches through TanStack Query. While the connection is down, order, menu and
price are checked every 15 seconds.

Only the development mock sends messages today: no backend exists.
