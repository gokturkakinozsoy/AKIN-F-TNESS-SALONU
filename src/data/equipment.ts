import heroFitnessGymImg from '../assets/images/hero_fitness_gym_1792835357927.jpg';
import equipmentStrengthImg from '../assets/images/equipment_strength_machines_1792835358931.jpg';
import equipmentCardioImg from '../assets/images/equipment_cardio_zone_1792835360430.jpg';
import latPulldownImg from '../assets/images/lat_pulldown_station_1795701953839.jpg';
import legPressImg from '../assets/images/leg_press_station_1795701955308.jpg';
import rowingErgometerImg from '../assets/images/rowing_ergometer_station_1795701955261.jpg';
import curvedTreadmillImg from '../assets/images/curved_treadmill_station_1795701955511.jpg';
import type { ContentStatus, EquipmentItem, GoalId } from '../types/fitness';

export const GYM_IMAGES = {
  hero: heroFitnessGymImg,
  strength: equipmentStrengthImg,
  cardio: equipmentCardioImg,
  latPulldown: latPulldownImg,
  legPress: legPressImg,
  rowing: rowingErgometerImg,
  treadmill: curvedTreadmillImg,
} as const;

export const EQUIPMENT_LIST: EquipmentItem[] = [
  {
    id: 'chest-press-selectorized',
    name: 'Biyomekanik Chest Press Makinesi',
    zone: 'İzole Kuvvet Alanı',
    targetMuscle: 'Pektoral (Göğüs), Ön Omuz ve Triceps',
    level: 'Başlangıç',
    goal: ['baslangic', 'kas-gelistirme', 'form-koruma'],
    duration: '10 dk',
    sets: '3 Set × 10-12 Tekrar',
    howToUse:
      'Koltuk yüksekliğini tutamaklar göğüs ortasına gelecek şekilde ayarlayın. Kürek kemiklerinizi mindere sabitleyip tutamakları ileri doğru kontrollü itin.',
    safetyTip:
      'İtiş sonunda dirseklerinizi tamamen kilitlemeyin; kollarınızı geri getirirken ağırlık plakalarını çarpmadan durdurun.',
    image: equipmentStrengthImg,
    videoDurationLabel: '0:12 Döngü',
    videoMotionType: 'chest-press',
    setupSteps: [
      'Koltuk yüksekliği pimini, oturduğunuzda tutamaklar meme ucu/göğüs orta hizasında olacak şekilde ayarlayın.',
      'Başlangıç kolaylığı için ayak pedalına basarak tutamakları biraz öne alın; omuzlarınıza gerilimden yük bindirmeyin.',
      'Sırtınızı ve başınızı mindere tam yaslayın, kürek kemiklerinizi hafifçe geriye ve aşağıya doğru sabitleyin.',
      'İlk set için plaka pinini rahat 12 tekrar çıkarabileceğiniz hafif bir dirence takın.',
    ],
    muscleActivation: {
      primary: ['chest'],
      secondary: ['shoulders', 'triceps'],
      primaryLabels: ['Pektoralis Majör (Göğüs)'],
      secondaryLabels: ['Ön Deltoid (Omuz)', 'Triceps (Arka Kol)'],
      summary:
        'Sabit raylı sistem sayesinde denge gerektirmeden doğrudan göğüs kas liflerini güvenli şekilde hedefler.',
    },
    techniqueComparison: {
      correctTitle: 'Doğru Teknik (Eklem Dostu İtiş)',
      correctPoints: [
        'Dirsekler gövdeye 90° değil, yaklaşık 45° hafif aşağı açıyla yerleşir.',
        'İtiş sırasında nefes verilir, dirsekler son noktada %5 hafif bükülü bırakılır.',
        'Sırt ve omuzlar mindere yapışık kalır; yalnızca kollar ileri hareket eder.',
      ],
      incorrectTitle: 'Yanlış Teknik (Omuz Yüklenmesi)',
      incorrectPoints: [
        'Dirsekleri omuz hizasına fazla kaldırmak (T-şekli) omuz sıkışmasına yol açar.',
        'İtiş sonunda dirsek eklemini tam kilitlemek ve omuzları mindere ayırmak.',
        'Ağırlığı kontrolsüz bırakarak omuzları aniden geriye savurmak.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Koltuk ayarını çok alçak veya çok yüksek bırakmak',
        whyRisky:
          'Tutamaklar boyun hizasına çıkarsa göğüs yerine ön omuz eklemine aşırı baskı biner.',
        fix: 'Oturduğunuzda elleriniz göğüs ortasının tam hizasında durmalıdır.',
      },
      {
        mistake: 'Ağırlığı iterken belden kavis verip kalçayı kaldırmak',
        whyRisky: 'Bel omurlarına gereksiz sıkışma yükü bindirir.',
        fix: 'Ayaklarınızı yere tam basın, karın kaslarınızı hafifçe sıkarak beli mindere yakın tutun.',
      },
      {
        mistake: 'Dönüş fazını serbest düşüşe bırakmak',
        whyRisky: 'Kas gerilimi kaybolur ve tendonlara ani şok yükü biner.',
        fix: 'Ağırlığı 2-3 saniyede kontrollü geri getirin.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Set × 12 Tekrar',
        tempo: '2 sn İtiş · 1 sn Bekle · 2 sn Dönüş',
        weightGuidance: 'Vücut ağırlığınızın ~%20-30’u kadar hafif plaka ile form oturtun',
        rest: '60-75 sn dinlenme',
        tip: 'İlk 2 haftada ağırlık artırmaktan çok kürek kemiklerini sabit tutmaya odaklanın.',
      },
      Orta: {
        setsReps: '3-4 Set × 10-12 Tekrar',
        tempo: '1-2 sn Patlayıcı İtiş · 3 sn Yavaş İniş',
        weightGuidance: 'Son 2 tekrarı zorlayacak ama formu bozmayacak yük seçin',
        rest: '75-90 sn dinlenme',
        tip: 'İtişin tepe noktasında göğsü 1 saniye sıkmak kas aktivasyonunu belirgin artırır.',
      },
      İleri: {
        setsReps: '4 Set × 8-10 Tekrar (Son set drop-set olabilir)',
        tempo: '1 sn Güçlü İtiş · 3-4 sn Kontrollü Negatif',
        weightGuidance: 'Progresif yükleme ile haftalık +2.5 kg artış hedefleyin',
        rest: '90-120 sn dinlenme',
        tip: 'Ağır setlerde bile omuzlarınızı mindere kilitleyip başınızı öne uzatmayın.',
      },
    },
  },
  {
    id: 'lat-pulldown',
    name: 'Lat Pulldown (Sırt Çekiş Makinesi)',
    zone: 'İzole Kuvvet Alanı',
    targetMuscle: 'Geniş Sırt (Latissimus Dorsi), Orta Sırt ve Biceps',
    level: 'Başlangıç',
    goal: ['baslangic', 'kas-gelistirme', 'form-koruma'],
    duration: '12 dk',
    sets: '3 Set × 10-12 Tekrar',
    howToUse:
      'Diz pedini bacaklarınızın üzerine sabitleyin, barı omuz genişliğinden biraz açık kavrayın ve gövdenizi hafif geri eğerek barı üst göğsünüze çekin.',
    safetyTip:
      'Barı kesinlikle ensenize (başınızın arkasına) çekmeyin; tüm çekişleri köprücük kemiği ve üst göğüs hizasına yönlendirin.',
    image: latPulldownImg,
    videoDurationLabel: '0:12 Döngü',
    videoMotionType: 'lat-pulldown',
    setupSteps: [
      'Diz sabitleme pedini uyluklarınızın hemen üzerine, bacaklarınızın yukarı kalkmasını engelleyecek sıkılıkta kilitleyin.',
      'Ayaklarınızı yere tam ve dengeli basın; parmak ucunda kalmayın.',
      'Barı omuz genişliğinizin yaklaşık 1 karış dışından kavrayın (başparmağı barın üstüne veya altına rahatça kilitleyin).',
      'Barı kavradıktan sonra koltukta hafifçe geriye (10-15°) eğilerek dik ve sağlam bir çekiş hattı kurun.',
    ],
    muscleActivation: {
      primary: ['lats', 'upper-back'],
      secondary: ['biceps', 'shoulders', 'core'],
      primaryLabels: ['Latissimus Dorsi (Kanat / Geniş Sırt)', 'Romboid & Orta Trapez'],
      secondaryLabels: ['Biceps (Ön Kol)', 'Arka Omuz', 'Karın / Core'],
      summary:
        'Duruş bozukluklarını düzeltmeye, V-hattı sırt genişliği kazanmaya ve barfiks kuvveti inşa etmeye yardımcı temel makinedir.',
    },
    techniqueComparison: {
      correctTitle: 'Doğru Teknik (Kürek Kemiği Başlatmalı Çekiş)',
      correctPoints: [
        'Çekişe önce omuzları aşağı bastırıp kürek kemiklerini yaklaştırarak başlanır.',
        'Dirsekler yanlara doğru değil, yere ve hafif öne doğru yönlendirilir.',
        'Bar köprücük kemiği / üst göğüs hizasına kadar çekilir ve kollar tam kontrolle açılır.',
      ],
      incorrectTitle: 'Yanlış Teknik (Sallanarak / Enseye Çekiş)',
      incorrectPoints: [
        'Ağırlığı indirmek için gövdeyi 45° geriye savurup belden ivme almak.',
        'Barı enseye (başın arkasına) çekerek boyun ve rotator cuff eklemini sıkıştırmak.',
        'Sadece ön kollarla (biceps) çekip omuzları kulaklara doğru yukarı çekmek.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Çekiş yaparken gövdeyle geriye doğru salınmak',
        whyRisky: 'Sırt yerine alt bele yük bindirir ve hareketi kürek çekişine çevirir.',
        fix: 'Gövde açınızı 10-15° sabit tutun; ağırlık sizi savuruyorsa plakayı 1-2 kademe düşürün.',
      },
      {
        mistake: 'Omuzları yukarı kaldırmak (trapezlerin devralması)',
        whyRisky: 'Boyun gerginliği yaratır ve kanat kaslarının çalışmasını engeller.',
        fix: 'Çekişe başlamadan önce omuzlarınızı kulaklarınızdan uzaklaştırıp aşağı indirin.',
      },
      {
        mistake: 'Barı başın arkasına (enseye) indirmek',
        whyRisky: 'Omuz kapsülünde zorlanmaya ve boyun omurlarında basınca neden olur.',
        fix: 'Her zaman çenenizin hemen altından üst göğsünüze doğru çekin.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Set × 12 Tekrar',
        tempo: '2 sn Çekiş · 1 sn Sıkıştırma · 2-3 sn Yukarı Açılış',
        weightGuidance: 'Hafif-orta ağırlık (kollarla değil sırtla çektiğinizi hissettiğiniz seviye)',
        rest: '60-75 sn dinlenme',
        tip: 'Ellerinizi sadece kanca gibi düşünün ve çekişi dirseklerinizi aşağı iterek yapın.',
      },
      Orta: {
        setsReps: '3-4 Set × 10-12 Tekrar',
        tempo: '1-2 sn Güçlü Çekiş · 1 sn Bekle · 3 sn Tam Esneme',
        weightGuidance: 'Son 2 tekrarda kontrollü zorlanma sağlayacak direnç',
        rest: '75-90 sn dinlenme',
        tip: 'Üst noktada kolları tamamen serbest bırakıp kanat kaslarında hafif esneme hissedin.',
      },
      İleri: {
        setsReps: '4 Set × 8-10 Tekrar (Farklı tutuş genişlikleriyle)',
        tempo: '1 sn Patlayıcı · 1 sn İzometrik · 3 sn Eksantrik',
        weightGuidance: 'Vücut ağırlığının %70-100 bandında yüksek kontrollü yük',
        rest: '90-120 sn dinlenme',
        tip: 'Son tekrarlardan sonra yarım çekiş (partial) yerine 3 saniye izometrik tutuş ekleyin.',
      },
    },
  },
  {
    id: 'leg-press',
    name: 'Leg Press (45° Bacak İtiş Makinesi)',
    zone: 'Alt Vücut Kuvvet Alanı',
    targetMuscle: 'Quadriceps (Ön Bacak), Kalça ve Hamstring',
    level: 'Başlangıç',
    goal: ['baslangic', 'kas-gelistirme', 'kilo-verme'],
    duration: '12 dk',
    sets: '3 Set × 12 Tekrar',
    howToUse:
      'Ayaklarınızı platforma omuz genişliğinde ve tam tabanla yerleştirin. Emniyet kollarını açtıktan sonra dizlerinizi göğsünüze doğru kontrollü indirip topuklarınızla itin.',
    safetyTip:
      'İtiş tepe noktasında dizlerinizi kesinlikle arkaya doğru kilitlemeyin; beliniz ve kalçanız koltuktan asla kalkmamalıdır.',
    image: legPressImg,
    videoDurationLabel: '0:12 Döngü',
    videoMotionType: 'leg-press',
    setupSteps: [
      'Sırt dayanağı açısını rahat bir eğimde (genellikle orta kademe) sabitleyin ve belinizi mindere tam yaslayın.',
      'Ayaklarınızı platformun ortasına omuz genişliğinde, parmak uçları 10-15° dışa bakacak şekilde yerleştirin.',
      'Ağırlığı biraz itip iki yandaki emniyet kilit kollarını dışa doğru çevirerek açın; ellerinizle yan tutamakları sıkıca tutun.',
      'Set sonunda ağırlığı en yukarıda durdurup her iki emniyet kilidini de tam oturttuktan sonra bacaklarınızı gevşetin.',
    ],
    muscleActivation: {
      primary: ['quads', 'glutes'],
      secondary: ['hamstrings', 'calves', 'core'],
      primaryLabels: ['Quadriceps (Ön Uyluk)', 'Gluteus Maximus (Kalça)'],
      secondaryLabels: ['Hamstring (Arka Bacak)', 'Baldırlar', 'Karın / Bel Stabilizasyonu'],
      summary:
        'Omurgaya dikey yük bindirmeden güvenli şekilde alt gövde kuvveti ve kas hacmi kazandıran en etkili bacak istasyonudur.',
    },
    techniqueComparison: {
      correctTitle: 'Doğru Teknik (Diz-Parmak Hizası & Sabit Kalça)',
      correctPoints: [
        'Dizler iniş boyunca ayak parmak uçlarıyla aynı doğrultuda hareket eder.',
        'Kalça ve alt bel tüm hareket boyunca koltuk minderine yapışık kalır.',
        'İtiş sonunda dizler çok hafif bükülü bırakılır; tam kilit yapılmaz.',
      ],
      incorrectTitle: 'Yanlış Teknik (Diz Kilitleme & İçe Kapanma)',
      incorrectPoints: [
        'İtiş sonunda dizleri tam dümdüz kilitlemek eklem kıkırdağına aşırı basınç verir.',
        'İniş veya itiş sırasında dizlerin birbirine doğru içe çökmesi (valgus).',
        'Çok derin inip kalçanın minderden sıyrılarak alt belin yuvarlanması.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Tepe noktada dizleri tamamen kilitlemek',
        whyRisky: 'Ağırlık kaslardan çıkıp doğrudan diz eklemine biner, ciddi sakatlık riski doğurur.',
        fix: 'Bacaklarınız %95 açıldığında durun ve hemen kontrollü inişe geçin.',
      },
      {
        mistake: 'Topukları kaldırıp sadece parmak ucuyla itmek',
        whyRisky: 'Diz ön bağlarına aşırı yük bindirir ve dengeyi bozar.',
        fix: 'Kuvveti topuklarınız ve orta tabanınız üzerinden verin; tüm taban platforma basılı kalsın.',
      },
      {
        mistake: 'Dizlerin içe doğru kapanmasına izin vermek',
        whyRisky: 'Diz yan bağlarında ve menisküste zorlanmaya yol açar.',
        fix: 'İnişte ve kalkışta dizlerinizi hafifçe dışa doğru (parmak ucu yönünde) yönlendirin.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Set × 12 Tekrar',
        tempo: '2-3 sn Yavaş İniş · 1-2 sn Dengeli İtiş',
        weightGuidance: 'Başlangıçta boş kızak veya yanlara 10-15 kg ile hareket derinliğini öğrenin',
        rest: '75-90 sn dinlenme',
        tip: 'Kalçanız minderden kalkmaya başladığı noktadan daha derine inmeyin.',
      },
      Orta: {
        setsReps: '3-4 Set × 10-12 Tekrar',
        tempo: '3 sn Kontrollü İniş · 1 sn Duraksama · 1 sn Güçlü İtiş',
        weightGuidance: 'Formu koruyarak her hafta küçük plakalarla (+5 kg) progresyon uygulayın',
        rest: '90-120 sn dinlenme',
        tip: 'Ayakları platformda bir kademe yukarı koymak kalça ve arka bacak katılımını artırır.',
      },
      İleri: {
        setsReps: '4 Set × 8-12 Tekrar',
        tempo: '3-4 sn Eksantrik · Alt Noktada 1 sn Dur · Patlayıcı İtiş',
        weightGuidance: 'Yüksek mekanik gerilim; her sette eller yan tutamaklarda kalçayı sabitler',
        rest: '120 sn dinlenme',
        tip: 'Asla ellerinizle dizlerinizden iterek yardım almayın; ağırlığı bacaklarınızın taşıyabileceği düzeyde tutun.',
      },
    },
  },
  {
    id: 'cable-crossover',
    name: 'Dual Adjustable Pulley (Kablo İstasyonu)',
    zone: 'Fonksiyonel Güç Alanı',
    targetMuscle: 'Göğüs, Sırt, Omuz ve Core Kompleksi',
    level: 'Başlangıç',
    goal: ['baslangic', 'kas-gelistirme', 'form-koruma'],
    duration: '12 dk',
    sets: '3 Set × 12 Tekrar',
    howToUse:
      'Makaraları göğüs hizasına sabitleyin. Bir adım öne çıkarak dengeli bir duruş alın ve gövdenizi sabit tutarak kollarınızı önde yarım yay çizerek birleştirin.',
    safetyTip:
      'Ağırlığı bırakırken ani hareketlerden kaçının; omuz eklemini korumak için dirseklerinizi kitlemeden hafif bükülü tutun.',
    image: equipmentStrengthImg,
    videoDurationLabel: '0:12 Döngü',
    videoMotionType: 'cable-fly',
    setupSteps: [
      'Her iki taraftaki makara kilidini çekerek eşit yükseklikteki (omuz-göğüs hizası) deliğe tam oturtun.',
      'İki tarafın ağırlık plaka pinlerinin aynı kilogramda olduğunu kontrol edin.',
      'Tutamakları kavrayıp istasyonun 1-1.5 adım önüne geçin ve bir ayağınızı denge için yarım adım önde konumlandırın.',
      'Göğsünüzü açık tutun, dirseklerinize hafif (~15-20°) büküm verin ve bu açıyı hareket boyunca bozmayın.',
    ],
    muscleActivation: {
      primary: ['chest'],
      secondary: ['shoulders', 'core', 'biceps'],
      primaryLabels: ['Pektoral (İç ve Orta Göğüs)', 'Ön Omuz Lifleri'],
      secondaryLabels: ['Karın / Core Stabilizatörleri', 'Biceps (İzometrik Denge)'],
      summary:
        'Kablolu direnç sayesinde hareketin her milimetresinde kesintisiz kas gerilimi ve fonksiyonel core dengesi sağlar.',
    },
    techniqueComparison: {
      correctTitle: 'Doğru Teknik (Geniş Kavis & Sabit Dirsek Açısı)',
      correctPoints: [
        'Büyük bir ağaca sarılıyormuş gibi dirsek açısı sabit tutulur.',
        'Eller göğüs ortasında buluşurken omuzlar geride ve aşağıda kalır.',
        'Dönüş fazında kollar gövde hizasını fazla geçmeden kontrollü açılır.',
      ],
      incorrectTitle: 'Yanlış Teknik (Gövde Savurma & Bükülüp İtme)',
      incorrectPoints: [
        'Çok ağır plaka yüzünden gövdeyi öne yatırıp hareketi kablolu itişe dönüştürmek.',
        'Kolları geriye aşırı açarak omuz ön kapsülünü gereksiz esnetmek.',
        'Tekrar sonunda ağırlık bloklarını birbirine çarptırmak.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Dirsekleri açıp kapatarak hareketi press (itiş) haline getirmek',
        whyRisky: 'Göğüs izolasyonu kaybolur ve triceps/ön omuz devralır.',
        fix: 'Dirsek açınızı sanki alçıda gibi %15 bükülü sabitleyip yalnızca omuz ekleminden yayın.',
      },
      {
        mistake: 'Her iki makarayı farklı seviyeye takmak veya farklı ağırlık seçmek',
        whyRisky: 'Asimetrik yüklenme ve omurga dengesizliği oluşturur.',
        fix: 'Başlamadan önce sağ ve sol numara göstergelerini mutlaka eşitleyin.',
      },
      {
        mistake: 'Kablo gerginliğini kontrolsüz bırakıp geriye savrulmak',
        whyRisky: 'Omuz ön bağlarında zorlanma yaratır.',
        fix: 'Öndeki ayağınızla zemini sağlam tutun ve 2-3 saniyede kontrollü geri açın.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Set × 12-15 Tekrar',
        tempo: '2 sn Sıkıştırma · 1 sn Bekle · 2-3 sn Kontrollü Açış',
        weightGuidance: 'Her iki tarafta en hafif 1-2 plaka (5-7.5 kg) ile dengeyi öğrenin',
        rest: '60 sn dinlenme',
        tip: 'Önde bir ayağınızı sabit tutmak belinizin öne-arkaya sallanmasını tamamen engeller.',
      },
      Orta: {
        setsReps: '3-4 Set × 12 Tekrar',
        tempo: '1-2 sn Birleştir · 1 sn Göğüste Tut · 3 sn Negatif',
        weightGuidance: 'Form bozulmadan elleri göğüs ortasında 1 saniye tutabildiğiniz ağırlık',
        rest: '60-75 sn dinlenme',
        tip: 'Makara yüksekliğini omuz üstüne alıp aşağı doğru çekerek alt göğsü de hedefleyebilirsiniz.',
      },
      İleri: {
        setsReps: '4 Set × 10-15 Tekrar (Üst / Orta / Alt açı kombinasyonu)',
        tempo: '1 sn Akıcı · 2 sn Tepe Sıkıştırma · 3 sn Yavaş Açış',
        weightGuidance: 'Yüksek zihin-kas bağlantısı için orta-yüksek direnç + yavaş negatif',
        rest: '60-90 sn dinlenme',
        tip: 'Bilekleri düz tutun ve serçe parmakları önde birbirine yaklaştırıyormuş gibi sıkıştırın.',
      },
    },
  },
  {
    id: 'curved-treadmill',
    name: 'Eğimli Performans Koşu Bandı',
    zone: 'Kardiyo & Dayanıklılık Alanı',
    targetMuscle: 'Alt Gövde, Kalça & Kardiyovasküler Sistem',
    level: 'Başlangıç',
    goal: ['baslangic', 'kilo-verme', 'form-koruma'],
    duration: '15 dk',
    sets: 'İnterval / Tempo Yürüyüşü',
    howToUse:
      'Motor içermez; bandın ön eğimine adım attıkça hızlanır, merkeze veya geriye çekildikçe yavaşlarsınız. Doğal koşu mekaniğini destekler ve motorlu bantlara kıyasla %30 daha fazla enerji harcatır.',
    safetyTip:
      'İlk binişte mutlaka yan korkuluklardan tutunarak bandın tepkisini tanıyın; bandı durdurmak için küçük adımlarla ortaya geçin.',
    image: curvedTreadmillImg,
    videoDurationLabel: '0:12 Döngü',
    videoMotionType: 'curved-run',
    setupSteps: [
      'Bant tamamen dururken her iki yan basamağa adım atın ve ellerinizle yan tutamakları kavrayın.',
      'Bir ayağınızı bandın orta-ön bölgesine koyup diğer ayağınızla yavaş bir yürüyüş adımı atarak bandın akışını hissedin.',
      'Dengenizi kurduğunuzda tutamakları bırakıp kollarınızı doğal koşu/yürüyüş salınımına geçirin.',
      'Durmak istediğinizde bandın merkezine geri çekilin ve bant tamamen yavaşlayana kadar yan tutamağa tutunun.',
    ],
    muscleActivation: {
      primary: ['quads', 'hamstrings', 'glutes', 'calves'],
      secondary: ['core', 'cardio'],
      primaryLabels: ['Kalça & Arka Bacak (Hamstring)', 'Ön Bacak & Baldırlar'],
      secondaryLabels: ['Karın / Postür Stabilizasyonu', 'Kardiyovasküler Dayanıklılık'],
      summary:
        'Motorlu bantların aksine arka bacak ve kalça kaslarını aktif şekilde zemini geri itmeye zorlayarak hem eklemleri korur hem kalori yakımını artırır.',
    },
    techniqueComparison: {
      correctTitle: 'Doğru Teknik (Orta-Ön Ayak & Dik Gövde)',
      correctPoints: [
        'Bakışlar karşıda, gövde hafif öne eğik (ayak bileğinden) ve omuzlar rahattır.',
        'Ayak doğrudan ağırlık merkezinin altına, orta/ön tabana yumuşakça iner.',
        'Kollar dirsekten ~90° bükülü, ritmik ve çapraz şekilde sallanır.',
      ],
      incorrectTitle: 'Yanlış Teknik (Korkuluğa Tutunmak & Topuk Vuruşu)',
      incorrectPoints: [
        'Tüm yürüyüş boyunca yan barlara yaslanıp adım mekaniğini bozmak.',
        'Çok uzun adımlarla bacağı öne fırlatıp sert şekilde topuk vurmak.',
        'Aşağı ekrana bakarak boynu öne eğmek ve omuzları kasmak.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Koşarken korkuluklara asılı kalmak',
        whyRisky: 'Kalori yakımını ciddi şekilde düşürür ve koşu duruşunu bozar.',
        fix: 'Sadece binerken/inerken tutunun; yürüyüş ve koşuda kollarınızı serbest bırakın.',
      },
      {
        mistake: 'Birden çok öne adım atıp kontrolsüz hızlanmak',
        whyRisky: 'Motor olmadığı için hız doğrudan ön eğime basışınızla artar; yeni başlayanlar şaşırabilir.',
        fix: 'İlk 3 dakikayı orta kısımda tempolu yürüyüşle geçirin, hızı kademeli artırın.',
      },
      {
        mistake: 'Hareket halindeyken bandı aniden terk etmeye çalışmak',
        whyRisky: 'Paletler hareketliyken yan basamağa atlamak denge kaybına yol açabilir.',
        fix: 'Adımları küçülterek bandın en çukur (orta) noktasına gelin; bant 1-2 saniyede kendi duracaktır.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '12-15 dk Tempolu Yürüyüş',
        tempo: 'Sabit rahat nefes temposu (5-6 km/sa eşdeğeri)',
        weightGuidance: 'Direnç kademesi varsa 1 (en hafif) ayarda başlayın',
        rest: 'Her 5 dakikada 30 sn yavaş yürüyüş',
        tip: 'Konuşma testi uygulayın: yanınızdakiyle kısa cümleler kurabiliyorsanız doğru tempodasınız.',
      },
      Orta: {
        setsReps: '15-20 dk İnterval (1 dk Hızlı Tempo · 1 dk Yürüyüş)',
        tempo: '8-10 km/sa koşu · 5 km/sa toparlanma',
        weightGuidance: 'Direnç ayarı 1 veya 2 (yağ yakımı için ideal)',
        rest: '60 sn aktif yürüyüş',
        tip: 'Hızlı bölümde bandın ön eğim çizgisine yaklaşın, dinlenmede merkeze çekilin.',
      },
      İleri: {
        setsReps: '8-10 Tur Sprint İnterval (20 sn Sprint · 40 sn Dinlenme)',
        tempo: 'Maksimum güvenli hız + yüksek direnç sled yürüyüşü',
        weightGuidance: 'Sled modu / yüksek direnç kademesi 3-4',
        rest: '40 sn tam dinlenme',
        tip: 'Sprint sonrası 3 dakika soğuma yürüyüşü yaparak nabzı kademeli düşürün.',
      },
    },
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
    howToUse:
      'Ayak kayışlarını sıkıca bağlayın. Çekişe bacak itişiyle başlayın (%60 güç), gövdeyi hafifçe geriye yatırın (%20) ve son olarak kollarla kolu göğüs kafesi altına çekin (%20).',
    safetyTip:
      'Belinizi kesinlikle kamburlaştırmayın; dönüşte önce kolları uzatın, sonra gövdeyi öne eğin ve dizleri en son bükün.',
    image: rowingErgometerImg,
    videoDurationLabel: '0:12 Döngü',
    videoMotionType: 'water-rower',
    setupSteps: [
      'Ayaklık plakasını, kayış tam ayak tarak kemiklerinizin (bağcıkların altı) üzerine gelecek şekilde ayarlayın.',
      'Kayışları nefes almayacak değil, topuğunuzun çok az kalkmasına izin verecek kadar sağlam sıkın.',
      'Koltukta oturma kemiklerinizin üzerine dik oturun; kambur durmayın.',
      'Kolu omuz genişliğinde, bilekleri bükmeden düz bir çizgide tutarak başlangıç pozisyonuna gelin.',
    ],
    muscleActivation: {
      primary: ['quads', 'lats', 'upper-back'],
      secondary: ['glutes', 'hamstrings', 'biceps', 'core', 'cardio'],
      primaryLabels: ['Ön Bacak (İtiş)', 'Sırt & Kanat (Çekiş)'],
      secondaryLabels: ['Kalça & Arka Bacak', 'Biceps', 'Karın / Core', 'Kardiyovasküler Sistem'],
      summary:
        'Eklem darbesi olmadan tek bir harekette vücudun kaslarının %84’ünü çalıştıran bütünsel güç ve kondisyon istasyonudur.',
    },
    techniqueComparison: {
      correctTitle: 'Doğru Sıralama (Bacak → Gövde → Kol)',
      correctPoints: [
        'İtiş bacaklardan başlar; bacaklar açılana kadar kollar düz kalır.',
        'Dönüş sırası tam tersidir: Önce kollar ileri → sonra gövde → en son dizler bükülür.',
        'Kulp göğüs kafesinin altına düz ve yatay bir hatta çekilir.',
      ],
      incorrectTitle: 'Yanlış Sıralama (Kambur Bel & Erken Kol Çekişi)',
      incorrectPoints: [
        'Bacaklar itmeden hemen kolları çekerek bel ve biceps’e yük bindirmek.',
        'Dönüşte dizleri erken kırıp kolu dizlerin üzerinden zıplatmak (gökkuşağı hareketi).',
        'Yoruldukça bel omurlarını yuvarlayıp çeneyi öne düşürmek.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Gücü bacaklardan değil sadece kol ve belden almaya çalışmak',
        whyRisky: 'Kollar çok çabuk yorulur ve bel ağrısı riski yükselir.',
        fix: 'Kürek çekişinin %60’ı bacak itişidir; önce bacakları düzleştirin, kollar sadece son dokunuştur.',
      },
      {
        mistake: 'Dönüşte dizleri kolları uzatmadan erken bükmek',
        whyRisky: 'Kürek sapı dizlerinize çarpar ve zincir/kablo hattı bozulur.',
        fix: 'İçinizden "İt (bacak) - Çek (kol) | Uzat (kol) - Bük (diz)" ritmini sayın.',
      },
      {
        mistake: 'Bitiş pozisyonunda aşırı arkaya yatmak',
        whyRisky: 'Karın ve alt belde gereksiz gerilim yaratır, sonraki çekişi geciktirir.',
        fix: 'Gövde en fazla saat 11 yönünde (~15-20° geri) durmalıdır.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 × 3 dk Kürek (Dakikada 20-22 çekiş / SPM)',
        tempo: '1 sn Güçlü Çekiş · 2-3 sn Sakin Dönüş',
        weightGuidance: 'Su tankı direnci tempoya duyarlıdır; akıcı çekişe odaklanın',
        rest: '90 sn dinlenme',
        tip: 'Hızlı çekmek yerine her çekişte bacak itişini kuvvetli hissedip dönüşte dinlenin.',
      },
      Orta: {
        setsReps: '3 × 500 m veya 12 dk Sabit Tempo (24-26 SPM)',
        tempo: 'Patlayıcı Bacak İtişi · Kontrollü 2 sn Geri Dönüş',
        weightGuidance: '500m ortalama süresini (split) sabit tutmaya çalışın',
        rest: '60-90 sn dinlenme',
        tip: 'Çekiş oranı 1:2 (1 birim çekiş, 2 birim dönüş) olduğunda verimlilik zirveye çıkar.',
      },
      İleri: {
        setsReps: '4 × 500 m Maksimum Efor veya 2000 m Zaman Testi (26-30 SPM)',
        tempo: 'Yüksek watt çıkışı + kesintisiz bacak/gövde senkronizasyonu',
        weightGuidance: 'Tüm 500m turlarında süre farkını 2 saniyenin altında tutun',
        rest: '90-120 sn dinlenme',
        tip: 'Yüksek tempoda bile dönüş fazında omuzları serbest bırakarak nabzı yönetin.',
      },
    },
  },
];

export const GOALS: { id: GoalId; label: string; desc: string }[] = [
  {
    id: 'baslangic',
    label: 'Spora Yeni Başlıyorum',
    desc: 'Güvenli form, temel adaptasyon ve doğru alet alışkanlığı',
  },
  {
    id: 'kilo-verme',
    label: 'Yağ Yakımı & Kondisyon',
    desc: 'Kalori açığı, metabolik hız ve yüksek enerji tüketimi',
  },
  {
    id: 'kas-gelistirme',
    label: 'Kas Gelişimi & Kuvvet',
    desc: 'Hipertrofi odaklı direnç makineleri ve kademeli yüklenme',
  },
  {
    id: 'form-koruma',
    label: 'Form Koruma & Zindelik',
    desc: 'Dengeli tüm vücut akışı ve hareketlilik',
  },
];

export const GOAL_LABELS: Record<GoalId, string> = {
  baslangic: 'Spora Yeni Başlıyorum',
  'kilo-verme': 'Yağ Yakımı & Kondisyon',
  'kas-gelistirme': 'Kas Gelişimi & Kuvvet',
  'form-koruma': 'Form Koruma & Zindelik',
};

export const ADMIN_GOAL_LABEL_MAP: Record<string, string> = {
  baslangic: 'Spora Yeni Başlayan',
  'kilo-verme': 'Kilo Verme & Kondisyon',
  'kas-gelistirme': 'Kas Geliştirme',
  'form-koruma': 'Form Koruma',
};

export const STATUS_DESCRIPTIONS: Record<ContentStatus, string> = {
  taslak: 'Taslak (Sadece sen görebilirsin, üzerinde çalışabilirsin)',
  'onay bekliyor': 'Onay Bekliyor (Antrenör incelemesinde)',
  yayında: 'Yayında (Onaylandı ve toplulukta aktif)',
  reddedildi: 'Reddedildi (Form/güvenlik revizyonu gerekiyor)',
};

export const FAQ_ITEMS = [
  {
    question: 'Üye olmadan önce uygulamayı kullanabilir miyim?',
    answer:
      'Evet! Salonumuzu, ekipmanlarımızı, kısa kullanım videolarını ve örnek antrenman rotalarını üye olmadan önce ücretsiz keşfedebilirsin.',
  },
  {
    question: 'Spor aletlerinin nasıl kullanılacağını öğrenebilir miyim?',
    answer:
      'Kesinlikle. Alet rehberimizde her makine için kısa kullanım videosu, başlangıç koltuk/pim ayarları, doğru-yanlış hareket örnekleri ve çalışan kas haritası yer alır.',
  },
  {
    question: 'Ön kayıt yaptırdığımda ne oluyor?',
    answer:
      'Ekibimiz seninle iletişime geçerek sana özel salon turu ve tanıtım seansı planlıyor.',
  },
  {
    question: 'Kendime uygun antrenman programını nasıl seçeceğim?',
    answer:
      'Uygulama içindeki etkileşimli adımları takip ederek fitness seviyene uygun programı saniyeler içinde oluşturabilirsin.',
  },
];

export const AUDIENCE_PROFILES = [
  {
    id: 'baslangic' as const,
    tabLabel: 'Spora Yeni Başlayanlar',
    headline: 'İlk günden ne yapacağını bilerek başla',
    summary:
      'Hangi makinenin nasıl ayarlandığını ve hangi kas grubunu çalıştırdığını salona gelmeden görsel ve video rehberle öğren.',
    ctaLabel: 'Başlangıç Aletlerini Gör',
    targetGoal: 'baslangic' as GoalId,
    steps: [
      {
        num: '01',
        title: 'Video & Ayarları İncele',
        text: 'Alet rehberinden kısa kullanım videosunu izle; koltuk yüksekliği, tutuş ve doğru-yanlış form ipuçlarını gör.',
      },
      {
        num: '02',
        title: 'Rotanı Netleştir',
        text: 'Başlangıç seviyesine uygun temel adaptasyon istasyonlarını seviyene göre set/tekrar rehberiyle takip et.',
      },
      {
        num: '03',
        title: 'Eğitmenle Tanış',
        text: 'Ücretsiz ön kayıtla salona gelip makineleri antrenör eşliğinde ilk kez güvenle dene.',
      },
    ],
  },
  {
    id: 'hedef' as const,
    tabLabel: 'Hedef Odaklı Çalışanlar',
    headline: 'Yağ yakımı veya kas gelişimi için doğru sıra',
    summary:
      'Hedefine hizmet etmeyen rastgele hareketler yerine kondisyon, kuvvet ve hipertrofi istasyonlarını bir arada planla.',
    ctaLabel: 'Hedef Rotası Seç',
    targetGoal: 'kas-gelistirme' as GoalId,
    steps: [
      {
        num: '01',
        title: 'Hedefini Belirle',
        text: 'Yağ yakımı, kas gelişimi veya form koruma hedeflerinden sana uygun olanı seç.',
      },
      {
        num: '02',
        title: 'Yapay Zekâdan Program Al',
        text: 'Süreni ve odak bölgeni seçerek salon makinelerimize tam uyumlu plan oluştur.',
      },
      {
        num: '03',
        title: 'Toplulukla Paylaş',
        text: 'Kendi antrenman rotanı profiline kaydet ve onaylı rotalar arasında keşfe çık.',
      },
    ],
  },
  {
    id: 'planli' as const,
    tabLabel: 'Zamanını Planlayanlar',
    headline: 'Salona gelmeden antrenmanını hazırla',
    summary:
      'Yoğun iş veya okul temposunda salonda ne yapacağını düşünerek vakit kaybetme; favori istasyonlarını önceden listele.',
    ctaLabel: 'Tanıtım Seansı Planla',
    targetGoal: 'form-koruma' as GoalId,
    steps: [
      {
        num: '01',
        title: 'Favori Aletlerini Seç',
        text: 'Düzenli kullanmak istediğin makineleri tek tıkla kişisel favori listene ekle.',
      },
      {
        num: '02',
        title: 'Sürene Göre Programla',
        text: '30, 45 veya 60 dakikalık zaman dilimine göre hazır istasyon sırasını takip et.',
      },
      {
        num: '03',
        title: 'Tek Seferde Uygula',
        text: 'Telefonundan set ve tekrar sayılarına bakarak antrenmanını kesintisiz tamamla.',
      },
    ],
  },
];
