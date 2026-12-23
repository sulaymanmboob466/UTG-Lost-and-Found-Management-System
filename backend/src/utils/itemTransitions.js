/**
 * Allowed item status transitions across the 8-state UTG Lost & Found lifecycle.
 */
export const ALLOWED_ITEM_TRANSITIONS = {
  lost: ['closed'],
  reported_found: ['awaiting_handover', 'received', 'claim_pending', 'closed'],
  awaiting_handover: ['received', 'claim_pending', 'closed'],
  received: ['claim_pending', 'closed'],
  claim_pending: ['ready_for_collection', 'received', 'reported_found', 'closed'],
  ready_for_collection: ['returned', 'closed'],
  returned: ['closed'],
  closed: [],
};

export function canTransitionItemStatus(currentStatus, nextStatus) {
  const allowed = ALLOWED_ITEM_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}
