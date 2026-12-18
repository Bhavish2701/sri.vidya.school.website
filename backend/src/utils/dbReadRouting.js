/**
 * Replica Set & Sharded Cluster Read/Write Routing Helpers
 *
 * - Primary reads ('primary'): real-time transactional workflows (auth, marks editing,
 *   student/teacher record updates, fee payment verification, admissions).
 * - Secondary-preferred reads ('secondaryPreferred'): heavy read-only analytics,
 *   dashboards, reports, and historical attendance logs to offload Primary nodes.
 * - Majority writes ({ w: 'majority', j: true }): critical writes replicated to
 *   majority of replica set members before acknowledging.
 */

const READ_PREFERENCE = Object.freeze({
  PRIMARY: 'primary',
  ANALYTICS: 'secondaryPreferred',
  SECONDARY_PREFERRED: 'secondaryPreferred',
});

const WRITE_CONCERN_MAJORITY = Object.freeze({
  w: 'majority',
  j: true,
  wtimeout: 10000,
});

/**
 * Route a Mongoose Query or Aggregate pipeline to Secondary nodes (with Primary fallback).
 * Works with both Model.find(...), Model.countDocuments(...), and Model.aggregate([...]).
 *
 * @template T
 * @param {T} queryOrAggregate
 * @returns {T}
 */
const withSecondaryRead = (queryOrAggregate) => {
  if (queryOrAggregate && typeof queryOrAggregate.read === 'function') {
    return queryOrAggregate.read(READ_PREFERENCE.ANALYTICS);
  }
  return queryOrAggregate;
};

/**
 * Explicitly pin a Mongoose Query or Aggregate pipeline to the Primary node.
 *
 * @template T
 * @param {T} queryOrAggregate
 * @returns {T}
 */
const withPrimaryRead = (queryOrAggregate) => {
  if (queryOrAggregate && typeof queryOrAggregate.read === 'function') {
    return queryOrAggregate.read(READ_PREFERENCE.PRIMARY);
  }
  return queryOrAggregate;
};

/**
 * Options object for read-only analytics/reporting Mongoose operations.
 *
 * @param {Record<string, any>} [extra]
 * @returns {Record<string, any>}
 */
const secondaryReadOptions = (extra = {}) => ({
  readPreference: READ_PREFERENCE.ANALYTICS,
  ...extra,
});

/**
 * Options object enforcing majority write concern for critical mutations.
 *
 * @param {Record<string, any>} [extra]
 * @returns {Record<string, any>}
 */
const primaryWriteOptions = (extra = {}) => ({
  writeConcern: WRITE_CONCERN_MAJORITY,
  ...extra,
});

module.exports = {
  READ_PREFERENCE,
  WRITE_CONCERN_MAJORITY,
  withSecondaryRead,
  withPrimaryRead,
  secondaryReadOptions,
  primaryWriteOptions,
};
