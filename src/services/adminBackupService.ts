import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { AdminBackupScope } from '../types/fitness';
import { getTurkeyDateStr } from '../utils/membershipHelpers';

function sanitizeDataForArchive(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeDataForArchive);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.seconds === 'number' && typeof obj.nanoseconds === 'number') {
      return new Date(obj.seconds * 1000).toISOString();
    }
    const copy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      copy[k] = sanitizeDataForArchive(v);
    }
    return copy;
  }
  return value;
}

function computeSimpleChecksum(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `FNV1A-${(hash >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

export interface BackupVerificationResult {
  valid: boolean;
  fileName: string;
  scope?: string;
  exportedAt?: string;
  totalRecords?: number;
  checksumMatch?: boolean;
  collectionsSummary: Array<{ name: string; count: number }>;
  error?: string;
}

export async function createAndDownloadAdminBackup(params: {
  adminUserId: string;
  adminName: string;
  scope: AdminBackupScope;
  notes?: string;
}): Promise<{
  backupId: string;
  totalRecords: number;
  checksum: string;
}> {
  const { adminUserId, adminName, scope, notes = '' } = params;
  const collectionsPayload: Record<string, unknown[]> = {};

  if (scope === 'full-snapshot' || scope === 'memberships-payments') {
    const [usersSnap, pkgSnap, memSnap, paySnap, chkSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(500))),
      getDocs(query(collection(db, 'membershipPackages'), limit(20))),
      getDocs(query(collectionGroup(db, 'memberships'), limit(500))),
      getDocs(query(collectionGroup(db, 'payments'), limit(500))),
      getDocs(query(collectionGroup(db, 'checkIns'), limit(500))),
    ]);
    collectionsPayload.users = usersSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.membershipPackages = pkgSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.memberships = memSnap.docs.map((d) => ({
      id: d.id,
      path: d.ref.path,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.payments = paySnap.docs.map((d) => ({
      id: d.id,
      path: d.ref.path,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.checkIns = chkSnap.docs.map((d) => ({
      id: d.id,
      path: d.ref.path,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
  }

  if (scope === 'full-snapshot' || scope === 'workouts-analytics') {
    const [
      routinesSnap,
      trainerProgramsSnap,
      trainerAssignSnap,
      workoutLogsSnap,
      appointmentsSnap,
      publicAppointmentsSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'sharedRoutines'), limit(500))),
      getDocs(query(collection(db, 'trainerPrograms'), limit(500))),
      getDocs(query(collection(db, 'trainerAssignments'), limit(500))),
      getDocs(query(collectionGroup(db, 'workoutLogs'), limit(500))),
      getDocs(query(collectionGroup(db, 'appointments'), limit(500))),
      getDocs(query(collection(db, 'publicAppointments'), limit(500))),
    ]);
    collectionsPayload.sharedRoutines = routinesSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.trainerPrograms = trainerProgramsSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.trainerAssignments = trainerAssignSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.workoutLogs = workoutLogsSnap.docs.map((d) => ({
      id: d.id,
      path: d.ref.path,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.memberAppointments = appointmentsSnap.docs.map((d) => ({
      id: d.id,
      path: d.ref.path,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
    collectionsPayload.publicAppointments = publicAppointmentsSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeDataForArchive(d.data()) as Record<string, unknown>),
    }));
  }

  const totalRecords = Object.values(collectionsPayload).reduce(
    (sum, arr) => sum + arr.length,
    0
  );

  const canonicalBody = JSON.stringify(collectionsPayload);
  const checksum = computeSimpleChecksum(canonicalBody);
  const backupId = `bkp_${Date.now()}`;
  const trimmedNotes = notes.trim().slice(0, 240);

  const archiveObject = {
    schemaVersion: '1.0',
    backupId,
    exportedAt: new Date().toISOString(),
    exportedBy: adminName,
    scope,
    totalRecords,
    checksum,
    notes: trimmedNotes,
    collections: collectionsPayload,
  };

  const jsonBlob = new Blob([JSON.stringify(archiveObject, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(jsonBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `akin-fitness-yedek-${scope}-${getTurkeyDateStr()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  const backupRecord: Record<string, unknown> = {
    backupId,
    createdBy: adminUserId,
    createdByName: adminName.slice(0, 100),
    scope,
    totalRecords,
    checksum,
    createdAt: serverTimestamp(),
  };
  if (trimmedNotes) {
    backupRecord.notes = trimmedNotes;
  }

  await setDoc(doc(db, 'adminBackups', backupId), backupRecord);

  return { backupId, totalRecords, checksum };
}

export async function deleteAdminBackupRecord(backupId: string): Promise<void> {
  await deleteDoc(doc(db, 'adminBackups', backupId));
}

export function verifyBackupArchiveJson(
  fileName: string,
  rawText: string
): BackupVerificationResult {
  try {
    const parsed = JSON.parse(rawText) as {
      backupId?: unknown;
      exportedAt?: unknown;
      scope?: unknown;
      totalRecords?: unknown;
      checksum?: unknown;
      collections?: Record<string, unknown>;
    };

    if (!parsed || typeof parsed !== 'object' || !parsed.collections) {
      return {
        valid: false,
        fileName,
        collectionsSummary: [],
        error: 'Dosya Akın Fitness Salonu yedekleme biçimiyle uyumlu değil.',
      };
    }

    const summary = Object.entries(parsed.collections).map(([name, list]) => ({
      name,
      count: Array.isArray(list) ? list.length : 0,
    }));
    const actualCount = summary.reduce((s, item) => s + item.count, 0);
    const recomputedChecksum = computeSimpleChecksum(
      JSON.stringify(parsed.collections)
    );
    const checksumMatch =
      typeof parsed.checksum === 'string' &&
      parsed.checksum === recomputedChecksum;

    return {
      valid: checksumMatch,
      fileName,
      scope: typeof parsed.scope === 'string' ? parsed.scope : undefined,
      exportedAt:
        typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
      totalRecords: actualCount,
      checksumMatch,
      collectionsSummary: summary,
      error: checksumMatch
        ? undefined
        : 'Dosya bütünlük doğrulaması (checksum) uyuşmuyor; dosya üzerinde değişiklik yapılmış olabilir.',
    };
  } catch {
    return {
      valid: false,
      fileName,
      collectionsSummary: [],
      error: 'Geçersiz JSON dosyası. Lütfen yedekleme dosyasını kontrol edin.',
    };
  }
}
