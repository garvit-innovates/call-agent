import mongoose from 'mongoose';
import { AppError } from '../utils/errors.js';

export function validateStartCall(req, _res, next) {
  const { phoneNumber, mode = 'mock' } = req.body || {};

  if (!phoneNumber || typeof phoneNumber !== 'string') {
    return next(new AppError('phoneNumber is required.', 400, 'INVALID_PHONE'));
  }

  const cleaned = phoneNumber.trim();
  const e164Pattern = /^\+[1-9]\d{6,14}$/;
  if (!e164Pattern.test(cleaned)) {
    return next(
      new AppError(
        'phoneNumber must be in E.164 format (e.g., +919876543210).',
        400,
        'INVALID_PHONE_FORMAT'
      )
    );
  }

  if (!['mock', 'exotel'].includes(mode)) {
    return next(new AppError('mode must be either "mock" or "exotel".', 400, 'INVALID_MODE'));
  }

  req.validatedBody = {
    phoneNumber: cleaned,
    mode,
    customerName: req.body?.customerName?.trim() || null,
    confirmRealCall: Boolean(req.body?.confirmRealCall),
  };

  next();
}

export function validateEndCall(req, _res, next) {
  const { callId, duration } = req.body || {};
  if (!callId || !mongoose.Types.ObjectId.isValid(callId)) {
    return next(new AppError('A valid callId is required.', 400, 'INVALID_CALL_ID'));
  }
  if (duration !== undefined && (typeof duration !== 'number' || duration < 0)) {
    return next(new AppError('duration must be a non-negative number.', 400, 'INVALID_DURATION'));
  }
  next();
}

export function validateMessage(req, _res, next) {
  const { callId, message } = req.body || {};
  if (!callId || !mongoose.Types.ObjectId.isValid(callId)) {
    return next(new AppError('A valid callId is required.', 400, 'INVALID_CALL_ID'));
  }
  if (!message || typeof message !== 'string' || !message.trim()) {
    return next(new AppError('message text is required.', 400, 'INVALID_MESSAGE'));
  }
  next();
}

export function validateObjectIdParam(paramName = 'id') {
  return (req, _res, next) => {
    const val = req.params[paramName];
    if (!val || !mongoose.Types.ObjectId.isValid(val)) {
      return next(new AppError(`Invalid ${paramName} parameter.`, 400, 'INVALID_ID'));
    }
    next();
  };
}
