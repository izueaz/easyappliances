/**
 * The ONLY import screens use for backend actions:
 *   import { uploadPhoto, sendEmail, createPayment, notifyUser, ... } from '../services';
 * VITE_BACKEND_MODE=spark|blaze picks the implementation; screens do not change when the client upgrades.
 * The blaze implementation (Functions + Storage SDKs) is only downloaded in blaze mode.
 */
import '../lib/core-setup';   // connects the shared /core logic to this app's Firebase + settings (must run first)
import { BACKEND_MODE } from '../lib/env';
import { sparkBackend } from './spark';
import type { Backend } from './types';

let blaze: Promise<Backend> | undefined;
const impl = (): Promise<Backend> =>
  BACKEND_MODE === 'blaze' ? (blaze ??= import('./blaze').then(m => m.blazeBackend)) : Promise.resolve(sparkBackend);

export const uploadPhoto: Backend['uploadPhoto'] = async (input) => (await impl()).uploadPhoto(input);
export const sendEmail: Backend['sendEmail'] = async (input) => (await impl()).sendEmail(input);
export const notifyUser: Backend['notifyUser'] = async (input) => (await impl()).notifyUser(input);
export const createPayment: Backend['createPayment'] = async (input) => (await impl()).createPayment(input);
export const markPaid: Backend['markPaid'] = async (target) => (await impl()).markPaid(target);
export const requestDeposit: Backend['requestDeposit'] = async (jobId, amount) => (await impl()).requestDeposit(jobId, amount);
export const createServiceRequest: Backend['createServiceRequest'] = async (input) => (await impl()).createServiceRequest(input);
export const assignTechnician: Backend['assignTechnician'] = async (input) => (await impl()).assignTechnician(input);
export const updateJobStatus: Backend['updateJobStatus'] = async (input) => (await impl()).updateJobStatus(input);

export { newJobId, jobAmount, orderMoney, paidSummary } from './common';
export { watchAlerts, markAlertRead, unreadCount, type Alert } from './alerts';
export type * from './types';
