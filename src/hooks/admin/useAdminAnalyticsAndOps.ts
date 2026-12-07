import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { useQuery } from '@tanstack/react-query';
import type { FavoriteEquipmentDoc } from '../../FavoritesPage';
import { db, handleFirestoreError, OperationType } from '../../firebase';
import { recordAdminAuditLog } from '../../services/adminAuditService';
import {
  createAndDownloadAdminBackup,
  deleteAdminBackupRecord,
} from '../../services/adminBackupService';
import type {
  AdminAiUsageDoc,
  AdminAuditLogDoc,
  AdminBackupDoc,
  AdminBackupScope,
  GymCheckInDoc,
  MembershipPaymentDoc,
  SharedRoutineDoc,
  TrainerProgramDoc,
  UserMembershipDoc,
  WorkoutLogDoc,
} from '../../types/fitness';
import {
  buildAdminOverviewAnalytics,
  type AdminDateRangeFilter,
} from '../../utils/adminAnalytics';
import type {
  CsvGroupClassRow,
  CsvImportTargetType,
  CsvMembershipPackageRow,
  CsvSharedRoutineRow,
  ParsedCsvValidatedRow,
} from '../../utils/csvImport';
import { useFirestoreCollectionQuery } from '../useFirestoreSubscriptionQuery';
import type { AdminUserOption } from '../useAdminPanelData';

interface UseAdminAnalyticsAndOpsParams {
  user: User;
  resolvedAdminName: string;
  todayDateStr: string;
  registeredUsers: AdminUserOption[];
  adminMemberships: UserMembershipDoc[];
  adminPayments: MembershipPaymentDoc[];
  adminCheckIns: GymCheckInDoc[];
  routines: SharedRoutineDoc[];
  loadingRoutines: boolean;
  membershipsLoading: boolean;
  checkInsLoading: boolean;
}

export function useAdminAnalyticsAndOps({
  user,
  resolvedAdminName,
  todayDateStr,
  registeredUsers,
  adminMemberships,
  adminPayments,
  adminCheckIns,
  routines,
  loadingRoutines,
  membershipsLoading,
  checkInsLoading,
}: UseAdminAnalyticsAndOpsParams) {
  const [busyBackupKey, setBusyBackupKey] = useState<string | null>(null);
  const [analyticsDateRange, setAnalyticsDateRange] =
    useState<AdminDateRangeFilter>({
      preset: '6m',
    });

  const { data: aiUsageLogs, isLoading: aiUsageLoading } =
    useFirestoreCollectionQuery<AdminAiUsageDoc>({
      queryKey: ['adminAiUsage', user.uid],
      firestorePath: 'aiUsage',
      buildQuery: () => query(collectionGroup(db, 'aiUsage'), limit(100)),
      mapSnapshot: (snapshot) => {
        const list: AdminAiUsageDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Omit<
            AdminAiUsageDoc,
            'id' | 'docPath'
          >;
          list.push({
            id: docSnap.id,
            docPath: docSnap.ref.path,
            ...data,
          });
        });
        list.sort((a, b) => {
          if (a.date !== b.date) return b.date.localeCompare(a.date);
          return (b.count || 0) - (a.count || 0);
        });
        return list;
      },
    });

  const { data: adminBackups, isLoading: backupsLoading } =
    useFirestoreCollectionQuery<AdminBackupDoc>({
      queryKey: ['adminBackups', user.uid],
      firestorePath: 'adminBackups',
      buildQuery: () => query(collection(db, 'adminBackups'), limit(30)),
      mapSnapshot: (snapshot) => {
        const list: AdminBackupDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<AdminBackupDoc, 'id'>),
          });
        });
        list.sort(
          (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
        );
        return list;
      },
    });

  const { data: auditLogs, isLoading: auditLogsLoading } =
    useFirestoreCollectionQuery<AdminAuditLogDoc>({
      queryKey: ['adminAuditLogs', user.uid],
      firestorePath: 'adminAuditLogs',
      buildQuery: () => query(collection(db, 'adminAuditLogs'), limit(200)),
      mapSnapshot: (snapshot) => {
        const list: AdminAuditLogDoc[] = [];
        snapshot.forEach((docSnap) => {
          list.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<AdminAuditLogDoc, 'id'>),
          });
        });
        list.sort(
          (a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)
        );
        return list;
      },
    });

  const {
    data: analyticsCollections,
    isFetching: analyticsFetching,
    refetch: refetchAnalytics,
  } = useQuery({
    queryKey: ['adminAnalyticsCollections', user.uid],
    queryFn: async () => {
      try {
        const [tpSnap, wLogSnap, favSnap] = await Promise.all([
          getDocs(query(collection(db, 'trainerPrograms'), limit(300))),
          getDocs(query(collectionGroup(db, 'workoutLogs'), limit(500))),
          getDocs(query(collectionGroup(db, 'favorites'), limit(500))),
        ]);

        const tpList: TrainerProgramDoc[] = [];
        tpSnap.forEach((docSnap) => {
          tpList.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<TrainerProgramDoc, 'id'>),
          });
        });

        const wLogList: WorkoutLogDoc[] = [];
        wLogSnap.forEach((docSnap) => {
          wLogList.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<WorkoutLogDoc, 'id'>),
          });
        });

        const favList: FavoriteEquipmentDoc[] = [];
        favSnap.forEach((docSnap) => {
          favList.push(docSnap.data() as FavoriteEquipmentDoc);
        });

        return {
          trainerPrograms: tpList,
          workoutLogs: wLogList,
          favoriteEquipments: favList,
          syncedAt: new Date().toLocaleTimeString('tr-TR', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        };
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'analyticsCollections');
        throw error;
      }
    },
    staleTime: 60_000,
  });

  const trainerPrograms = analyticsCollections?.trainerPrograms ?? [];
  const workoutLogs = analyticsCollections?.workoutLogs ?? [];
  const favoriteEquipments = analyticsCollections?.favoriteEquipments ?? [];
  const lastAnalyticsSyncAt = analyticsCollections?.syncedAt ?? '';

  const analyticsLoading =
    loadingRoutines ||
    membershipsLoading ||
    checkInsLoading ||
    analyticsFetching;

  const overviewAnalytics = useMemo(
    () =>
      buildAdminOverviewAnalytics({
        registeredUsers,
        memberships: adminMemberships,
        payments: adminPayments,
        checkIns: adminCheckIns,
        sharedRoutines: routines,
        trainerPrograms,
        workoutLogs,
        favoriteEquipments,
        todayDateStr,
        dateRange:
          analyticsDateRange.preset === '6m' &&
          !analyticsDateRange.startDate &&
          !analyticsDateRange.endDate
            ? undefined
            : analyticsDateRange,
      }),
    [
      registeredUsers,
      adminMemberships,
      adminPayments,
      adminCheckIns,
      routines,
      trainerPrograms,
      workoutLogs,
      favoriteEquipments,
      todayDateStr,
      analyticsDateRange,
    ]
  );

  const aiUsageStats = useMemo(() => {
    let todayRequests = 0;
    let totalTrackedRequests = 0;
    let cappedTodayCount = 0;
    const uniqueUsers = new Set<string>();
    const dayMap = new Map<string, { requests: number; users: Set<string> }>();

    for (const item of aiUsageLogs) {
      const count = Number(item.count) || 0;
      totalTrackedRequests += count;
      if (item.userId) uniqueUsers.add(item.userId);

      if (item.date === todayDateStr) {
        todayRequests += count;
        if (count >= 20) cappedTodayCount += 1;
      }

      if (item.date) {
        const existingDay = dayMap.get(item.date) || {
          requests: 0,
          users: new Set<string>(),
        };
        existingDay.requests += count;
        if (item.userId) existingDay.users.add(item.userId);
        dayMap.set(item.date, existingDay);
      }
    }

    const dailyTotals = Array.from(dayMap.entries())
      .map(([date, agg]) => ({
        date,
        requests: agg.requests,
        users: agg.users.size,
      }))
      .sort((a, b) => b.date.localeCompare(a.date));

    return {
      todayRequests,
      totalTrackedRequests,
      uniqueUsersCount: uniqueUsers.size,
      cappedTodayCount,
      dailyTotals,
    };
  }, [aiUsageLogs, todayDateStr]);

  const aiTrendSummary = useMemo(() => {
    const last7Days = [...aiUsageStats.dailyTotals].slice(0, 7).reverse();
    const last7DaysRequests = last7Days.reduce(
      (sum, item) => sum + item.requests,
      0
    );
    return {
      todayRequests: aiUsageStats.todayRequests,
      last7DaysRequests,
      dailySeries: last7Days,
    };
  }, [aiUsageStats]);

  const handleImportCsvRecords = async (
    targetType: CsvImportTargetType,
    rows: ParsedCsvValidatedRow[]
  ): Promise<number> => {
    if (rows.length === 0) return 0;
    setBusyBackupKey('csv_import');
    try {
      const chunkSize = 100;
      let importedCount = 0;

      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const batch = writeBatch(db);

        for (const row of chunk) {
          if (targetType === 'groupClasses') {
            const cls = row as CsvGroupClassRow;
            let classRef = cls.classId
              ? doc(db, 'groupClasses', cls.classId)
              : doc(collection(db, 'groupClasses'));
            if (cls.classId) {
              const existingSnap = await getDoc(classRef);
              if (existingSnap.exists()) {
                classRef = doc(collection(db, 'groupClasses'));
              }
            }
            const payload: Record<string, unknown> = {
              classId: classRef.id,
              title: cls.title,
              category: cls.category,
              instructorName: cls.instructorName,
              dayOfWeek: cls.dayOfWeek,
              classDate: cls.classDate,
              startTime: cls.startTime,
              durationMin: cls.durationMin,
              studioRoom: cls.studioRoom,
              level: cls.level,
              capacity: cls.capacity,
              enrolledCount: 0,
              isActive: cls.isActive,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (cls.description) {
              payload.description = cls.description;
            }
            batch.set(classRef, payload);
            importedCount += 1;
          } else if (targetType === 'sharedRoutines') {
            const rt = row as CsvSharedRoutineRow;
            const rtRef = doc(collection(db, 'sharedRoutines'));
            const payload: Record<string, unknown> = {
              userId: user.uid,
              authorName: resolvedAdminName,
              title: rt.title,
              durationMin: rt.durationMin,
              targetDays: rt.targetDays,
              category: rt.category,
              equipments: rt.equipments,
              steps: rt.steps,
              status: rt.status,
              likesCount: 0,
              ratingSum: 0,
              ratingCount: 0,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            if (rt.goal) {
              payload.goal = rt.goal;
            }
            batch.set(rtRef, payload);
            importedCount += 1;
          } else {
            const pkg = row as CsvMembershipPackageRow;
            const pkgRef = doc(db, 'membershipPackages', pkg.packageId);
            batch.set(pkgRef, {
              packageId: pkg.packageId,
              name: pkg.name,
              durationMonths: pkg.durationMonths,
              priceTry: pkg.priceTry,
              description: pkg.description,
              features: pkg.features,
              isActive: pkg.isActive,
              updatedBy: resolvedAdminName,
              updatedAt: serverTimestamp(),
            });
            importedCount += 1;
          }
        }

        await batch.commit();
      }

      const targetTypeMap = {
        groupClasses: 'groupClass',
        sharedRoutines: 'routine',
        membershipPackages: 'package',
      } as const;

      const labelMap = {
        groupClasses: 'Grup Dersleri',
        sharedRoutines: 'Antrenman Programları',
        membershipPackages: 'Üyelik Paketleri',
      } as const;

      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'csv_import',
        targetType: targetTypeMap[targetType],
        targetId: `csv_${targetType}_${importedCount}`,
        targetTitle: `${labelMap[targetType]} CSV İçe Aktarımı`,
        itemCount: importedCount,
        summary: `${labelMap[targetType]} tablosuna CSV üzerinden ${importedCount} kayıt içe aktarıldı.`,
      });

      return importedCount;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `csvImport/${targetType}`);
      throw error;
    } finally {
      setBusyBackupKey(null);
    }
  };

  const handleCreateBackup = async (
    scope: AdminBackupScope,
    notes?: string
  ) => {
    setBusyBackupKey('backup_create');
    try {
      const res = await createAndDownloadAdminBackup({
        adminUserId: user.uid,
        adminName: resolvedAdminName,
        scope,
        notes,
      });
      void recordAdminAuditLog({
        actorId: user.uid,
        actorName: resolvedAdminName,
        actionType: 'backup_create',
        targetType: 'backup',
        targetId: res.backupId,
        targetTitle: `Yedek (${scope})`,
        itemCount: res.totalRecords,
        summary: `${scope} kapsamında ${res.totalRecords} kayıt yedeklendi (${res.checksum}).`,
      });
      return res;
    } finally {
      setBusyBackupKey(null);
    }
  };

  const handleDeleteBackupRecord = async (backupId: string) => {
    setBusyBackupKey(`backup_del_${backupId}`);
    try {
      await deleteAdminBackupRecord(backupId);
    } finally {
      setBusyBackupKey(null);
    }
  };

  return {
    aiUsageLogs,
    aiUsageLoading,
    aiUsageStats,
    aiTrendSummary,
    overviewAnalytics,
    analyticsDateRange,
    setAnalyticsDateRange,
    analyticsLoading,
    lastAnalyticsSyncAt,
    refreshAnalytics: async () => {
      await refetchAnalytics();
    },
    adminBackups,
    backupsLoading,
    busyBackupKey,
    auditLogs,
    auditLogsLoading,
    handleCreateBackup,
    handleDeleteBackupRecord,
    handleImportCsvRecords,
  };
}
