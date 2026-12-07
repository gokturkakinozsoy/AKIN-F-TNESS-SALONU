export type SupportedLang = 'tr' | 'en';

export interface RouteSeoMetadata {
  title: string;
  description: string;
  path: string;
  robots: string;
  ogType: 'website' | 'article';
}

const SITE_NAME = 'Akın Fitness Salonu';
const DEFAULT_ORIGIN = 'https://akinfitness.com';

const ROUTE_META_MAP: Record<
  string,
  Record<SupportedLang, Omit<RouteSeoMetadata, 'path'>>
> = {
  '/': {
    tr: {
      title: 'Akın Fitness Salonu — Üyelik, Kayıt ve Akıllı Rehber',
      description:
        'Kayıt olmadan önce salonumuzu tanı, hedeflerine en uygun spor aletlerini keşfet ve sana özel antrenman rotanı oluştur.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Akın Fitness Gym — Membership, Smart Equipment Guide & AI Plans',
      description:
        'Explore our gym floor, inspect smart equipment guides, build AI workout plans, and check membership packages before joining.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/kesfet': {
    tr: {
      title: 'Topluluk Antrenman Rotaları — Keşfet | Akın Fitness Salonu',
      description:
        'Üyelerin ve antrenörlerin paylaştığı güç, hipertrofi, yağ yakımı ve kardiyo antrenman rutinlerini incele ve uygula.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Community Workout Routines — Explore | Akın Fitness Gym',
      description:
        'Browse strength, hypertrophy, fat-loss, and conditioning workout routines shared by members and trainers.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/rutin': {
    tr: {
      title: 'Antrenman Rutini Detayı | Akın Fitness Salonu',
      description:
        'Ekipman listesi, set/tekrar adımları ve antrenör onaylı çalışma rehberi ile paylaşılan antrenman rutini.',
      robots: 'index, follow',
      ogType: 'article',
    },
    en: {
      title: 'Workout Routine Details | Akın Fitness Gym',
      description:
        'Detailed shared workout plan including equipment list, exercise steps, sets, and rest intervals.',
      robots: 'index, follow',
      ogType: 'article',
    },
  },
  '/ders-programi': {
    tr: {
      title: 'Grup Ders Programı ve Canlı Doluluk | Akın Fitness Salonu',
      description:
        'Anlık salon doluluk oranını görüntüle, haftalık stüdyo ders programını incele ve grup derslerine kontenjan dolmadan kayıt ol.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Group Class Schedule & Live Occupancy | Akın Fitness Gym',
      description:
        'Check live gym occupancy, browse the weekly studio class schedule, and book your spot before capacity fills.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/uyelik': {
    tr: {
      title: 'Üyelik Paketleri ve QR Giriş | Akın Fitness Salonu',
      description:
        'Aylık, 3 aylık ve yıllık salon üyelik paketlerini incele, QR kod ile hızlı turnike girişi yap ve devamlılığını takip et.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Membership Packages & QR Check-In | Akın Fitness Gym',
      description:
        'Compare flexible gym membership plans, generate your instant QR check-in pass, and track gym attendance.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/beslenme': {
    tr: {
      title: 'Beslenme ve Kalori Takip Modülü | Akın Fitness Salonu',
      description:
        'Günlük kalori hedefi, protein-karbonhidrat-yağ makroları, su takibi ve hedefe özel beslenme önerileri.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Nutrition & Calorie Tracker | Akın Fitness Gym',
      description:
        'Track daily calorie goals, protein/carbs/fat macros, hydration intake, and personalized meal suggestions.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/on-kayit': {
    tr: {
      title: 'Ücretsiz Ön Kayıt ve Deneme Randevusu | Akın Fitness Salonu',
      description:
        'Hedefine ve seviyene göre 1 dakikalık ön kayıt oluştur, salonumuzu ücretsiz deneyimle ve tanışma randevunu planla.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Free Pre-Registration & Trial Visit | Akın Fitness Gym',
      description:
        'Book a complimentary gym tour and onboarding session tailored to your fitness goal and experience level.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/kvkk': {
    tr: {
      title: 'KVKK Aydınlatma Metni ve Veri Hakları | Akın Fitness Salonu',
      description:
        '6698 sayılı KVKK kapsamında kişisel veri işleme amaçları, açık rıza tercihleri ve hesap/veri silme haklarınız.',
      robots: 'index, follow',
      ogType: 'website',
    },
    en: {
      title: 'Privacy Notice & Data Rights (KVKK) | Akın Fitness Gym',
      description:
        'Learn how personal data is processed under Law No. 6698, manage consent settings, or request account deletion.',
      robots: 'index, follow',
      ogType: 'website',
    },
  },
  '/giris': {
    tr: {
      title: 'Üye Girişi | Akın Fitness Salonu',
      description: 'Akın Fitness Salonu üye hesabınıza giriş yapın.',
      robots: 'noindex, nofollow',
      ogType: 'website',
    },
    en: {
      title: 'Member Sign In | Akın Fitness Gym',
      description: 'Sign in to your Akın Fitness Gym member account.',
      robots: 'noindex, nofollow',
      ogType: 'website',
    },
  },
  '/kayit': {
    tr: {
      title: 'Yeni Üye Kaydı | Akın Fitness Salonu',
      description: 'Akın Fitness Salonu dijital rehberine ücretsiz kaydolun.',
      robots: 'noindex, nofollow',
      ogType: 'website',
    },
    en: {
      title: 'Create Account | Akın Fitness Gym',
      description: 'Create your free Akın Fitness Gym digital member account.',
      robots: 'noindex, nofollow',
      ogType: 'website',
    },
  },
  '/private': {
    tr: {
      title: 'Üye Paneli | Akın Fitness Salonu',
      description:
        'Antrenman kayıtlarınız, profil ayarlarınız ve size özel salon yönetim araçları.',
      robots: 'noindex, nofollow',
      ogType: 'website',
    },
    en: {
      title: 'Member Workspace | Akın Fitness Gym',
      description:
        'Your workout tracker, profile settings, and gym management dashboard.',
      robots: 'noindex, nofollow',
      ogType: 'website',
    },
  },
};

export function resolveRouteSeoMeta(
  pathname: string,
  lang: SupportedLang = 'tr'
): RouteSeoMetadata {
  const cleanPath = pathname.split('?')[0].split('#')[0] || '/';

  if (cleanPath.startsWith('/rutin/')) {
    const base = ROUTE_META_MAP['/rutin'][lang];
    return { ...base, path: cleanPath };
  }

  const privatePrefixes = [
    '/profil',
    '/antrenmanlarim',
    '/paylas',
    '/favoriler',
    '/yonetim',
    '/antrenor',
    '/sifremi-unuttum',
  ];
  if (privatePrefixes.some((prefix) => cleanPath.startsWith(prefix))) {
    return { ...ROUTE_META_MAP['/private'][lang], path: cleanPath };
  }

  const matchedKey =
    Object.keys(ROUTE_META_MAP).find(
      (key) => key !== '/' && key !== '/rutin' && key !== '/private' && cleanPath.startsWith(key)
    ) || '/';

  return {
    ...ROUTE_META_MAP[matchedKey][lang],
    path: cleanPath,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectRouteSeoIntoHtml(
  html: string,
  pathname: string,
  origin: string = DEFAULT_ORIGIN,
  lang: SupportedLang = 'tr'
): string {
  const meta = resolveRouteSeoMeta(pathname, lang);
  const safeTitle = escapeHtmlAttr(meta.title);
  const safeDesc = escapeHtmlAttr(meta.description);
  const safeRobots = escapeHtmlAttr(meta.robots);
  const safeUrl = escapeHtmlAttr(`${origin.replace(/\/$/, '')}${meta.path}`);
  const safeImage = escapeHtmlAttr(`${origin.replace(/\/$/, '')}/og-image.png`);

  let output = html;
  output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
  output = output.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${safeDesc}" />`
  );
  output = output.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${safeRobots}" />`
  );
  output = output.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${safeTitle}" />`
  );
  output = output.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${safeDesc}" />`
  );
  output = output.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:type" content="${meta.ogType}" />`
  );
  output = output.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${safeUrl}" />`
  );
  output = output.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${safeImage}" />`
  );
  output = output.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${safeTitle}" />`
  );
  output = output.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${safeDesc}" />`
  );
  output = output.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${safeImage}" />`
  );
  output = output.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${safeUrl}" />`
  );
  output = output.replace(
    /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:site_name" content="${escapeHtmlAttr(SITE_NAME)}" />`
  );

  return output;
}
