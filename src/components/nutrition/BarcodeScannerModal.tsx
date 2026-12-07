import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  Barcode,
  Camera,
  CameraOff,
  Check,
  ImageUp,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import type { AddMealLogInput } from '../../hooks/useNutritionData';
import type { MealType } from '../../types/fitness';
import {
  buildMealInputFromBarcodeProduct,
  computeScaledMacros,
  CURATED_BARCODE_CATALOG,
  getRecentBarcodeProducts,
  lookupPackagedFoodByBarcode,
  normalizeBarcodeDigits,
  saveCustomBarcodeProduct,
  type BarcodeNutritionProduct,
} from '../../utils/barcodeFoodLookup';
import { MEAL_TYPES } from '../../utils/nutritionHelpers';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface BrowserBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<BarcodeDetectorResult[]>;
}

interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BrowserBarcodeDetector;
}

declare global {
  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor;
  }
}

interface BarcodeScannerModalProps {
  isOpen: boolean;
  selectedDate: string;
  saving: boolean;
  onClose: () => void;
  onSaveMeal: (input: AddMealLogInput) => Promise<boolean>;
  onPrefillForm: (input: AddMealLogInput) => void;
}

const SUPPORTED_FORMATS = [
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'qr_code',
];

export default function BarcodeScannerModal({
  isOpen,
  selectedDate,
  saving,
  onClose,
  onSaveMeal,
  onPrefillForm,
}: BarcodeScannerModalProps) {
  const { t } = useTranslation();
  const { currentUser } = useAuth();
  const uid = currentUser?.uid ?? 'anon';

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [foundProduct, setFoundProduct] = useState<BarcodeNutritionProduct | null>(
    null
  );
  const [notFoundBarcode, setNotFoundBarcode] = useState<string | null>(null);
  const [portionGrams, setPortionGrams] = useState<string>('100');
  const [mealType, setMealType] = useState<MealType>('Ara Öğün');

  const [recentProducts, setRecentProducts] = useState<BarcodeNutritionProduct[]>(
    () => getRecentBarcodeProducts(uid)
  );

  // Bulunamayan barkodlar için hızlı özel ürün kaydı formu
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customKcal100, setCustomKcal100] = useState('');
  const [customProtein100, setCustomProtein100] = useState('');
  const [customCarbs100, setCustomCarbs100] = useState('');
  const [customFat100, setCustomFat100] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({
    code: '',
    at: 0,
  });

  const supportsNativeBarcodeDetector =
    typeof window !== 'undefined' && typeof window.BarcodeDetector === 'function';

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      return;
    }
    setRecentProducts(getRecentBarcodeProducts(uid));
  }, [isOpen, stopCamera, uid]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const runBarcodeLookup = useCallback(
    async (rawCode: string) => {
      const normalized = normalizeBarcodeDigits(rawCode);
      if (!normalized) {
        setLookupError(t('nutrition.barcode.invalidCodeError'));
        return;
      }

      setLookupError('');
      setNotFoundBarcode(null);
      setSearching(true);

      try {
        const authToken = currentUser ? await currentUser.getIdToken() : null;
        const result = await lookupPackagedFoodByBarcode(normalized, {
          uid,
          authToken,
        });

        if (result.found && result.product) {
          setFoundProduct(result.product);
          setPortionGrams(String(result.product.servingSizeGrams || 100));
          setRecentProducts(getRecentBarcodeProducts(uid));
          stopCamera();
        } else {
          setFoundProduct(null);
          setNotFoundBarcode(normalized);
          stopCamera();
        }
      } catch {
        setLookupError(t('nutrition.barcode.lookupFailedError'));
      } finally {
        setSearching(false);
      }
    },
    [currentUser, stopCamera, t, uid]
  );

  // Kamera + BarcodeDetector + jsQR akışı (QrCheckInAdminTab mimarisiyle uyumlu)
  useEffect(() => {
    if (!isOpen || !cameraActive) return;

    let rafId = 0;
    let cancelled = false;
    let detector: BrowserBarcodeDetector | null = null;
    let frameBusy = false;

    if (supportsNativeBarcodeDetector && window.BarcodeDetector) {
      try {
        detector = new window.BarcodeDetector({ formats: SUPPORTED_FORMATS });
      } catch {
        detector = null;
      }
    }

    const startAndScan = async () => {
      try {
        setCameraError('');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const handleDetectedRaw = (rawValue: string) => {
          const normalized = normalizeBarcodeDigits(rawValue);
          if (!normalized) return;
          const now = Date.now();
          if (
            normalized === lastScannedRef.current.code &&
            now - lastScannedRef.current.at < 3500
          ) {
            return;
          }
          lastScannedRef.current = { code: normalized, at: now };
          setManualCode(normalized);
          void runBarcodeLookup(normalized);
        };

        const tick = async () => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;

          if (video.readyState === video.HAVE_ENOUGH_DATA && !frameBusy) {
            frameBusy = true;
            try {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

                if (detector) {
                  try {
                    const barcodes = await detector.detect(canvas);
                    const matched = barcodes.find((b) =>
                      normalizeBarcodeDigits(b.rawValue || '')
                    );
                    if (matched?.rawValue) {
                      handleDetectedRaw(matched.rawValue);
                      frameBusy = false;
                      return;
                    }
                  } catch {
                    // BarcodeDetector kare hatasında jsQR yedeklemesine devam et
                  }
                }

                const imageData = ctx.getImageData(
                  0,
                  0,
                  canvas.width,
                  canvas.height
                );
                const qrDecoded = jsQR(
                  imageData.data,
                  imageData.width,
                  imageData.height,
                  { inversionAttempts: 'dontInvert' }
                );
                if (qrDecoded?.data) {
                  handleDetectedRaw(qrDecoded.data);
                }
              }
            } finally {
              frameBusy = false;
            }
          }

          if (!cancelled) {
            rafId = requestAnimationFrame(() => {
              void tick();
            });
          }
        };

        rafId = requestAnimationFrame(() => {
          void tick();
        });
      } catch {
        setCameraError(t('nutrition.barcode.cameraError'));
        setCameraActive(false);
      }
    };

    void startAndScan();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, [
    cameraActive,
    isOpen,
    runBarcodeLookup,
    supportsNativeBarcodeDetector,
    t,
  ]);

  const handleImageFileScan = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setLookupError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('decode_failed'));
        image.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setLookupError(t('nutrition.barcode.imageReadError'));
        return;
      }
      ctx.drawImage(img, 0, 0);

      let foundRaw: string | null = null;
      if (supportsNativeBarcodeDetector && window.BarcodeDetector) {
        try {
          const detector = new window.BarcodeDetector({
            formats: SUPPORTED_FORMATS,
          });
          const detected = await detector.detect(canvas);
          foundRaw =
            detected.find((d) => normalizeBarcodeDigits(d.rawValue || ''))
              ?.rawValue ?? null;
        } catch {
          foundRaw = null;
        }
      }

      if (!foundRaw) {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imgData.data, imgData.width, imgData.height);
        if (qr?.data && normalizeBarcodeDigits(qr.data)) {
          foundRaw = qr.data;
        }
      }

      if (!foundRaw) {
        setLookupError(t('nutrition.barcode.noCodeInImageError'));
        return;
      }

      const normalized = normalizeBarcodeDigits(foundRaw);
      if (normalized) {
        setManualCode(normalized);
        await runBarcodeLookup(normalized);
      }
    } catch {
      setLookupError(t('nutrition.barcode.imageReadError'));
    }
  };

  const scaledMacros = useMemo(() => {
    if (!foundProduct) return null;
    return computeScaledMacros(foundProduct, Number(portionGrams) || 100);
  }, [foundProduct, portionGrams]);

  const handleSaveScannedMeal = async () => {
    if (!foundProduct) return;
    const payload = buildMealInputFromBarcodeProduct(
      foundProduct,
      Number(portionGrams) || 100,
      mealType,
      selectedDate
    );
    const ok = await onSaveMeal(payload);
    if (ok) {
      onClose();
    }
  };

  const handlePrefillScannedMeal = () => {
    if (!foundProduct) return;
    const payload = buildMealInputFromBarcodeProduct(
      foundProduct,
      Number(portionGrams) || 100,
      mealType,
      selectedDate
    );
    onPrefillForm(payload);
    onClose();
  };

  const handleSaveCustomBarcode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notFoundBarcode || !customName.trim()) return;

    const product: BarcodeNutritionProduct = {
      barcode: notFoundBarcode,
      productName: customName.trim().slice(0, 100),
      brand: customBrand.trim().slice(0, 60) || undefined,
      caloriesPer100g: Math.max(0, Math.round(Number(customKcal100) || 0)),
      proteinPer100g: Math.max(0, Number(customProtein100) || 0),
      carbsPer100g: Math.max(0, Number(customCarbs100) || 0),
      fatPer100g: Math.max(0, Number(customFat100) || 0),
      servingSizeGrams: 100,
      servingLabel: '100 g',
      source: 'custom',
    };

    saveCustomBarcodeProduct(uid, product);
    setRecentProducts(getRecentBarcodeProducts(uid));
    setFoundProduct(product);
    setNotFoundBarcode(null);
    setPortionGrams('100');
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-scanner-modal-title"
      data-testid="barcode-scanner-modal"
    >
      <div className="w-full max-w-2xl bg-[#16191c] border border-white/15 rounded-2xl shadow-2xl overflow-hidden my-auto">
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#00ff66]/15 border border-[#00ff66]/35 flex items-center justify-center">
              <Barcode className="w-5 h-5 text-[#00ff66]" />
            </div>
            <div>
              <h2
                id="barcode-scanner-modal-title"
                className="text-base font-semibold text-[#e2e8f0]"
              >
                {t('nutrition.barcode.modalTitle')}
              </h2>
              <p className="text-xs text-[#94a3b8]">
                {t('nutrition.barcode.modalSubtitle')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-[#e2e8f0] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Kamera & Görsel Tarama Alanı */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCameraActive((prev) => !prev)}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  cameraActive
                    ? 'bg-red-500/15 border border-red-500/35 text-red-300 hover:bg-red-500/25'
                    : 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
                }`}
              >
                {cameraActive ? (
                  <>
                    <CameraOff className="w-4 h-4" />
                    <span>{t('nutrition.barcode.stopCameraBtn')}</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4" />
                    <span>{t('nutrition.barcode.startCameraBtn')}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#121416] border border-white/10 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/40 hover:text-[#00ff66] transition-colors cursor-pointer"
              >
                <ImageUp className="w-4 h-4" />
                <span>{t('nutrition.barcode.uploadImageBtn')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageFileScan}
                className="hidden"
              />

              <span className="text-[11px] text-[#94a3b8]">
                {supportsNativeBarcodeDetector
                  ? t('nutrition.barcode.detectorReadyHint')
                  : t('nutrition.barcode.jsqrFallbackHint')}
              </span>
            </div>

            {cameraActive && (
              <div className="relative rounded-xl overflow-hidden bg-black border border-[#00ff66]/40 aspect-video max-h-60 flex items-center justify-center">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                <div className="pointer-events-none absolute inset-x-10 inset-y-8 border-2 border-dashed border-[#00ff66]/80 rounded-lg" />
                <p className="absolute bottom-2 inset-x-3 text-center text-[11px] text-[#e2e8f0] bg-black/70 rounded px-2 py-1">
                  {t('nutrition.barcode.aimCameraHint')}
                </p>
              </div>
            )}

            {cameraError && (
              <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{cameraError}</span>
              </div>
            )}
          </div>

          {/* Elle Barkod Numarası Arama */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runBarcodeLookup(manualCode);
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <div className="relative flex-1">
              <Barcode className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                inputMode="numeric"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder={t('nutrition.barcode.manualPlaceholder')}
                aria-label={t('nutrition.barcode.manualAriaLabel')}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#121416] border border-white/10 text-sm text-[#e2e8f0] placeholder:text-[#64748b] tabular-nums focus:outline-none focus:border-[#00ff66]"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !manualCode.trim()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/35 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25 disabled:opacity-45 transition-colors cursor-pointer shrink-0"
            >
              {searching ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>
                {searching
                  ? t('nutrition.barcode.searchingBtn')
                  : t('nutrition.barcode.searchBtn')}
              </span>
            </button>
          </form>

          {lookupError && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{lookupError}</span>
            </div>
          )}

          {/* Bulunan Ürün & Porsiyon/Makro Ölçekleyici */}
          {foundProduct && scaledMacros && (
            <div
              className="bg-[#121416] border border-[#00ff66]/35 rounded-xl p-4 space-y-4"
              data-testid="barcode-found-product"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  {foundProduct.imageUrl && (
                    <img
                      src={foundProduct.imageUrl}
                      alt={foundProduct.productName}
                      className="w-12 h-12 rounded-lg object-cover border border-white/10 shrink-0 bg-[#16191c]"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-[#00ff66] tabular-nums">
                      {t(`nutrition.barcode.source.${foundProduct.source}`)} ·{' '}
                      {foundProduct.barcode}
                    </p>
                    <h3 className="text-sm font-semibold text-[#e2e8f0] truncate">
                      {foundProduct.productName}
                    </h3>
                    {foundProduct.brand && (
                      <p className="text-xs text-[#94a3b8]">
                        {foundProduct.brand}
                      </p>
                    )}
                  </div>
                </div>
                <span className="text-[11px] text-[#94a3b8] tabular-nums shrink-0">
                  100 g: {foundProduct.caloriesPer100g} kcal
                </span>
              </div>

              {/* Gramaj & Porsiyon Seçimi */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="barcode-portion-grams"
                    className="block text-xs text-[#94a3b8] mb-1.5"
                  >
                    {t('nutrition.barcode.portionGramsLabel')}
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      id="barcode-portion-grams"
                      type="number"
                      min={1}
                      max={2000}
                      value={portionGrams}
                      onChange={(e) => setPortionGrams(e.target.value)}
                      className="w-24 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#16191c] border border-white/15 text-sm text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                    />
                    {[
                      foundProduct.servingSizeGrams,
                      50,
                      100,
                      150,
                      200,
                    ]
                      .filter((v, idx, arr) => v > 0 && arr.indexOf(v) === idx)
                      .map((presetG) => (
                        <button
                          key={presetG}
                          type="button"
                          onClick={() => setPortionGrams(String(presetG))}
                          className={`min-h-[36px] px-2.5 py-1 rounded-md text-xs font-medium tabular-nums border transition-colors cursor-pointer ${
                            Number(portionGrams) === presetG
                              ? 'bg-[#00ff66]/15 border-[#00ff66]/45 text-[#00ff66]'
                              : 'bg-[#16191c] border-white/10 text-[#94a3b8] hover:text-[#e2e8f0]'
                          }`}
                        >
                          {presetG === foundProduct.servingSizeGrams &&
                          presetG !== 100
                            ? `${presetG}g (${t('nutrition.barcode.servingShort')})`
                            : `${presetG}g`}
                        </button>
                      ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94a3b8] mb-1.5">
                    {t('nutrition.mealTimeLabel')}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-[#16191c] border border-white/10">
                    {MEAL_TYPES.map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setMealType(type)}
                        className={`py-1.5 px-2 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          mealType === type
                            ? 'bg-[#00ff66] text-[#121416] font-semibold'
                            : 'text-[#94a3b8] hover:text-[#e2e8f0]'
                        }`}
                      >
                        {t(`nutrition.mealTypes.${type}`, type)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Canlı Makro Özeti */}
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/[0.08] tabular-nums text-center">
                <div className="p-2 rounded-lg bg-[#16191c]">
                  <p className="text-[11px] text-[#94a3b8]">
                    {t('nutrition.colCalories')}
                  </p>
                  <p className="text-sm font-bold text-[#00ff66]">
                    {scaledMacros.calories} kcal
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-[#16191c]">
                  <p className="text-[11px] text-[#94a3b8]">
                    {t('nutrition.protein')}
                  </p>
                  <p className="text-sm font-bold text-[#e2e8f0]">
                    {scaledMacros.proteinG} g
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-[#16191c]">
                  <p className="text-[11px] text-[#94a3b8]">
                    {t('nutrition.carbs')}
                  </p>
                  <p className="text-sm font-bold text-cyan-300">
                    {scaledMacros.carbsG} g
                  </p>
                </div>
                <div className="p-2 rounded-lg bg-[#16191c]">
                  <p className="text-[11px] text-[#94a3b8]">
                    {t('nutrition.fat')}
                  </p>
                  <p className="text-sm font-bold text-amber-300">
                    {scaledMacros.fatG} g
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveScannedMeal()}
                  className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {saving
                      ? t('common.saving')
                      : t('nutrition.barcode.saveMealDirectlyBtn')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handlePrefillScannedMeal}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#16191c] border border-white/15 text-xs font-semibold text-[#e2e8f0] hover:border-[#00ff66]/45 hover:text-[#00ff66] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t('nutrition.barcode.fillFormBtn')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Barkod Bulunamadığında Özel Kayıt Formu */}
          {notFoundBarcode && (
            <form
              onSubmit={handleSaveCustomBarcode}
              className="bg-[#121416] border border-amber-500/35 rounded-xl p-4 space-y-3"
              data-testid="barcode-custom-form"
            >
              <div>
                <p className="text-xs font-semibold text-amber-300 tabular-nums">
                  {t('nutrition.barcode.notFoundTitle', {
                    barcode: notFoundBarcode,
                  })}
                </p>
                <p className="text-[11px] text-[#94a3b8] mt-0.5">
                  {t('nutrition.barcode.notFoundSubtitle')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={t('nutrition.barcode.customNamePlaceholder')}
                  className="px-3 py-2 rounded-lg bg-[#16191c] border border-white/10 text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                />
                <input
                  type="text"
                  maxLength={60}
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  placeholder={t('nutrition.barcode.customBrandPlaceholder')}
                  className="px-3 py-2 rounded-lg bg-[#16191c] border border-white/10 text-xs text-[#e2e8f0] focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="number"
                  required
                  min={1}
                  max={1200}
                  value={customKcal100}
                  onChange={(e) => setCustomKcal100(e.target.value)}
                  placeholder="kcal / 100g"
                  className="px-3 py-2 rounded-lg bg-[#16191c] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  step="0.1"
                  value={customProtein100}
                  onChange={(e) => setCustomProtein100(e.target.value)}
                  placeholder="Protein (g/100g)"
                  className="px-3 py-2 rounded-lg bg-[#16191c] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  step="0.1"
                  value={customCarbs100}
                  onChange={(e) => setCustomCarbs100(e.target.value)}
                  placeholder="Karb (g/100g)"
                  className="px-3 py-2 rounded-lg bg-[#16191c] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  step="0.1"
                  value={customFat100}
                  onChange={(e) => setCustomFat100(e.target.value)}
                  placeholder="Yağ (g/100g)"
                  className="px-3 py-2 rounded-lg bg-[#16191c] border border-white/10 text-xs text-[#e2e8f0] tabular-nums focus:outline-none focus:border-[#00ff66]"
                />
              </div>

              <button
                type="submit"
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#00ff66] text-[#121416] text-xs font-semibold hover:bg-[#10b981] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('nutrition.barcode.saveCustomProductBtn')}</span>
              </button>
            </form>
          )}

          {/* Son Tarananlar & Hızlı Paketli Ürün Örnekleri */}
          <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
            <h3 className="text-xs font-semibold text-[#94a3b8]">
              {recentProducts.length > 0
                ? t('nutrition.barcode.recentAndCatalogTitle')
                : t('nutrition.barcode.catalogTitle')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(recentProducts.length > 0
                ? recentProducts
                : CURATED_BARCODE_CATALOG
              )
                .slice(0, 6)
                .map((item) => (
                  <button
                    key={item.barcode}
                    type="button"
                    onClick={() => {
                      setManualCode(item.barcode);
                      setFoundProduct(item);
                      setNotFoundBarcode(null);
                      setLookupError('');
                      setPortionGrams(String(item.servingSizeGrams || 100));
                    }}
                    className="p-2.5 rounded-lg bg-[#121416] border border-white/[0.08] hover:border-[#00ff66]/45 text-left transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-[#e2e8f0] truncate">
                      {item.productName}
                    </p>
                    <p className="text-[11px] text-[#94a3b8] tabular-nums mt-0.5">
                      {item.barcode} · {item.caloriesPer100g} kcal/100g · P{' '}
                      {item.proteinPer100g}g
                    </p>
                  </button>
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
