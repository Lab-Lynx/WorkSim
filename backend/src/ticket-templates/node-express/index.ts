import {
  nodeAddRouteTemplate,
  nodeAddRouteTemplateV2,
} from './node-add-route.template.js';
import {
  nodeAddValidationTemplate,
  nodeAddValidationTemplateV2,
} from './node-add-validation.template.js';
import {
  nodeServiceFeatureTemplate,
  nodeServiceFeatureTemplateV2,
} from './node-service-feature.template.js';
import {
  nodePaginationTemplateV2,
} from './node-pagination.template.js';
import {
  nodeLoginHashingTemplateV2,
} from './node-login-hashing.template.js';
import {
  nodeErrorMiddlewareTemplateV2,
} from './node-error-middleware.template.js';
import {
  nodeRoleAuthorizationTemplateV2,
} from './node-role-authorization.template.js';
import {
  nodeWalletTransactionTemplateV2,
} from './node-wallet-transaction.template.js';
import {
  nodeIdempotentWebhookTemplateV2,
} from './node-idempotent-webhook.template.js';
import {
  nodeOptimisticConcurrencyTemplateV2,
} from './node-optimistic-concurrency.template.js';
import {
  nodeRefreshTokenRotationTemplateV2,
} from './node-refresh-token-rotation.template.js';
import {
  nodeTransactionalOutboxTemplateV2,
} from './node-transactional-outbox.template.js';
import type { TicketTemplateV2 } from '../index.js';

export {
  nodeAddRouteTemplate,
  nodeAddValidationTemplate,
  nodeServiceFeatureTemplate,
  nodeAddRouteTemplateV2,
  nodeAddValidationTemplateV2,
  nodeServiceFeatureTemplateV2,
  nodePaginationTemplateV2,
  nodeLoginHashingTemplateV2,
  nodeErrorMiddlewareTemplateV2,
  nodeRoleAuthorizationTemplateV2,
  nodeWalletTransactionTemplateV2,
  nodeIdempotentWebhookTemplateV2,
  nodeOptimisticConcurrencyTemplateV2,
  nodeRefreshTokenRotationTemplateV2,
  nodeTransactionalOutboxTemplateV2,
};

export const SHIPPED_NODE_TEMPLATES_V2: readonly TicketTemplateV2[] = [
  nodeAddRouteTemplateV2,
  nodeAddValidationTemplateV2,
  nodeServiceFeatureTemplateV2,
  nodePaginationTemplateV2,
  nodeLoginHashingTemplateV2,
  nodeErrorMiddlewareTemplateV2,
  nodeRoleAuthorizationTemplateV2,
  nodeWalletTransactionTemplateV2,
  nodeIdempotentWebhookTemplateV2,
  nodeOptimisticConcurrencyTemplateV2,
  nodeRefreshTokenRotationTemplateV2,
  nodeTransactionalOutboxTemplateV2,
];
