/**
 * Typed data models and reference catalog for the StellarProof Developer Docs,
 * Endpoint API Reference Table, SDK Samples, and Error Code Reference.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ParamLocation = "path" | "query" | "header" | "body";

export interface EndpointParam {
  name: string;
  in: ParamLocation;
  type: string;
  required: boolean;
  description: string;
}

export interface ApiEndpointDoc {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
  category: "Verification" | "Certificates" | "Manifests" | "Developer" | "System";
  auth: "x-api-key" | "Bearer JWT" | "Public";
  params: EndpointParam[];
  sampleRequest?: string;
  sampleResponse: string;
}

export type ErrorCategory =
  | "Authentication"
  | "Validation"
  | "Verification"
  | "Webhooks"
  | "Network";

export interface SdkErrorCodeDoc {
  code: string;
  httpStatus: number;
  category: ErrorCategory;
  message: string;
  description: string;
  fix: string;
}

export interface SdkSampleDoc {
  id: string;
  title: string;
  language: string;
  description: string;
  code: string;
}

export const API_ENDPOINTS: ApiEndpointDoc[] = [
  {
    id: "create-verification-job",
    method: "POST",
    path: "/api/v1/verification/jobs",
    summary: "Queue a new content provenance verification job and optionally register a callback webhook.",
    category: "Verification",
    auth: "x-api-key",
    params: [
      {
        name: "x-api-key",
        in: "header",
        type: "string",
        required: true,
        description: "Developer API key generated in the API Keys dashboard.",
      },
      {
        name: "ownerPublicKey",
        in: "body",
        type: "string",
        required: true,
        description: "Stellar G-address of the asset owner.",
      },
      {
        name: "contentHash",
        in: "body",
        type: "string",
        required: true,
        description: "64-character hexadecimal SHA-256 hash of the media asset.",
      },
      {
        name: "webhookUrl",
        in: "body",
        type: "string (URI)",
        required: false,
        description: "HTTPS URL notified when verification stages complete.",
      },
    ],
    sampleRequest: `{
  "ownerPublicKey": "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
  "contentHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  "webhookUrl": "https://api.example.com/webhooks/stellarproof"
}`,
    sampleResponse: `{
  "success": true,
  "data": {
    "id": "665f1f0d8f1d4d3a4f2d7c10",
    "status": "pending",
    "ownerPublicKey": "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    "contentHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "createdAt": "2026-04-21T16:00:00.000Z"
  }
}`,
  },
  {
    id: "get-verification-job",
    method: "GET",
    path: "/api/v1/verification/jobs/:id",
    summary: "Retrieve the live status, stage timeline, and Stellar transaction hash of a verification job.",
    category: "Verification",
    auth: "x-api-key",
    params: [
      {
        name: "id",
        in: "path",
        type: "string",
        required: true,
        description: "Verification job ID returned at creation.",
      },
      {
        name: "x-api-key",
        in: "header",
        type: "string",
        required: true,
        description: "Developer API key.",
      },
    ],
    sampleResponse: `{
  "success": true,
  "data": {
    "id": "665f1f0d8f1d4d3a4f2d7c10",
    "status": "completed",
    "stellarTransactionHash": "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    "timeline": [
      { "stage": "pending", "at": "2026-04-21T16:00:00.000Z" },
      { "stage": "tee_verifying", "at": "2026-04-21T16:00:04.000Z" },
      { "stage": "completed", "at": "2026-04-21T16:00:11.000Z" }
    ]
  }
}`,
  },
  {
    id: "verify-content-hash",
    method: "POST",
    path: "/api/v1/verify",
    summary: "Verify a content hash and optional Ed25519 signature against on-chain Stellar provenance records.",
    category: "Verification",
    auth: "x-api-key",
    params: [
      {
        name: "contentHash",
        in: "body",
        type: "string",
        required: true,
        description: "64-character SHA-256 hex digest.",
      },
      {
        name: "signature",
        in: "body",
        type: "string",
        required: false,
        description: "Hex-encoded Ed25519 signature over the content hash.",
      },
    ],
    sampleRequest: `{
  "contentHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
}`,
    sampleResponse: `{
  "success": true,
  "data": {
    "verified": true,
    "certificateId": "cert_01J0X8R4P5",
    "network": "testnet",
    "anchoredAt": "2026-04-21T16:00:11.000Z"
  }
}`,
  },
  {
    id: "get-certificate",
    method: "GET",
    path: "/api/v1/certificates/:id",
    summary: "Fetch a provenance certificate including issuer, asset hash, and revocation status.",
    category: "Certificates",
    auth: "Public",
    params: [
      {
        name: "id",
        in: "path",
        type: "string",
        required: true,
        description: "Unique certificate identifier.",
      },
    ],
    sampleResponse: `{
  "success": true,
  "data": {
    "id": "cert_01J0X8R4P5",
    "contentHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "ownerPublicKey": "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
    "revoked": false,
    "issuedAt": "2026-04-21T16:00:11.000Z"
  }
}`,
  },
  {
    id: "revoke-certificate",
    method: "POST",
    path: "/api/v1/certificates/:id/revoke",
    summary: "Revoke an active provenance certificate owned by the authenticated account.",
    category: "Certificates",
    auth: "Bearer JWT",
    params: [
      {
        name: "id",
        in: "path",
        type: "string",
        required: true,
        description: "Certificate ID to revoke.",
      },
      {
        name: "reason",
        in: "body",
        type: "string",
        required: false,
        description: "Optional human-readable reason for audit logs.",
      },
    ],
    sampleRequest: `{
  "reason": "Asset superseded by updated master file"
}`,
    sampleResponse: `{
  "success": true,
  "data": {
    "id": "cert_01J0X8R4P5",
    "revoked": true,
    "revokedAt": "2026-04-22T09:15:00.000Z"
  }
}`,
  },
  {
    id: "get-manifest",
    method: "GET",
    path: "/api/v1/manifests/:hash",
    summary: "Retrieve the C2PA-compatible provenance manifest linked to an asset hash.",
    category: "Manifests",
    auth: "Public",
    params: [
      {
        name: "hash",
        in: "path",
        type: "string",
        required: true,
        description: "64-character SHA-256 asset hash.",
      },
    ],
    sampleResponse: `{
  "success": true,
  "data": {
    "contentHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    "claimGenerator": "StellarProof/1.0",
    "assertions": [
      { "label": "stds.schema-org.CreativeWork", "data": { "author": "Studio A" } }
    ]
  }
}`,
  },
  {
    id: "create-api-key",
    method: "POST",
    path: "/api/v1/developer/keys",
    summary: "Generate a new developer API key. Plaintext key is returned once in the response.",
    category: "Developer",
    auth: "Bearer JWT",
    params: [
      {
        name: "name",
        in: "body",
        type: "string",
        required: true,
        description: "Descriptive label for the API key (max 64 characters).",
      },
    ],
    sampleRequest: `{
  "name": "Production backend"
}`,
    sampleResponse: `{
  "success": true,
  "key": "sp_live_9d4e2a7c1b...",
  "data": {
    "id": "a1b2c3d4",
    "name": "Production backend",
    "prefix": "sp_live_9d4e",
    "createdAt": "2026-04-21T16:00:00.000Z"
  }
}`,
  },
  {
    id: "list-webhook-deliveries",
    method: "GET",
    path: "/api/v1/developer/webhooks/deliveries",
    summary: "List recent webhook delivery attempts, HTTP status codes, and retry metadata.",
    category: "Developer",
    auth: "Bearer JWT",
    params: [
      {
        name: "limit",
        in: "query",
        type: "number",
        required: false,
        description: "Maximum number of delivery records to return (default 20).",
      },
      {
        name: "status",
        in: "query",
        type: "string",
        required: false,
        description: "Filter by delivery status (delivered, failed, pending).",
      },
    ],
    sampleResponse: `{
  "success": true,
  "data": [
    {
      "id": "del_98a7bc",
      "event": "verification.completed",
      "statusCode": 200,
      "deliveredAt": "2026-04-21T16:00:12.000Z"
    }
  ]
}`,
  },
  {
    id: "health-check",
    method: "GET",
    path: "/api/v1/health",
    summary: "Check API uptime and database connectivity status.",
    category: "System",
    auth: "Public",
    params: [],
    sampleResponse: `{
  "status": "ok",
  "service": "stellarproof-backend",
  "timestamp": "2026-04-21T16:00:00.000Z",
  "uptime": 123.45,
  "database": { "status": "connected" }
}`,
  },
];

export const SDK_ERROR_CODES: SdkErrorCodeDoc[] = [
  {
    code: "API_KEY_NOT_FOUND",
    httpStatus: 404,
    category: "Authentication",
    message: "API key not found",
    description: "The supplied API key ID or x-api-key header does not match an active key.",
    fix: "Verify the key in Dashboard -> API Keys or generate a new key if it was revoked.",
  },
  {
    code: "UNAUTHORIZED",
    httpStatus: 401,
    category: "Authentication",
    message: "Missing or invalid authentication credentials",
    description: "Neither a valid Bearer JWT nor an active x-api-key header was provided.",
    fix: "Pass your API key in the `x-api-key` header or sign in to refresh your JWT.",
  },
  {
    code: "INVALID_CONTENT_HASH_FORMAT",
    httpStatus: 400,
    category: "Validation",
    message: "Content hash must be a 64-character hexadecimal SHA-256 digest",
    description: "The provided contentHash failed hex/length validation before SPV or job creation.",
    fix: "Compute a lowercase 64-char SHA-256 hex digest of the raw file bytes before calling the SDK.",
  },
  {
    code: "INVALID_SIGNATURE_FORMAT",
    httpStatus: 400,
    category: "Validation",
    message: "Signature must be a valid hex-encoded Ed25519 signature",
    description: "The signature payload could not be decoded as a 64-byte Ed25519 signature.",
    fix: "Encode the 64-byte Ed25519 signature as a 128-character hex string.",
  },
  {
    code: "INVALID_PUBLIC_KEY",
    httpStatus: 400,
    category: "Validation",
    message: "Invalid Stellar public key",
    description: "The ownerPublicKey is not a valid StrKey Ed25519 G-address.",
    fix: "Ensure the address starts with `G` and passes `StrKey.isValidEd25519PublicKey`.",
  },
  {
    code: "INVALID_STATE_TRANSITION",
    httpStatus: 409,
    category: "Verification",
    message: "Verification job cannot transition to the requested status",
    description: "An out-of-order or terminal-state update was attempted on a verification job.",
    fix: "Fetch the current job via GET /api/v1/verification/jobs/:id before applying updates.",
  },
  {
    code: "INVALID_XDR_ARGUMENT",
    httpStatus: 400,
    category: "Verification",
    message: "Malformed Soroban XDR argument",
    description: "A contract invocation parameter could not be encoded as valid Soroban ScVal XDR.",
    fix: "Validate contract argument types against the StellarProof Soroban contract spec.",
  },
  {
    code: "WEBHOOK_LIMIT_REACHED",
    httpStatus: 409,
    category: "Webhooks",
    message: "Maximum active webhook endpoints reached",
    description: "The account has reached the maximum allowed number of registered webhooks.",
    fix: "Delete unused webhooks in Dashboard -> Webhooks before registering a new URL.",
  },
  {
    code: "INVALID_WEBHOOK_ID",
    httpStatus: 400,
    category: "Webhooks",
    message: "Invalid webhook identifier",
    description: "The webhook ID path parameter is malformed.",
    fix: "Use the exact webhook ID returned from GET /api/v1/developer/webhooks.",
  },
  {
    code: "INVALID_DELIVERY_ID",
    httpStatus: 400,
    category: "Webhooks",
    message: "Invalid delivery identifier",
    description: "The webhook delivery log ID is malformed or does not exist.",
    fix: "Query GET /api/v1/developer/webhooks/deliveries to obtain valid delivery IDs.",
  },
  {
    code: "INVALID_FROM_DATE",
    httpStatus: 400,
    category: "Validation",
    message: "Invalid 'from' date format",
    description: "Analytics or delivery query `from` parameter is not a valid ISO-8601 timestamp.",
    fix: "Format dates as ISO-8601 strings, e.g. `2026-04-21T00:00:00.000Z`.",
  },
  {
    code: "INVALID_GRANULARITY",
    httpStatus: 400,
    category: "Validation",
    message: "Granularity must be 'hour' or 'day'",
    description: "Usage analytics endpoint received an unsupported aggregation bucket.",
    fix: "Pass `granularity=hour` or `granularity=day` in query parameters.",
  },
  {
    code: "RPC_UNAVAILABLE",
    httpStatus: 503,
    category: "Network",
    message: "Soroban RPC endpoint is temporarily unavailable",
    description: "The primary Soroban RPC node timed out or tripped its circuit breaker.",
    fix: "Retry with exponential backoff; the SDK automatically fails over across configured RPCs.",
  },
  {
    code: "RPC_ALL_ENDPOINTS_FAILED",
    httpStatus: 502,
    category: "Network",
    message: "All configured Soroban RPC endpoints failed",
    description: "Every fallback Soroban RPC node returned a network or 5xx error.",
    fix: "Check Stellar network status or verify custom RPC URLs in your environment config.",
  },
];

export const SDK_SAMPLES: SdkSampleDoc[] = [
  {
    id: "verify-asset-ts",
    title: "Submit & Poll Asset Verification (TypeScript)",
    language: "typescript",
    description:
      "Hash a media buffer, create a verification job with your API key, and poll until the Soroban proof is anchored.",
    code: `import crypto from "node:crypto";

const API_BASE = process.env.STELLARPROOF_API_URL ?? "http://localhost:4000";
const API_KEY = process.env.STELLARPROOF_API_KEY!;

export async function verifyAssetBuffer(
  fileBytes: Uint8Array,
  ownerPublicKey: string,
) {
  const contentHash = crypto
    .createHash("sha256")
    .update(fileBytes)
    .digest("hex");

  const createRes = await fetch(\`\${API_BASE}/api/v1/verification/jobs\`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": API_KEY,
    },
    body: JSON.stringify({
      ownerPublicKey,
      contentHash,
    }),
  });

  if (!createRes.ok) {
    const err = await createRes.json().catch(() => ({}));
    throw new Error(err.message ?? \`Verification failed (\${createRes.status})\`);
  }

  const { data: job } = await createRes.json();

  for (let attempt = 0; attempt < 15; attempt++) {
    const statusRes = await fetch(
      \`\${API_BASE}/api/v1/verification/jobs/\${encodeURIComponent(job.id)}\`,
      { headers: { "x-api-key": API_KEY } },
    );
    const { data: current } = await statusRes.json();
    if (current.status === "completed" || current.status === "failed") {
      return current;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  throw new Error("Verification polling timed out");
}`,
  },
  {
    id: "curl-quickstart",
    title: "Verify Content Hash via cURL",
    language: "bash",
    description: "Quickly test your API key against the verification endpoint from any terminal.",
    code: `curl -X POST "http://localhost:4000/api/v1/verify" \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: $STELLARPROOF_API_KEY" \\
  -d '{
    "contentHash": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  }'`,
  },
];
