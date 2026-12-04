# WebIntentOS · MongoDB Database Schema

All models use **Mongoose** with `strictQuery: true`, `sanitizeFilter: true`, explicit schema validation, timestamps (`createdAt`, `updatedAt`), and indexed queries.

## 1. `User`
- `name`, `email` (unique index), `passwordHash` (`select: false`), `role` (`VIEWER` | `ANALYST` | `ADMIN`), `department`, `isActive`, `tokenVersion`, `revokedTokens` (`[{ jti, expiresAt }]`, `select: false`), `lastLoginAt`.

## 2. `Product`
- `productId` (unique index, format `P101`), `name`, `category` (indexed), `brand` (indexed), `price`, `ram`, `ramGb`, `processor`, `benchmarkScore`, `storage`, `storageGb`, `rating`, `stockCount`, `unitsSold`, `description`, `createdBy` (`ObjectId -> User`).
- Compound & text indexes: `{ category: 1, price: 1 }`, text index on `{ name, brand, category, processor }`.

## 3. `Transaction`
- `transactionId` (unique index, format `TXN102`), `orderId`, `productId`, `productRef` (`ObjectId -> Product`), `productName`, `category`, `quantity`, `unitPrice`, `amount`, `currency`, `customerAlias` (fictional B2B alias, no PII), `paymentMethod`, `gateway`, `status` (`COMPLETED` | `FAILED` | `PENDING` | `REFUNDED`), `failureCode`, `failureReason`, `gatewayLatencyMs`, `riskScore`, `transactionDate` (indexed), `ownerId` (`ObjectId -> User`).

## 4. `Comparison`
- `comparisonId` (unique), `title`, `productIds` (`[String]`, min 2), `criteria`, `products` (snapshot array with `specScore` and `valueIndex`), `highlights` (`cheapestProductId`, `bestSpecsProductId`, `bestValueProductId`, `highestRatedProductId`), `summary`, `workflowId`, `userId` (`ObjectId -> User`), `idempotencyKey` (partial unique index `{ userId, idempotencyKey }`).

## 5. `Investigation`
- `investigationId` (unique), `transactionId`, `transactionRef` (`ObjectId -> Transaction`), `statusSnapshot`, `amountSnapshot`, `failureCode`, `failureReason`, `rootCauseCategory`, `recommendedAction`, `aiSummary`, `severity`, `resolutionStatus`, `workflowId`, `userId`, `idempotencyKey` (partial unique index).

## 6. `Report`
- `reportId` (unique), `title`, `reportType`, `periodLabel`, `startDate`, `endDate`, `metrics` (`totalRevenue`, `totalOrders`, `completedOrders`, `failedOrders`, `averageOrderValue`, `topProductId`, `topProductName`, `topProductRevenue`), `categoryBreakdown`, `productBreakdown`, `dailyRevenue`, `exportCount`, `lastExportedAt`, `workflowId`, `userId`, `idempotencyKey`.

## 7. `Workflow`
- `workflowId` (unique), `userId`, `userRole`, `originalCommand`, `interpreterSource` (`gemini_ai` | `local_semantic_parser`), `intent`, `confidence`, `entities`, `constraints`, `missingInformation`, `clarificationQuestions`, `explanation`, `toolsSelected`, `status`, `permissionStatus`, `permissionReason`, `approval` (`required`, `status`, `actionHash`, `proposedAction`, `proposedParams`, `approvedBy`, `approvedAt`), `verificationStatus`, `resultType`, `resultPayload`, `error`, `idempotencyKey`, `retryCount`.

## 8. `WorkflowStep`
- `workflowId` (`ObjectId -> Workflow`), `workflowPublicId`, `stepId`, `order`, `actionName`, `toolName`, `parameters`, `status`, `startTime`, `completionTime`, `result`, `error`, `verificationStatus`.

## 9. `ActionLog`
- `logId` (unique), `userId`, `userEmail`, `userRole`, `workflowId`, `workflowPublicId`, `toolName`, `action`, `parameters`, `outcome`, `permissionChecked`, `verificationStatus`, `durationMs`, `ipAddress`, `details`.

## 10. `SecurityEvent`
- `eventId` (unique), `eventType`, `severity`, `blocked`, `userId`, `userEmail`, `userRole`, `workflowPublicId`, `toolName`, `commandSnippet`, `reason`, `ipAddress`, `metadata`.
