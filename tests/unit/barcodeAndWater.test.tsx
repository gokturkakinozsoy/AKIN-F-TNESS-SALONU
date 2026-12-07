import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../../src/i18n';
import {
  buildMealInputFromBarcodeProduct,
  computeScaledMacros,
  lookupPackagedFoodByBarcode,
  normalizeBarcodeDigits,
  saveCustomBarcodeProduct,
  type BarcodeNutritionProduct,
} from '../../src/utils/barcodeFoodLookup';
import DailyWaterWidget from '../../src/components/nutrition/DailyWaterWidget';
import BarcodeScannerModal from '../../src/components/nutrition/BarcodeScannerModal';

vi.mock('../../src/contexts/AuthContext', () => ({
  useAuth: () => ({
    currentUser: {
      uid: 'unit_test_uid',
      getIdToken: vi.fn().mockResolvedValue('unit_test_token'),
    },
  }),
}));

describe('Beslenme Barkod Okuyucu & Günlük Su Widgetı', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('normalizeBarcodeDigits EAN/UPC rakamlarını, URL ve QR metinlerini ayrıştırır', () => {
    expect(normalizeBarcodeDigits('8690504065104')).toBe('8690504065104');
    expect(normalizeBarcodeDigits(' 8690-5040 65104 ')).toBe('8690504065104');
    expect(
      normalizeBarcodeDigits('https://world.openfoodfacts.org/product/5449000000996/coca')
    ).toBe('5449000000996');
    expect(normalizeBarcodeDigits('{"barcode":"8690605031121"}')).toBe(
      '8690605031121'
    );
    expect(normalizeBarcodeDigits('abc123')).toBeNull();
  });

  it('computeScaledMacros ve buildMealInputFromBarcodeProduct gramaja göre makroları ve Firestore sınırlarını korur', () => {
    const product: BarcodeNutritionProduct = {
      barcode: '8690605031121',
      productName: 'Bitter Whey Protein Bar',
      brand: 'FitBar',
      caloriesPer100g: 365,
      proteinPer100g: 33.3,
      carbsPer100g: 31,
      fatPer100g: 11.2,
      servingSizeGrams: 60,
      servingLabel: '1 bar (60 g)',
      source: 'catalog',
    };

    const scaled = computeScaledMacros(product, 60);
    expect(scaled).toEqual({
      grams: 60,
      portionLabel: '1 bar (60 g)',
      calories: 219,
      proteinG: 20,
      carbsG: 19,
      fatG: 7,
    });

    const mealPayload = buildMealInputFromBarcodeProduct(
      product,
      150,
      'Ara Öğün',
      '2026-12-03'
    );
    expect(mealPayload.portionLabel).toBe('150 g');
    expect(mealPayload.calories).toBe(548);
    expect(mealPayload.notes).toContain('Barkod: 8690605031121');
    expect(mealPayload.foodName.length).toBeLessThanOrEqual(120);
  });

  it('lookupPackagedFoodByBarcode sunucu yanıtı, özel kullanıcı kaydı ve katalog yedeklemesini sırayla çözer', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            found: true,
            product: {
              barcode: '3017620422003',
              productName: 'Kremalı Fındık Ezmesi',
              brand: 'TestMarka',
              caloriesPer100g: 539,
              proteinPer100g: 6.3,
              carbsPer100g: 57.5,
              fatPer100g: 30.9,
              servingSizeGrams: 15,
              servingLabel: '15 g',
              source: 'openfoodfacts',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ found: false }), { status: 404 })
      );

    const apiResult = await lookupPackagedFoodByBarcode('3017620422003', {
      uid: 'u1',
      authToken: 'tok',
    });
    expect(apiResult.found).toBe(true);
    expect(apiResult.product?.source).toBe('openfoodfacts');
    expect(apiResult.product?.productName).toBe('Kremalı Fındık Ezmesi');

    // Sunucu 404 dönse bile yerel katalogdaki ürün bulunmalı
    const catalogFallback = await lookupPackagedFoodByBarcode('8690504065104', {
      uid: 'u1',
      authToken: 'tok',
    });
    expect(catalogFallback.found).toBe(true);
    expect(catalogFallback.product?.source).toBe('catalog');

    // Kullanıcının özel kaydettiği ürün ağ çağrısı yapmadan öncelikli gelir
    saveCustomBarcodeProduct('u1', {
      barcode: '9998887776661',
      productName: 'Özel Yulaf Barım',
      caloriesPer100g: 410,
      proteinPer100g: 18,
      carbsPer100g: 52,
      fatPer100g: 14,
      servingSizeGrams: 50,
      servingLabel: '50 g',
      source: 'custom',
    });
    const customHit = await lookupPackagedFoodByBarcode('9998887776661', {
      uid: 'u1',
      authToken: 'tok',
    });
    expect(customHit.found).toBe(true);
    expect(customHit.product?.source).toBe('custom');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it('DailyWaterWidget hızlı kap ekleme, özel ml girişi, geri alma ve hedef tamamlama durumunu yönetir', async () => {
    const onAdjustWater = vi.fn().mockResolvedValue(true);
    const onSetWaterAmount = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <DailyWaterWidget
        dailyWaterMl={1250}
        waterTargetMl={2500}
        waterBusy={false}
        onAdjustWater={onAdjustWater}
        onSetWaterAmount={onSetWaterAmount}
      />
    );

    expect(screen.getByTestId('water-liters-readout')).toHaveTextContent(
      '1.25 L'
    );
    expect(screen.getByText(/Hedefe 1250 ml kaldı/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /500 ml.*Matara/i }));
    await waitFor(() => expect(onAdjustWater).toHaveBeenCalledWith(500));

    fireEvent.change(screen.getByLabelText(/Özel su miktarı/i), {
      target: { value: '350' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ekle' }));
    await waitFor(() => expect(onAdjustWater).toHaveBeenCalledWith(350));

    fireEvent.click(screen.getByLabelText(/250 ml geri al/i));
    await waitFor(() => expect(onAdjustWater).toHaveBeenCalledWith(-250));

    rerender(
      <DailyWaterWidget
        dailyWaterMl={2500}
        waterTargetMl={2500}
        waterBusy={false}
        onAdjustWater={onAdjustWater}
        onSetWaterAmount={onSetWaterAmount}
      />
    );
    expect(
      screen.getByText(/Günlük su hedefine ulaştın!/i)
    ).toBeInTheDocument();
  });

  it('BarcodeScannerModal elle barkod sorgulayıp porsiyonu ölçekleyerek öğünü doğrudan kaydeder', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          found: true,
          product: {
            barcode: '8690504065104',
            productName: 'Yüksek Proteinli Kakaolu Süt',
            brand: 'SporMarka',
            caloriesPer100g: 60,
            proteinPer100g: 10,
            carbsPer100g: 5,
            fatPer100g: 0.5,
            servingSizeGrams: 330,
            servingLabel: '1 şişe (330 ml)',
            source: 'openfoodfacts',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const onSaveMeal = vi.fn().mockResolvedValue(true);
    const onPrefillForm = vi.fn();
    const onClose = vi.fn();

    render(
      <BarcodeScannerModal
        isOpen
        selectedDate="2026-12-03"
        saving={false}
        onClose={onClose}
        onSaveMeal={onSaveMeal}
        onPrefillForm={onPrefillForm}
      />
    );

    fireEvent.change(screen.getByLabelText(/Paketli ürün barkod numarası/i), {
      target: { value: '8690504065104' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Ürünü Bul' }));

    await waitFor(() => {
      expect(screen.getByTestId('barcode-found-product')).toBeInTheDocument();
    });

    const foundCard = screen.getByTestId('barcode-found-product');
    expect(foundCard).toHaveTextContent('Yüksek Proteinli Kakaolu Süt');

    fireEvent.change(screen.getByLabelText(/Tüketilen Miktar/i), {
      target: { value: '200' },
    });
    expect(foundCard).toHaveTextContent('120 kcal');

    fireEvent.click(
      screen.getByRole('button', { name: 'Öğünü Doğrudan Kaydet' })
    );

    await waitFor(() => {
      expect(onSaveMeal).toHaveBeenCalledWith(
        expect.objectContaining({
          mealType: 'Ara Öğün',
          calories: 120,
          proteinG: 20,
          loggedDate: '2026-12-03',
          portionLabel: '200 g',
        })
      );
    });
    expect(onClose).toHaveBeenCalled();
  });
});
