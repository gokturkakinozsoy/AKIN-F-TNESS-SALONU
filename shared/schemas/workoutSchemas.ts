import { z } from 'zod';

export const ALLOWED_GOALS = [
  'baslangic',
  'kilo-verme',
  'kas-gelistirme',
  'form-koruma',
] as const;

export const ALLOWED_LEVELS = ['Başlangıç', 'Orta', 'İleri'] as const;

export const ALLOWED_CATEGORIES = [
  'Isınma',
  'Kardiyo',
  'Kuvvet',
  'Esneklik',
] as const;

export const ALLOWED_ROUTINE_STATUSES = [
  'taslak',
  'onay bekliyor',
  'yayında',
  'reddedildi',
] as const;

export function sanitizeRoutineText(input: string, maxLength: number): string {
  return input
    .replace(/[\u0000-\u001F\u007F<>`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export const SharedRoutineFormSchema = z.object({
  title: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 120))
    .refine((v) => v.length >= 2, {
      message: 'Antrenman adı en az 2 karakter olmalıdır.',
    }),
  durationMin: z
    .number({ message: 'Geçerli bir süre girin.' })
    .int('Antrenman süresi tam sayı olmalıdır.')
    .min(1, 'Süre 1 ile 600 dakika arasında olmalıdır.')
    .max(600, 'Süre 1 ile 600 dakika arasında olmalıdır.'),
  targetDays: z
    .number({ message: 'Geçerli bir gün sayısı girin.' })
    .int('Haftalık gün sayısı tam sayı olmalıdır.')
    .min(1, 'Haftalık gün sayısı 1 ile 7 arasında olmalıdır.')
    .max(7, 'Haftalık gün sayısı 1 ile 7 arasında olmalıdır.'),
  category: z.enum(ALLOWED_CATEGORIES),
  goal: z.enum(ALLOWED_GOALS),
  equipments: z
    .array(
      z
        .string()
        .transform((v) => sanitizeRoutineText(v, 100))
        .refine((v) => v.length >= 1, {
          message: 'Ekipman adı boş olamaz.',
        })
    )
    .min(2, 'En az 2 spor aleti ekleyin.')
    .max(20, 'En fazla 20 spor aleti ekleyebilirsiniz.'),
  steps: z
    .array(
      z
        .string()
        .transform((v) => sanitizeRoutineText(v, 300))
        .refine((v) => v.length >= 1, {
          message: 'Adım açıklaması boş olamaz.',
        })
    )
    .min(2, 'En az 2 antrenman adımı yazın.')
    .max(25, 'En fazla 25 antrenman adımı ekleyebilirsiniz.'),
  weekNumber: z
    .number()
    .int('Hafta numarası tam sayı olmalıdır.')
    .min(1, 'Hafta numarası en az 1 olabilir.')
    .max(52, 'Hafta numarası en fazla 52 olabilir.')
    .optional(),
});

export type SharedRoutineFormValues = z.infer<typeof SharedRoutineFormSchema>;

export const PreRegistrationFormSchema = z.object({
  fullName: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 100))
    .refine((v) => v.length >= 2, {
      message: 'Ad soyad en az 2 karakter olmalıdır.',
    }),
  phone: z
    .string()
    .transform((v) => v.trim().slice(0, 30))
    .refine((v) => v.replace(/\D/g, '').length >= 10, {
      message: 'Lütfen en az 10 haneli geçerli bir telefon numarası girin.',
    }),
  email: z
    .string()
    .transform((v) => v.trim().slice(0, 120))
    .refine(
      (v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      {
        message: 'Lütfen geçerli bir e-posta adresi girin veya boş bırakın.',
      }
    ),
  goal: z.enum(ALLOWED_GOALS),
  level: z.enum(ALLOWED_LEVELS),
  preferredTime: z.string().min(2).max(100),
  appointmentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  appointmentSlot: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  timezone: z.string().min(2).max(40).optional(),
  slotId: z.string().min(10).max(160).optional(),
  kvkkConsent: z.boolean().refine((val) => val === true, {
    message: 'Başvuruyu göndermek için KVKK aydınlatma metnini onaylayın.',
  }),
});

export type PreRegistrationFormValues = z.infer<
  typeof PreRegistrationFormSchema
>;

export const AppointmentNotificationSchema = z.object({
  recipientUserId: z
    .string()
    .trim()
    .refine((v) => v === '' || /^[a-zA-Z0-9_\-]{1,128}$/.test(v), {
      message: 'Geçersiz alıcı kullanıcı kimliği.',
    })
    .optional()
    .default(''),
  recipientName: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 100))
    .refine((v) => v.length >= 1, { message: 'Alıcı adı zorunludur.' }),
  recipientEmail: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Geçersiz e-posta adresi.',
    })
    .optional()
    .default(''),
  recipientPhone: z.string().trim().max(30).optional().default(''),
  eventType: z.enum([
    'approved',
    'rejected',
    'rescheduled',
    'cancelled',
    'dues_reminder',
  ]),
  appointmentDate: z.string().trim().max(40).optional().default(''),
  appointmentTime: z.string().trim().max(60).optional().default(''),
  timezone: z.string().trim().max(40).optional().default('Europe/Istanbul'),
  notes: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 300))
    .optional()
    .default(''),
  senderName: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 100))
    .optional()
    .default('Akın Fitness Salonu'),
});

export type AppointmentNotificationPayload = z.infer<
  typeof AppointmentNotificationSchema
>;

export const PushNotificationDispatchSchema = z.object({
  recipientUserId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_\-]{1,128}$/, 'Geçersiz alıcı kullanıcı kimliği.'),
  title: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 120))
    .refine((v) => v.length >= 2, { message: 'Bildirim başlığı zorunludur.' }),
  body: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 300))
    .refine((v) => v.length >= 2, { message: 'Bildirim içeriği zorunludur.' }),
  url: z
    .string()
    .trim()
    .max(120)
    .refine((v) => v.startsWith('/'), {
      message: 'Yalnızca uygulama içi göreli yol desteklenir.',
    })
    .optional()
    .default('/profil'),
  tag: z.string().trim().max(80).optional().default('akin-fitness-push'),
});

export type PushNotificationDispatchPayload = z.infer<
  typeof PushNotificationDispatchSchema
>;

export const LoginFormSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Lütfen e-posta adresinizi girin.')
    .email('Lütfen geçerli bir e-posta adresi girin.'),
  password: z.string().min(1, 'Lütfen şifrenizi girin.'),
});

export type LoginFormValues = z.infer<typeof LoginFormSchema>;

export const RegisterFormSchema = z.object({
  name: z
    .string()
    .transform((v) => sanitizeRoutineText(v, 100))
    .refine((v) => v.length >= 2, {
      message: 'Ad soyad en az 2 karakter olmalıdır.',
    }),
  email: z
    .string()
    .trim()
    .min(1, 'E-posta zorunludur.')
    .email('Lütfen geçerli bir e-posta adresi girin.'),
  password: z
    .string()
    .min(8, 'Şifre en az 8 karakter olmalıdır.')
    .max(128, 'Şifre en fazla 128 karakter olabilir.'),
  consent: z.boolean().refine((val) => val === true, {
    message: 'Devam etmek için aydınlatma metni onay kutusunu işaretleyin.',
  }),
});

export type RegisterFormValues = z.infer<typeof RegisterFormSchema>;

export const PaymentCheckoutSchema = z.object({
  provider: z.enum(['stripe', 'iyzico']),
  purpose: z.enum(['membership', 'aidat']),
  packageId: z.enum(['monthly', 'quarterly', 'semiannual', 'yearly']),
  pendingPaymentId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_\-]{3,128}$/, 'Geçersiz aidat ödeme kimliği.')
    .optional(),
});

export type PaymentCheckoutPayload = z.infer<typeof PaymentCheckoutSchema>;

export const PaymentVerifySchema = z.object({
  provider: z.enum(['stripe', 'iyzico']),
  sessionId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_\-]{6,200}$/, 'Geçersiz Stripe oturum kimliği.')
    .optional(),
  token: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_\-]{6,200}$/, 'Geçersiz iyzico işlem belirteci.')
    .optional(),
});

export type PaymentVerifyPayload = z.infer<typeof PaymentVerifySchema>;
