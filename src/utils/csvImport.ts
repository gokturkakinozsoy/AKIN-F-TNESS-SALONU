import { z } from 'zod';
import type {
  GoalId,
  GroupClassCategory,
  GymDayOfWeek,
  LevelType,
  MembershipPackageDoc,
  MembershipPackageId,
  RoutineCategory,
} from '../types/fitness';
import { getTurkeyDateStr } from './membershipHelpers';

export type CsvImportTargetType =
  | 'groupClasses'
  | 'sharedRoutines'
  | 'membershipPackages';

export const MAX_CSV_IMPORT_ROWS = 100;

export interface CsvGroupClassRow {
  classId?: string;
  title: string;
  category: GroupClassCategory;
  instructorName: string;
  dayOfWeek: GymDayOfWeek;
  classDate: string;
  startTime: string;
  durationMin: number;
  studioRoom: string;
  level: LevelType;
  capacity: number;
  isActive: boolean;
  description?: string;
}

export interface CsvSharedRoutineRow {
  title: string;
  category: RoutineCategory;
  durationMin: number;
  targetDays: number;
  goal?: GoalId;
  equipments: string[];
  steps: string[];
  status: 'taslak' | 'onay bekliyor' | 'yayında';
}

export type CsvMembershipPackageRow = Omit<
  MembershipPackageDoc,
  'updatedBy' | 'updatedAt'
>;

export type ParsedCsvValidatedRow =
  | CsvGroupClassRow
  | CsvSharedRoutineRow
  | CsvMembershipPackageRow;

export interface CsvImportValidationResult<T = ParsedCsvValidatedRow> {
  targetType: CsvImportTargetType;
  headers: string[];
  totalRows: number;
  validRows: T[];
  errors: Array<{ rowNumber: number; message: string }>;
}

function stripCsvInjectionPrefix(val: string): string {
  const trimmed = val.trim();
  if (/^'[=+\-@\t\r]/.test(trimmed)) {
    return trimmed.slice(1).trim();
  }
  return trimmed;
}

function detectDelimiter(headerLine: string): ';' | ',' {
  let semicolons = 0;
  let commas = 0;
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ';') semicolons += 1;
      else if (ch === ',') commas += 1;
    }
  }
  return semicolons >= commas ? ';' : ',';
}

function parseCsvLine(line: string, delimiter: ';' | ','): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(stripCsvInjectionPrefix(current));
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(stripCsvInjectionPrefix(current));
  return cells;
}

export function parseCsvText(rawText: string): {
  headers: string[];
  rows: string[][];
} {
  const cleaned = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleaned.split('\n').filter((l) => l.trim().length > 0);
  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseCsvLine(lines[0], delimiter);
  const rows = lines.slice(1).map((line) => parseCsvLine(line, delimiter));
  return { headers, rows };
}

function normalizeHeaderKey(header: string): string {
  return header
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '');
}

function parseBooleanCell(raw: string | undefined, defaultVal = true): boolean {
  if (!raw || !raw.trim()) return defaultVal;
  const v = raw.trim().toLocaleLowerCase('tr-TR');
  if (['hayır', 'hayir', 'false', '0', 'pasif', 'no'].includes(v)) return false;
  if (['evet', 'true', '1', 'aktif', 'yes'].includes(v)) return true;
  return defaultVal;
}

function splitListCell(raw: string | undefined, allowComma = false): string[] {
  if (!raw) return [];
  const sep = raw.includes('|') || !allowComma ? '|' : ',';
  return raw
    .split(sep)
    .map((item) => item.trim())
    .filter(Boolean);
}

const groupClassRowSchema = z.object({
  classId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_-]{3,80}$/, 'classId yalnızca harf, rakam, _ veya - içermelidir.')
    .optional()
    .or(z.literal('')),
  title: z.string().trim().min(2, 'Ders adı en az 2 karakter olmalıdır.').max(100),
  category: z.enum(['Pilates', 'Spinning', 'HIIT', 'Yoga', 'Kuvvet', 'Fonksiyonel']),
  instructorName: z.string().trim().min(2, 'Eğitmen adı zorunludur.').max(100),
  dayOfWeek: z.enum([
    'Pazartesi',
    'Salı',
    'Çarşamba',
    'Perşembe',
    'Cuma',
    'Cumartesi',
    'Pazar',
  ]),
  classDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih YYYY-AA-GG formatında olmalıdır.'),
  startTime: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}$/, 'Saat SS:DD formatında olmalıdır.'),
  durationMin: z.coerce.number().int().min(15).max(180),
  studioRoom: z.string().trim().min(2, 'Stüdyo/alan zorunludur.').max(80),
  level: z.enum(['Başlangıç', 'Orta', 'İleri']),
  capacity: z.coerce.number().int().min(1).max(60),
  isActive: z.boolean(),
  description: z.string().trim().max(300).optional(),
});

const sharedRoutineRowSchema = z.object({
  title: z.string().trim().min(2, 'Program başlığı en az 2 karakter olmalıdır.').max(120),
  category: z.enum(['Isınma', 'Kardiyo', 'Kuvvet', 'Esneklik']),
  durationMin: z.coerce.number().int().min(1).max(600),
  targetDays: z.coerce.number().int().min(1).max(30),
  goal: z
    .enum(['baslangic', 'kilo-verme', 'kas-gelistirme', 'form-koruma'])
    .optional(),
  equipments: z
    .array(z.string().trim().min(1).max(100))
    .min(2, 'En az 2 ekipman girilmelidir.')
    .max(20),
  steps: z
    .array(z.string().trim().min(1).max(300))
    .min(2, 'En az 2 uygulama adımı girilmelidir.')
    .max(25),
  status: z.enum(['taslak', 'onay bekliyor', 'yayında']),
});

const membershipPackageRowSchema = z.object({
  packageId: z.enum(['monthly', 'quarterly', 'semiannual', 'yearly']),
  name: z.string().trim().min(2, 'Paket adı en az 2 karakter olmalıdır.').max(80),
  durationMonths: z.coerce
    .number()
    .int()
    .refine((v): v is 1 | 3 | 6 | 12 => [1, 3, 6, 12].includes(v), {
      message: 'Süre yalnızca 1, 3, 6 veya 12 ay olabilir.',
    }),
  priceTry: z.coerce.number().min(1).max(500000),
  description: z.string().trim().max(240),
  features: z
    .array(z.string().trim().min(1).max(100))
    .min(1, 'En az 1 özellik girilmelidir.')
    .max(10),
  isActive: z.boolean(),
});

function buildRowObject(headers: string[], cells: string[]): Record<string, string> {
  const obj: Record<string, string> = {};
  headers.forEach((h, idx) => {
    const key = normalizeHeaderKey(h);
    if (key) {
      obj[key] = cells[idx] ?? '';
    }
  });
  return obj;
}

function pick(row: Record<string, string>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== '') return row[k];
  }
  return '';
}

export function validateAndParseCsvImport(
  targetType: CsvImportTargetType,
  csvText: string
): CsvImportValidationResult {
  const { headers, rows } = parseCsvText(csvText);

  if (headers.length === 0 || rows.length === 0) {
    return {
      targetType,
      headers,
      totalRows: 0,
      validRows: [],
      errors: [
        {
          rowNumber: 1,
          message: 'CSV dosyasında başlık satırı ve en az bir veri satırı bulunmalıdır.',
        },
      ],
    };
  }

  const limitedRows = rows.slice(0, MAX_CSV_IMPORT_ROWS);
  const validRows: ParsedCsvValidatedRow[] = [];
  const errors: Array<{ rowNumber: number; message: string }> = [];

  if (rows.length > MAX_CSV_IMPORT_ROWS) {
    errors.push({
      rowNumber: MAX_CSV_IMPORT_ROWS + 2,
      message: `Tek seferde en fazla ${MAX_CSV_IMPORT_ROWS} satır içe aktarılabilir; kalan satırlar atlandı.`,
    });
  }

  limitedRows.forEach((cells, idx) => {
    const rowNumber = idx + 2;
    const raw = buildRowObject(headers, cells);

    if (targetType === 'groupClasses') {
      const candidate = {
        classId: pick(raw, ['classid', 'dersid', 'id']) || undefined,
        title: pick(raw, ['title', 'dersadi', 'baslik', 'ad']),
        category: pick(raw, ['category', 'kategori']),
        instructorName: pick(raw, ['instructorname', 'egitmen', 'egitmenadi', 'hoca']),
        dayOfWeek: pick(raw, ['dayofweek', 'gun']),
        classDate: pick(raw, ['classdate', 'tarih']) || getTurkeyDateStr(),
        startTime: pick(raw, ['starttime', 'saat', 'baslangicsaati']),
        durationMin: pick(raw, ['durationmin', 'sure', 'suredk']),
        studioRoom: pick(raw, ['studioroom', 'studyo', 'salon', 'oda']),
        level: pick(raw, ['level', 'seviye']) || 'Başlangıç',
        capacity: pick(raw, ['capacity', 'kontenjan', 'kapasite']),
        isActive: parseBooleanCell(pick(raw, ['isactive', 'aktif']), true),
        description: pick(raw, ['description', 'aciklama']),
      };
      const parsed = groupClassRowSchema.safeParse(candidate);
      if (!parsed.success) {
        errors.push({
          rowNumber,
          message: parsed.error.issues.map((i) => i.message).join(' · '),
        });
      } else {
        validRows.push({
          ...parsed.data,
          classId: parsed.data.classId || undefined,
        });
      }
      return;
    }

    if (targetType === 'sharedRoutines') {
      const goalRaw = pick(raw, ['goal', 'hedef']);
      const statusRaw = pick(raw, ['status', 'durum']) || 'yayında';
      const candidate = {
        title: pick(raw, ['title', 'baslik', 'programadi']),
        category: pick(raw, ['category', 'kategori']),
        durationMin: pick(raw, ['durationmin', 'sure', 'suredk']),
        targetDays: pick(raw, ['targetdays', 'haftalikgun', 'gun']),
        goal: goalRaw ? (goalRaw as GoalId) : undefined,
        equipments: splitListCell(
          pick(raw, ['equipments', 'ekipmanlar', 'ekipman']),
          true
        ),
        steps: splitListCell(
          pick(raw, ['steps', 'adimlar', 'hareketler']),
          false
        ),
        status: statusRaw as 'taslak' | 'onay bekliyor' | 'yayında',
      };
      const parsed = sharedRoutineRowSchema.safeParse(candidate);
      if (!parsed.success) {
        errors.push({
          rowNumber,
          message: parsed.error.issues.map((i) => i.message).join(' · '),
        });
      } else {
        validRows.push(parsed.data);
      }
      return;
    }

    const candidate = {
      packageId: pick(raw, ['packageid', 'paketid', 'id']) as MembershipPackageId,
      name: pick(raw, ['name', 'paketadi', 'ad']),
      durationMonths: pick(raw, ['durationmonths', 'sureay', 'ay']),
      priceTry: pick(raw, ['pricetry', 'fiyat', 'ucret']),
      description: pick(raw, ['description', 'aciklama']),
      features: splitListCell(
        pick(raw, ['features', 'ozellikler']),
        false
      ),
      isActive: parseBooleanCell(pick(raw, ['isactive', 'aktif']), true),
    };
    const parsed = membershipPackageRowSchema.safeParse(candidate);
    if (!parsed.success) {
      errors.push({
        rowNumber,
        message: parsed.error.issues.map((i) => i.message).join(' · '),
      });
    } else {
      validRows.push({
        packageId: parsed.data.packageId,
        name: parsed.data.name,
        durationMonths: parsed.data.durationMonths,
        priceTry: parsed.data.priceTry,
        description: parsed.data.description,
        features: parsed.data.features,
        isActive: parsed.data.isActive,
      });
    }
  });

  return {
    targetType,
    headers,
    totalRows: limitedRows.length,
    validRows,
    errors,
  };
}

export function getCsvTemplateContent(targetType: CsvImportTargetType): {
  filename: string;
  content: string;
} {
  const today = getTurkeyDateStr();
  if (targetType === 'groupClasses') {
    const lines = [
      'title;category;instructorName;dayOfWeek;classDate;startTime;durationMin;studioRoom;level;capacity;isActive;description',
      `Sabah Core Pilates;Pilates;Selin Kaya;Pazartesi;${today};09:30;50;Stüdyo A;Başlangıç;14;Evet;Nefes ve omurga stabilitesi odaklı temel seans`,
      `Akşam HIIT Metcon;HIIT;Caner Yılmaz;Çarşamba;${today};19:00;45;Fonksiyonel Alan;Orta;16;Evet;Yüksek tempolu istasyon antrenmanı`,
    ];
    return {
      filename: 'akin-fitness-grup-dersleri-sablon.csv',
      content: '\uFEFF' + lines.join('\r\n'),
    };
  }

  if (targetType === 'sharedRoutines') {
    const lines = [
      'title;category;durationMin;targetDays;goal;equipments;steps;status',
      'Başlangıç Üst Vücut Dengesi;Kuvvet;40;3;baslangic;Lat Pulldown Makinesi|Göğüs Pres Makinesi;5 dk hafif kürek ısınması|Lat Pulldown 3x12 tekrar|Chest Press 3x12 tekrar;yayında',
      'Sabah Esneklik Akışı;Esneklik;25;4;form-koruma;Esneme Matı|Köpük Rulo;Kedi-Deve omurga mobilizasyonu 2 dk|Kalça fleksörü esnetme 2x45 sn;yayında',
    ];
    return {
      filename: 'akin-fitness-programlar-sablon.csv',
      content: '\uFEFF' + lines.join('\r\n'),
    };
  }

  const lines = [
    'packageId;name;durationMonths;priceTry;description;features;isActive',
    'monthly;Aylık Standart Üyelik;1;1490;Esnek aylık salon erişimi;Tüm salon ekipmanları|QR hızlı giriş|Kişisel gelişim takibi;Evet',
    'quarterly;3 Aylık Gelişim Paketi;3;3990;Ölçüm ve grup dersi destekli dönem paketi;Tüm salon ekipmanları|Aylık vücut ölçümü|Haftalık 2 grup dersi;Evet',
  ];
  return {
    filename: 'akin-fitness-paketler-sablon.csv',
    content: '\uFEFF' + lines.join('\r\n'),
  };
}
