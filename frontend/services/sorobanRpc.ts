import { rpc } from '@stellar/stellar-sdk';

/**
 * Soroban RPC through the same-origin `/api/rpc` proxy, so browser code holds
 * no upstream endpoint.
 */
export function createProxiedSorobanRpc(): rpc.Server {
  const url = new URL('/api/rpc', window.location.origin);
  return new rpc.Server(url.href, { allowHttp: url.protocol === 'http:' });
}
