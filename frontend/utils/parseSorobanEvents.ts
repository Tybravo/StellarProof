import { Address, StrKey, scValToNative, xdr } from '@stellar/stellar-sdk';

export interface SorobanEventEnvelope {
  id: string;
  ledger: number;
  txHash: string;
  contractId?: string;
  topic: xdr.ScVal[];
  value: xdr.ScVal;
}

export interface ParsedVerificationRequestEvent {
  type: 'VerificationRequest';
  eventId: string;
  ledger: number;
  transactionHash: string;
  contractId?: string;
  requestId: string;
  contentHashHex: string;
  state?: string;
}

export interface ParsedAttestationEvent {
  type: 'Attestation';
  eventId: string;
  ledger: number;
  transactionHash: string;
  contractId?: string;
  requestId: string;
  providerHex: string;
  teeHashHex: string;
}

export interface ParsedCertificateMintedEvent {
  type: 'CertificateMinted';
  eventId: string;
  ledger: number;
  transactionHash: string;
  contractId?: string;
  owner: string;
  certificateId: string;
  manifestHash: string;
}

export type ParsedSorobanEvent =
  | ParsedVerificationRequestEvent
  | ParsedAttestationEvent
  | ParsedCertificateMintedEvent;

export class SorobanEventParseError extends Error {
  constructor(eventId: string, detail: string) {
    super(`Soroban event ${eventId}: ${detail}`);
    this.name = 'SorobanEventParseError';
  }
}

function record(value: unknown): Record<string, unknown> {
  if (value instanceof Map) return Object.fromEntries(value.entries()) as Record<string, unknown>;
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function field(payload: Record<string, unknown>, ...names: string[]): unknown {
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(payload, name)) return payload[name];
  }
  return undefined;
}

function stringValue(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  return undefined;
}

function requiredInteger(value: unknown, fieldName: string, eventId: string): string {
  const candidate = stringValue(value);
  if (!candidate || !/^\d+$/.test(candidate)) {
    throw new SorobanEventParseError(eventId, `${fieldName} must be a non-negative integer`);
  }
  return candidate;
}

function bytes32(value: unknown, fieldName: string, eventId: string): string {
  if (typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value)) return value.toLowerCase();
  // ArrayBuffer.isView is realm-safe (Buffer/Uint8Array from another realm still match).
  if (ArrayBuffer.isView(value) && value.byteLength === 32) {
    const bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }
  throw new SorobanEventParseError(eventId, `${fieldName} must be exactly 32 bytes`);
}

function isVerificationRequestTopic(topic: xdr.ScVal[]): boolean {
  return topic.some((entry) => {
    const value = stringValue(scValToNative(entry));
    return value === 'VerificationRequest' || value === 'VerificationRequestEvent';
  });
}

/** Decode VerificationRequest events emitted by the Soroban Oracle contract. */
export function parseVerificationRequestEvent(
  event: SorobanEventEnvelope
): ParsedVerificationRequestEvent | null {
  if (!isVerificationRequestTopic(event.topic)) return null;
  if (!event.id || !event.txHash || !Number.isSafeInteger(event.ledger) || event.ledger < 0) {
    throw new SorobanEventParseError(event.id || '<unknown>', 'invalid event envelope');
  }

  const payload = record(scValToNative(event.value));
  const requestId = requiredInteger(
    field(payload, 'request_id', 'requestId', 'id'),
    'requestId',
    event.id
  );
  const contentHashHex = bytes32(
    field(payload, 'content_hash', 'contentHash'),
    'contentHash',
    event.id
  );
  const state = stringValue(field(payload, 'state'));

  return {
    type: 'VerificationRequest',
    eventId: event.id,
    ledger: event.ledger,
    transactionHash: event.txHash,
    ...(event.contractId ? { contractId: event.contractId } : {}),
    requestId,
    contentHashHex,
    ...(state ? { state } : {}),
  };
}

function assertEnvelope(event: SorobanEventEnvelope): void {
  if (!event.id || !event.txHash || !Number.isSafeInteger(event.ledger) || event.ledger < 0) {
    throw new SorobanEventParseError(event.id || '<unknown>', 'invalid event envelope');
  }
}

function meta(event: SorobanEventEnvelope) {
  return {
    eventId: event.id,
    ledger: event.ledger,
    transactionHash: event.txHash,
    ...(event.contractId ? { contractId: event.contractId } : {}),
  };
}

function topicNames(event: SorobanEventEnvelope): string[] {
  try {
    return event.topic.map((entry) => stringValue(scValToNative(entry)) ?? '');
  } catch {
    throw new SorobanEventParseError(event.id || '<unknown>', 'topic XDR could not be decoded');
  }
}

function decodeValue(event: SorobanEventEnvelope): unknown {
  try {
    return scValToNative(event.value);
  } catch {
    throw new SorobanEventParseError(event.id, 'value XDR could not be decoded');
  }
}

function requiredString(value: unknown, fieldName: string, eventId: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new SorobanEventParseError(eventId, `${fieldName} must be a non-empty string`);
  }
  return value;
}

function stellarAddress(value: unknown, fieldName: string, eventId: string): string {
  const candidate =
    typeof value === 'string' ? value : value instanceof Address ? value.toString() : '';
  if (!StrKey.isValidEd25519PublicKey(candidate) && !StrKey.isValidContract(candidate)) {
    throw new SorobanEventParseError(eventId, `${fieldName} must be a valid Stellar address`);
  }
  return candidate;
}

function parseAttestation(event: SorobanEventEnvelope): ParsedAttestationEvent {
  const payload = record(decodeValue(event));
  return {
    type: 'Attestation',
    ...meta(event),
    requestId: requiredInteger(field(payload, 'request_id', 'requestId'), 'requestId', event.id),
    providerHex: bytes32(field(payload, 'provider'), 'provider', event.id),
    teeHashHex: bytes32(field(payload, 'tee_hash', 'teeHash'), 'teeHash', event.id),
  };
}

function parseCertificateMinted(event: SorobanEventEnvelope): ParsedCertificateMintedEvent {
  const payload = record(decodeValue(event));
  return {
    type: 'CertificateMinted',
    ...meta(event),
    owner: stellarAddress(field(payload, 'owner'), 'owner', event.id),
    certificateId: requiredInteger(
      field(payload, 'certificate_id', 'certificateId'),
      'certificateId',
      event.id
    ),
    manifestHash: requiredString(
      field(payload, 'manifest_hash', 'manifestHash'),
      'manifestHash',
      event.id
    ),
  };
}

/**
 * Decode supported Soroban contract events (VerificationRequest, Attestation,
 * CertificateMinted) into readable, JSON-safe objects. Unknown events are
 * skipped; malformed supported events throw SorobanEventParseError (fail closed).
 */
export function parseSorobanEvents(
  events: readonly SorobanEventEnvelope[]
): ParsedSorobanEvent[] {
  const parsed: ParsedSorobanEvent[] = [];

  for (const event of events) {
    assertEnvelope(event);
    const names = topicNames(event);

    if (names.some((n) => n === 'VerificationRequest' || n === 'VerificationRequestEvent')) {
      const result = parseVerificationRequestEvent(event);
      if (result) parsed.push(result);
    } else if (names.some((n) => n === 'Attestation' || n === 'attestation')) {
      parsed.push(parseAttestation(event));
    } else if (names.some((n) => n === 'CertificateMinted' || n === 'certificate_minted')) {
      parsed.push(parseCertificateMinted(event));
    }
  }

  return parsed;
}
