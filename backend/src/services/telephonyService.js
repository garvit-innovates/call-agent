import axios from 'axios';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export class MockTelephonyProvider {
  constructor() {
    this.name = 'mock';
  }

  async initiateCall({ phoneNumber }) {
    return {
      provider: 'mock',
      status: 'Active',
      externalCallSid: `mock-${Date.now()}`,
      message: `Browser Voice / Mock Call session started for ${phoneNumber}`,
    };
  }

  async terminateCall({ externalCallSid }) {
    return {
      provider: 'mock',
      status: 'Completed',
      externalCallSid,
    };
  }
}

export class ExotelTelephonyProvider {
  constructor() {
    this.name = 'exotel';
  }

  getCapabilityChecklist() {
    return {
      credentialsConfigured: Boolean(env.exotelApiKey && env.exotelApiToken && env.exotelSid),
      callerIdConfigured: Boolean(env.exotelCallerId),
      subdomain: env.exotelSubdomain,
      bidirectionalMediaStreamVerified: false,
      notes: [
        'Verify Exotel account region (India / Singapore) and subdomain.',
        'Verify Indian outbound calling permissions and DLT/TRAI compliance.',
        'Verify account activation and sufficient credits.',
        'Configure EXOTEL_CALLER_ID (ExoPhone / virtual number).',
        'Verify webhook endpoint reachability (public HTTPS URL or tunnel).',
        'Verify Voicebot / AgentStream WebSocket bidirectional audio support on your Exotel plan.',
      ],
    };
  }

  async verifyAccount() {
    if (!env.exotelApiKey || !env.exotelApiToken || !env.exotelSid) {
      throw new AppError(
        'Exotel credentials (EXOTEL_API_KEY, EXOTEL_API_TOKEN, EXOTEL_SID) are not configured in backend/.env.',
        503,
        'EXOTEL_NOT_CONFIGURED'
      );
    }

    const auth = Buffer.from(`${env.exotelApiKey}:${env.exotelApiToken}`).toString('base64');
    const url = `https://${env.exotelSubdomain}/v1/Accounts/${env.exotelSid}`;

    try {
      const response = await axios.get(url, {
        headers: { Authorization: `Basic ${auth}` },
        timeout: 10000,
      });
      return {
        verified: true,
        account: response.data,
      };
    } catch (err) {
      const status = err.response?.status || 502;
      const detail = err.response?.data?.RestException?.Message || err.message;
      throw new AppError(`Exotel verification failed: ${detail}`, status, 'EXOTEL_VERIFY_FAILED');
    }
  }

  async initiateCall({ phoneNumber, confirmRealCall }) {
    if (!confirmRealCall) {
      throw new AppError(
        'Real outbound phone calls through Exotel require explicit user confirmation (confirmRealCall: true).',
        400,
        'EXOTEL_CONFIRMATION_REQUIRED'
      );
    }

    if (!env.exotelApiKey || !env.exotelApiToken || !env.exotelSid || !env.exotelCallerId) {
      throw new AppError(
        'Exotel credentials or EXOTEL_CALLER_ID are missing in backend/.env. Use Browser Voice / Mock Call mode or configure Exotel.',
        503,
        'EXOTEL_NOT_CONFIGURED'
      );
    }

    const auth = Buffer.from(`${env.exotelApiKey}:${env.exotelApiToken}`).toString('base64');
    const url = `https://${env.exotelSubdomain}/v1/Accounts/${env.exotelSid}/Calls/connect.json`;

    const params = new URLSearchParams();
    params.append('From', phoneNumber);
    params.append('CallerId', env.exotelCallerId);
    if (env.exotelFlowId) {
      params.append('Url', `http://my.exotel.com/${env.exotelSid}/exoml/start_voice/${env.exotelFlowId}`);
    }

    try {
      const response = await axios.post(url, params.toString(), {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        timeout: 15000,
      });

      const callData = response.data?.Call || {};
      return {
        provider: 'exotel',
        status: 'Active',
        externalCallSid: callData.Sid || `exotel-${Date.now()}`,
        message: `Exotel outbound call initiated to ${phoneNumber}`,
      };
    } catch (err) {
      const status = err.response?.status || 502;
      const detail = err.response?.data?.RestException?.Message || err.message;
      throw new AppError(`Exotel outbound call failed: ${detail}`, status, 'EXOTEL_CALL_FAILED');
    }
  }

  async terminateCall({ externalCallSid }) {
    return {
      provider: 'exotel',
      status: 'Completed',
      externalCallSid,
    };
  }
}

export function getTelephonyProvider(mode = 'mock') {
  if (mode === 'exotel') {
    return new ExotelTelephonyProvider();
  }
  return new MockTelephonyProvider();
}
