import type { Backend } from '../types';
import { sendEmail } from './email';
import { assignTechnician, createServiceRequest, updateJobStatus } from './jobs';
import { notifyUser } from './notify';
import { createPayment, markPaid, requestDeposit } from './payments';
import { uploadPhoto } from './photos';

export const sparkBackend: Backend = {
  mode: 'spark',
  uploadPhoto,
  sendEmail,
  notifyUser: (input) => notifyUser(input),
  createPayment,
  markPaid,
  requestDeposit,
  createServiceRequest,
  assignTechnician,
  updateJobStatus,
};
