import fs from 'fs';
import path from 'path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'akin-fitness-rules-test';
let testEnv: RulesTestEnvironment;

function baseProfilePayload(uid: string) {
  return {
    userId: uid,
    displayName: 'Deniz Kaya',
    goal: 'baslangic',
    level: 'Başlangıç',
    heightCm: 175,
    weightKg: 72,
    weeklyDays: 3,
    kvkkConsent: true,
    kvkkConsentAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

describe('Firestore Security Rules (Emulator Behavioral Tests)', () => {
  beforeAll(async () => {
    const rules = fs.readFileSync(
      path.join(process.cwd(), 'firestore.rules'),
      'utf-8'
    );
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules,
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it('prevents unauthenticated reads on user profiles and enforces guest pre-registration status', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'users', 'user_1'), {
        userId: 'user_1',
        displayName: 'Üye Bir',
        goal: 'baslangic',
        level: 'Başlangıç',
        heightCm: 175,
        weightKg: 72,
        weeklyDays: 3,
        updatedAt: Timestamp.now(),
      });
    });

    const guestDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(guestDb, 'users', 'user_1')));

    await assertSucceeds(
      setDoc(doc(guestDb, 'publicAppointments', 'apt_guest_1'), {
        fullName: 'Ziyaretçi Test',
        phone: '05321112233',
        email: 'ziyaretci@example.com',
        goal: 'baslangic',
        level: 'Başlangıç',
        preferredTime: 'Akşam (17:00 - 21:00)',
        status: 'onay bekliyor',
        createdAt: serverTimestamp(),
      })
    );

    await assertFails(
      setDoc(doc(guestDb, 'publicAppointments', 'apt_guest_bad'), {
        fullName: 'Ziyaretçi Test',
        phone: '05321112233',
        email: '',
        goal: 'baslangic',
        level: 'Başlangıç',
        preferredTime: 'Akşam',
        status: 'yayında',
        createdAt: serverTimestamp(),
      })
    );
  });

  it('isolates roles into /userRoles and blocks self-escalation on /users and /userRoles', async () => {
    const aliceDb = testEnv.authenticatedContext('alice_uid').firestore();

    // /users create with injected 'rol' must fail
    await assertFails(
      setDoc(doc(aliceDb, 'users', 'alice_uid'), {
        ...baseProfilePayload('alice_uid'),
        rol: 'yonetici',
      })
    );

    // /users create without 'rol' succeeds
    await assertSucceeds(
      setDoc(doc(aliceDb, 'users', 'alice_uid'), baseProfilePayload('alice_uid'))
    );

    // /users update attempting to inject 'rol' fails
    await assertFails(
      updateDoc(doc(aliceDb, 'users', 'alice_uid'), {
        rol: 'yonetici',
        updatedAt: serverTimestamp(),
      })
    );

    // /userRoles self-create as 'kullanici' succeeds
    await assertSucceeds(
      setDoc(doc(aliceDb, 'userRoles', 'alice_uid'), {
        userId: 'alice_uid',
        rol: 'kullanici',
        updatedAt: serverTimestamp(),
      })
    );

    // /userRoles self-create as 'yonetici' or 'antrenor' fails
    await assertFails(
      setDoc(doc(aliceDb, 'userRoles', 'bob_uid'), {
        userId: 'bob_uid',
        rol: 'yonetici',
        updatedAt: serverTimestamp(),
      })
    );

    // Owner cannot self-update role in /userRoles
    await assertFails(
      updateDoc(doc(aliceDb, 'userRoles', 'alice_uid'), {
        rol: 'antrenor',
        updatedAt: serverTimestamp(),
      })
    );

    // Admin seeded in /admins/{adminUid} can assign 'antrenor', but cannot write /admins from client
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'admins', 'admin_uid'), { active: true });
    });

    const adminDb = testEnv.authenticatedContext('admin_uid').firestore();
    await assertFails(
      setDoc(doc(adminDb, 'admins', 'another_admin'), { active: true })
    );
    await assertSucceeds(
      updateDoc(doc(adminDb, 'userRoles', 'alice_uid'), {
        rol: 'antrenor',
        updatedBy: 'Admin',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('requires email_verified == true for bootstrapped owner admin and blocks spoofing', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(
        doc(ctx.firestore(), 'users', 'alice_uid'),
        baseProfilePayload('alice_uid')
      );
    });

    // Unverified email claim spoofing must be rejected
    const unverifiedOwnerDb = testEnv
      .authenticatedContext('owner_unverified_uid', {
        email: 'akinozsoy33@gmail.com',
        email_verified: false,
      })
      .firestore();

    await assertFails(
      setDoc(doc(unverifiedOwnerDb, 'userRoles', 'owner_unverified_uid'), {
        userId: 'owner_unverified_uid',
        rol: 'yonetici',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(unverifiedOwnerDb, 'users', 'alice_uid')));

    // Verified non-owner cannot become yonetici
    const verifiedOtherDb = testEnv
      .authenticatedContext('other_verified_uid', {
        email: 'other@example.com',
        email_verified: true,
      })
      .firestore();

    await assertFails(
      setDoc(doc(verifiedOtherDb, 'userRoles', 'other_verified_uid'), {
        userId: 'other_verified_uid',
        rol: 'yonetici',
        updatedAt: serverTimestamp(),
      })
    );

    // Verified project owner succeeds and can upgrade an existing 'kullanici' doc to 'yonetici'
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'userRoles', 'owner_verified_uid'), {
        userId: 'owner_verified_uid',
        rol: 'kullanici',
        updatedAt: Timestamp.now(),
      });
    });

    const verifiedOwnerDb = testEnv
      .authenticatedContext('owner_verified_uid', {
        email: 'akinozsoy33@gmail.com',
        email_verified: true,
      })
      .firestore();

    await assertSucceeds(getDoc(doc(verifiedOwnerDb, 'users', 'alice_uid')));
    await assertSucceeds(
      updateDoc(doc(verifiedOwnerDb, 'userRoles', 'owner_verified_uid'), {
        rol: 'yonetici',
        updatedBy: 'owner_verified_uid',
        updatedAt: serverTimestamp(),
      })
    );

    // Bootstrapped admin still cannot promote another user directly to yonetici
    await assertFails(
      setDoc(doc(verifiedOwnerDb, 'userRoles', 'alice_uid'), {
        userId: 'alice_uid',
        rol: 'yonetici',
        updatedBy: 'owner_verified_uid',
        updatedAt: serverTimestamp(),
      })
    );
  });

  it('enforces sharedRoutines approval workflow and atomic batch likes', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'admins', 'admin_uid'), { active: true });
    });

    const ownerDb = testEnv.authenticatedContext('owner_uid').firestore();
    const otherDb = testEnv.authenticatedContext('other_uid').firestore();
    const adminDb = testEnv.authenticatedContext('admin_uid').firestore();

    // Owner cannot publish directly
    await assertFails(
      setDoc(doc(ownerDb, 'sharedRoutines', 'r_direct_pub'), {
        userId: 'owner_uid',
        authorName: 'Ali V.',
        title: 'İzinsiz Yayın',
        durationMin: 30,
        targetDays: 3,
        category: 'Kuvvet',
        equipments: ['Chest Press', 'Lat Pulldown'],
        steps: ['Isınma', 'Ana set'],
        status: 'yayında',
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Owner can submit as 'onay bekliyor'
    await assertSucceeds(
      setDoc(doc(ownerDb, 'sharedRoutines', 'r_1'), {
        userId: 'owner_uid',
        authorName: 'Ali V.',
        title: 'Temel Kuvvet',
        durationMin: 40,
        targetDays: 3,
        category: 'Kuvvet',
        equipments: ['Chest Press', 'Lat Pulldown'],
        steps: ['Isınma 5 dk', 'Ana çalışma 3x10'],
        status: 'onay bekliyor',
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Other user cannot read unapproved routine
    await assertFails(getDoc(doc(otherDb, 'sharedRoutines', 'r_1')));

    // Owner cannot self-approve
    await assertFails(
      updateDoc(doc(ownerDb, 'sharedRoutines', 'r_1'), {
        status: 'yayında',
        updatedAt: serverTimestamp(),
      })
    );

    // Admin can approve
    await assertSucceeds(
      updateDoc(doc(adminDb, 'sharedRoutines', 'r_1'), {
        status: 'yayında',
        reviewedBy: 'Admin',
        reviewedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Other user can now read it
    await assertSucceeds(getDoc(doc(otherDb, 'sharedRoutines', 'r_1')));

    // Direct likesCount manipulation without batch likedRoutines fails
    await assertFails(
      updateDoc(doc(otherDb, 'sharedRoutines', 'r_1'), {
        likesCount: 5,
        updatedAt: serverTimestamp(),
      })
    );

    // Atomic batch like increment succeeds
    const likeBatch = writeBatch(otherDb);
    likeBatch.set(doc(otherDb, 'users', 'other_uid', 'likedRoutines', 'r_1'), {
      userId: 'other_uid',
      routineId: 'r_1',
      createdAt: serverTimestamp(),
    });
    likeBatch.update(doc(otherDb, 'sharedRoutines', 'r_1'), {
      likesCount: 1,
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(likeBatch.commit());
  });

  it('enforces trainerAssignment master gate on trainerPrograms and aiUsage monotonicity', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'userRoles', 'trainer_1'), {
        userId: 'trainer_1',
        rol: 'antrenor',
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(ctx.firestore(), 'userRoles', 'trainer_2'), {
        userId: 'trainer_2',
        rol: 'antrenor',
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(ctx.firestore(), 'users', 'member_1'), {
        userId: 'member_1',
        displayName: 'Üye 1',
        goal: 'baslangic',
        level: 'Başlangıç',
        heightCm: 175,
        weightKg: 70,
        weeklyDays: 3,
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(ctx.firestore(), 'trainerAssignments', 'member_1'), {
        memberId: 'member_1',
        memberName: 'Üye 1',
        trainerId: 'trainer_1',
        trainerName: 'Antrenör 1',
        status: 'aktif',
        assignedBy: 'Admin',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });

    const trainer1Db = testEnv.authenticatedContext('trainer_1').firestore();
    const trainer2Db = testEnv.authenticatedContext('trainer_2').firestore();

    const programPayload = (trainerId: string) => ({
      memberId: 'member_1',
      memberName: 'Üye 1',
      trainerId,
      trainerName: 'Antrenör',
      title: 'Kişisel Hipertrofi',
      goal: 'kas-gelistirme',
      level: 'Orta',
      category: 'Kuvvet',
      durationMin: 45,
      weeklyDays: 3,
      equipments: ['Chest Press'],
      exercises: ['Chest Press 3x10'],
      status: 'aktif',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await assertSucceeds(
      setDoc(
        doc(trainer1Db, 'trainerPrograms', 'prog_1'),
        programPayload('trainer_1')
      )
    );
    await assertFails(
      setDoc(
        doc(trainer2Db, 'trainerPrograms', 'prog_2'),
        programPayload('trainer_2')
      )
    );

    const memberDb = testEnv.authenticatedContext('member_1').firestore();
    await assertSucceeds(
      setDoc(doc(memberDb, 'users', 'member_1', 'aiUsage', '2026-11-27'), {
        userId: 'member_1',
        date: '2026-11-27',
        count: 1,
        windowStart: serverTimestamp(),
        windowCount: 1,
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      updateDoc(doc(memberDb, 'users', 'member_1', 'aiUsage', '2026-11-27'), {
        count: 10,
        updatedAt: serverTimestamp(),
      })
    );

    await assertFails(
      deleteDoc(doc(memberDb, 'users', 'member_1', 'aiUsage', '2026-11-27'))
    );
  });
});
