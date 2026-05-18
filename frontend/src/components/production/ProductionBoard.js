// =============================================================================
// COMPONENT: ProductionBoard
// PURPOSE: The full Kanban board — all columns side by side.
//
// LAYOUT:
//   Horizontal scroll container with one column per production stage.
//   A special "Not Started" column is prepended for orders that are confirmed
//   but have not been assigned to any stage yet (currentStage === null).
//
//   ┌─────────────┬─────────────┬─────────────┬─────────────┬─ ─ ─┐
//   │ Not Started │  Design     │  Prepress   │  Printing   │ ... │
//   │     [2]     │    [1]      │    [3]      │    [0]      │     │
//   ├─────────────┼─────────────┼─────────────┼─────────────┼─ ─ ─┤
//   │ [card]      │ [card]      │ [card]      │   empty     │     │
//   │ [card]      │             │ [card]      │             │     │
//   │             │             │ [card] ⚠    │             │     │
//   └─────────────┴─────────────┴─────────────┴─────────────┴─ ─ ─┘
//                                         ↑ stuck indicator in column header
//
// GROUPING LOGIC:
//   Each order from GET /production/current has a `currentStage.stage.id`.
//   Orders are bucketed into the matching column. Orders without a currentStage
//   go into the "Not Started" bucket (stageId = null).
//
// PROPS:
//   stages — [ { id, name, sequenceOrder } ] from GET /production/stages
//   orders — [ ActiveOrder ] from GET /production/current data array
// =============================================================================

import ProductionColumn from './ProductionColumn';

/**
 * @param {{
 *   stages: Stage[],
 *   orders: ActiveOrder[]
 * }} props
 */
export default function ProductionBoard({ stages, orders }) {

  // ---------------------------------------------------------------------------
  // GROUP ORDERS BY CURRENT STAGE
  //
  // Build a Map: stageId (number) → ActiveOrder[]
  // Orders with no currentStage go in bucket with key null.
  // ---------------------------------------------------------------------------
  const buckets = new Map();
  buckets.set(null, []);  // "Not started" bucket

  // Pre-fill all stage buckets so empty columns still render
  for (const stage of stages) {
    buckets.set(stage.id, []);
  }

  // Assign each order to the right bucket
  for (const order of orders) {
    const stageId = order.currentStage?.stage?.id ?? null;
    if (buckets.has(stageId)) {
      buckets.get(stageId).push(order);
    } else {
      // Stage ID is no longer active — put it in the first active column as fallback
      buckets.get(null).push(order);
    }
  }

  // Sort orders within each column by urgency: overdue first, then due_soon, then on_track
  const urgencyRank = { overdue: 0, due_soon: 1, on_track: 2 };
  for (const [, group] of buckets) {
    group.sort((a, b) =>
      (urgencyRank[a.deadlineStatus] ?? 2) - (urgencyRank[b.deadlineStatus] ?? 2)
    );
  }

  // ---------------------------------------------------------------------------
  // COLUMNS DEFINITION
  // "Not Started" first, then stages in sequence order
  // ---------------------------------------------------------------------------
  const notStartedOrders = buckets.get(null) || [];
  const showNotStarted   = notStartedOrders.length > 0;  // Only show if there are orders

  return (
    // Horizontal scroll — allows the board to extend beyond screen width on small displays
    // This is the standard UX pattern for Kanban boards
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-3 min-w-max">

        {/* "Not Started" column — only when there are queued orders */}
        {showNotStarted && (
          <ProductionColumn
            stage={{ id: 'pending', name: 'Not Started', sequenceOrder: 0 }}
            orders={notStartedOrders}
          />
        )}

        {/* One column per production stage */}
        {stages.map(stage => (
          <ProductionColumn
            key={stage.id}
            stage={stage}
            orders={buckets.get(stage.id) || []}
          />
        ))}
      </div>
    </div>
  );
}
