import { deleteUser, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { getTurkeyDateStr } from '../utils/membershipHelpers';
import { isVerifiedBootstrapAdminEmail } from '../../shared/auth/bootstrapAdmin';

function sanitizeTimestamps(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeTimestamps);
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.seconds === 'number' && typeof obj.nanoseconds === 'number') {
      return new Date(obj.seconds * 1000).toISOString();
    }
    const copy: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      copy[k] = sanitizeTimestamps(v);
    }
    return copy;
  }
  return value;
}

export async function recordUserKvkkConsent(userId: string): Promise<void> {
  await updateDoc(doc(db, 'users', userId), {
    kvkkConsent: true,
    kvkkConsentAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

async function fetchUserSubcollection(uid: string, subName: string) {
  const colRef = collection(db, 'users', uid, subName);
  const q = query(colRef, where('userId', '==', uid));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({
    id: d.id,
    ...(sanitizeTimestamps(d.data()) as Record<string, unknown>),
  }));
}

export async function exportUserPersonalDataJson(user: User): Promise<void> {
  const uid = user.uid;
  const [
    profileSnap,
    roleSnap,
    favorites,
    likedRoutines,
    workoutLogs,
    weightLogs,
    memberships,
    payments,
    checkIns,
    appointments,
    notifications,
    nutritionTargets,
    mealLogs,
    waterLogs,
    workoutPlansSnap,
    sharedRoutinesSnap,
  ] = await Promise.all([
    getDoc(doc(db, 'users', uid)),
    getDoc(doc(db, 'userRoles', uid)),
    fetchUserSubcollection(uid, 'favorites'),
    fetchUserSubcollection(uid, 'likedRoutines'),
    fetchUserSubcollection(uid, 'workoutLogs'),
    fetchUserSubcollection(uid, 'weightLogs'),
    fetchUserSubcollection(uid, 'memberships'),
    fetchUserSubcollection(uid, 'payments'),
    fetchUserSubcollection(uid, 'checkIns'),
    fetchUserSubcollection(uid, 'appointments'),
    fetchUserSubcollection(uid, 'notifications'),
    fetchUserSubcollection(uid, 'nutritionTargets'),
    fetchUserSubcollection(uid, 'mealLogs'),
    fetchUserSubcollection(uid, 'waterLogs'),
    getDocs(query(collection(db, 'workoutPlans'), where('userId', '==', uid))),
    getDocs(query(collection(db, 'sharedRoutines'), where('userId', '==', uid))),
  ]);

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    source: 'Akın Fitness Salonu — KVKK Madde 11 Kişisel Veri Dışa Aktarımı',
    account: {
      uid: user.uid,
      email: user.email || null,
      displayName: user.displayName || null,
    },
    profile: profileSnap.exists() ? sanitizeTimestamps(profileSnap.data()) : null,
    roleRecord: roleSnap.exists() ? sanitizeTimestamps(roleSnap.data()) : null,
    favorites,
    likedRoutines,
    workoutLogs,
    weightLogs,
    memberships,
    payments,
    checkIns,
    appointments,
    notifications,
    nutritionTargets,
    mealLogs,
    waterLogs,
    workoutPlans: workoutPlansSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeTimestamps(d.data()) as Record<string, unknown>),
    })),
    sharedRoutines: sharedRoutinesSnap.docs.map((d) => ({
      id: d.id,
      ...(sanitizeTimestamps(d.data()) as Record<string, unknown>),
    })),
  };

  const jsonString = JSON.stringify(exportPayload, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `akin-fitness-kisisel-verilerim-${getTurkeyDateStr()}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

async function deleteCollectionRefsInChunks(
  refs: Array<ReturnType<typeof doc>>
): Promise<void> {
  const chunkSize = 400;
  for (let i = 0; i < refs.length; i += chunkSize) {
    const chunk = refs.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const ref of chunk) {
      batch.delete(ref);
    }
    await batch.commit();
  }
}

export async function deleteUserAccountAndData(user: User): Promise<void> {
  const uid = user.uid;

  const userDocRef = doc(db, 'users', uid);
  const roleDocRef = doc(db, 'userRoles', uid);
  const [userSnap, roleSnap] = await Promise.all([
    getDoc(userDocRef),
    getDoc(roleDocRef),
  ]);
  const role =
    (roleSnap.exists() ? roleSnap.data()?.rol : undefined) ||
    (userSnap.exists() ? userSnap.data()?.rol : undefined) ||
    'kullanici';
  if (
    isVerifiedBootstrapAdminEmail(user.email, user.emailVerified) ||
    role === 'yonetici' ||
    role === 'antrenor'
  ) {
    throw new Error(
      'Yönetici veya antrenör yetkili hesaplar güvenlik nedeniyle doğrudan buradan silinemez. Önce rol devri için yönetici ile iletişime geçin.'
    );
  }

  const subcollections = [
    'favorites',
    'likedRoutines',
    'following',
    'workoutLogs',
    'weightLogs',
    'appointments',
    'notifications',
    'nutritionTargets',
    'mealLogs',
    'waterLogs',
  ];

  const refsToDelete: Array<ReturnType<typeof doc>> = [];

  const subSnaps = await Promise.all(
    subcollections.map((sub) =>
      getDocs(query(collection(db, 'users', uid, sub), where('userId', '==', uid)))
    )
  );
  for (const snap of subSnaps) {
    snap.forEach((d) => refsToDelete.push(d.ref));
  }

  const [plansSnap, routinesSnap, communityStatSnap] = await Promise.all([
    getDocs(query(collection(db, 'workoutPlans'), where('userId', '==', uid))),
    getDocs(query(collection(db, 'sharedRoutines'), where('userId', '==', uid))),
    getDoc(doc(db, 'communityStats', uid)),
  ]);
  plansSnap.forEach((d) => refsToDelete.push(d.ref));
  routinesSnap.forEach((d) => refsToDelete.push(d.ref));
  if (communityStatSnap.exists()) {
    refsToDelete.push(communityStatSnap.ref);
  }

  await deleteCollectionRefsInChunks(refsToDelete);

  if (roleSnap.exists()) {
    await deleteDoc(roleDocRef);
  }
  if (userSnap.exists()) {
    await deleteDoc(userDocRef);
  }

  await deleteUser(user);
}
