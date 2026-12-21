import { Networks, xdr } from '@stellar/stellar-sdk';
import {
  createSorobanClient,
  getSorobanClient,
  resetSorobanClient,
  SorobanClientConfigError,
} from '../sorobanClient';

const CONTRACT_ID = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM';
const KEYS = [
  'NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID',
  'NEXT_PUBLIC_VITE_SOROBAN_RPC_URL',
  'NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE',
] as const;

describe('sorobanClient', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    KEYS.forEach((k) => {
      saved[k] = process.env[k];
      delete process.env[k];
    });
    resetSorobanClient();
  });

  afterEach(() => {
    KEYS.forEach((k) => {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    });
    resetSorobanClient();
  });

  it('initialises from ENV with the testnet passphrase by default', () => {
    process.env.NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID = CONTRACT_ID;

    const client = createSorobanClient();

    expect(client.contractId).toBe(CONTRACT_ID);
    expect(client.networkPassphrase).toBe(Networks.TESTNET);
    expect(client.rpcUrl).toBe('https://soroban-testnet.stellar.org');
    expect(client.contract.contractId()).toBe(CONTRACT_ID);
  });

  it('uses the configured network passphrase and RPC URL', () => {
    process.env.NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID = CONTRACT_ID;
    process.env.NEXT_PUBLIC_VITE_NETWORK_PASSPHRASE = Networks.PUBLIC;
    process.env.NEXT_PUBLIC_VITE_SOROBAN_RPC_URL = 'https://rpc.example.org';

    const client = createSorobanClient();

    expect(client.networkPassphrase).toBe(Networks.PUBLIC);
    expect(client.server.getActiveEndpoint()).toBe('https://rpc.example.org');
  });

  it('throws a readable config error when the contract id is missing', () => {
    expect(() => createSorobanClient()).toThrow(SorobanClientConfigError);
    expect(() => createSorobanClient()).toThrow(/not configured/);
  });

  it('rejects an invalid contract id', () => {
    expect(() => createSorobanClient({ contractId: 'nope' })).toThrow(/valid contract address/);
  });

  it('builds contract call operations', () => {
    const client = createSorobanClient({ contractId: CONTRACT_ID });
    const op = client.buildCall('get_request', xdr.ScVal.scvU32(1));
    expect(op.body().switch().name).toBe('invokeHostFunction');
  });

  it('caches the shared client until reset', () => {
    process.env.NEXT_PUBLIC_VITE_SOROBAN_CONTRACT_ID = CONTRACT_ID;
    const a = getSorobanClient();
    expect(getSorobanClient()).toBe(a);
    resetSorobanClient();
    expect(getSorobanClient()).not.toBe(a);
  });
});
