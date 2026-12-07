import type { EquipmentItem, GoalId } from '../types/fitness';
import {
  AUDIENCE_PROFILES,
  EQUIPMENT_LIST,
  FAQ_ITEMS,
  GOALS,
} from './equipment';

type EquipmentTranslationOverlay = Omit<
  EquipmentItem,
  'id' | 'level' | 'goal' | 'image' | 'videoMotionType' | 'muscleActivation'
> & {
  muscleActivation: {
    primaryLabels: string[];
    secondaryLabels: string[];
    summary: string;
  };
};

const EQUIPMENT_EN_BY_ID: Record<string, EquipmentTranslationOverlay> = {
  'chest-press-selectorized': {
    name: 'Biomechanical Chest Press Machine',
    zone: 'Isolated Strength Zone',
    targetMuscle: 'Pectorals (Chest), Front Delts & Triceps',
    duration: '10 min',
    sets: '3 Sets × 10–12 Reps',
    howToUse:
      'Adjust seat height so the handles align with mid-chest. Pin your shoulder blades to the pad and press forward smoothly with control.',
    safetyTip:
      'Avoid locking your elbows at the top; lower the weight under control without letting the stack slam.',
    videoDurationLabel: '0:12 Loop',
    setupSteps: [
      'Adjust the seat pin so the handles sit at mid-chest / nipple line when seated.',
      'Use the foot pedal to bring the handles slightly forward for a comfortable, strain-free start.',
      'Press your back and head firmly against the pad, keeping shoulder blades retracted and down.',
      'Insert the weight pin at a light resistance where you can perform 12 clean reps with ease.',
    ],
    muscleActivation: {
      primaryLabels: ['Pectoralis Major (Chest)'],
      secondaryLabels: ['Anterior Deltoid (Front Shoulder)', 'Triceps'],
      summary:
        'Fixed track guidance targets chest fibers safely without requiring free-weight stabilization.',
    },
    techniqueComparison: {
      correctTitle: 'Proper Form (Joint-Friendly Press)',
      correctPoints: [
        'Elbows track at roughly a 45° downward angle rather than flaring to 90°.',
        'Exhale during the press and keep a slight ~5% bend at full extension.',
        'Back and shoulders stay pinned to the pad; only your arms move forward.',
      ],
      incorrectTitle: 'Common Mistake (Shoulder Overload)',
      incorrectPoints: [
        'Flaring elbows up to shoulder height (T-shape), creating shoulder impingement.',
        'Snapping elbows into full lock and rolling shoulders off the pad.',
        'Dropping the weight fast and letting shoulders jerk backward.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Setting the seat too low or too high',
        whyRisky:
          'When handles align near the neck, stress shifts away from the chest into the front shoulder joint.',
        fix: 'Set the seat so handles align directly with mid-chest.',
      },
      {
        mistake: 'Over-arching the lower back and lifting hips',
        whyRisky: 'Places unnecessary compression on the lumbar spine.',
        fix: 'Plant feet firmly on the floor and brace your core slightly against the pad.',
      },
      {
        mistake: 'Letting the weight drop during the return phase',
        whyRisky: 'Loses muscular tension and shocks tendons at the bottom.',
        fix: 'Lower the handles under a 2–3 second controlled tempo.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Sets × 12 Reps',
        tempo: '2s Press · 1s Pause · 2s Return',
        weightGuidance: 'Light load (~20–30% body weight) to groove clean movement',
        rest: '60–75s rest',
        tip: 'For the first 2 weeks, focus more on keeping shoulder blades pinned than adding weight.',
      },
      Orta: {
        setsReps: '3–4 Sets × 10–12 Reps',
        tempo: '1–2s Crisp Press · 3s Slow Lower',
        weightGuidance: 'Choose a load where the last 2 reps feel challenging with clean form',
        rest: '75–90s rest',
        tip: 'Squeezing your chest for 1 second at peak contraction markedly boosts activation.',
      },
      İleri: {
        setsReps: '4 Sets × 8–10 Reps (optional drop set on final set)',
        tempo: '1s Powerful Press · 3–4s Controlled Eccentric',
        weightGuidance: 'Progressive overload targeting +2.5 kg weekly increments',
        rest: '90–120s rest',
        tip: 'Keep shoulders anchored to the pad and head back even on your heaviest working sets.',
      },
    },
  },
  'lat-pulldown': {
    name: 'Lat Pulldown Machine',
    zone: 'Isolated Strength Zone',
    targetMuscle: 'Latissimus Dorsi, Mid-Back & Biceps',
    duration: '12 min',
    sets: '3 Sets × 10–12 Reps',
    howToUse:
      'Lock the thigh pad snugly over your legs, grip the bar slightly wider than shoulder width, lean back slightly, and pull toward your upper chest.',
    safetyTip:
      'Never pull the bar behind your neck; always pull smoothly toward your collarbone and upper chest.',
    videoDurationLabel: '0:12 Loop',
    setupSteps: [
      'Adjust the knee pad tightly over your thighs so your body stays anchored during pulls.',
      'Plant both feet flat and stable on the floor rather than resting on your toes.',
      'Grip the bar about a hand-width wider than shoulder width with a comfortable hook grip.',
      'Lean back slightly (10–15°) with a tall chest to establish a clean vertical pulling path.',
    ],
    muscleActivation: {
      primaryLabels: ['Latissimus Dorsi (Lats)', 'Rhomboids & Mid-Traps'],
      secondaryLabels: ['Biceps', 'Rear Deltoids', 'Core'],
      summary:
        'Foundational machine for improving posture, building V-taper back width, and developing pull-up strength.',
    },
    techniqueComparison: {
      correctTitle: 'Proper Form (Scapula-Initiated Pull)',
      correctPoints: [
        'Initiate each rep by depressing shoulders down and drawing shoulder blades together.',
        'Drive elbows down toward the floor and slightly forward rather than flaring out.',
        'Pull bar to collarbone / upper chest level, then extend arms smoothly.',
      ],
      incorrectTitle: 'Common Mistake (Swinging / Behind-the-Neck)',
      incorrectPoints: [
        'Swinging the torso 45° backward using lower-back momentum.',
        'Pulling behind the head, compressing the neck and rotator cuff.',
        'Pulling strictly with biceps while shrugging shoulders toward ears.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Swinging torso far back to heave the bar down',
        whyRisky: 'Shifts load from lats to the lower back and turns it into a sloppy row.',
        fix: 'Hold a steady 10–15° lean; drop 1–2 weight plates if momentum takes over.',
      },
      {
        mistake: 'Shrugging shoulders up toward the ears',
        whyRisky: 'Creates neck tension and prevents proper lat engagement.',
        fix: 'Depress your shoulders down and away from your ears before bending the elbows.',
      },
      {
        mistake: 'Pulling the bar behind the neck',
        whyRisky: 'Places excessive strain on the shoulder capsule and cervical spine.',
        fix: 'Always pull in front of your chin toward the upper chest.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Sets × 12 Reps',
        tempo: '2s Pull · 1s Squeeze · 2–3s Return',
        weightGuidance: 'Light-to-moderate load where you feel your back—not just arms—working',
        rest: '60–75s rest',
        tip: 'Think of your hands as hooks and drive your elbows down toward your pockets.',
      },
      Orta: {
        setsReps: '3–4 Sets × 10–12 Reps',
        tempo: '1–2s Strong Pull · 1s Hold · 3s Full Stretch',
        weightGuidance: 'Resistance that challenges the final 2 reps cleanly',
        rest: '75–90s rest',
        tip: 'Allow a brief stretch at the top of each rep before pulling again.',
      },
      İleri: {
        setsReps: '4 Sets × 8–10 Reps (varied grip widths)',
        tempo: '1s Explosive · 1s Isometric · 3s Eccentric',
        weightGuidance: 'High controlled resistance (~70–100% body weight)',
        rest: '90–120s rest',
        tip: 'Add a 3-second isometric hold on the final rep instead of half-reps.',
      },
    },
  },
  'leg-press': {
    name: 'Leg Press (45° Sled Machine)',
    zone: 'Lower Body Strength Zone',
    targetMuscle: 'Quadriceps, Glutes & Hamstrings',
    duration: '12 min',
    sets: '3 Sets × 12 Reps',
    howToUse:
      'Place feet shoulder-width apart flat on the platform. Release the safety catches, lower knees under control toward your chest, and press through your heels.',
    safetyTip:
      'Never snap-lock your knees straight at the top; keep your hips and lower back pressed firmly against the seat at all times.',
    videoDurationLabel: '0:12 Loop',
    setupSteps: [
      'Adjust the backrest to a comfortable angle and press your lower back flush into the pad.',
      'Set feet shoulder-width apart near mid-platform with toes turned out 10–15°.',
      'Press slightly up, rotate both side safety handles outward, and grip the side handles firmly.',
      'At the end of your set, lock both safety catches securely before relaxing your legs.',
    ],
    muscleActivation: {
      primaryLabels: ['Quadriceps (Front Thigh)', 'Gluteus Maximus (Glutes)'],
      secondaryLabels: ['Hamstrings', 'Calves', 'Core / Spine Stability'],
      summary:
        'Builds lower-body strength and muscle safely without loading vertical compression onto the spine.',
    },
    techniqueComparison: {
      correctTitle: 'Proper Form (Knee-Toe Alignment & Planted Hips)',
      correctPoints: [
        'Knees track smoothly in line with your toes throughout the descent.',
        'Glutes and lower back remain glued to the seat pad through full range.',
        'Knees stop just shy of full lock at the top of every rep.',
      ],
      incorrectTitle: 'Common Mistake (Knee Lock & Valgus Cave)',
      incorrectPoints: [
        'Hyperextending and locking knees straight at the top under heavy load.',
        'Letting knees cave inward (valgus) during descent or drive.',
        'Lowering so deep that hips peel off the seat and lower back rounds.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Fully locking knees at the top of the rep',
        whyRisky: 'Transfers load off the muscles directly onto the knee joint cartilage.',
        fix: 'Stop at ~95% extension and transition smoothly into the next rep.',
      },
      {
        mistake: 'Lifting heels and pressing solely through toes',
        whyRisky: 'Overloads patellar tendons and reduces stability.',
        fix: 'Drive force through your heels and midfoot with flat feet on the sled.',
      },
      {
        mistake: 'Allowing knees to collapse inward',
        whyRisky: 'Strains knee ligaments and meniscus.',
        fix: 'Actively track knees slightly outward in line with your toes.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Sets × 12 Reps',
        tempo: '2–3s Slow Lower · 1–2s Balanced Press',
        weightGuidance: 'Start with empty sled or 10–15 kg per side to master depth',
        rest: '75–90s rest',
        tip: 'Stop lowering right before your hips start lifting off the seat pad.',
      },
      Orta: {
        setsReps: '3–4 Sets × 10–12 Reps',
        tempo: '3s Controlled Lower · 1s Pause · 1s Strong Press',
        weightGuidance: 'Progress gradually (+5 kg total) while preserving full back contact',
        rest: '90–120s rest',
        tip: 'Placing feet one step higher on the sled increases glute and hamstring recruitment.',
      },
      İleri: {
        setsReps: '4 Sets × 8–12 Reps',
        tempo: '3–4s Eccentric · 1s Bottom Pause · Explosive Drive',
        weightGuidance: 'High mechanical tension; keep hands gripping side handles firmly',
        rest: '120s rest',
        tip: 'Never push on your knees with your hands—select a load your legs can control cleanly.',
      },
    },
  },
  'cable-crossover': {
    name: 'Dual Adjustable Pulley (Cable Station)',
    zone: 'Functional Strength Zone',
    targetMuscle: 'Chest, Back, Shoulders & Core Complex',
    duration: '12 min',
    sets: '3 Sets × 12 Reps',
    howToUse:
      'Set both pulleys to chest height. Step forward into a staggered stance, keep your torso steady, and sweep your arms in a wide arc until hands meet in front.',
    safetyTip:
      'Avoid jerking the weight back; keep elbows softly bent throughout to protect the shoulder joint.',
    videoDurationLabel: '0:12 Loop',
    setupSteps: [
      'Pin both cable trolleys at matching height (chest to shoulder level).',
      'Verify both weight stacks are set to the exact same resistance.',
      'Step 1–1.5 steps forward into a split stance for balance.',
      'Keep chest proud and elbows bent ~15–20° fixed through the entire motion.',
    ],
    muscleActivation: {
      primaryLabels: ['Pectorals (Inner & Mid Chest)', 'Anterior Deltoids'],
      secondaryLabels: ['Core Stabilizers', 'Biceps (Isometric Support)'],
      summary:
        'Constant cable tension keeps muscles engaged through every millimeter while training core balance.',
    },
    techniqueComparison: {
      correctTitle: 'Proper Form (Wide Arc & Fixed Elbow Angle)',
      correctPoints: [
        'Hold a fixed elbow bend as if hugging a wide tree.',
        'Shoulders stay down and back as hands meet near mid-chest.',
        'Open arms under control just until aligned with your torso.',
      ],
      incorrectTitle: 'Common Mistake (Torso Swinging & Pressing)',
      incorrectPoints: [
        'Leaning torso forward and bending elbows to turn the fly into a press.',
        'Over-stretching arms far behind the torso, straining the front shoulder capsule.',
        'Slamming the weight stacks together at the end of reps.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Bending and straightening elbows to turn it into a press',
        whyRisky: 'Removes chest isolation and shifts effort onto triceps and front delts.',
        fix: 'Lock in a gentle ~15% elbow bend and pivot solely from the shoulder joint.',
      },
      {
        mistake: 'Setting uneven pulley heights or mismatched weights',
        whyRisky: 'Creates asymmetrical loading and spinal twist.',
        fix: 'Double-check matching numbers on both towers before starting.',
      },
      {
        mistake: 'Letting cables yank your arms backward uncontrolled',
        whyRisky: 'Strains the anterior shoulder ligaments.',
        fix: 'Anchor with your front foot and resist the return for 2–3 seconds.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 Sets × 12–15 Reps',
        tempo: '2s Squeeze · 1s Pause · 2–3s Controlled Open',
        weightGuidance: 'Light 1–2 plates (5–7.5 kg per side) to dial in stability',
        rest: '60s rest',
        tip: 'A staggered foot stance prevents your lower back from swaying forward and back.',
      },
      Orta: {
        setsReps: '3–4 Sets × 12 Reps',
        tempo: '1–2s Bring Together · 1s Hold · 3s Negative',
        weightGuidance: 'Load you can hold cleanly for 1 second at mid-chest without momentum',
        rest: '60–75s rest',
        tip: 'Set pulleys above shoulder height and sweep downward to emphasize lower chest.',
      },
      İleri: {
        setsReps: '4 Sets × 10–15 Reps (high / mid / low angle mix)',
        tempo: '1s Smooth · 2s Peak Squeeze · 3s Slow Stretch',
        weightGuidance: 'Moderate-high tension prioritizing mind-muscle connection',
        rest: '60–90s rest',
        tip: 'Keep wrists neutral and imagine bringing your pinkies closer together at peak contraction.',
      },
    },
  },
  'curved-treadmill': {
    name: 'Curved Non-Motorized Performance Treadmill',
    zone: 'Cardio & Conditioning Zone',
    targetMuscle: 'Lower Body, Glutes & Cardiovascular System',
    duration: '15 min',
    sets: 'Intervals / Brisk Pace',
    howToUse:
      'Self-powered belt with no motor: stepping onto the front curve accelerates the belt, while drifting back toward the center slows you down naturally.',
    safetyTip:
      'Hold both side rails when first stepping on to feel belt response; slow down by taking short steps in the center dip.',
    videoDurationLabel: '0:12 Loop',
    setupSteps: [
      'Step onto both side footplates while the belt is completely stationary and grip the rails.',
      'Place one foot on the mid-front curve and take a gentle walking step to feel the belt glide.',
      'Once balanced, release the rails and swing your arms naturally.',
      'To stop, step back toward the center dip and hold the side rail until the belt halts.',
    ],
    muscleActivation: {
      primaryLabels: ['Glutes & Hamstrings', 'Quadriceps & Calves'],
      secondaryLabels: ['Core Posture Stabilizers', 'Cardiovascular Endurance'],
      summary:
        'Actively engages posterior chain muscles to propel the belt, boosting calorie burn by ~30% with low joint shock.',
    },
    techniqueComparison: {
      correctTitle: 'Proper Form (Mid-Forefoot Strike & Upright Torso)',
      correctPoints: [
        'Eyes forward, slight forward lean from the ankles, relaxed shoulders.',
        'Foot lands softly under your center of mass on the midfoot/forefoot.',
        'Arms bent ~90° swinging rhythmically opposite your stride.',
      ],
      incorrectTitle: 'Common Mistake (Holding Rails & Heavy Heel Strike)',
      incorrectPoints: [
        'Leaning on side rails throughout the workout, altering natural gait.',
        'Overstriding far ahead and slamming heels down hard.',
        'Looking down at the console, rounding the neck and upper back.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Hanging onto handrails while walking or running',
        whyRisky: 'Sharply reduces calorie expenditure and distorts running posture.',
        fix: 'Only hold rails when mounting/dismounting; keep arms free while moving.',
      },
      {
        mistake: 'Stepping too far forward at the very start',
        whyRisky: 'Because there is no motor, stepping far onto the front curve accelerates rapidly.',
        fix: 'Spend the first 3 minutes brisk-walking near the middle and build pace gradually.',
      },
      {
        mistake: 'Jumping off onto side rails while slats are moving fast',
        whyRisky: 'Increases trip or balance loss risk.',
        fix: 'Shorten your stride in the center curve; the belt stops on its own in 1–2 seconds.',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '12–15 min Brisk Walk',
        tempo: 'Comfortable conversational pace (~5–6 km/h equivalent)',
        weightGuidance: 'Start on resistance setting 1 (lightest) if equipped',
        rest: '30s easy pace every 5 min',
        tip: 'Use the talk test: if you can speak short sentences comfortably, you are in the sweet spot.',
      },
      Orta: {
        setsReps: '15–20 min Intervals (1 min Fast · 1 min Walk)',
        tempo: '8–10 km/h run · 5 km/h recovery',
        weightGuidance: 'Resistance level 1 or 2 for fat-loss conditioning',
        rest: '60s active walk',
        tip: 'Step closer to the front curve for fast intervals, then drift back to center to recover.',
      },
      İleri: {
        setsReps: '8–10 Sprint Intervals (20s Sprint · 40s Rest)',
        tempo: 'Max safe sprint or high-resistance sled push walk',
        weightGuidance: 'High resistance sled mode (level 3–4)',
        rest: '40s full recovery',
        tip: 'Finish with a 3-minute easy cooldown walk to gradually lower heart rate.',
      },
    },
  },
  'water-rower': {
    name: 'Water-Resistance Rowing Ergometer',
    zone: 'Cardio & Conditioning Zone',
    targetMuscle: 'Full Body (~84% Active Muscle Mass)',
    duration: '12 min',
    sets: '3 × 500m Pace',
    howToUse:
      'Secure the foot straps. Drive powerfully with your legs first (60% power), hinge torso slightly back (20%), then finish by pulling the handle to your lower ribs (20%).',
    safetyTip:
      'Keep your back tall—never round your lumbar spine. On recovery, extend arms first, hinge torso forward, then bend knees last.',
    videoDurationLabel: '0:12 Loop',
    setupSteps: [
      'Adjust footplates so the strap crosses the widest ball of your foot.',
      'Tighten straps snugly while allowing slight natural heel lift at the catch.',
      'Sit tall on your sit bones with an upright chest.',
      'Hold the handle shoulder-width with flat wrists in a straight pulling line.',
    ],
    muscleActivation: {
      primaryLabels: ['Quadriceps (Leg Drive)', 'Back & Lats (Pull)'],
      secondaryLabels: ['Glutes & Hamstrings', 'Biceps', 'Core', 'Cardiovascular System'],
      summary:
        'Low-impact full-body ergometer engaging roughly 84% of skeletal muscles in a single rhythmic stroke.',
    },
    techniqueComparison: {
      correctTitle: 'Proper Sequence (Legs → Body → Arms)',
      correctPoints: [
        'Drive begins with legs while arms stay straight.',
        'Recovery reverses exact order: Arms forward → Torso hinge → Knees bend.',
        'Handle pulls smoothly in a level horizontal line to the lower ribs.',
      ],
      incorrectTitle: 'Common Mistake (Rounded Back & Early Arm Pull)',
      incorrectPoints: [
        'Pulling with arms before legs finish pushing, straining biceps and lower back.',
        'Bending knees early on return and looping the handle up over the knees.',
        'Slumping the lower back and dropping chin forward when fatigued.',
      ],
    },
    commonMistakes: [
      {
        mistake: 'Pulling mainly with arms and lower back instead of legs',
        whyRisky: 'Fatigues arms rapidly and increases lumbar strain.',
        fix: '60% of rowing power comes from leg drive—straighten legs first, arms finish last.',
      },
      {
        mistake: 'Bending knees before arms extend forward on recovery',
        whyRisky: 'Forces the handle over your knees and breaks chain alignment.',
        fix: 'Cue yourself: "Push (legs) – Pull (arms) | Reach (arms) – Bend (knees)".',
      },
      {
        mistake: 'Leaning excessively far back at the finish',
        whyRisky: 'Overworks hip flexors/core and delays the next catch.',
        fix: 'Stop torso lean around the 11 o’clock angle (~15–20° back).',
      },
    ],
    levelGuides: {
      Başlangıç: {
        setsReps: '3 × 3 min Rowing (20–22 strokes/min)',
        tempo: '1s Crisp Drive · 2–3s Calm Recovery',
        weightGuidance: 'Water flywheel scales resistance with your pull speed—focus on flow',
        rest: '90s rest',
        tip: 'Prioritize strong leg drives and relaxed recovery rather than frantic stroke rates.',
      },
      Orta: {
        setsReps: '3 × 500m or 12 min Steady Pace (24–26 SPM)',
        tempo: 'Explosive Leg Drive · Controlled 2s Return',
        weightGuidance: 'Aim to keep your 500m split time consistent across intervals',
        rest: '60–90s rest',
        tip: 'A 1:2 drive-to-recovery ratio maximizes stroke power and efficiency.',
      },
      İleri: {
        setsReps: '4 × 500m Max Effort or 2000m Time Trial (26–30 SPM)',
        tempo: 'High wattage output with seamless leg-torso synchronization',
        weightGuidance: 'Hold all 500m splits within 2 seconds of each other',
        rest: '90–120s rest',
        tip: 'Even at high stroke rates, relax shoulders during recovery to manage heart rate.',
      },
    },
  },
};

export function getLocalizedEquipmentItem(
  item: EquipmentItem,
  lang?: string
): EquipmentItem {
  if (!lang?.startsWith('en')) return item;
  const overlay = EQUIPMENT_EN_BY_ID[item.id];
  if (!overlay) return item;
  return {
    ...item,
    ...overlay,
    muscleActivation: {
      ...item.muscleActivation,
      ...overlay.muscleActivation,
    },
  };
}

export function getLocalizedEquipmentList(lang?: string): EquipmentItem[] {
  if (!lang?.startsWith('en')) return EQUIPMENT_LIST;
  return EQUIPMENT_LIST.map((item) => getLocalizedEquipmentItem(item, lang));
}

export function getLocalizedGoals(
  lang?: string
): { id: GoalId; label: string; desc: string }[] {
  if (!lang?.startsWith('en')) return GOALS;
  return [
    {
      id: 'baslangic',
      label: 'New to Training',
      desc: 'Safe form, foundational adaptation, and machine confidence',
    },
    {
      id: 'kilo-verme',
      label: 'Fat Loss & Conditioning',
      desc: 'Calorie burn, metabolic pace, and sustained endurance',
    },
    {
      id: 'kas-gelistirme',
      label: 'Muscle Growth & Strength',
      desc: 'Hypertrophy-focused resistance machines and progressive overload',
    },
    {
      id: 'form-koruma',
      label: 'Fitness & Wellness',
      desc: 'Balanced full-body flow, posture, and mobility',
    },
  ];
}

export function getLocalizedFaqItems(lang?: string) {
  if (!lang?.startsWith('en')) return FAQ_ITEMS;
  return [
    {
      question: 'Can I use the app before becoming a gym member?',
      answer:
        'Yes! You can preview our gym floor, machines, short form-demo videos, and sample workout routes for free before registering.',
    },
    {
      question: 'Can I learn how to use the gym equipment beforehand?',
      answer:
        'Absolutely. Our Equipment Guide includes short movement demos, seat/pin setup steps, proper vs. mistake comparisons, and active muscle maps for every machine.',
    },
    {
      question: 'What happens after I submit pre-registration?',
      answer:
        'Our coaching team confirms your chosen date and time slot and prepares a complimentary 1-on-1 gym tour and intro session.',
    },
    {
      question: 'How do I pick the right workout plan for my level?',
      answer:
        'Follow the interactive goal selector or open our AI Smart Planner to build a tailored routine in seconds based on your level and schedule.',
    },
  ];
}

export function getLocalizedAudienceProfiles(lang?: string) {
  if (!lang?.startsWith('en')) return AUDIENCE_PROFILES;
  return [
    {
      id: 'baslangic' as const,
      tabLabel: 'First-Timers',
      headline: 'Know exactly what to do from day one',
      summary:
        'Learn how every machine is adjusted and which muscle groups it targets with visual and video guides before arriving at the gym.',
      ctaLabel: 'Browse Starter Machines',
      targetGoal: 'baslangic' as GoalId,
      steps: [
        {
          num: '01',
          title: 'Watch Video & Setup Cues',
          text: 'Check short demo videos in the Equipment Guide for seat height, grip width, and proper vs. mistake cues.',
        },
        {
          num: '02',
          title: 'Follow Your Route',
          text: 'Stick to starter adaptation stations with level-matched sets, reps, and rest intervals.',
        },
        {
          num: '03',
          title: 'Meet a Coach',
          text: 'Book a free pre-registration visit and try every machine safely alongside a trainer.',
        },
      ],
    },
    {
      id: 'hedef' as const,
      tabLabel: 'Goal-Driven Athletes',
      headline: 'Structured progression for fat loss or muscle gain',
      summary:
        'Replace guesswork with a cohesive blend of conditioning, strength, and hypertrophy stations built around your goal.',
      ctaLabel: 'Choose a Goal Route',
      targetGoal: 'kas-gelistirme' as GoalId,
      steps: [
        {
          num: '01',
          title: 'Pick Your Focus',
          text: 'Select fat loss, muscle building, or overall wellness as your primary route.',
        },
        {
          num: '02',
          title: 'Generate an AI Plan',
          text: 'Set your available minutes and muscle focus to get a plan matched to our gym machines.',
        },
        {
          num: '03',
          title: 'Share & Track',
          text: 'Save routines to your profile, log working weights, and explore top community workouts.',
        },
      ],
    },
    {
      id: 'planli' as const,
      tabLabel: 'Busy Schedules',
      headline: 'Prepare your workout before stepping inside',
      summary:
        'Skip wasted floor time between work and study—save your favorite stations and hit your sets efficiently.',
      ctaLabel: 'Book an Intro Session',
      targetGoal: 'form-koruma' as GoalId,
      steps: [
        {
          num: '01',
          title: 'Save Favorite Machines',
          text: 'Bookmark the equipment you use most in one tap to build a personal station checklist.',
        },
        {
          num: '02',
          title: 'Plan by Time Window',
          text: 'Follow pre-ordered 30, 45, or 60-minute machine flows with built-in rest timers.',
        },
        {
          num: '03',
          title: 'Train Uninterrupted',
          text: 'Use Workout Focus Mode right from your phone with wake-lock and live set tracking.',
        },
      ],
    },
  ];
}
