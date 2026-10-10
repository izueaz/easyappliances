/**
 * The ONLY import screens use for backend actions:
 *   import { uploadPhoto, sendEmail, createPayment, notifyUser, ... } from '../services';
 * VITE_BACKEND_MODE=spark|blaze picks the implementation; screens do not change when the client upgrades.
 */
import { BACKEND_MODE } from '../lib/env';
import { blazeBackend } from './blaze';
import { sparkBackend } from './spark';
import type { Backend } from './types';

export const backend: Backend = BACKEND_MODE === 'blaze' ? blazeBackend : sparkBackend;

export const uploadPhoto: Backend['uploadPhoto'] = (input) => backend.uploadPhoto(input);
export const sendEmail: Backend['sendEmail'] = (input) => backend.sendEmail(input);
export const notifyUser: Backend['notifyUser'] = (input) => backend.notifyUser(input);
export const createPayment: Backend['createPayment'] = (input) => backend.createPayment(input);
export const markPaid: Backend['markPaid'] = (target) => backend.markPaid(target);
export const createServiceRequest: Backend['createServiceRequest'] = (input) => backend.createServiceRequest(input);
export const assignTechnician: Backend['assignTechnician'] = (input) => backend.assignTechnician(input);
export const updateJobStatus: Backend['updateJobStatus'] = (input) => backend.updateJobStatus(input);

export { newJobId } from './common';
export { watchAlerts, markAlertRead, unreadCount, type Alert } from './alerts';
export type * from './types';
