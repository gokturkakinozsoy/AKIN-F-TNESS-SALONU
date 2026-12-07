import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import type {
  AdminAuditActionType,
  AdminAuditTargetType,
} from '../types/fitness';

export interface RecordAdminAuditParams {
  actorId: string;
  actorName: string;
  actionType: AdminAuditActionType;
  targetType: AdminAuditTargetType;
  targetId: string;
  targetTitle: string;
  summary: string;
  itemCount?: number;
}

export function buildAdminAuditPayload(params: RecordAdminAuditParams): {
  actorId: string;
  actorName: string;
  actionType: AdminAuditActionType;
  targetType: AdminAuditTargetType;
  targetId: string;
  targetTitle: string;
  summary: string;
  itemCount?: number;
} {
  const safeActorName = (params.actorName || 'Yönetici').trim().slice(0, 100) || 'Yönetici';
  const safeTargetId = (params.targetId || 'batch').trim().slice(0, 200) || 'batch';
  const safeTargetTitle =
    (params.targetTitle || 'Yönetici İşlemi').trim().slice(0, 160) || 'Yönetici İşlemi';
  const rawSummary = (params.summary || 'İşlem tamamlandı.').trim();
  const safeSummary =
    rawSummary.length >= 2
      ? rawSummary.slice(0, 400)
      : `${rawSummary || 'Ok'} işlendi`.slice(0, 400);

  const payload: {
    actorId: string;
    actorName: string;
    actionType: AdminAuditActionType;
    targetType: AdminAuditTargetType;
    targetId: string;
    targetTitle: string;
    summary: string;
    itemCount?: number;
  } = {
    actorId: params.actorId,
    actorName: safeActorName,
    actionType: params.actionType,
    targetType: params.targetType,
    targetId: safeTargetId,
    targetTitle: safeTargetTitle,
    summary: safeSummary,
  };

  if (
    typeof params.itemCount === 'number' &&
    Number.isFinite(params.itemCount) &&
    params.itemCount >= 1
  ) {
    payload.itemCount = Math.min(10000, Math.round(params.itemCount));
  }

  return payload;
}

export async function recordAdminAuditLog(
  params: RecordAdminAuditParams
): Promise<void> {
  if (!params.actorId) return;
  try {
    const payload = buildAdminAuditPayload(params);
    await addDoc(collection(db, 'adminAuditLogs'), {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch {
    // İkincil denetim günlüğü kaydı hata verirse ana yönetici aksiyonunu engellemez.
  }
}
