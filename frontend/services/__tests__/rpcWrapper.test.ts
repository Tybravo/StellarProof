import {
  DEFAULT_RPC_ENDPOINTS,
  rotateEndpoints,
  resolveRpcEndpoints,
  isRecoverableRpcError,
  RpcEndpointPool,
  executeWithRpcFallback,
  FailoverRpcServer,
  AllRpcEndpointsFailedError,
} from '../rpcWrapper';
import { rpc } from '@stellar/stellar-sdk';

jest.mock('@stellar/stellar-sdk', () => {
  const original = jest.requireActual('@stellar/stellar-sdk');
  return {
    ...original,
    rpc: {
      ...original.rpc,
      Server: jest.fn().mockImplementation((url: string) => ({
        serverUrl: url,
        getLatestLedger: jest.fn().mockResolvedValue({ sequence: 12345 }),
        getEvents: jest.fn().mockResolvedValue({ events: [], latestLedger: 12345 }),
        getAccount: jest.fn().mockResolvedValue({ id: 'GABC', sequence: '12345' }),
        getTransaction: jest.fn().mockResolvedValue({ status: 'SUCCESS' }),
        getHealth: jest.fn().mockResolvedValue({ status: 'healthy' }),
      })),
    },
  };
});

describe('rpcWrapper service', () => {
  const mockEndpoints = [
    'https://node-primary.example.com',
    'https://node-secondary-1.example.com',
    'https://node-secondary-2.example.com',
  ];

  describe('rotateEndpoints pure helper', () => {
    it('rotates endpoints array shifting the primary to the end', () => {
      const original = ['A', 'B', 'C'];
      const rotated = rotateEndpoints(original);
      expect(rotated).toEqual(['B', 'C', 'A']);
      // Original should remain unmodified
      expect(original).toEqual(['A', 'B', 'C']);
    });

    it('handles single item or empty arrays', () => {
      expect(rotateEndpoints(['A'])).toEqual(['A']);
      expect(rotateEndpoints([])).toEqual([]);
    });
  });

  describe('resolveRpcEndpoints', () => {
    it('returns custom endpoints if provided', () => {
      const custom = ['https://custom-1.org', 'https://custom-2.org'];
      expect(resolveRpcEndpoints('testnet', custom)).toEqual(custom);
    });

    it('resolves testnet defaults without duplicates', () => {
      const endpoints = resolveRpcEndpoints('testnet');
      expect(endpoints.length).toBeGreaterThan(1);
      expect(endpoints[0]).toBe('https://soroban-testnet.stellar.org');
      expect(new Set(endpoints).size).toBe(endpoints.length);
    });

    it('uses the configured primary endpoint and fallback list', () => {
      const previousPrimary = process.env.NEXT_PUBLIC_VITE_SOROBAN_RPC_URL;
      const previousFallbacks = process.env.NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS;
      process.env.NEXT_PUBLIC_VITE_SOROBAN_RPC_URL = 'https://primary.example.com';
      process.env.NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS =
        'https://fallback.example.com, https://primary.example.com';

      try {
        expect(resolveRpcEndpoints('testnet')).toEqual([
          'https://primary.example.com',
          'https://fallback.example.com',
          ...DEFAULT_RPC_ENDPOINTS.testnet,
        ]);
      } finally {
        if (previousPrimary === undefined) {
          delete process.env.NEXT_PUBLIC_VITE_SOROBAN_RPC_URL;
        } else {
          process.env.NEXT_PUBLIC_VITE_SOROBAN_RPC_URL = previousPrimary;
        }
        if (previousFallbacks === undefined) {
          delete process.env.NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS;
        } else {
          process.env.NEXT_PUBLIC_SOROBAN_RPC_FALLBACKS = previousFallbacks;
        }
      }
    });
  });

  describe('isRecoverableRpcError', () => {
    it('identifies transient network and server errors as recoverable', () => {
      expect(isRecoverableRpcError(new Error('fetch failed'))).toBe(true);
      expect(isRecoverableRpcError(new Error('RPC request timed out'))).toBe(true);
      expect(isRecoverableRpcError(new Error('503 Service Unavailable'))).toBe(true);
      expect(isRecoverableRpcError(new Error('ECONNREFUSED'))).toBe(true);
      expect(isRecoverableRpcError(new Error('Rate limit exceeded 429'))).toBe(true);
    });

    it('identifies non-network errors properly', () => {
      expect(isRecoverableRpcError(null)).toBe(false);
      expect(isRecoverableRpcError(new Error('Invalid signature parameter'))).toBe(false);
    });
  });

  describe('RpcEndpointPool', () => {
    it('initializes with active endpoint as the first node', () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[0]);
      expect(pool.getAllEndpoints()).toEqual(mockEndpoints);
      expect(pool.getConnectionStatus()).toBe('connected');
    });

    it('rotates nodes and notifies listeners', () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      const endpointListener = jest.fn();
      pool.onEndpointChange(endpointListener);

      const next = pool.rotate();
      expect(next).toBe(mockEndpoints[1]);
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[1]);
      expect(endpointListener).toHaveBeenCalledWith(mockEndpoints[1], mockEndpoints[0]);

      pool.rotate();
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[2]);

      pool.rotate();
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[0]);
    });

    it('tracks health status, success, and failures', () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      const stateListener = jest.fn();
      pool.onStateChange(stateListener);

      pool.markFailure(mockEndpoints[0], new Error('Connection refused'));
      const health = pool.getNodeHealth(mockEndpoints[0]);
      expect(health?.consecutiveFailures).toBe(1);
      expect(health?.lastError).toBe('Connection refused');
      expect(stateListener).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'degraded', activeEndpoint: mockEndpoints[0] })
      );

      pool.markSuccess(mockEndpoints[0], 50);
      expect(pool.getNodeHealth(mockEndpoints[0])?.consecutiveFailures).toBe(0);
      expect(pool.getNodeHealth(mockEndpoints[0])?.responseTimeMs).toBe(50);
      expect(pool.getConnectionStatus()).toBe('connected');
    });
  });

  describe('executeWithRpcFallback', () => {
    it('succeeds immediately on primary endpoint without rotation', async () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      const op = jest.fn().mockResolvedValue('success-primary');

      const result = await executeWithRpcFallback(pool, op);
      expect(result).toBe('success-primary');
      expect(op).toHaveBeenCalledTimes(1);
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[0]);
    });

    it('switches to secondary RPC node when primary fails and keeps application online', async () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      const op = jest
        .fn()
        .mockRejectedValueOnce(new Error('RPC Primary node 503 Unavailable'))
        .mockResolvedValueOnce('success-secondary');

      const result = await executeWithRpcFallback(pool, op);

      expect(result).toBe('success-secondary');
      expect(op).toHaveBeenCalledTimes(2);
      // Array rotated so secondary is now the active node
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[1]);
      expect(pool.getNodeHealth(mockEndpoints[0])?.consecutiveFailures).toBe(1);
      expect(pool.getNodeHealth(mockEndpoints[1])?.consecutiveFailures).toBe(0);
    });

    it('rotates through multiple nodes until a healthy one is found', async () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      const op = jest
        .fn()
        .mockRejectedValueOnce(new Error('Node 1 down'))
        .mockRejectedValueOnce(new Error('Node 2 timeout'))
        .mockResolvedValueOnce('success-node-3');

      const result = await executeWithRpcFallback(pool, op);

      expect(result).toBe('success-node-3');
      expect(op).toHaveBeenCalledTimes(3);
      expect(pool.getActiveEndpoint()).toBe(mockEndpoints[2]);
    });

    it('throws AllRpcEndpointsFailedError if all endpoints fail', async () => {
      const pool = new RpcEndpointPool(mockEndpoints);
      const op = jest.fn().mockRejectedValue(new Error('Global outage'));

      await expect(executeWithRpcFallback(pool, op)).rejects.toThrow(AllRpcEndpointsFailedError);
      expect(op).toHaveBeenCalledTimes(mockEndpoints.length);
    });

    it('clears each timeout when an operation fails before it expires', async () => {
      jest.useFakeTimers();
      const pool = new RpcEndpointPool(mockEndpoints);
      const op = jest.fn().mockRejectedValue(new Error('Global outage'));

      await expect(executeWithRpcFallback(pool, op, 1000)).rejects.toThrow(
        AllRpcEndpointsFailedError,
      );
      expect(jest.getTimerCount()).toBe(0);
    });
  });

  describe('FailoverRpcServer', () => {
    it('delegates getLatestLedger to underlying RPC server with fallback', async () => {
      const server = new FailoverRpcServer(mockEndpoints);
      const ledger = await server.getLatestLedger();

      expect(ledger).toEqual({ sequence: 12345 });
      expect(server.getActiveEndpoint()).toBe(mockEndpoints[0]);
    });

    it('forwards getEvents parameters to the RPC server', async () => {
      const server = new FailoverRpcServer(mockEndpoints);
      const request = {
        startLedger: 100,
        pagination: { limit: 10 },
      };

      const events = await server.getEvents(request);
      const rpcServer = (rpc.Server as jest.Mock).mock.results.slice(-1)[0]?.value;

      expect(events).toEqual({ events: [], latestLedger: 12345 });
      expect(rpcServer.getEvents).toHaveBeenCalledWith(request);
    });

    it('forwards the account id to the RPC server', async () => {
      const server = new FailoverRpcServer(mockEndpoints);
      const accountId = 'GABC';

      await expect(server.getAccount(accountId)).resolves.toEqual({
        id: accountId,
        sequence: '12345',
      });

      const rpcServer = (rpc.Server as jest.Mock).mock.results.slice(-1)[0]?.value;
      expect(rpcServer.getAccount).toHaveBeenCalledWith(accountId);
    });
  });
});
