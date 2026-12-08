import React from 'react';
import { Timestamp } from 'firebase/firestore';
import { formatTimestampRO } from '../utils/dates';

interface AuditBreadcrumbsProps {
  createdByName?: string | null;
  createdByEmail?: string | null;
  createdAt?: Timestamp | null;
  updatedByName?: string | null;
  updatedByEmail?: string | null;
  updatedAt?: Timestamp | null;
  cancelledByName?: string | null;
  cancelledByEmail?: string | null;
  cancelledAt?: Timestamp | null;
}

export const AuditBreadcrumbs: React.FC<AuditBreadcrumbsProps> = ({
  createdByName,
  createdByEmail,
  createdAt,
  updatedByName,
  updatedByEmail,
  updatedAt,
  cancelledByName,
  cancelledByEmail,
  cancelledAt,
}) => {
  const creator = createdByName || createdByEmail || 'Necunoscut';
  const editor = updatedByName || updatedByEmail;
  const canceller = cancelledByName || cancelledByEmail;

  const createdLabel = formatTimestampRO(createdAt);
  const updatedLabel = formatTimestampRO(updatedAt);
  const cancelledLabel = formatTimestampRO(cancelledAt);

  const wasEdited =
    Boolean(editor) &&
    (editor !== creator ||
      (updatedLabel !== '—' &&
        createdLabel !== '—' &&
        updatedLabel !== createdLabel));

  const wasCancelled = Boolean(canceller || cancelledAt);

  return (
    <div className="audit-breadcrumbs no-print">
      <span>
        <strong>Creat:</strong> {creator}
        {createdLabel !== '—' ? ` (${createdLabel})` : ''}
      </span>
      {wasEdited && (
        <span>
          {' '}
          › <strong>Editat:</strong> {editor}
          {updatedLabel !== '—' ? ` (${updatedLabel})` : ''}
        </span>
      )}
      {wasCancelled && (
        <span className="audit-breadcrumb-danger">
          {' '}
          › <strong>Anulat/Șters:</strong> {canceller || 'Personal'}
          {cancelledLabel !== '—' ? ` (${cancelledLabel})` : ''}
        </span>
      )}
    </div>
  );
};
