// Admin leave delegation (Rev 2): pure date logic, shared by the server and the Administration screen.
import { ymd } from './text.js';

// Dates are YYYY-MM-DD strings in Philippine time and the end date is inclusive: access stops automatically the day after it.
export const delegationStatus = (d, today = ymd()) => (d.revokedAt ? 'revoked' : today < d.startDate ? 'scheduled' : today > d.endDate ? 'expired' : 'active');
export const STATUS_BADGE = { active: ['Active', 'success'], scheduled: ['Scheduled', 'default'], expired: ['Ended', 'muted'], revoked: ['Revoked', 'warning'] };
export const activeDelegationFor = (db, userId, today) => (db.delegations || []).find((d) => d.delegateId === userId && delegationStatus(d, today) === 'active');

export function validateDelegation(f, db, today = ymd()) {
  const e = {};
  const delegate = db.users.find((u) => u.id === f.delegateId);
  if (!f.delegateId) e.delegateId = 'Choose who will act for you.';
  else if (!delegate || delegate.status !== 'active') e.delegateId = 'The delegate must be an active user.';
  else if (delegate.role === 'admin') e.delegateId = 'An administrator cannot be their own delegate.';
  else if (delegate.role === 'coordinator') e.delegateId = 'A College Research Coordinator cannot be a delegate: a delegate gets administrator access, and coordinators must never see Employee Research.';
  if (!f.startDate) e.startDate = 'Start date is required.';
  if (!f.endDate) e.endDate = 'End date is required.';
  else if (f.endDate < today) e.endDate = 'The end date cannot be in the past.';
  if (f.startDate && f.endDate && f.startDate > f.endDate) e.endDate = 'The end date must be on or after the start date.';
  if (!e.startDate && !e.endDate) {
    const clash = (db.delegations || []).find((d) => ['active', 'scheduled'].includes(delegationStatus(d, today)) && d.startDate <= f.endDate && f.startDate <= d.endDate);
    if (clash) e.startDate = `These dates overlap an existing delegation (${clash.startDate} to ${clash.endDate}). Revoke it first or choose other dates.`;
  }
  return e;
}
