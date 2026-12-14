# Firestore target schema

```text
users/{uid}
tenants/{tenantId}
  members/{uid}
  agents/{agentId}
  contacts/{contactId}
  calls/{callId}
  phoneNumbers/{phoneId}
  knowledgeBases/{kbId}
  integrations/{integrationId}
  usage/{usageId}
  subscriptions/{subscriptionId}
  auditLogs/{logId}
webhookEvents/{eventId}
platform/plans/{planId}
```

All tenant documents carry `tenantId` or are nested under a tenant. Use Firestore timestamps, server-generated IDs, normalized E.164 phone numbers, encrypted secret references, and composite indexes for tenantId + createdAt/status. Do not store raw provider API keys in Firestore documents accessible to clients. Production authorization must verify membership and role in the API and deny direct client writes to protected collections.
