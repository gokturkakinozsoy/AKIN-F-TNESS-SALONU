import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  ArrowRight,
  Check,
  Copy,
  Code2,
  X,
  Compass,
  Sliders,
  UserCheck,
  Calendar,
  Bookmark,
  Plus,
  ShieldCheck,
  Dumbbell,
  Heart,
  User as UserIcon,
  LogOut,
  Sparkles,
  ArrowUp,
} from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import RegisterPage from './RegisterPage';
import LoginPage from './LoginPage';
import ForgotPasswordPage from './ForgotPasswordPage';
import FavoritesPage from './FavoritesPage';
import ProfilePage from './ProfilePage';
import ShareWorkoutPage from './ShareWorkoutPage';
import MyWorkoutsPage, { type SharedRoutineDoc } from './MyWorkoutsPage';
import ExplorePage from './ExplorePage';
import AdminPanelPage from './AdminPanelPage';
import PreRegistrationPage from './PreRegistrationPage';
import AiRoutineGeneratorModal from './AiRoutineGeneratorModal';
import heroFitnessGymImg from './assets/images/hero_fitness_gym_1792835357927.jpg';
import equipmentStrengthImg from './assets/images/equipment_strength_machines_1792835358931.jpg';
import equipmentCardioImg from './assets/images/equipment_cardio_zone_1792835360430.jpg';

// Equipment & Interactive Guide Data
interface EquipmentItem {
  id: string;
  name: string;
  zone: string;
  targetMuscle: string;
  level: 'Başlangıç' | 'Orta' | 'İleri';
  goal: ('baslangic' | 'kilo-verme' | 'kas-gelistirme' | 'form-koruma')[];
  duration: string;
  sets: string;
  howToUse: string;
  safetyTip: string;
  image: string;
}

const EQUIPMENT_LIST: EquipmentItem[] = [
  {
    id: 'cable-crossover',
    name: 'Dual Adjustable Pulley (Kablo İstasyonu)',
    zone: 'Fonksiyonel Güç Alanı',
    targetMuscle: 'Göğüs, Sırt ve Omuz Kompleksi',
    level: 'Başlangıç',
    goal: ['baslangic', 'kas-gelistirme', 'form-koruma'],
    duration: '12 dk',
    sets: '3 Set × 12 Tekrar',
    howToUse: 'Makaraları göğüs hizasına sabitleyin. Gövdenizi dik tutarak kollarınızı kontrollü bir yay çizerek önde birleştirin.',
    safetyTip: 'Ağırlığı bırakırken ani hareketlerden kaçının; omuz eklemini korumak için dirseklerinizi hafif bükülü tutun.',
    image: equipmentStrengthImg
  },
  {
    id: 'curved-treadmill',
    name: 'Eğimli Performans Koşu Bandı',
    zone: 'Kardiyo & Dayanıklılık Alanı',
    targetMuscle: 'Alt Gövde & Kardiyovasküler Sistem',
    level: 'Başlangıç',
    goal: ['baslangic', 'kilo-verme', 'form-koruma'],
    duration: '15 dk',
    sets: 'Arana / Tempo Yürüyüşü',
    howToUse: 'Motor içermez; adımlarınızı bandın ön kısmına bastıkça hızlanır, geriye çekildikçe yavaşlarsınız. Doğal koşu mekaniğini destekler.',
    safetyTip: 'İlk kullanımda yan tutamaklardan destek alarak denge merkezinizi bulun ve dik duruşunuzu koruyun.',
    image: equipmentCardioImg
  },
  {
    id: 'chest-press-selectorized',
    name: 'Biyomekanik Chest Press Makinesi',
    zone: 'İzole Kuvvet Alanı',
    targetMuscle: 'Pektoral (Göğüs) ve Ön Omuz',
    level: 'Başlangıç',
    goal: ['baslangic', 'kas-gelistirme'],
    duration: '10 dk',
    sets: '3 Set × 10-12 Tekrar',
    howToUse: 'Koltuk yüksekliğini tutamaklar göğüs ortasına gelecek şekilde ayarlayın. Sırtınızı mindere tam yaslayarak ileri doğru itin.',
    safetyTip: 'İtiş sonunda dirseklerinizi tamamen kilitlemeyin ve nefes vererek kuvvet uygulayın.',
    image: equipmentStrengthImg
  },
  {
    id: 'water-rower',
    name: 'Su Dirençli Kürek Ergometresi',
    zone: 'Kardiyo & Dayanıklılık Alanı',
    targetMuscle: 'Tüm Vücut (%84 Kas Grubu Aktif)',
    level: 'Orta',
    goal: ['kilo-verme', 'form-koruma', 'kas-gelistirme'],
    duration: '12 dk',
    sets: '3 × 500m Tempo',
    howToUse: 'Önce bacaklarınızla itin, ardından gövdenizi hafifçe geriye yatırıp kollarınızı göğüs kafesinin altına doğru çekin.',
    safetyTip: 'Belinizi kamburlaştırmayın; çekiş gücünün büyük kısmını kollarınızdan değil bacaklarınızdan alın.',
    image: equipmentCardioImg
  }
];

const GOALS = [
  { id: 'baslangic', label: 'Spora Yeni Başlıyorum', desc: 'Güvenli form, temel adaptasyon ve doğru alet alışkanlığı' },
  { id: 'kilo-verme', label: 'Yağ Yakımı & Kondisyon', desc: 'Kalori açığı, metabolik hız ve yüksek enerji tüketimi' },
  { id: 'kas-gelistirme', label: 'Kas Gelişimi & Kuvvet', desc: 'Hipertrofi odaklı direnç makineleri ve kademeli yüklenme' },
  { id: 'form-koruma', label: 'Form Koruma & Zindelik', desc: 'Dengeli tüm vücut akışı ve hareketlilik' }
] as const;

type GoalId = typeof GOALS[number]['id'];

const FAQ_ITEMS = [
  {
    question: 'Üye olmadan önce uygulamayı kullanabilir miyim?',
    answer: 'Evet! Salonumuzu, ekipmanlarımızı ve örnek antrenman rotalarını üye olmadan önce ücretsiz keşfedebilirsin.'
  },
  {
    question: 'Spor aletlerinin nasıl kullanılacağını öğrenebilir miyim?',
    answer: 'Kesinlikle. Uygulamamız hedefinize göre hangi aletleri kullanmanız gerektiğini ve doğru formları size gösterir.'
  },
  {
    question: 'Ön kayıt yaptırdığımda ne oluyor?',
    answer: 'Ekibimiz seninle iletişime geçerek sana özel salon turu ve tanıtım seansı planlıyor.'
  },
  {
    question: 'Kendime uygun antrenman programını nasıl seçeceğim?',
    answer: 'Uygulama içindeki etkileşimli adımları takip ederek fitness seviyene uygun programı saniyeler içinde oluşturabilirsin.'
  }
];

const STANDALONE_HTML_CODE = `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Akın Fitness Salonu — Üyelik, Kayıt ve Akıllı Rehber</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg-deep: #121416;
      --bg-surface: #1a1d20;
      --bg-elevated: #22262a;
      --accent: #00ff66;
      --accent-muted: #10b981;
      --text-main: #e2e8f0;
      --text-muted: #94a3b8;
      --border: rgba(255, 255, 255, 0.08);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; font-family: 'Plus Jakarta Sans', sans-serif; background: var(--bg-deep); color: var(--text-main); line-height: 1.6; }
    .container { max-width: 1200px; margin: 0 auto; padding: 0 24px; }
    h1, h2 { font-family: 'Barlow Condensed', sans-serif; letter-spacing: 0.01em; line-height: 1.1; }
    header { position: sticky; top: 0; z-index: 50; background: rgba(18, 20, 22, 0.9); backdrop-filter: blur(12px); border-bottom: 1px solid var(--border); }
    .nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 32px; height: 72px; }
    .brand { font-family: 'Barlow Condensed', sans-serif; font-size: 1.5rem; font-weight: 700; color: var(--text-main); text-decoration: none; white-space: nowrap; }
    .nav-links { display: flex; gap: 28px; list-style: none; }
    .nav-links a { color: var(--text-muted); text-decoration: none; font-size: 0.9rem; font-weight: 500; transition: color 0.15s; white-space: nowrap; }
    .nav-links a:hover { color: var(--accent); }
    .btn-primary { display: inline-flex; align-items: center; justify-content: center; gap: 8px; background: var(--accent); color: #121416; font-weight: 700; font-size: 0.9rem; padding: 12px 24px; border-radius: 8px; text-decoration: none; border: none; cursor: pointer; transition: transform 0.15s, opacity 0.15s; white-space: nowrap; }
    .btn-primary:hover { transform: translateY(-1px); opacity: 0.94; }
    section { padding: 88px 0; border-bottom: 1px solid var(--border); }
    .hero { padding: 96px 0; background: radial-gradient(circle at 80% 20%, rgba(0, 255, 102, 0.08), transparent 45%); }
    .hero h1 { font-size: clamp(2.5rem, 5vw, 4rem); margin-bottom: 20px; max-width: 780px; }
    .hero p { font-size: 1.15rem; color: var(--text-muted); max-width: 640px; margin-bottom: 32px; }
    .section-title { font-size: clamp(1.85rem, 3.5vw, 2.75rem); margin-bottom: 16px; }
    .section-sub { color: var(--text-muted); max-width: 680px; margin-bottom: 48px; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 24px; }
    .grid-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 24px; }
    .card { background: var(--bg-surface); border: 1px solid var(--border); border-radius: 12px; padding: 28px; transition: border-color 0.2s; }
    .card:hover { border-color: rgba(0, 255, 102, 0.35); }
    .step-num { font-family: 'Barlow Condensed', sans-serif; font-size: 1.25rem; color: var(--accent); font-weight: 700; margin-bottom: 10px; display: block; }
    .card h3 { font-size: 1.2rem; margin-bottom: 10px; color: var(--text-main); }
    .card p { color: var(--text-muted); font-size: 0.95rem; }
    .faq-item { background: var(--bg-surface); border: 1px solid var(--border); border-radius: 10px; margin-bottom: 14px; overflow: hidden; }
    .faq-btn { width: 100%; text-align: left; padding: 20px 24px; background: none; border: none; color: var(--text-main); font-size: 1.05rem; font-weight: 600; cursor: pointer; display: flex; justify-content: space-between; align-items: center; }
    .faq-content { padding: 0 24px 20px; color: var(--text-muted); display: none; }
    .faq-item.active .faq-content { display: block; }
    .form-box { background: var(--bg-surface); border: 1px solid var(--border); border-radius: 14px; padding: 36px; max-width: 640px; }
    .form-group { margin-bottom: 20px; }
    .form-group label { display: block; font-size: 0.875rem; margin-bottom: 8px; color: var(--text-main); font-weight: 500; }
    .form-group input, .form-group select { width: 100%; padding: 12px 16px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg-deep); color: var(--text-main); font-size: 0.95rem; }
    footer { padding: 56px 0; background: var(--bg-deep); color: var(--text-muted); font-size: 0.9rem; }
    @media (max-width: 768px) { .nav-links { display: none; } section { padding: 64px 0; } }
  </style>
${'</head>'}
<body>
  <header>
    <div class="container nav-bar">
      <a href="#" class="brand">AKIN FİTNESS SALONU</a>
      <ul class="nav-links">
        <li><a href="#hakkinda">Hakkında</a></li>
        <li><a href="#kimler-icin">Kimler İçin?</a></li>
        <li><a href="#yol-haritasi">Yol Haritası</a></li>
        <li><a href="#kazanimlar">Kazanımlar</a></li>
        <li><a href="#sss">S.S.S.</a></li>
      </ul>
      <a href="#on-kayit" class="btn-primary">Ön Kayıt Ol</a>
    </div>
  </header>

  <section class="hero">
    <div class="container">
      <h1>Akın Fitness Salonu ile Spora Güçlü Bir Başlangıç Yap</h1>
      <p>Kayıt olmadan önce salonumuzu tanı, hedeflerine en uygun spor aletlerini keşfet ve sana özel antrenman rotanı oluştur.</p>
      <a href="#on-kayit" class="btn-primary">Ön Kayıt Ol</a>
    </div>
  </section>

  <section id="hakkinda">
    <div class="container">
      <h2 class="section-title">Site Hakkında</h2>
      <p class="section-sub">Akın Fitness Salonu, spor salonuna ilk kez adım atarken yaşanan belirsizliği ortadan kaldırmak için tasarlandı. Modern ekipman rehberimiz ve akıllı rota planlayıcımız sayesinde salona gelmeden önce hangi aletin ne işe yaradığını öğrenebilir, kendi seviyene uygun çalışma düzenini kolayca keşfedebilirsin. Teknolojik ve samimi yaklaşımımızla sporu karmaşık bir zorunluluk olmaktan çıkarıp, herkes için net, anlaşılır ve keyifli bir alışkanlığa dönüştürüyoruz.</p>
    </div>
  </section>

  <section id="kimler-icin">
    <div class="container">
      <h2 class="section-title">Kimler İçin?</h2>
      <div class="grid-3">
        <div class="card">
          <h3>Spora Yeni Başlayanlar</h3>
          <p>Hangi aleti nasıl kullanacağını bilmeyen, rehberliğe ihtiyaç duyanlar.</p>
        </div>
        <div class="card">
          <h3>Hedefe Yönelik Çalışanlar</h3>
          <p>Kilo verme, kas yapma veya form koruma gibi net hedefleri olanlar.</p>
        </div>
        <div class="card">
          <h3>Zamanını Verimli Kullanmak İsteyenler</h3>
          <p>Salona gelmeden antrenman programını ve kullanacağı ekipmanları planlamak isteyenler.</p>
        </div>
      </div>
    </div>
  </section>

  <section id="yol-haritasi">
    <div class="container">
      <h2 class="section-title">Yol Haritası ve Program</h2>
      <div class="grid-4">
        <div class="card">
          <span class="step-num">01. Aşama</span>
          <h3>Statik Tanıtım & Alet İnceleme</h3>
          <p>Salonun ekipmanlarını ve kullanım alanlarını keşfet.</p>
        </div>
        <div class="card">
          <span class="step-num">02. Aşama</span>
          <h3>Etkileşimli Hedef Belirleme</h3>
          <p>Kendi fitness seviyeni ve hedefini seç.</p>
        </div>
        <div class="card">
          <span class="step-num">03. Aşama</span>
          <h3>Veritabanı Entegrasyonu & Profil</h3>
          <p>Üyelik kaydını oluştur, programını profilinde sakla.</p>
        </div>
        <div class="card">
          <span class="step-num">04. Aşama</span>
          <h3>Yapay Zekâ Destekli Koçluk</h3>
          <p>Sana özel günlük antrenman ve alet önerileri al.</p>
        </div>
      </div>
    </div>
  </section>

  <section id="kazanimlar">
    <div class="container">
      <h2 class="section-title">Kazanımlar</h2>
      <div class="grid-4">
        <div class="card">
          <h3>Bilinçli Antrenman</h3>
          <p>Sakatlanma riskini azaltan doğru alet kullanımı.</p>
        </div>
        <div class="card">
          <h3>Kişiselleştirilmiş Deneyim</h3>
          <p>Seviyene ve hedefine uygun özel programlar.</p>
        </div>
        <div class="card">
          <h3>Zaman Tasarrufu</h3>
          <p>Ne yapacağını bilerek salona adım atma kolaylığı.</p>
        </div>
        <div class="card">
          <h3>Yüksek Motivasyon</h3>
          <p>Gelişimini ve hedeflerini adım adım takip etme imkanı.</p>
        </div>
      </div>
    </div>
  </section>

  <section id="sss">
    <div class="container">
      <h2 class="section-title">Sık Sorulan Sorular</h2>
      <div class="faq-list">
        <div class="faq-item active">
          <button class="faq-btn">Üye olmadan önce uygulamayı kullanabilir miyim? <span>+</span></button>
          <div class="faq-content">Evet! Salonumuzu, ekipmanlarımızı ve örnek antrenman rotalarını üye olmadan önce ücretsiz keşfedebilirsin.</div>
        </div>
        <div class="faq-item">
          <button class="faq-btn">Spor aletlerinin nasıl kullanılacağını öğrenebilir miyim? <span>+</span></button>
          <div class="faq-content">Kesinlikle. Uygulamamız hedefinize göre hangi aletleri kullanmanız gerektiğini ve doğru formları size gösterir.</div>
        </div>
        <div class="faq-item">
          <button class="faq-btn">Ön kayıt yaptırdığımda ne oluyor? <span>+</span></button>
          <div class="faq-content">Ekibimiz seninle iletişime geçerek sana özel salon turu ve tanıtım seansı planlıyor.</div>
        </div>
        <div class="faq-item">
          <button class="faq-btn">Kendime uygun antrenman programını nasıl seçeceğim? <span>+</span></button>
          <div class="faq-content">Uygulama içindeki etkileşimli adımları takip ederek fitness seviyene uygun programı saniyeler içinde oluşturabilirsin.</div>
        </div>
      </div>
    </div>
  </section>

  <section id="on-kayit">
    <div class="container">
      <h2 class="section-title">Ön Kayıt ve Salon Tanıtım Randevusu</h2>
      <div class="form-box">
        <form id="regForm">
          <div class="form-group">
            <label for="fullName">Ad Soyad</label>
            <input type="text" id="fullName" required placeholder="Örn: Ahmet Yılmaz" />
          </div>
          <div class="form-group">
            <label for="phone">Telefon Numarası</label>
            <input type="tel" id="phone" required placeholder="05XX XXX XX XX" />
          </div>
          <div class="form-group">
            <label for="goal">Öncelikli Hedefin</label>
            <select id="goal">
              <option value="baslangic">Spora Yeni Başlıyorum</option>
              <option value="kilo-verme">Kilo Verme & Kondisyon</option>
              <option value="kas-gelistirme">Kas Yapma & Kuvvet</option>
              <option value="form-koruma">Form Koruma</option>
            </select>
          </div>
          <button type="submit" class="btn-primary">Ön Kaydı Tamamla</button>
          <p id="formMsg" style="margin-top:16px; color:var(--accent); display:none;">Ön kaydın alındı! Ekibimiz salon turu için seninle iletişime geçecek.</p>
        </form>
      </div>
    </div>
  </section>

  <footer>
    <div class="container">
      <p><strong>Akın Fitness Salonu</strong> — Atatürk Bulvarı No: 142, Merkez | Tel: (0212) 555 01 99 | iletisim@akinfitness.com</p>
      <p style="margin-top:8px;">© 2026 Akın Fitness Salonu. Tüm hakları saklıdır.</p>
    </div>
  </footer>

  <script>
    document.querySelectorAll('.faq-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        btn.parentElement.classList.toggle('active');
      });
    });
    document.getElementById('regForm').addEventListener('submit', function(e) {
      e.preventDefault();
      document.getElementById('formMsg').style.display = 'block';
      this.reset();
    });
  ${'</script>'}
</body>
</html>`;

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [currentView, setCurrentView] = useState<
    | 'main'
    | 'explore'
    | 'login'
    | 'register'
    | 'forgot-password'
    | 'favorites'
    | 'profile'
    | 'share-workout'
    | 'my-workouts'
    | 'admin-panel'
    | 'pre-register'
  >('main');
  const [editingRoutine, setEditingRoutine] = useState<SharedRoutineDoc | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<GoalId>('baslangic');
  const [selectedLevel, setSelectedLevel] = useState<'Başlangıç' | 'Orta' | 'İleri'>('Başlangıç');
  const [activeEquipment, setActiveEquipment] = useState<EquipmentItem>(EQUIPMENT_LIST[0]);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userInitInProgressRef = useRef<string | null>(null);

  // Firestore synced state for logged-in user
  const [userRole, setUserRole] = useState<'kullanici' | 'yonetici'>('kullanici');
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [togglingFavId, setTogglingFavId] = useState<string | null>(null);
  const [profileHeightCm, setProfileHeightCm] = useState<number>(175);
  const [profileWeightKg, setProfileWeightKg] = useState<number>(72);
  const [profileWeeklyDays, setProfileWeeklyDays] = useState<number>(3);

  // Pre-registration form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [preferredTime, setPreferredTime] = useState('Akşam (18:00 - 21:00)');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formError, setFormError] = useState('');
  const [savingAppointment, setSavingAppointment] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3000);
  };

  // Sayfa görünümü değiştiğinde otomatik olarak en üste pürüzsüz kaydır
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentView]);

  // Ana sayfada belirli mesafe kaydırıldığında yukarı çık butonunu göster
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 450);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (user) {
        if (!fullName && user.displayName) setFullName(user.displayName);
        if (!email && user.email) setEmail(user.email);
      } else {
        setFavoriteIds([]);
        setUserRole('kullanici');
        userInitInProgressRef.current = null;
      }
    });
    return () => unsubscribe();
  }, []);

  // Giriş yapmış kullanıcının profilini (ve rol alanını) ve favorilerini Firestore'dan dinle
  useEffect(() => {
    if (!authReady || !currentUser) return;

    const uid = currentUser.uid;
    const userDocPath = `users/${uid}`;
    const userDocRef = doc(db, 'users', uid);

    const unsubUser = onSnapshot(
      userDocRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.rol === 'yonetici' || data.rol === 'kullanici') {
            setUserRole(data.rol);
          } else {
            setUserRole('kullanici');
            // Mevcut kayıtta rol alanı yoksa yalnızca bir kez varsayılan "kullanici" olarak tamamla
            if (userInitInProgressRef.current !== uid) {
              userInitInProgressRef.current = uid;
              const fallbackName = (
                data.displayName ||
                currentUser.displayName ||
                currentUser.email?.split('@')[0] ||
                'Üye'
              ).slice(0, 100);
              try {
                await setDoc(userDocRef, {
                  userId: uid,
                  displayName: fallbackName,
                  rol: 'kullanici',
                  goal: (data.goal as GoalId) || 'baslangic',
                  level: data.level || 'Başlangıç',
                  heightCm: typeof data.heightCm === 'number' ? data.heightCm : 175,
                  weightKg: typeof data.weightKg === 'number' ? data.weightKg : 72,
                  weeklyDays: typeof data.weeklyDays === 'number' ? data.weeklyDays : 3,
                  updatedAt: serverTimestamp(),
                });
              } catch (err) {
                handleFirestoreError(err, OperationType.WRITE, userDocPath);
              }
            }
          }

          if (data.goal) {
            setSelectedGoal(data.goal as GoalId);
            const firstMatch = EQUIPMENT_LIST.find((eq) =>
              eq.goal.includes(data.goal as GoalId)
            );
            if (firstMatch) setActiveEquipment(firstMatch);
          }
          if (data.level) setSelectedLevel(data.level);
          if (typeof data.heightCm === 'number') setProfileHeightCm(data.heightCm);
          if (typeof data.weightKg === 'number') setProfileWeightKg(data.weightKg);
          if (typeof data.weeklyDays === 'number') setProfileWeeklyDays(data.weeklyDays);
        } else {
          // Kullanıcının users koleksiyonunda kaydı yoksa yalnızca bir kez varsayılan rol: "kullanici" ile oluştur
          setUserRole('kullanici');
          if (userInitInProgressRef.current !== uid) {
            userInitInProgressRef.current = uid;
            const defaultDisplayName = (
              currentUser.displayName ||
              currentUser.email?.split('@')[0] ||
              'Üye'
            ).slice(0, 100);
            try {
              await setDoc(userDocRef, {
                userId: uid,
                displayName: defaultDisplayName,
                rol: 'kullanici',
                goal: 'baslangic',
                level: 'Başlangıç',
                heightCm: 175,
                weightKg: 72,
                weeklyDays: 3,
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, userDocPath);
            }
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userDocPath);
      }
    );

    const favPath = `users/${currentUser.uid}/favorites`;
    const favQuery = query(
      collection(db, favPath),
      where('userId', '==', currentUser.uid)
    );
    const unsubFavs = onSnapshot(
      favQuery,
      (snapshot) => {
        const ids: string[] = [];
        snapshot.forEach((docSnap) => ids.push(docSnap.id));
        setFavoriteIds(ids);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, favPath);
      }
    );

    return () => {
      unsubUser();
      unsubFavs();
    };
  }, [authReady, currentUser]);

  // Adres çubuğundan (/yonetici, /yonetici-paneli, /admin veya #yonetici, #yonetici-paneli, #admin) giriş kontrolü ve korunan sayfalar
  useEffect(() => {
    if (!authReady) return;

    const checkUrlAndGuard = () => {
      const path = window.location.pathname.toLowerCase();
      const hash = window.location.hash.toLowerCase();
      const isTryingAdminUrl =
        path === '/yonetici' ||
        path === '/yonetici-paneli' ||
        path === '/admin' ||
        hash === '#yonetici' ||
        hash === '#yonetici-paneli' ||
        hash === '#admin';

      if (isTryingAdminUrl) {
        if (currentUser && userRole === 'yonetici') {
          setCurrentView('admin-panel');
        } else {
          // Yönetici olmayan biri adresi yazarak girmeye çalışırsa ana sayfaya yönlendir
          window.history.replaceState(null, '', '/');
          setCurrentView('main');
        }
        return;
      }

      if (
        currentView === 'admin-panel' &&
        (!currentUser || userRole !== 'yonetici')
      ) {
        window.history.replaceState(null, '', '/');
        setCurrentView('main');
        return;
      }

      if (
        !currentUser &&
        (currentView === 'favorites' ||
          currentView === 'profile' ||
          currentView === 'share-workout' ||
          currentView === 'my-workouts')
      ) {
        setCurrentView('login');
      }
    };

    checkUrlAndGuard();
    window.addEventListener('hashchange', checkUrlAndGuard);
    window.addEventListener('popstate', checkUrlAndGuard);
    return () => {
      window.removeEventListener('hashchange', checkUrlAndGuard);
      window.removeEventListener('popstate', checkUrlAndGuard);
    };
  }, [authReady, currentUser, currentView, userRole]);

  // Kullanıcı menüsü dışına tıklandığında veya Escape tuşuna basıldığında kapat
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setIsUserMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleProtectedNavigation = (
    targetView:
      | 'favorites'
      | 'profile'
      | 'share-workout'
      | 'my-workouts'
      | 'admin-panel'
  ) => {
    setIsUserMenuOpen(false);
    if (!currentUser) {
      setCurrentView('login');
      return;
    }
    if (targetView === 'admin-panel' && userRole !== 'yonetici') {
      setCurrentView('main');
      return;
    }
    setCurrentView(targetView);
  };

  const handleLogout = async () => {
    setIsUserMenuOpen(false);
    try {
      await signOut(auth);
      setCurrentView('main');
    } catch (error) {
      console.error('Çıkış yapılırken hata oluştu:', error);
    }
  };

  // Kullanıcının seçtiği hedefi hem ekranda güncelle hem de giriş yapmışsa Firestore profiline kaydet
  const handleSelectGoal = async (newGoal: GoalId) => {
    setSelectedGoal(newGoal);
    const firstMatch = EQUIPMENT_LIST.find((eq) => eq.goal.includes(newGoal));
    if (firstMatch) setActiveEquipment(firstMatch);

    if (currentUser) {
      const userDocPath = `users/${currentUser.uid}`;
      const displayName = (
        currentUser.displayName ||
        currentUser.email?.split('@')[0] ||
        'Üye'
      ).slice(0, 100);
      try {
        await setDoc(doc(db, 'users', currentUser.uid), {
          userId: currentUser.uid,
          displayName,
          rol: userRole,
          goal: newGoal,
          level: selectedLevel,
          heightCm: profileHeightCm,
          weightKg: profileWeightKg,
          weeklyDays: profileWeeklyDays,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userDocPath);
      }
    }
  };

  // Spor aletini Favorilere ekle / çıkar (Firestore users/{userId}/favorites/{equipmentId})
  const handleToggleFavorite = async (item: EquipmentItem) => {
    if (!currentUser) {
      setCurrentView('login');
      return;
    }

    const isFav = favoriteIds.includes(item.id);
    const docPath = `users/${currentUser.uid}/favorites/${item.id}`;
    setTogglingFavId(item.id);

    try {
      if (isFav) {
        await deleteDoc(doc(db, 'users', currentUser.uid, 'favorites', item.id));
        showToast(`${item.name} favorilerden çıkarıldı`);
      } else {
        await setDoc(doc(db, 'users', currentUser.uid, 'favorites', item.id), {
          userId: currentUser.uid,
          equipmentId: item.id,
          name: item.name.slice(0, 120),
          zone: item.zone.slice(0, 100),
          targetMuscle: item.targetMuscle.slice(0, 120),
          sets: item.sets.slice(0, 80),
          duration: item.duration.slice(0, 40),
          createdAt: serverTimestamp(),
        });
        showToast(`⭐ ${item.name} favorilerinize eklendi`);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        isFav ? OperationType.DELETE : OperationType.CREATE,
        docPath
      );
    } finally {
      setTogglingFavId(null);
    }
  };

  const filteredEquipment = EQUIPMENT_LIST.filter((item) =>
    item.goal.includes(selectedGoal)
  );

  const handleScrollToRegister = (goalOverride?: GoalId) => {
    if (goalOverride) {
      handleSelectGoal(goalOverride);
    }
    setCurrentView('pre-register');
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(STANDALONE_HTML_CODE);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  if (currentView === 'login') {
    return (
      <LoginPage
        onSuccess={() => setCurrentView('main')}
        onGoToRegister={() => setCurrentView('register')}
        onForgotPassword={() => setCurrentView('forgot-password')}
      />
    );
  }

  if (currentView === 'forgot-password') {
    return <ForgotPasswordPage onBackToLogin={() => setCurrentView('login')} />;
  }

  if (currentView === 'register') {
    return (
      <RegisterPage
        onSuccess={() => {
          setCurrentUser(auth.currentUser);
          setCurrentView('main');
        }}
      />
    );
  }

  // Giriş yapılmadan Favorilerim, Profilim, Antrenman paylaş veya Antrenmanlarım açılmak istenirse doğrudan Giriş yap ekranını göster
  if (
    (currentView === 'favorites' ||
      currentView === 'profile' ||
      currentView === 'share-workout' ||
      currentView === 'my-workouts') &&
    !currentUser
  ) {
    return (
      <LoginPage
        onSuccess={() => setCurrentView('main')}
        onGoToRegister={() => setCurrentView('register')}
        onForgotPassword={() => setCurrentView('forgot-password')}
      />
    );
  }

  const userDisplayName =
    currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Üye';

  return (
    <div className="min-h-screen bg-[#121416] text-[#e2e8f0] flex flex-col">
      {/* Top Bar Contract - Seçenek 1: 3 Bölgeli Düzen ve Kullanıcı Açılır Menüsü */}
      <header className="sticky top-0 z-40 bg-[#121416]/90 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-6 h-18 flex items-center justify-between gap-6">
          {/* Sol Bölge: Logo */}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setIsUserMenuOpen(false);
              window.history.replaceState(null, '', '/');
              setCurrentView('main');
            }}
            className="font-display text-2xl font-bold tracking-wide text-[#e2e8f0] hover:text-[#00ff66] transition-colors whitespace-nowrap shrink-0"
          >
            AKIN FİTNESS SALONU
          </a>

          {/* Orta Bölge: Ana Gezinme */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#94a3b8]">
            <button
              type="button"
              onClick={() => {
                setIsUserMenuOpen(false);
                window.history.replaceState(null, '', '/');
                setCurrentView('main');
              }}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currentView === 'main'
                  ? 'text-[#00ff66] font-semibold'
                  : 'text-[#e2e8f0] hover:text-[#00ff66]'
              }`}
            >
              Ana Sayfa
            </button>
            <button
              type="button"
              onClick={() => {
                setIsUserMenuOpen(false);
                setCurrentView('explore');
              }}
              className={`transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currentView === 'explore'
                  ? 'text-[#00ff66] font-semibold'
                  : 'text-[#e2e8f0] hover:text-[#00ff66]'
              }`}
            >
              Keşfet
            </button>

            <button
              type="button"
              onClick={() => {
                setIsUserMenuOpen(false);
                setIsAiModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#00ff66]/10 text-[#00ff66] border border-[#00ff66]/30 hover:bg-[#00ff66] hover:text-[#121416] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Akıllı Plan (AI)</span>
            </button>

            {currentView === 'main' && (
              <>
                <span className="h-4 w-px bg-white/10" aria-hidden="true" />
                <a
                  href="#hakkinda"
                  className="hover:text-[#00ff66] transition-colors whitespace-nowrap shrink-0"
                >
                  Hakkında
                </a>
                <a
                  href="#yol-haritasi"
                  className="hover:text-[#00ff66] transition-colors whitespace-nowrap shrink-0"
                >
                  Yol Haritası
                </a>
                <a
                  href="#sss"
                  className="hover:text-[#00ff66] transition-colors whitespace-nowrap shrink-0"
                >
                  S.S.S.
                </a>
              </>
            )}
          </nav>

          {/* Sağ Bölge: Hızlı Aksiyon ve Kullanıcı Açılır Menüsü */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsUserMenuOpen(false);
                setCurrentView('explore');
              }}
              className={`md:hidden text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                currentView === 'explore'
                  ? 'text-[#00ff66] font-semibold'
                  : 'text-[#e2e8f0] hover:text-[#00ff66]'
              }`}
            >
              Keşfet
            </button>

            {!currentUser ? (
              <button
                type="button"
                onClick={() => setCurrentView('login')}
                className="px-5 py-2.5 text-sm font-semibold text-[#121416] bg-[#00ff66] rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Giriş yap
              </button>
            ) : (
              <div className="flex items-center gap-3">
                {/* Hızlı Aksiyon: + Antrenman Paylaş */}
                <button
                  type="button"
                  onClick={() => {
                    setEditingRoutine(null);
                    handleProtectedNavigation('share-workout');
                  }}
                  className={`hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    currentView === 'share-workout'
                      ? 'bg-[#00ff66] text-[#121416]'
                      : 'bg-[#00ff66]/10 text-[#00ff66] border border-[#00ff66]/30 hover:bg-[#00ff66] hover:text-[#121416]'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Antrenman Paylaş</span>
                </button>

                {/* Kullanıcı Açılır Menüsü (Dropdown) */}
                <div className="relative" ref={userMenuRef}>
                  <button
                    type="button"
                    onClick={() => setIsUserMenuOpen((prev) => !prev)}
                    aria-expanded={isUserMenuOpen}
                    className={`flex items-center gap-2.5 pl-2.5 pr-3 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                      isUserMenuOpen ||
                      currentView === 'my-workouts' ||
                      currentView === 'favorites' ||
                      currentView === 'profile' ||
                      currentView === 'admin-panel'
                        ? 'bg-[#1a1d20] border-[#00ff66]/40 text-[#e2e8f0]'
                        : 'bg-[#1a1d20]/80 border-white/10 text-[#e2e8f0] hover:border-white/20'
                    }`}
                  >
                    <span className="w-7 h-7 rounded-md bg-[#00ff66]/15 border border-[#00ff66]/30 text-[#00ff66] font-display font-bold text-xs flex items-center justify-center uppercase shrink-0">
                      {userDisplayName.charAt(0)}
                    </span>
                    <span className="text-sm font-semibold max-w-[130px] truncate">
                      {userDisplayName}
                    </span>
                    {userRole === 'yonetici' && (
                      <span
                        title="Yönetici"
                        className="w-2 h-2 rounded-full bg-[#00ff66] shrink-0"
                      />
                    )}
                    <ChevronDown
                      className={`w-4 h-4 text-[#94a3b8] transition-transform duration-200 ${
                        isUserMenuOpen ? 'rotate-180 text-[#00ff66]' : ''
                      }`}
                    />
                  </button>

                  {isUserMenuOpen && (
                    <div className="absolute right-0 mt-2 w-60 bg-[#1a1d20] border border-white/10 rounded-xl shadow-2xl py-2 z-50">
                      {/* Kullanıcı Başlığı */}
                      <div className="px-4 py-2.5 border-b border-white/[0.08]">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-[#e2e8f0] truncate">
                            {userDisplayName}
                          </p>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                              userRole === 'yonetici'
                                ? 'bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/30'
                                : 'bg-white/[0.06] text-[#94a3b8]'
                            }`}
                          >
                            {userRole === 'yonetici' ? 'Yönetici' : 'Üye'}
                          </span>
                        </div>
                        {currentUser.email && (
                          <p className="text-xs text-[#94a3b8] truncate mt-0.5">
                            {currentUser.email}
                          </p>
                        )}
                      </div>

                      <div className="py-1.5">
                        {userRole === 'yonetici' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleProtectedNavigation('admin-panel')
                            }
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                              currentView === 'admin-panel'
                                ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                                : 'text-[#00ff66] hover:bg-white/[0.05]'
                            }`}
                          >
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>Yönetici paneli</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            setIsAiModalOpen(true);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-[#00ff66] hover:bg-white/[0.05] transition-colors cursor-pointer"
                        >
                          <Sparkles className="w-4 h-4 shrink-0" />
                          <span>Akıllı Plan Asistanı (AI)</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleProtectedNavigation('my-workouts')
                          }
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            currentView === 'my-workouts'
                              ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                              : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                          }`}
                        >
                          <Dumbbell className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                          <span>Antrenmanlarım</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoutine(null);
                            handleProtectedNavigation('share-workout');
                          }}
                          className={`sm:hidden w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            currentView === 'share-workout'
                              ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                              : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                          }`}
                        >
                          <Plus className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                          <span>Antrenman paylaş</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleProtectedNavigation('favorites')}
                          className={`w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            currentView === 'favorites'
                              ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                              : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Heart className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                            <span>Favorilerim</span>
                          </span>
                          {favoriteIds.length > 0 && (
                            <span className="text-xs font-semibold px-1.5 py-0.5 rounded bg-white/[0.08] text-[#e2e8f0]">
                              {favoriteIds.length}
                            </span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleProtectedNavigation('profile')}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                            currentView === 'profile'
                              ? 'bg-[#00ff66]/15 text-[#00ff66] font-semibold'
                              : 'text-[#e2e8f0] hover:bg-white/[0.05] hover:text-[#00ff66]'
                          }`}
                        >
                          <UserIcon className="w-4 h-4 shrink-0 text-[#94a3b8]" />
                          <span>Profilim</span>
                        </button>
                      </div>

                      <div className="border-t border-white/[0.08] pt-1.5">
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 shrink-0" />
                          <span>Çıkış Yap</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {currentView === 'explore' ? (
        <ExplorePage
          currentUser={currentUser}
          onGoHome={() => setCurrentView('main')}
          onGoToLogin={() => setCurrentView('login')}
          onGoToShareWorkout={() => {
            setEditingRoutine(null);
            handleProtectedNavigation('share-workout');
          }}
        />
      ) : currentView === 'admin-panel' &&
        currentUser &&
        userRole === 'yonetici' ? (
        <AdminPanelPage
          user={currentUser}
          adminDisplayName={userDisplayName}
          onGoHome={() => {
            window.history.replaceState(null, '', '/');
            setCurrentView('main');
          }}
        />
      ) : currentView === 'pre-register' ? (
        <PreRegistrationPage
          currentUser={currentUser}
          userRole={userRole}
          selectedGoal={selectedGoal}
          selectedLevel={selectedLevel}
          profileHeightCm={profileHeightCm}
          profileWeightKg={profileWeightKg}
          profileWeeklyDays={profileWeeklyDays}
          onSelectGoal={handleSelectGoal}
          onSelectLevel={setSelectedLevel}
          onGoHome={() => setCurrentView('main')}
        />
      ) : currentView === 'my-workouts' && currentUser ? (
        <MyWorkoutsPage
          user={currentUser}
          onGoToShareWorkout={() => {
            setEditingRoutine(null);
            setCurrentView('share-workout');
          }}
          onEditRoutine={(routine) => {
            setEditingRoutine(routine);
            setCurrentView('share-workout');
          }}
          onGoHome={() => setCurrentView('main')}
        />
      ) : currentView === 'share-workout' && currentUser ? (
        <ShareWorkoutPage
          user={currentUser}
          initialRoutine={editingRoutine}
          onGoHome={() => {
            setEditingRoutine(null);
            setCurrentView('main');
          }}
          onGoToMyWorkouts={() => {
            setEditingRoutine(null);
            setCurrentView('my-workouts');
          }}
        />
      ) : currentView === 'favorites' && currentUser ? (
        <FavoritesPage
          user={currentUser}
          onGoHome={() => setCurrentView('main')}
          onSelectEquipmentInGuide={(equipmentId) => {
            const found = EQUIPMENT_LIST.find((eq) => eq.id === equipmentId);
            if (found) {
              setActiveEquipment(found);
            }
            setCurrentView('main');
            setTimeout(() => {
              document.getElementById('alet-rehberi')?.scrollIntoView({ behavior: 'smooth' });
            }, 50);
          }}
        />
      ) : currentView === 'profile' && currentUser ? (
        <ProfilePage
          user={currentUser}
          onGoHome={() => setCurrentView('main')}
          onLogout={handleLogout}
          onProfileUpdated={(updatedGoal, updatedLevel) => {
            setSelectedGoal(updatedGoal);
            setSelectedLevel(updatedLevel);
            const firstMatch = EQUIPMENT_LIST.find((eq) =>
              eq.goal.includes(updatedGoal)
            );
            if (firstMatch) setActiveEquipment(firstMatch);
          }}
        />
      ) : (
        <main className="flex-1">
        {/* 1. ÜST ALAN (HERO SECTION) */}
        <section className="relative py-16 lg:py-24 border-b border-white/[0.08] overflow-hidden">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Column: Core Proposition */}
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-medium text-[#00ff66] tracking-wide mb-4">
                  Üyelik Öncesi Dijital Salon & Antrenman Rehberi
                </p>

                <h1 className="font-display text-[clamp(2.4rem,4.5vw,3.85rem)] font-bold text-[#e2e8f0] leading-[1.08] tracking-wide mb-6">
                  Akın Fitness Salonu ile Spora Güçlü Bir Başlangıç Yap
                </h1>

                <p className="text-base sm:text-lg text-[#94a3b8] leading-relaxed max-w-[62ch] mb-8">
                  Kayıt olmadan önce salonumuzu tanı, hedeflerine en uygun spor aletlerini keşfet ve sana özel antrenman rotanı oluştur.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    onClick={() => handleScrollToRegister()}
                    className="px-7 py-3.5 bg-[#00ff66] text-[#121416] font-semibold text-base rounded-lg hover:bg-[#10b981] transition-all duration-150 flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Ön Kayıt Ol</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <a
                    href="#alet-rehberi"
                    className="px-6 py-3.5 bg-[#1a1d20] text-[#e2e8f0] border border-white/[0.1] font-medium text-base rounded-lg hover:border-[#00ff66]/50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Aletleri ve Rotanı Keşfet
                  </a>
                </div>

                {/* Unboxed clean metadata line (Zero-Pill Discipline) */}
                <div className="mt-10 pt-8 border-t border-white/[0.08] flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-[#94a3b8]">
                  <span>Ücretsiz Salon Keşfi</span>
                  <span aria-hidden="true">·</span>
                  <span>Adım Adım Ekipman Anlatımı</span>
                  <span aria-hidden="true">·</span>
                  <span>Seviyeye Uygun Rota Planlama</span>
                </div>
              </div>

              {/* Right Column: Hero Visual Carrier */}
              <div className="lg:col-span-5 flex">
                <div className="relative w-full rounded-xl overflow-hidden border border-white/[0.08] bg-[#1a1d20] flex flex-col justify-end min-h-[340px] lg:h-full">
                  <img
                    src={heroFitnessGymImg}
                    alt="Akın Fitness Salonu modern antrenman alanı ve spor ekipmanları"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className=" inset-0 bg-gradient-to-t from-[#121416] via-[#121416]/45 to-transparent relative p-6 mt-auto pt-28">
                    <p className="text-xs text-[#00ff66] font-medium mb-1">
                      Ferah Antrenman İstasyonları · Rehberli Ekipman Düzeni
                    </p>
                    <p className="text-sm text-[#e2e8f0] font-medium">
                      Salona adım atmadan önce tüm istasyonları ve çalışma sıranı buradan incele.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. SİTE HAKKINDA (ABOUT SECTION) */}
        <section id="hakkinda" className="py-20 bg-[#1a1d20] border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#00ff66] mb-2">
                  Yaklaşımımız ve Amacımız
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
                  Spor Yapmayı Herkes İçin Anlaşılır ve Erişilebilir Kılıyoruz
                </h2>
              </div>

              <div className="lg:col-span-7 space-y-5 text-[#e2e8f0]/90 text-base sm:text-lg leading-relaxed">
                <p>
                  Akın Fitness Salonu, spora başlamak isteyen pek çok kişinin yaşadığı &ldquo;Hangi aleti nasıl kullanacağım?&rdquo; veya &ldquo;Nereden başlamalıyım?&rdquo; endişesini ortadan kaldırmak için geliştirilmiş dijital bir rehber ve üyelik platformudur.
                </p>
                <p className="text-[#94a3b8] text-base">
                  Kayıt olmadan önce salonumuzun atmosferini tanımanıza, hedeflerinize en uygun ekipmanları görsel ve anlaşılır açıklamalarla incelemenize olanak tanıyoruz. Teknolojik altyapımız ve samimi rehberlik anlayışımız sayesinde, salona ilk adımınızı attığınız gün ne yapacağınızı tam olarak bilmenin özgüveniyle antrenmanınıza başlayabilirsiniz.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 3. KİMLER İÇİN? (TARGET AUDIENCE SECTION - 3 KART) */}
        <section id="kimler-icin" className="py-20 bg-[#121416] border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#00ff66] mb-2">
                Hedef Kitlemiz
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide mb-3">
                Kimler İçin Tasarlandı?
              </h2>
              <p className="text-[#94a3b8] text-base">
                İster ilk kez bir spor salonuna adım atıyor ol, ister antrenman süreni en verimli şekilde değerlendirmek iste; rehberimiz senin tempona uyum sağlar.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Kart 1 */}
              <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 flex flex-col justify-between hover:border-[#00ff66]/40 transition-colors">
                <div>
                  <div className="text-xs font-medium text-[#00ff66] mb-3">
                    01 · Rehberli Başlangıç
                  </div>
                  <h3 className="text-xl font-semibold text-[#e2e8f0] mb-3">
                    Spora Yeni Başlayanlar
                  </h3>
                  <p className="text-[#94a3b8] text-sm sm:text-base leading-relaxed">
                    Hangi aleti nasıl kullanacağını bilmeyen, doğru duruş ve güvenli başlangıç için net bir rehberliğe ihtiyaç duyanlar.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={() => {
                      handleSelectGoal('baslangic');
                      document.getElementById('alet-rehberi')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[#00ff66] hover:underline flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Başlangıç Aletlerini Gör</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Kart 2 */}
              <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 flex flex-col justify-between hover:border-[#00ff66]/40 transition-colors">
                <div>
                  <div className="text-xs font-medium text-[#00ff66] mb-3">
                    02 · Odaklı İlerleme
                  </div>
                  <h3 className="text-xl font-semibold text-[#e2e8f0] mb-3">
                    Hedefe Yönelik Çalışanlar
                  </h3>
                  <p className="text-[#94a3b8] text-sm sm:text-base leading-relaxed">
                    Kilo verme, kas yapma veya form koruma gibi net hedefleri olan ve bu hedefe doğrudan hizmet eden istasyonları seçmek isteyenler.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={() => {
                      handleSelectGoal('kas-gelistirme');
                      document.getElementById('alet-rehberi')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="text-xs font-semibold text-[#00ff66] hover:underline flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Hedef Rotası Seç</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Kart 3 */}
              <div className="bg-[#1a1d20] border border-white/[0.08] rounded-xl p-7 flex flex-col justify-between hover:border-[#00ff66]/40 transition-colors">
                <div>
                  <div className="text-xs font-medium text-[#00ff66] mb-3">
                    03 · Planlı Antrenman
                  </div>
                  <h3 className="text-xl font-semibold text-[#e2e8f0] mb-3">
                    Zamanını Verimli Kullanmak İsteyenler
                  </h3>
                  <p className="text-[#94a3b8] text-sm sm:text-base leading-relaxed">
                    Salona gelmeden antrenman programını ve kullanacağı ekipmanları planlamak, bekleme yapmadan odaklı çalışmak isteyenler.
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/[0.06]">
                  <button
                    onClick={() => handleScrollToRegister()}
                    className="text-xs font-semibold text-[#00ff66] hover:underline flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Tanıtım Seansı Planla</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. YOL HARİTASI / PROGRAM (4 AŞAMALI KARTLAR) */}
        <section id="yol-haritasi" className="py-20 bg-[#1a1d20] border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#00ff66] mb-2">
                Adım Adım Deneyim Süreci
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide mb-3">
                4 Aşamalı Akıllı Rehber ve Yol Haritası
              </h2>
              <p className="text-[#94a3b8] text-base">
                Salonu ilk kez incelemenizden kişisel antrenman rutininizi oluşturmaya kadar uzanan dört adımlı sistemimiz.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* 1. Aşama */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
                      01. Aşama
                    </span>
                    <Compass className="w-5 h-5 text-[#94a3b8]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                    Statik Tanıtım & Alet İnceleme
                  </h3>
                  <p className="text-sm text-[#94a3b8] leading-relaxed">
                    Salonun ekipmanlarını, çalışma istasyonlarını ve her bir aletin hangi kas grubunu çalıştırdığını keşfet.
                  </p>
                </div>
                <p className="mt-6 pt-3 border-t border-white/[0.06] text-xs text-[#94a3b8]">
                  Adım 1 · Ekipman Tanıma
                </p>
              </div>

              {/* 2. Aşama */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
                      02. Aşama
                    </span>
                    <Sliders className="w-5 h-5 text-[#94a3b8]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                    Etkileşimli Hedef Belirleme
                  </h3>
                  <p className="text-sm text-[#94a3b8] leading-relaxed">
                    Kendi fitness seviyeni ve öncelikli hedefini seçerek sana uygun antrenman akışını saniyeler içinde filtrele.
                  </p>
                </div>
                <p className="mt-6 pt-3 border-t border-white/[0.06] text-xs text-[#94a3b8]">
                  Adım 2 · Seviye & Hedef Seçimi
                </p>
              </div>

              {/* 3. Aşama */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
                      03. Aşama
                    </span>
                    <UserCheck className="w-5 h-5 text-[#94a3b8]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                    Veritabanı Entegrasyonu & Profil
                  </h3>
                  <p className="text-sm text-[#94a3b8] leading-relaxed">
                    Üyelik kaydını oluştur, seçtiğin antrenman programını ve kullandığın ağırlık ayarlarını profilinde sakla.
                  </p>
                </div>
                <p className="mt-6 pt-3 border-t border-white/[0.06] text-xs text-[#94a3b8]">
                  Adım 3 · Kişisel Üye Profili
                </p>
              </div>

              {/* 4. Aşama */}
              <div className="bg-[#121416] border border-[#00ff66]/30 rounded-xl p-6 flex flex-col justify-between hover:border-[#00ff66] transition-colors">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-display text-2xl font-bold text-[#00ff66] tabular-nums">
                      04. Aşama
                    </span>
                    <Sparkles className="w-5 h-5 text-[#00ff66]" />
                  </div>
                  <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                    Yapay Zekâ Destekli Koçluk
                  </h3>
                  <p className="text-sm text-[#94a3b8] leading-relaxed">
                    Hedefine ve salonumuzun donanımına göre sana özel günlük antrenman rotasını saniyeler içinde oluştur.
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => setIsAiModalOpen(true)}
                    className="w-full py-2 px-3 text-xs font-semibold rounded-lg bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Planı Şimdi Oluştur</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ETKİLEŞİMLİ KEŞİF MODÜLÜ (Aşama 1 & 2'yi Canlı Deneyimleten Bölüm) */}
        <section id="alet-rehberi" className="py-20 bg-[#121416] border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-10 gap-6">
              <div>
                <p className="text-xs font-medium text-[#00ff66] mb-2">
                  Canlı Ön İzleme · Alet ve Rota Simülatörü
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide">
                  Hedefini Seç, Kullanacağın Aletleri Hemen İncele
                </h2>
              </div>
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <p className="text-sm text-[#94a3b8] max-w-md">
                  Aşağıdaki hedeflerden birini seçerek salona geldiğinde hangi ekipmanlarla ve nasıl çalışacağını adım adım görebilirsin.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAiModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/40 hover:bg-[#00ff66] hover:text-[#121416] transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Akıllı Plan Oluştur (AI)</span>
                </button>
              </div>
            </div>

            {/* Interactive Filter Tabs (Allowed by Zero-Pill rules as functional buttons) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-10">
              {GOALS.map((g) => {
                const isSelected = selectedGoal === g.id;
                return (
                  <button
                    key={g.id}
                    onClick={() => handleSelectGoal(g.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#1a1d20] border-[#00ff66] text-[#e2e8f0]'
                        : 'bg-[#1a1d20]/60 border-white/[0.08] text-[#94a3b8] hover:border-white/20'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#e2e8f0] mb-1">
                      {g.label}
                    </div>
                    <div className="text-xs text-[#94a3b8] line-clamp-2">
                      {g.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Equipment Split Explorer */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left: Recommended Equipment List */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#94a3b8] pb-2 border-b border-white/[0.08]">
                    <span>Önerilen İstasyon Sırası</span>
                    <span className="tabular-nums">{filteredEquipment.length} Ekipman</span>
                  </div>

                  {filteredEquipment.map((item, idx) => {
                    const isActive = activeEquipment.id === item.id;
                    const isFavorited = favoriteIds.includes(item.id);
                    return (
                      <div
                        key={item.id}
                        className={`w-full p-4 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                          isActive
                            ? 'bg-[#1a1d20] border-[#00ff66]'
                            : 'bg-[#1a1d20]/40 border-white/[0.08] hover:border-white/20'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveEquipment(item)}
                          className="text-left flex-1 cursor-pointer"
                        >
                          <div className="text-xs text-[#94a3b8] mb-1">
                            <span className="text-[#00ff66] font-semibold tabular-nums">
                              0{idx + 1}
                            </span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.zone}</span>
                          </div>
                          <div className="text-base font-semibold text-[#e2e8f0]">
                            {item.name}
                          </div>
                          <div className="text-xs text-[#94a3b8] mt-1">
                            {item.targetMuscle} · <span className="tabular-nums">{item.sets}</span>
                          </div>
                        </button>

                        <div className="flex items-center gap-2 shrink-0 mt-0.5">
                          <button
                            type="button"
                            disabled={togglingFavId === item.id}
                            onClick={() => handleToggleFavorite(item)}
                            title={isFavorited ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
                            aria-label={isFavorited ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
                            className={`p-2 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                              isFavorited
                                ? 'bg-[#00ff66]/15 border-[#00ff66]/50 text-[#00ff66]'
                                : 'bg-[#121416] border-white/[0.08] text-[#94a3b8] hover:text-[#e2e8f0] hover:border-white/20'
                            }`}
                          >
                            <Bookmark
                              className="w-4 h-4"
                              fill={isFavorited ? 'currentColor' : 'none'}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveEquipment(item)}
                            aria-label="Detayları Gör"
                            className="p-1.5 cursor-pointer"
                          >
                            <ArrowRight
                              className={`w-4 h-4 transition-transform ${
                                isActive ? 'text-[#00ff66] translate-x-0.5' : 'text-[#94a3b8]'
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="p-4 rounded-xl bg-[#1a1d20] border border-white/[0.08] flex items-center justify-between gap-4">
                  <div className="text-xs text-[#94a3b8]">
                    Bu rotayı eğitmen eşliğinde denemek ister misin?
                  </div>
                  <button
                    onClick={() => handleScrollToRegister(selectedGoal)}
                    className="px-4 py-2 bg-[#00ff66] text-[#121416] text-xs font-semibold rounded-lg hover:bg-[#10b981] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Bu Rotayla Kaydol
                  </button>
                </div>
              </div>

              {/* Right: Active Equipment Detail View */}
              <div className="lg:col-span-7 bg-[#1a1d20] border border-white/[0.08] rounded-xl overflow-hidden flex flex-col">
                <div className="relative h-64 sm:h-72 bg-[#121416] border-b border-white/[0.08]">
                  <img
                    src={activeEquipment.image}
                    alt={activeEquipment.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1a1d20] via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-6 right-6">
                    <div className="text-xs text-[#00ff66] font-medium mb-1">
                      {activeEquipment.zone} · Seviye: {activeEquipment.level}
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold text-[#e2e8f0]">
                      {activeEquipment.name}
                    </h3>
                  </div>
                </div>

                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-white/[0.08] text-xs">
                    <div>
                      <span className="text-[#94a3b8] block mb-1">Hedef Kas Grubu</span>
                      <span className="text-[#e2e8f0] font-semibold">{activeEquipment.targetMuscle}</span>
                    </div>
                    <div>
                      <span className="text-[#94a3b8] block mb-1">Önerilen Uygulama</span>
                      <span className="text-[#e2e8f0] font-semibold tabular-nums">{activeEquipment.sets}</span>
                    </div>
                    <div>
                      <span className="text-[#94a3b8] block mb-1">Ortalama Süre</span>
                      <span className="text-[#e2e8f0] font-semibold tabular-nums">{activeEquipment.duration}</span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="text-sm font-semibold text-[#e2e8f0] mb-1.5">
                        Nasıl Kullanılır?
                      </h4>
                      <p className="text-sm text-[#94a3b8] leading-relaxed">
                        {activeEquipment.howToUse}
                      </p>
                    </div>

                    <div>
                      <h4 className="text-sm font-semibold text-[#00ff66] mb-1.5">
                        Güvenli Form İpucu
                      </h4>
                      <p className="text-sm text-[#94a3b8] leading-relaxed">
                        {activeEquipment.safetyTip}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
                    <span className="text-xs text-[#94a3b8]">
                      {favoriteIds.includes(activeEquipment.id)
                        ? 'Bu ekipman Favorilerim listende kayıtlı.'
                        : 'Bu ekipmanı kişisel antrenman listene kaydedebilirsin.'}
                    </span>
                    <button
                      type="button"
                      disabled={togglingFavId === activeEquipment.id}
                      onClick={() => handleToggleFavorite(activeEquipment)}
                      className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                        favoriteIds.includes(activeEquipment.id)
                          ? 'bg-[#121416] text-[#00ff66] border border-[#00ff66]/50 hover:border-[#00ff66]'
                          : 'bg-[#00ff66] text-[#121416] hover:bg-[#10b981]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      <span>
                        {favoriteIds.includes(activeEquipment.id)
                          ? 'Favorilerimde Kayıtlı (Çıkar)'
                          : 'Favorilerime Ekle'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. KAZANIMLAR (BENEFITS SECTION - 4 MADDE) */}
        <section id="kazanimlar" className="py-20 bg-[#1a1d20] border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-medium text-[#00ff66] mb-2">
                Neden Akın Fitness Rehberi?
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide mb-3">
                Sana Sağladığı Temel Kazanımlar
              </h2>
              <p className="text-[#94a3b8] text-base">
                Salona adım attığın ilk günden itibaren daha güvenli, planlı ve motive edici bir antrenman süreci.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Madde 1 */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6">
                <div className="text-xs font-medium text-[#00ff66] mb-3">
                  01 · Güvenli Form
                </div>
                <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                  Bilinçli Antrenman
                </h3>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  Sakatlanma riskini azaltan doğru alet kullanımı ve ergonomik duruş rehberliği.
                </p>
              </div>

              {/* Madde 2 */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6">
                <div className="text-xs font-medium text-[#00ff66] mb-3">
                  02 · Sana Özel Rota
                </div>
                <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                  Kişiselleştirilmiş Deneyim
                </h3>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  Seviyene ve hedefine uygun özel programlar ile karmaşadan uzak çalışma düzeni.
                </p>
              </div>

              {/* Madde 3 */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6">
                <div className="text-xs font-medium text-[#00ff66] mb-3">
                  03 · Hazır Plan
                </div>
                <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                  Zaman Tasarrufu
                </h3>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  Ne yapacağını ve hangi istasyona geçeceğini bilerek salona adım atma kolaylığı.
                </p>
              </div>

              {/* Madde 4 */}
              <div className="bg-[#121416] border border-white/[0.08] rounded-xl p-6">
                <div className="text-xs font-medium text-[#00ff66] mb-3">
                  04 · Sürekli İlerleme
                </div>
                <h3 className="text-lg font-semibold text-[#e2e8f0] mb-2.5">
                  Yüksek Motivasyon
                </h3>
                <p className="text-sm text-[#94a3b8] leading-relaxed">
                  Gelişimini ve hedeflerini adım adım takip etme imkanı ile sürdürülebilir spor alışkanlığı.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 6. SIK SORULAN SORULAR (FAQ SECTION - ACCORDEON YAPISINDA 4 SORU) */}
        <section id="sss" className="py-20 bg-[#121416] border-b border-white/[0.08]">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#00ff66] mb-2">
                  Merak Edilenler
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#e2e8f0] tracking-wide mb-4">
                  Sık Sorulan Sorular
                </h2>
                <p className="text-[#94a3b8] text-base leading-relaxed">
                  Üyelik öncesi uygulama kullanımı, alet rehberi ve ön kayıt süreci hakkında en çok sorulan soruları senin için yanıtladık.
                </p>
              </div>

              <div className="lg:col-span-7 space-y-3.5">
                {FAQ_ITEMS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={idx}
                      className="bg-[#1a1d20] border border-white/[0.08] rounded-xl overflow-hidden transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                        aria-expanded={isOpen}
                      >
                        <span className="text-base font-semibold text-[#e2e8f0]">
                          {faq.question}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-[#00ff66] shrink-0 transition-transform duration-150 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {isOpen && (
                        <div className="px-6 pb-5 pt-1 text-sm sm:text-base text-[#94a3b8] leading-relaxed border-t border-white/[0.06]">
                          {faq.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>
      )}

      {/* 7. ALT BİLGİ (FOOTER) */}
      <footer className="bg-[#121416] py-14 text-sm text-[#94a3b8]">
        <div className="max-w-[1200px] mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-white/[0.08]">
            {/* Brand & Brief */}
            <div className="md:col-span-8 space-y-3">
              <div className="font-display text-2xl font-bold text-[#e2e8f0] tracking-wide">
                AKIN FİTNESS SALONU
              </div>
              <p className="text-sm text-[#94a3b8] max-w-sm leading-relaxed">
                Kayıt olmadan önce salonu tanıtan, sana uygun aletleri gösteren ve spora nasıl başlayacağını keşfettiren akıllı rehber uygulaması.
              </p>
            </div>

            {/* Quick Links */}
            <div className="md:col-span-4 space-y-2.5">
              <div className="text-xs font-semibold text-[#e2e8f0] mb-3">
                Hızlı Menü
              </div>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#hakkinda" className="hover:text-[#00ff66] transition-colors">
                    Site Hakkında
                  </a>
                </li>
                <li>
                  <a href="#kimler-icin" className="hover:text-[#00ff66] transition-colors">
                    Kimler İçin?
                  </a>
                </li>
                <li>
                  <a href="#yol-haritasi" className="hover:text-[#00ff66] transition-colors">
                    Yol Haritası ve Program
                  </a>
                </li>
                <li>
                  <a href="#kazanimlar" className="hover:text-[#00ff66] transition-colors">
                    Kazanımlar
                  </a>
                </li>
                <li>
                  <a href="#sss" className="hover:text-[#00ff66] transition-colors">
                    Sık Sorulan Sorular
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <p>© 2026 Akın Fitness Salonu. Tüm hakları saklıdır.</p>
          </div>
        </div>
      </footer>

      <AiRoutineGeneratorModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        currentUser={currentUser}
        defaultGoal={selectedGoal}
        defaultLevel={selectedLevel}
        onGoToLogin={() => {
          setIsAiModalOpen(false);
          setCurrentView('login');
        }}
        onGoToRegister={() => {
          setIsAiModalOpen(false);
          setCurrentView('register');
        }}
        onUseInShare={(plan) => {
          setEditingRoutine({
            id: `ai_${Date.now()}`,
            userId: currentUser?.uid || '',
            authorName: currentUser?.displayName || 'Üye',
            title: plan.title,
            durationMin: plan.durationMin,
            targetDays: plan.targetDays,
            category: plan.category,
            equipments: plan.equipments,
            steps: plan.steps,
            status: 'taslak',
          });
          setCurrentView('share-workout');
        }}
        onSaveSuccess={() => {
          if (currentUser) {
            setCurrentView('my-workouts');
          }
        }}
      />

      {/* Floating Scroll to Top Button (Ana sayfada belirli kaydırma sonrası) */}
      {currentView === 'main' && showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Sayfa Başına Dön"
          className="fixed bottom-6 right-6 z-40 p-3 rounded-full bg-[#1a1d20]/90 border border-white/20 text-[#00ff66] shadow-2xl backdrop-blur hover:bg-[#00ff66] hover:text-[#121416] transition-all cursor-pointer animate-in fade-in"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Global Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 py-2.5 px-4 rounded-xl bg-[#1a1d20]/95 border border-[#00ff66]/40 text-[#e2e8f0] text-xs sm:text-sm font-medium shadow-2xl backdrop-blur flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2"
        >
          <Check className="w-4 h-4 text-[#00ff66] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
