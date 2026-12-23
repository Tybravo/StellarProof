# Webhook Delivery Logs

This document explains how developers use the StellarProof webhook delivery logs interface to monitor webhook activity, inspect delivery statuses, understand retry behavior, and interpret timestamps.

## 1. Overview

The webhook delivery logs dashboard provides visibility into webhook delivery activity.

Developers can use it to understand whether notifications were successfully delivered to their registered endpoints.

Frontend route:

```text
/dashboard/developer/webhooks/deliveries
```

Frontend implementation:

```text
frontend/app/dashboard/developer/webhooks/deliveries/page.tsx
frontend/components/developer/WebhookLogsTable.tsx
frontend/services/webhookLogsService.ts
```

Backend implementation:

```text
backend/src/routes/developer.routes.ts
backend/src/controllers/developer.controller.ts
backend/src/services/webhookDelivery.service.ts
backend/src/models/WebhookDelivery.model.ts
```

## 2. Accessing Delivery Logs

Navigate to:

```text
/dashboard/developer/webhooks/deliveries
```

The interface displays webhook delivery history for registered endpoints.

Before displaying delivery records, the frontend retrieves the developer's registered endpoints.

If no endpoint is available, the dashboard displays an appropriate empty state.

Authentication is required to access delivery information.

## 3. Selecting a Webhook Endpoint

The delivery logs interface provides an endpoint selector.

Developers can select an endpoint to view its associated delivery records.

The selected endpoint determines the webhook registration identifier used in subsequent requests.

When the endpoint changes, the frontend resets pagination to the first page.

## 4. Delivery Log Information

The delivery logs table displays the following information:

| Column | Description |
|---|---|
| Status | Current delivery state. |
| HTTP code | HTTP response code returned by the endpoint, when available. |
| Event | Webhook event type. |
| Attempts | Number of delivery attempts recorded. |
| Latency | Time taken by the endpoint to respond, in milliseconds. |
| Created | Timestamp when the delivery record was created. |
| Delivered | Timestamp when the delivery was successfully delivered. |
| Next attempt | Scheduled retry timestamp when applicable. |

The frontend displays a dash when optional information is unavailable.

For example, an HTTP code is unavailable when the receiver has not returned an HTTP response.

## 5. Understanding Delivery Statuses

The delivery logs interface supports the following queue delivery statuses.

### 5.1 Pending

```text
pending
```

The delivery has been queued and is waiting for processing or its scheduled retry time.

A pending delivery may have a next-attempt timestamp.

### 5.2 Processing

```text
processing
```

The delivery worker is currently attempting to send the webhook request.

The delivery is temporarily being processed.

### 5.3 Delivered

```text
delivered
```

The endpoint returned a successful HTTP response.

Successful responses use HTTP 2xx status codes.

The delivery record includes the response code and delivery timestamp when available.

### 5.4 Failed

```text
failed
```

The delivery attempt was unsuccessful.

Possible reasons include:

- The destination returned a non-2xx response.
- The destination was unreachable.
- The request timed out.
- Another network or delivery error occurred.

A failed delivery may be scheduled for another attempt.

### 5.5 Dead Letter

```text
dead_letter
```

The delivery has exhausted its configured automatic attempt limit or can no longer proceed.

The frontend displays this status as:

```text
Gave up
```

It indicates that automatic delivery processing has stopped for that delivery.

## 6. Status Display Reference

| Backend status | Dashboard label | Meaning |
|---|---|---|
| `pending` | Pending | Waiting for processing or retry. |
| `processing` | Processing | Delivery currently in progress. |
| `delivered` | Delivered | Successfully accepted by the endpoint. |
| `failed` | Failed | An attempt was unsuccessful. |
| `dead_letter` | Gave up | Automatic delivery attempts have ended. |

The status labels are defined in:

```text
frontend/components/developer/WebhookLogsTable.tsx
```

## 7. Understanding Retry Behavior

StellarProof supports automatic webhook retries in its queued delivery pipeline.

The backend configuration currently defines:

| Setting | Value |
|---|---|
| Maximum attempts | 5 |
| Initial retry delay | 5 seconds |
| Retry multiplier | 3 |
| Maximum retry delay | 15 minutes |
| Request timeout | 10 seconds |

The retry delay follows an exponential backoff calculation.

```text
retryDelay = min(5000 * 3^(attempts - 1), 900000)
```

The configured delays increase as attempts fail, subject to the maximum delay.

The delivery worker processes due deliveries and updates their status.

### Retry Lifecycle

```text
Pending
   |
   v
Processing
   |
   v
Delivery Attempt
   |
   +------------------+
   |                  |
   v                  v
Delivered           Failed
                      |
                      v
                Retry Scheduled
                      |
                      v
                   Pending
                      |
                      v
                  Processing
                      |
                      v
             Maximum Attempts Reached
                      |
                      v
                 Dead Letter
```

A successful 2xx response ends the delivery lifecycle.

A non-2xx response or delivery error can result in a retry.

Rate-limited deliveries are deferred until the next available delivery window without consuming a retry attempt.

**Important:** The delivery attempts shown in the logs represent attempts recorded by the backend. A newly queued delivery may initially display zero attempts.

## 8. Reading HTTP Response Codes

The HTTP code column helps developers understand how their receiving endpoint responded.

Common examples:

| HTTP response | Interpretation |
|---|---|
| `200` | Request successfully processed. |
| `201` | Request successfully accepted and a resource created. |
| `202` | Request accepted for asynchronous processing. |
| `204` | Request successfully processed without a response body. |
| `400` | Receiver rejected the request as invalid. |
| `401` | Receiver rejected authentication. |
| `403` | Receiver denied access. |
| `404` | Receiver endpoint was not found. |
| `429` | Receiver rate-limited the request. |
| `500` | Receiver encountered an internal error. |
| `502` | Receiver gateway returned an upstream error. |
| `503` | Receiver is temporarily unavailable. |
| `504` | Gateway timed out waiting for an upstream response. |

The sender treats successful 2xx responses as delivered.

Other HTTP responses are treated as unsuccessful delivery attempts.

If no HTTP response was received, the dashboard displays:

```text
No response
```

## 9. Understanding Timestamps

The delivery logs interface displays timestamps using the browser's local date and time formatting.

The underlying backend records timestamps as dates.

Important timestamp fields include:

| Field | Description |
|---|---|
| `createdAt` | When the delivery record was created. |
| `deliveredAt` | When successful delivery occurred. |
| `nextAttemptAt` | When another attempt is scheduled. |

### Created

The Created column identifies when the delivery entered the system.

### Delivered

The Delivered column identifies when the endpoint successfully accepted the webhook.

If the delivery has not succeeded, this value may be unavailable.

### Next Attempt

The Next Attempt column indicates the scheduled retry time for pending or failed deliveries.

The frontend only displays this value when the delivery status is pending or failed.

### Timestamp Formatting

The frontend uses JavaScript date formatting:

```ts
new Date(value).toLocaleString()
```

Invalid or unavailable timestamps are displayed as a dash.

The browser's local timezone determines how timestamps appear in the dashboard.

## 10. Refreshing Delivery Logs

The delivery logs page provides a Refresh action.

Selecting Refresh triggers a new request for the selected endpoint's delivery history.

The refresh button is disabled while the current delivery request is loading.

The interface also provides retry actions when endpoint or delivery retrieval fails.

## 11. Pagination

Delivery logs are retrieved using pagination.

The frontend uses:

```ts
export const PAGE_SIZE = 20;
```

The backend accepts the following query parameters:

| Parameter | Description | Default |
|---|---|---|
| `limit` | Maximum records to return. | 20 |
| `skip` | Number of records to skip. | 0 |

The backend permits a maximum limit of 100 records per request.

Example request:

```http
GET /api/v1/developer/webhooks/WEBHOOK_ID/deliveries?limit=20&skip=0
```

The frontend displays Previous and Next controls when additional pages are available.

The table displays the newest delivery records first.

## 12. Delivery Logs API Response

The backend returns a standard response containing the delivery records and pagination metadata.

Example:

```json
{
  "success": true,
  "data": [
    {
      "id": "DELIVERY_ID",
      "eventType": "verification.completed",
      "status": "delivered",
      "attempts": 1,
      "responseCode": 200,
      "latencyMs": 125,
      "payloadPreview": "{\"id\":\"EVENT_UUID\"}",
      "createdAt": "2026-12-23T10:00:00.000Z",
      "deliveredAt": "2026-12-23T10:00:01.000Z"
    }
  ],
  "total": 1,
  "limit": 20,
  "skip": 0
}
```

The example values are illustrative.

The frontend service maps the response into its delivery log interface.

Although the backend response includes `payloadPreview`, the current delivery logs table does not display that property.

## 13. Troubleshooting Delivery Problems

### Delivery remains pending

Check whether:

- The delivery is waiting for its scheduled processing time.
- The delivery worker is running.
- The configured delivery rate limit has been reached.

### Delivery shows failed

Check whether:

- The endpoint is reachable.
- The endpoint returns a successful 2xx response.
- The receiving application is processing JSON requests.
- The receiver's logs contain relevant errors.

### Delivery shows dead letter

Automatic attempts have ended.

Investigate the endpoint configuration and receiving application before taking further action.

### No response is displayed

The endpoint may not have returned an HTTP response.

Investigate network connectivity, DNS resolution, endpoint availability, and request timeouts.

### Delivery logs cannot be retrieved

Check:

- Your authentication session.
- The selected webhook endpoint.
- The backend API availability.
- The configured frontend API URL.

## 14. Related Implementation Files

| File | Responsibility |
|---|---|
| `frontend/app/dashboard/developer/webhooks/deliveries/page.tsx` | Delivery logs route |
| `frontend/components/developer/WebhookLogsTable.tsx` | Delivery logs table and UI behavior |
| `frontend/services/webhookLogsService.ts` | Delivery history API integration |
| `backend/src/routes/developer.routes.ts` | Delivery history route and pagination validation |
| `backend/src/controllers/developer.controller.ts` | Delivery history response |
| `backend/src/services/webhookDelivery.service.ts` | Delivery history retrieval |
| `backend/src/services/webhook.service.ts` | Queue processing and retry behavior |
| `backend/src/models/WebhookDelivery.model.ts` | Delivery persistence and status definitions |

## 15. Related Documentation

- [Webhook Configuration](./WEBHOOK_CONFIGURATION.md)
- [Webhook Event Payloads](./WEBHOOK_EVENT_PAYLOADS.md)
- [API Key Lifecycle](./API_KEYS.md)
