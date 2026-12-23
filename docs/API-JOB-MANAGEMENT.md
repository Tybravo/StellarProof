# API Job Management Guide

This guide explains how developers can inspect and manage verification jobs through the StellarProof Developer API.

It covers the available job views, supported actions, filtering options, pagination, sorting, response structure, and job status information.

## 1. Overview

StellarProof provides developer endpoints for retrieving verification jobs associated with an authenticated developer.

The job-management functionality is implemented in the backend and is accessible through the Developer API.

The primary capabilities include:

- Listing verification jobs.
- Retrieving individual job details.
- Filtering jobs by verification status.
- Filtering jobs by creation date.
- Sorting job records.
- Navigating paginated results.
- Reviewing job usage statistics.
- Inspecting verification results and failure information.

The current frontend repository contains the developer dashboard infrastructure and API documentation viewer. The job-management endpoints should be treated as API capabilities rather than an assumption that a dedicated visual jobs page is already available.

## 2. API Configuration

The frontend uses `NEXT_PUBLIC_API_URL` as its backend API base URL.

For local development:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000
```

The developer job endpoints use the following base path:

```text
/api/v1/developer
```

Complete endpoint URLs are constructed by combining the configured backend URL with the relevant API path.

## 3. Authentication

Developer job endpoints require authentication.

Include the authenticated user's bearer token in the request headers:

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
Accept: application/json
```

Do not expose authentication tokens in public repositories, logs, screenshots, or shared documentation.

All job queries are scoped to the authenticated developer's Stellar public key.

A developer cannot retrieve another developer's jobs by supplying a different public key in the query parameters.

## 4. Available Job Views

The Developer API exposes three primary job-management views.

### 4.1 Job List View

**Endpoint:**

```http
GET /api/v1/developer/jobs
```

Returns a paginated collection of verification jobs belonging to the authenticated developer.

Each job summary can contain:

| Field | Description |
|---|---|
| `_id` | MongoDB verification job identifier |
| `ownerPublicKey` | Stellar public key associated with the job |
| `contentHash` | SHA-256 hash of the submitted content |
| `status` | Current verification status |
| `createdAt` | Job creation timestamp |
| `updatedAt` | Last modification timestamp |
| `certificateId` | Associated certificate identifier, when available |
| `errorMessage` | Failure information, when available |

The list endpoint intentionally excludes larger verification fields to keep responses lightweight.

### 4.2 Job Details View

**Endpoint:**

```http
GET /api/v1/developer/jobs/{id}
```

Retrieves an individual verification job.

Replace `{id}` with the MongoDB ObjectId of the requested job.

The detailed response can include:

- Job identifier.
- Owner public key.
- Content hash.
- Current verification status.
- Verification timeline.
- TEE attestation information.
- Stellar transaction information.
- Certificate information.
- Failure information.
- Creation and modification timestamps.

The endpoint validates the job ID and checks ownership before returning the record.

### 4.3 Usage Summary View

**Endpoint:**

```http
GET /api/v1/developer/usage/summary
```

Returns aggregated verification activity for the authenticated developer.

The response includes:

- Total verification jobs.
- Jobs grouped by normalized status.
- Overall success rate.
- Usage breakdown by application.
- Reporting period.

The success rate is calculated using completed and failed jobs:

```text
Success Rate =
(Succeeded Jobs / (Succeeded Jobs + Failed Jobs)) × 100
```

When there are no terminal jobs, the success rate is zero.

## 5. Available Actions

The job-management API currently provides read operations.

| Action | HTTP method | Endpoint |
|---|---|---|
| List jobs | GET | `/api/v1/developer/jobs` |
| View job details | GET | `/api/v1/developer/jobs/{id}` |
| View usage summary | GET | `/api/v1/developer/usage/summary` |

These endpoints allow developers to inspect job information without directly modifying verification records.

Job status transitions are controlled by the backend verification workflow. The developer job-management endpoints do not provide a manual job-status update operation.

## 6. Filtering Jobs

The job-list endpoint accepts the following query parameters.

| Parameter | Type | Description |
|---|---|---|
| `status` | string | Filter by verification status |
| `createdFrom` | string | Include jobs created from this date |
| `createdTo` | string | Include jobs created up to this date |
| `appId` | string | Application identifier parameter |
| `jobType` | string | Job type parameter |
| `page` | number | Requested page |
| `limit` | number | Number of results per page |
| `sortBy` | string | Field used for sorting |
| `sortOrder` | string | Ascending or descending order |

### Supported status filters

```text
pending
processing
tee_verifying
minting
completed
failed
```

### Date filtering

Dates should be supplied in a format accepted by JavaScript's date parser. ISO 8601 timestamps are recommended.

Example:

```http
GET /api/v1/developer/jobs?createdFrom=2026-01-01T00:00:00.000Z&createdTo=2026-12-31T23:59:59.000Z
```

### Status filtering

Example:

```http
GET /api/v1/developer/jobs?status=processing
```

### Sorting

Supported sorting fields:

- `createdAt`
- `status`
- `updatedAt`

Example:

```http
GET /api/v1/developer/jobs?sortBy=createdAt&sortOrder=desc
```

**Implementation note:** Although `appId` and `jobType` are accepted by the current route validation schema, the current job-list service does not apply these two parameters to its database query. Do not assume they provide effective filtering until that backend functionality is implemented.

## 7. Pagination

The job-list endpoint supports pagination.

| Parameter | Default | Allowed values |
|---|---:|---|
| `page` | 1 | Integer greater than or equal to 1 |
| `limit` | 20 | Integer between 1 and 200 |

Example:

```http
GET /api/v1/developer/jobs?page=1&limit=20
```

To retrieve the next page:

```http
GET /api/v1/developer/jobs?page=2&limit=20
```

### Pagination response

A successful response contains:

```json
{
  "success": true,
  "data": [],
  "total": 45,
  "page": 1,
  "limit": 20,
  "totalPages": 3
}
```

Use the pagination metadata to determine whether additional results are available.

## 8. Job Usage Summary

The usage summary endpoint accepts two optional parameters:

| Parameter | Description |
|---|---|
| `from` | Start of the reporting period |
| `to` | End of the reporting period |

Example:

```http
GET /api/v1/developer/usage/summary?from=2026-12-01T00:00:00.000Z&to=2026-12-23T23:59:59.000Z
```

The maximum supported reporting period is 365 days.

The response contains:

```json
{
  "success": true,
  "data": {
    "period": {
      "from": "2026-12-01T00:00:00.000Z",
      "to": "2026-12-23T23:59:59.000Z"
    },
    "totalJobs": 100,
    "statusCounts": {
      "queued": 5,
      "running": 15,
      "succeeded": 70,
      "failed": 10
    },
    "successRate": 87.5,
    "apps": []
  }
}
```

The example values are illustrative.

## 9. Error Handling

Common HTTP responses include:

| Status | Meaning |
|---|---|
| `200` | Request completed successfully |
| `400` | Invalid query parameters or job identifier |
| `401` | Authentication required |
| `404` | Job not found or not owned by the developer |
| `500` | Unexpected server error |

Always inspect the response body when a request fails.

Example:

```json
{
  "success": false,
  "error": "Invalid query parameters"
}
```

## 10. Recommended Integration Practices

When integrating job management into a frontend application:

1. Retrieve the authentication token from the application's existing authentication context.
2. Request jobs from the Developer API.
3. Display loading, empty, and error states.
4. Use server-side pagination instead of downloading every job.
5. Apply supported filters through query parameters.
6. Refresh job details when updated information is required.
7. Use the actual backend status values when displaying status indicators.
8. Avoid exposing private authentication credentials.
9. Handle unavailable jobs and expired sessions gracefully.

## 11. Related Documentation

- [Job Status Model and Transitions](./JOB-STATUS-MODEL.md)
- [Interactive API Documentation](./INTERACTIVE-API-DOCS.md)
- [SDK Integration Guide](./SDK-INTEGRATION.md)
- [Environment Variables](./ENVIRONMENT_VARIABLES.md)
- [Getting Started](./GETTING_STARTED.md)

## 12. Source References

The implementation described in this guide is maintained in:

- `backend/src/services/developerJob.service.ts`
- `backend/src/controllers/developer.controller.ts`
- `backend/src/routes/developer.routes.ts`
- `backend/src/models/verificationJob.model.ts`
- `backend/src/types/developer.types.ts`
- `backend/src/types/verification.types.ts`
