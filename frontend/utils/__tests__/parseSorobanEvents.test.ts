import { xdr } from '@stellar/stellar-sdk';
import {
  parseSorobanEvents,
  parseVerificationRequestEvent,
  SorobanEventParseError,
  type SorobanEventEnvelope,
} from '../parseSorobanEvents';

const HASH = Uint8Array.from({ length: 32 }, (_, index) => index);

function event(value: xdr.ScVal, topic = 'VerificationRequest'): SorobanEventEnvelope {
  return {
    id: '000001-0000000001',
    ledger: 1234,
    txHash: 'ab'.repeat(32),
    contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM',
    topic: [xdr.ScVal.scvSymbol(topic)],
    value,
  };
}

function requestPayload(overrides: { requestId?: xdr.ScVal; contentHash?: xdr.ScVal } = {}) {
  return xdr.ScVal.scvMap([
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol('content_hash'),
      val: overrides.contentHash ?? xdr.ScVal.scvBytes(Buffer.from(HASH)),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol('request_id'),
      val: overrides.requestId ?? xdr.ScVal.scvU64(new xdr.Uint64(BigInt(42))),
    }),
    new xdr.ScMapEntry({
      key: xdr.ScVal.scvSymbol('state'),
      val: xdr.ScVal.scvSymbol('Pending'),
    }),
  ]);
}

describe('parseVerificationRequestEvent', () => {
  it('decodes request ID, content hash, state, and correlation metadata', () => {
    expect(parseVerificationRequestEvent(event(requestPayload()))).toEqual({
      type: 'VerificationRequest',
      eventId: '000001-0000000001',
      ledger: 1234,
      transactionHash: 'ab'.repeat(32),
      contractId: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM',
      requestId: '42',
      contentHashHex: Array.from(HASH, (byte) => byte.toString(16).padStart(2, '0')).join(''),
      state: 'Pending',
    });
  });

  it('ignores unrelated contract events', () => {
    expect(parseVerificationRequestEvent(event(requestPayload(), 'CertificateMinted'))).toBeNull();
  });

  it('fails closed when a supported event has a malformed hash', () => {
    expect(() =>
      parseVerificationRequestEvent(
        event(requestPayload({ contentHash: xdr.ScVal.scvBytes(Buffer.from([1, 2])) }))
      )
    ).toThrow(SorobanEventParseError);
  });
});

function symMap(entries: Record<string, xdr.ScVal>) {
  return xdr.ScVal.scvMap(
    Object.entries(entries).map(
      ([key, val]) => new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol(key), val })
    )
  );
}

const OWNER = 'GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF';

describe('parseSorobanEvents', () => {
  it('decodes Attestation events', () => {
    const value = symMap({
      request_id: xdr.ScVal.scvU64(new xdr.Uint64(BigInt(7))),
      provider: xdr.ScVal.scvBytes(Buffer.from(HASH)),
      tee_hash: xdr.ScVal.scvBytes(Buffer.from(HASH)),
    });
    const hex = Array.from(HASH, (b) => b.toString(16).padStart(2, '0')).join('');

    const [parsed] = parseSorobanEvents([event(value, 'Attestation')]);

    expect(parsed).toMatchObject({
      type: 'Attestation',
      requestId: '7',
      providerHex: hex,
      teeHashHex: hex,
      ledger: 1234,
    });
  });

  it('decodes CertificateMinted events', () => {
    const value = symMap({
      owner: xdr.ScVal.scvString(OWNER),
      certificate_id: xdr.ScVal.scvU64(new xdr.Uint64(BigInt(9))),
      manifest_hash: xdr.ScVal.scvString('bafymanifest'),
    });

    const [parsed] = parseSorobanEvents([event(value, 'CertificateMinted')]);

    expect(parsed).toMatchObject({
      type: 'CertificateMinted',
      owner: OWNER,
      certificateId: '9',
      manifestHash: 'bafymanifest',
    });
  });

  it('decodes a mixed batch in order and skips unknown events', () => {
    const result = parseSorobanEvents([
      event(requestPayload()),
      event(requestPayload(), 'SomethingElse'),
    ]);
    expect(result.map((e) => e.type)).toEqual(['VerificationRequest']);
  });

  it('fails closed on malformed Attestation and CertificateMinted events', () => {
    expect(() =>
      parseSorobanEvents([event(symMap({ request_id: xdr.ScVal.scvU64(new xdr.Uint64(BigInt(1))) }), 'Attestation')])
    ).toThrow(SorobanEventParseError);
    expect(() =>
      parseSorobanEvents([
        event(
          symMap({
            owner: xdr.ScVal.scvString('not-an-address'),
            certificate_id: xdr.ScVal.scvU64(new xdr.Uint64(BigInt(1))),
            manifest_hash: xdr.ScVal.scvString('x'),
          }),
          'CertificateMinted'
        ),
      ])
    ).toThrow(SorobanEventParseError);
  });

  it('rejects an invalid event envelope', () => {
    expect(() => parseSorobanEvents([{ ...event(requestPayload()), txHash: '' }])).toThrow(
      SorobanEventParseError
    );
  });
});
