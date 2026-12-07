import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Save } from 'lucide-react';
import type {
  MembershipPackageDoc,
  MembershipPackageId,
} from '../../../types/fitness';

interface PackagePricingManagerCardProps {
  draftPackages: MembershipPackageDoc[];
  busyKey: string | null;
  savedFeedbackId: string | null;
  onDraftChange: (
    packageId: MembershipPackageId,
    patch: Partial<MembershipPackageDoc>
  ) => void;
  onSaveSinglePackage: (pkg: MembershipPackageDoc) => Promise<void>;
  onSyncAll: () => Promise<void>;
}

export default function PackagePricingManagerCard({
  draftPackages,
  busyKey,
  savedFeedbackId,
  onDraftChange,
  onSaveSinglePackage,
  onSyncAll,
}: PackagePricingManagerCardProps) {
  const { t } = useTranslation();

  return (
    <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.07] pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#e2e8f0]">
            {t('admin.memberships.pkgManagerTitle')}
          </h2>
          <p className="text-xs text-[#94a3b8] mt-0.5">
            {t('admin.memberships.pkgManagerDesc')}
          </p>
        </div>
        <button
          type="button"
          disabled={busyKey === 'pkg_all'}
          onClick={() => void onSyncAll()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#00ff66] text-[#121416] hover:bg-[#10b981] transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
        >
          {savedFeedbackId === 'all' ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>{t('admin.memberships.allPackagesSaved')}</span>
            </>
          ) : (
            <>
              <Save className="w-3.5 h-3.5" />
              <span>{t('admin.memberships.saveAllPackages')}</span>
            </>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {draftPackages.map((pkg) => (
          <div
            key={pkg.packageId}
            className="bg-[#121416] border border-white/[0.08] rounded-xl p-4 space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#00ff66]">
                  {t('admin.memberships.monthsPackage', {
                    count: pkg.durationMonths,
                  })}
                </span>
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[#94a3b8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkg.isActive}
                    onChange={(e) =>
                      onDraftChange(pkg.packageId, {
                        isActive: e.target.checked,
                      })
                    }
                    className="h-3.5 w-3.5 rounded border-white/20 bg-[#1a1d20] text-[#00ff66]"
                  />
                  <span>{t('admin.memberships.activeCheckbox')}</span>
                </label>
              </div>

              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.pkgTitleLabel')}
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={pkg.name}
                  onChange={(e) =>
                    onDraftChange(pkg.packageId, { name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.pkgPriceLabel')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={500000}
                  value={pkg.priceTry}
                  onChange={(e) =>
                    onDraftChange(pkg.packageId, {
                      priceTry: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-sm font-semibold text-[#00ff66] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94a3b8] mb-1">
                  {t('admin.memberships.pkgDescLabel')}
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={pkg.description}
                  onChange={(e) =>
                    onDraftChange(pkg.packageId, {
                      description: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg bg-[#1a1d20] border border-white/[0.1] text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66] resize-none"
                />
              </div>
            </div>

            <button
              type="button"
              disabled={busyKey === `pkg_${pkg.packageId}`}
              onClick={() => void onSaveSinglePackage(pkg)}
              className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] hover:border-[#00ff66] hover:text-[#00ff66] transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              {savedFeedbackId === pkg.packageId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#00ff66]" />
                  <span className="text-[#00ff66]">
                    {t('admin.memberships.savedShort')}
                  </span>
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  <span>{t('admin.memberships.updatePriceBtn')}</span>
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
