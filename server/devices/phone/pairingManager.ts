import crypto from 'crypto';
import os from 'os';
import QRCode from 'qrcode';
import { DeviceStatusSummary, PairingInfo } from '../../../shared/types';

const PAIRING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generatePairingCode(length = 6): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += PAIRING_ALPHABET[bytes[i] % PAIRING_ALPHABET.length];
  }
  return out;
}

let cachedLanIps: string[] = [];
let cachedLanIpsAt = 0;

export function getLanIpv4Addresses(): string[] {
  const now = Date.now();
  if (cachedLanIps.length > 0 && now - cachedLanIpsAt < 15000) {
    return cachedLanIps;
  }
  const nets = os.networkInterfaces();
  const addresses: string[] = [];
  for (const name of Object.keys(nets)) {
    const entries = nets[name];
    if (!entries) continue;
    for (const net of entries) {
      const familyV4 = net.family === 'IPv4' || (net.family as unknown) === 4;
      if (familyV4 && !net.internal && !net.address.startsWith('169.254.')) {
        addresses.push(net.address);
      }
    }
  }
  cachedLanIps = addresses.sort((a, b) => {
    const score = (ip: string) =>
      ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2;
    return score(a) - score(b);
  });
  cachedLanIpsAt = now;
  return cachedLanIps;
}

export function isLocalOrPrivateAddress(rawIp: string | undefined): boolean {
  if (!rawIp) return false;
  const ip = rawIp.replace(/^::ffff:/, '').trim();
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  const match172 = /^172\.(\d{1,3})\./.exec(ip);
  if (match172) {
    const second = Number(match172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

class PairingManager {
  private code = generatePairingCode();
  private token = crypto.randomBytes(24).toString('hex');
  private pairedSocketId: string | null = null;
  private pairedAt: number | null = null;
  private pairedDeviceLabel: string | null = null;
  private port = Number(process.env.PORT || 3000);
  private cachedQrUrl: string | null = null;
  private cachedQrDataUrl: string | null = null;

  public async getPairingInfo(requestOrigin?: string): Promise<PairingInfo> {
    const lanIps = getLanIpv4Addresses();
    const localUrls = lanIps.map((ip) => `http://${ip}:${this.port}`);

    let baseUrl = localUrls[0] ?? `http://localhost:${this.port}`;
    if (requestOrigin && !requestOrigin.includes('localhost') && !requestOrigin.includes('127.0.0.1')) {
      baseUrl = requestOrigin.replace(/\/$/, '');
    }

    const preferredUrl = `${baseUrl}/phone?code=${encodeURIComponent(this.code)}&token=${encodeURIComponent(this.token)}`;
    let qrDataUrl =
      this.cachedQrUrl === preferredUrl && this.cachedQrDataUrl ? this.cachedQrDataUrl : null;
    if (!qrDataUrl) {
      qrDataUrl = await QRCode.toDataURL(preferredUrl, {
        margin: 2,
        width: 260,
        color: {
          dark: '#2B2324',
          light: '#FFFDFD',
        },
      });
      this.cachedQrUrl = preferredUrl;
      this.cachedQrDataUrl = qrDataUrl;
    }

    return {
      code: this.code,
      token: this.token,
      localUrls,
      preferredUrl,
      qrDataUrl,
      pairedPhoneId: this.pairedSocketId,
      pairedAt: this.pairedAt,
    };
  }

  public async regenerate(): Promise<PairingInfo> {
    this.code = generatePairingCode();
    this.token = crypto.randomBytes(24).toString('hex');
    this.pairedSocketId = null;
    this.pairedAt = null;
    this.pairedDeviceLabel = null;
    this.cachedQrUrl = null;
    this.cachedQrDataUrl = null;
    return this.getPairingInfo();
  }

  public verifyAndClaim(params: {
    socketId: string;
    code?: string;
    token?: string;
    deviceLabel?: string;
    remoteAddress?: string;
    hostHeader?: string;
  }): { ok: boolean; token?: string; reason?: string } {
    const submittedToken = (params.token ?? '').trim();
    const submittedCode = (params.code ?? '').trim().toUpperCase();

    const tokenMatch =
      submittedToken.length > 0 &&
      submittedToken.length === this.token.length &&
      crypto.timingSafeEqual(Buffer.from(submittedToken), Buffer.from(this.token));

    const codeMatch = submittedCode.length > 0 && submittedCode === this.code;

    if (!tokenMatch && !codeMatch) {
      return { ok: false, reason: 'Invalid pairing code or expired session token.' };
    }

    // Verify local/private address when running directly on LAN (while allowing reverse-proxied host matches)
    const isPrivate = isLocalOrPrivateAddress(params.remoteAddress);
    const hasValidHost = Boolean(params.hostHeader);
    if (!isPrivate && !hasValidHost) {
      return { ok: false, reason: 'Pairing is restricted to the local network.' };
    }

    this.pairedSocketId = params.socketId;
    this.pairedAt = Date.now();
    this.pairedDeviceLabel = params.deviceLabel || 'Smartphone Remote';
    return { ok: true, token: this.token };
  }

  public isAuthorizedPhoneSocket(socketId: string): boolean {
    return this.pairedSocketId !== null && this.pairedSocketId === socketId;
  }

  public handleDisconnect(socketId: string): boolean {
    if (this.pairedSocketId === socketId) {
      this.pairedSocketId = null;
      return true;
    }
    return false;
  }

  public unpair(): void {
    this.pairedSocketId = null;
    this.pairedAt = null;
    this.pairedDeviceLabel = null;
  }

  public getStatusSummary(): DeviceStatusSummary {
    if (this.pairedSocketId) {
      return {
        state: 'connected',
        label: this.pairedDeviceLabel || 'Phone Connected',
        detail: `Code ${this.code}`,
        updatedAt: Date.now(),
      };
    }
    return {
      state: 'disconnected',
      label: 'Phone Not Paired',
      detail: `Pairing code ${this.code}`,
      updatedAt: Date.now(),
    };
  }
}

export const pairingManager = new PairingManager();
