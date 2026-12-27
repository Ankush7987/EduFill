import React, { useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { auth } from '../firebase';
import {
  extractStoredDocRef,
  isPrivateVaultRef,
  resolveDocumentAccessUrl,
} from '../utils/vaultDocuments';

export default function PrivateDocumentThumb({
  docKey,
  rawValue,
  bookingId = '',
  bookingCollection = '',
  targetUid = '',
  authInstance = auth,
  alt = 'Document',
  className = '',
}) {
  const rawRef = extractStoredDocRef(rawValue);
  const needsSignedResolve = isPrivateVaultRef(rawValue);
  const [resolvedSrc, setResolvedSrc] = useState(() => (needsSignedResolve ? '' : rawRef));
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setFailed(false);

    if (!rawRef) {
      setResolvedSrc('');
      return () => {
        active = false;
      };
    }

    if (!needsSignedResolve) {
      setResolvedSrc(rawRef);
      return () => {
        active = false;
      };
    }

    resolveDocumentAccessUrl({
      docKey,
      rawValue,
      bookingId,
      bookingCollection,
      targetUid,
      authInstance,
    })
      .then((url) => {
        if (active) setResolvedSrc(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [rawRef, needsSignedResolve, docKey, bookingId, bookingCollection, targetUid]);

  if (failed || (!resolvedSrc && !needsSignedResolve)) {
    return (
      <div className={`flex items-center justify-center bg-slate-100 text-slate-400 ${className}`}>
        <FileText size={16} />
      </div>
    );
  }

  if (!resolvedSrc) {
    return <div className={`animate-pulse bg-slate-200 ${className}`} />;
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
