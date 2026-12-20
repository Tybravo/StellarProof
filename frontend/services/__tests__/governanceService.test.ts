/**
 * @jest-environment node
 */
import { Account, Keypair, StrKey } from '@stellar/stellar-sdk';

const mockServer = {
  getAccount: jest.fn(),
  prepareTransaction: jest.fn(),
  sendTransaction: jest.fn(),
  getTransaction: jest.fn(),
};
const mockSign = jest.fn();

jest.mock('../sorobanRpc', () => ({ createProxiedSorobanRpc: () => mockServer }));
jest.mock('@stellar/freighter-api', () => ({ signTransaction: (...args: unknown[]) => mockSign(...args) }));
jest.mock('../wallet', () => ({
  walletService: { getNetworkDetails: jest.fn().mockResolvedValue(null) },
}));

const publicKey = Keypair.random().publicKey();
process.env.NEXT_PUBLIC_VITE_GOVERNANCE_CONTRACT_ID = StrKey.encodeContract(Buffer.alloc(32, 7));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { castVote } = require('../governanceService') as typeof import('../governanceService');

describe('castVote over Soroban RPC', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockServer.getAccount.mockResolvedValue(new Account(publicKey, '1'));
    mockServer.prepareTransaction.mockImplementation(async (tx) => tx);
    mockServer.sendTransaction.mockResolvedValue({ status: 'PENDING', hash: 'abc' });
    mockServer.getTransaction.mockResolvedValue({ status: 'SUCCESS' });
    mockSign.mockImplementation(async (xdr: string) => ({ signedTxXdr: xdr }));
  });

  it('simulates before signing and returns once the transaction succeeds', async () => {
    await expect(castVote('1', 'for', publicKey)).resolves.toEqual({
      txHash: 'abc',
      proposalId: '1',
      choice: 'for',
    });
    expect(mockServer.prepareTransaction.mock.invocationCallOrder[0]).toBeLessThan(
      mockSign.mock.invocationCallOrder[0]
    );
    expect(mockServer.getTransaction).toHaveBeenCalledWith('abc');
  });

  it('does not ask for a signature when simulation fails', async () => {
    mockServer.prepareTransaction.mockRejectedValue(new Error('simulation failed'));
    await expect(castVote('1', 'for', publicKey)).rejects.toThrow('simulation failed');
    expect(mockSign).not.toHaveBeenCalled();
  });

  it('reports a transaction that fails on-chain', async () => {
    mockServer.getTransaction.mockResolvedValue({ status: 'FAILED' });
    await expect(castVote('1', 'for', publicKey)).rejects.toThrow('failed on-chain');
  });

  it('maps a bad sequence number to the retry message', async () => {
    mockServer.sendTransaction.mockResolvedValue({
      status: 'ERROR',
      hash: 'abc',
      errorResult: { result: () => ({ switch: () => ({ name: 'txBadSeq' }) }) },
    });
    await expect(castVote('1', 'for', publicKey)).rejects.toThrow('Transaction sequence error');
  });
});
