import {
  djangoAddModelTemplate,
  djangoAddModelTemplateV2,
} from './django-add-model.template.js';
import {
  djangoListDetailTemplateV2,
} from './django-list-detail.template.js';
import {
  djangoTaskFilteringTemplate,
  djangoTaskFilteringTemplateV2,
} from './django-task-filtering.template.js';
import {
  djangoCustomActionTemplate,
  djangoCustomActionTemplateV2,
} from './django-custom-action.template.js';
import {
  djangoSerializerValidationTemplateV2,
} from './django-serializer-validation.template.js';
import {
  djangoObjectPermissionsTemplateV2,
} from './django-object-permissions.template.js';
import {
  djangoFixNPlusOneTemplateV2,
} from './django-fix-n-plus-one.template.js';
import {
  djangoAtomicTransferTemplateV2,
} from './django-atomic-transfer.template.js';
import type { TicketTemplateV2 } from '../index.js';

export {
  djangoAddModelTemplate,
  djangoTaskFilteringTemplate,
  djangoCustomActionTemplate,
  djangoAddModelTemplateV2,
  djangoListDetailTemplateV2,
  djangoTaskFilteringTemplateV2,
  djangoCustomActionTemplateV2,
  djangoSerializerValidationTemplateV2,
  djangoObjectPermissionsTemplateV2,
  djangoFixNPlusOneTemplateV2,
  djangoAtomicTransferTemplateV2,
};

export const SHIPPED_DJANGO_TEMPLATES_V2: readonly TicketTemplateV2[] = [
  djangoAddModelTemplateV2,
  djangoListDetailTemplateV2,
  djangoTaskFilteringTemplateV2,
  djangoCustomActionTemplateV2,
  djangoSerializerValidationTemplateV2,
  djangoObjectPermissionsTemplateV2,
  djangoFixNPlusOneTemplateV2,
  djangoAtomicTransferTemplateV2,
];
