(function (global) {
  "use strict";

  const WORKOUT_PROGRAMS = {
    push_width: {
      id: "push_width",
      shortName: "Push & Sleeves",
      title: "Chest, Side Delts & Triceps",
      subtitle: "Upper-chest fullness, wide shoulder caps, and tricep sleeve thickness.",
      duration: "55–65 min",
      focusTags: ["Upper Chest", "Side Delts", "Triceps"],
      exercises: [
        {
          id: "incline_db_press",
          muscle: "Upper Chest",
          sets: 4,
          repMin: 8,
          repMax: 10,
          restSec: 150,
          note: "30° bench angle. Dumbbells let long arms travel cleanly without shoulder impingement.",
          options: [
            {
              id: "incline_db",
              name: "Incline Dumbbell Press",
              equipment: "Free Weight",
              cue: "Keep elbows tucked ~45°, lower to upper chest stretch for 2 seconds, drive up smoothly."
            },
            {
              id: "incline_smith",
              name: "Incline Smith Machine Press",
              equipment: "Machine",
              cue: "Bar touches upper chest just below collarbone; great for pushing hard safely without a spotter."
            },
            {
              id: "incline_machine",
              name: "Incline Chest Press Machine",
              equipment: "Machine",
              cue: "Set seat so handles align with upper chest; control the eccentric back to a full stretch."
            },
            {
              id: "incline_bb",
              name: "Incline Barbell Bench Press",
              equipment: "Free Weight",
              cue: "Grip slightly wider than shoulder width; keep shoulder blades pinned down and back."
            }
          ]
        },
        {
          id: "mid_chest_press",
          muscle: "Mid Chest",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 120,
          note: "High stability press to pack overall pec mass onto a narrow ribcage.",
          options: [
            {
              id: "machine_chest_press",
              name: "Seated Machine Chest Press",
              equipment: "Machine",
              cue: "Push through the heel of your palm and squeeze chest at lockout without shrugging shoulders."
            },
            {
              id: "flat_db_press",
              name: "Flat Dumbbell Bench Press",
              equipment: "Free Weight",
              cue: "Keep feet planted, slight natural arch, and pause briefly at chest stretch."
            },
            {
              id: "chest_dips",
              name: "Assisted / Weighted Chest Dips",
              equipment: "Bodyweight / Machine",
              cue: "Lean torso ~20° forward and flare elbows slightly to bias chest over triceps."
            },
            {
              id: "flat_bb_press",
              name: "Flat Barbell Bench Press",
              equipment: "Free Weight",
              cue: "Touch lower chest cleanly; avoid bouncing off ribs."
            }
          ]
        },
        {
          id: "chest_fly",
          muscle: "Chest Isolation",
          sets: 3,
          repMin: 12,
          repMax: 15,
          restSec: 90,
          note: "Removes tricep dominance so long-armed lifters actually feel their chest grow.",
          options: [
            {
              id: "pec_deck",
              name: "Pec Deck / Machine Chest Fly",
              equipment: "Machine",
              cue: "Keep a soft bend in elbows and bring inner elbows together rather than just your hands."
            },
            {
              id: "cable_fly",
              name: "Mid-Height Cable Chest Fly",
              equipment: "Cable / Machine",
              cue: "Step forward into a staggered stance; slow 2-second stretch open."
            },
            {
              id: "flat_db_fly",
              name: "Flat Dumbbell Flyes",
              equipment: "Free Weight",
              cue: "Stop when upper arms reach bench level to keep constant chest tension."
            }
          ]
        },
        {
          id: "lateral_raise_1",
          muscle: "Side Delts (Width)",
          sets: 4,
          repMin: 12,
          repMax: 15,
          restSec: 75,
          note: "The #1 lift for looking broader in t-shirts and dress shirts.",
          options: [
            {
              id: "db_lateral_raise",
              name: "Dumbbell Lateral Raises",
              equipment: "Free Weight",
              cue: "Slight forward torso lean; push dumbbells out toward the walls rather than shrugging up."
            },
            {
              id: "cable_lateral_1",
              name: "Single-Arm Cable Lateral Raise",
              equipment: "Cable / Machine",
              cue: "Set pulley at wrist height; cross cable in front or behind body for constant bottom tension."
            },
            {
              id: "machine_lateral_1",
              name: "Seated Lateral Raise Machine",
              equipment: "Machine",
              cue: "Drive through your elbows against the pads; pause 1 second at shoulder height."
            }
          ]
        },
        {
          id: "tricep_overhead_1",
          muscle: "Triceps (Long Head)",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 90,
          note: "Overhead stretch targets the largest portion of the upper arm (~2/3 of arm mass).",
          options: [
            {
              id: "cable_oh_ext",
              name: "Overhead Cable Tricep Extension",
              equipment: "Cable / Machine",
              cue: "Face away from stack, let elbows flex deeply behind head for a full stretch, then extend."
            },
            {
              id: "db_oh_ext",
              name: "Seated Dumbbell Overhead Extension",
              equipment: "Free Weight",
              cue: "Hold one heavy dumbbell with both hands (or single-arm); keep elbows pointed forward."
            },
            {
              id: "ez_skull_crusher",
              name: "EZ-Bar Skull Crushers (Behind Head)",
              equipment: "Free Weight",
              cue: "Lower bar slightly behind the crown of your head so the long head stays stretched."
            }
          ]
        },
        {
          id: "tricep_pushdown_1",
          muscle: "Triceps (Lateral/Medial)",
          sets: 3,
          repMin: 12,
          repMax: 15,
          restSec: 75,
          note: "Rounds out the outer horseshoe of the arm for side-view sleeve fill.",
          options: [
            {
              id: "rope_pushdown",
              name: "Cable Rope Tricep Pushdown",
              equipment: "Cable / Machine",
              cue: "Pin elbows by your ribs and pull the rope apart at full lockout."
            },
            {
              id: "vbar_pushdown",
              name: "V-Bar / Straight-Bar Pushdown",
              equipment: "Cable / Machine",
              cue: "Allows heavier load; control up to 90°+ elbow bend before driving down."
            },
            {
              id: "close_grip_pushup",
              name: "Close-Grip Push-Ups / Dip Machine",
              equipment: "Bodyweight / Machine",
              cue: "Keep elbows close to your torso and stay upright to isolate triceps."
            }
          ]
        }
      ]
    },

    pull_thickness: {
      id: "pull_thickness",
      shortName: "Pull & Thickness",
      title: "Back, Rear Delts & Biceps",
      subtitle: "V-taper torso width, upper-back yoke thickness, and deep-stretch bicep growth.",
      duration: "55–65 min",
      focusTags: ["Lats (V-Taper)", "Mid Back", "Rear Delts", "Biceps"],
      exercises: [
        {
          id: "lat_pulldown_wide",
          muscle: "Lats (V-Taper Width)",
          sets: 4,
          repMin: 8,
          repMax: 12,
          restSec: 120,
          note: "Wider lats make your waist look smaller and your upper body broader in shirts.",
          options: [
            {
              id: "wide_lat_pulldown",
              name: "Wide/Medium-Grip Lat Pulldown",
              equipment: "Cable / Machine",
              cue: "Grip just outside shoulders; pull elbows down toward your hips, chest lifted."
            },
            {
              id: "assisted_pullup",
              name: "Pull-Ups / Assisted Pull-Up Machine",
              equipment: "Bodyweight / Machine",
              cue: "Full dead-hang stretch at bottom, pull chin cleanly over bar without swinging."
            },
            {
              id: "neutral_lat_pulldown_alt",
              name: "Neutral-Grip (V-Bar) Lat Pulldown",
              equipment: "Cable / Machine",
              cue: "Smooth shoulder path; drive elbows straight down alongside ribs."
            }
          ]
        },
        {
          id: "upper_back_row",
          muscle: "Upper Back & Mid Traps",
          sets: 4,
          repMin: 8,
          repMax: 12,
          restSec: 120,
          note: "Chest support prevents lower-back fatigue on long-torso frames so you can lift heavier.",
          options: [
            {
              id: "chest_supported_row",
              name: "Chest-Supported Row Machine",
              equipment: "Machine",
              cue: "Use a wide/neutral grip to target upper back; let shoulder blades stretch forward each rep."
            },
            {
              id: "t_bar_chest_row",
              name: "Chest-Supported T-Bar Row",
              equipment: "Free Weight / Machine",
              cue: "Pull elbows out ~45° and squeeze shoulder blades together for 1 second."
            },
            {
              id: "incline_db_row",
              name: "Incline Bench Dumbbell Row",
              equipment: "Free Weight",
              cue: "Lie chest-down on a 45° bench; row dumbbells toward mid-ribs."
            }
          ]
        },
        {
          id: "mid_row_cable",
          muscle: "Lower Lats & Thickness",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 105,
          note: "Adds front-to-back torso depth so clothes don't hang loosely.",
          options: [
            {
              id: "seated_cable_row",
              name: "Seated Cable Row (Neutral Grip)",
              equipment: "Cable / Machine",
              cue: "Sit tall, pull handle toward belly button, and avoid excessive backward torso swing."
            },
            {
              id: "one_arm_db_row",
              name: "Single-Arm Dumbbell Row",
              equipment: "Free Weight",
              cue: "Brace one hand on a bench; sweep dumbbell back toward your hip pocket."
            },
            {
              id: "bb_bent_row",
              name: "Bent-Over Barbell Row",
              equipment: "Free Weight",
              cue: "Keep spine neutral at ~45° torso angle and pull bar to upper abdomen."
            }
          ]
        },
        {
          id: "rear_delts",
          muscle: "Rear Delts & Posture",
          sets: 4,
          repMin: 12,
          repMax: 15,
          restSec: 75,
          note: "Fixes the tall-lifter forward shoulder slump and rounds out shoulders from the side.",
          options: [
            {
              id: "face_pulls",
              name: "Cable Face Pulls (Rope)",
              equipment: "Cable / Machine",
              cue: "Pull rope toward forehead/ears with thumbs pointing back; finish in a double-bicep pose."
            },
            {
              id: "reverse_pec_deck",
              name: "Reverse Pec Deck Machine Fly",
              equipment: "Machine",
              cue: "Sweep knuckles backward in a wide arc without pinching shoulder blades too early."
            },
            {
              id: "chest_supported_rear_fly",
              name: "Chest-Supported DB Rear-Delt Fly",
              equipment: "Free Weight",
              cue: "Lie face-down on 30° bench and raise light dumbbells out to the sides."
            }
          ]
        },
        {
          id: "bicep_stretch",
          muscle: "Biceps (Long Head)",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 90,
          note: "Long arms need loaded stretch at the bottom of the curl to trigger noticeable arm size.",
          options: [
            {
              id: "incline_db_curl",
              name: "Incline Dumbbell Bicep Curl",
              equipment: "Free Weight",
              cue: "Set bench to 45°–60°; keep elbows pinned behind torso and curl without swinging forward."
            },
            {
              id: "behind_back_cable_curl",
              name: "Behind-the-Back Cable Curl",
              equipment: "Cable / Machine",
              cue: "Step 1–2 feet in front of low pulley so arm trails behind torso at full stretch."
            },
            {
              id: "ez_bar_curl",
              name: "Standing EZ-Bar Bicep Curl",
              equipment: "Free Weight",
              cue: "Lower all the way to straight arms (no bounce) and keep elbows tucked at your sides."
            }
          ]
        },
        {
          id: "hammer_curl",
          muscle: "Brachialis & Forearms",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 75,
          note: "Pushes the bicep up and thickens the forearm—critical when wearing rolled sleeves or tees.",
          options: [
            {
              id: "db_hammer_curl",
              name: "Dumbbell Hammer Curl",
              equipment: "Free Weight",
              cue: "Palms face each other; curl cleanly without leaning back."
            },
            {
              id: "rope_hammer_curl",
              name: "Cable Rope Hammer Curl",
              equipment: "Cable / Machine",
              cue: "Constant cable tension at bottom and peak squeeze at top."
            },
            {
              id: "cross_body_hammer",
              name: "Cross-Body Dumbbell Hammer Curl",
              equipment: "Free Weight",
              cue: "Curl each dumbbell diagonally toward the opposite shoulder."
            }
          ]
        }
      ]
    },

    lower_core: {
      id: "lower_core",
      shortName: "Lower & Core",
      title: "Lower Body & Core Base",
      subtitle: "Athletic leg mass, lower-back resilience, and calves so proportions match upper gains.",
      duration: "50–60 min",
      focusTags: ["Quads", "Hamstrings", "Calves", "Core"],
      exercises: [
        {
          id: "quad_compound",
          muscle: "Quads & Glutes",
          sets: 4,
          repMin: 8,
          repMax: 12,
          restSec: 150,
          note: "Machine stability lets 6'0\" legs drive heavy quad hypertrophy without back limits.",
          options: [
            {
              id: "leg_press_45",
              name: "45° Leg Press Machine",
              equipment: "Machine",
              cue: "Feet shoulder-width in lower-mid sled; lower deeply while keeping tailbone flat on the pad."
            },
            {
              id: "hack_squat",
              name: "Hack Squat Machine",
              equipment: "Machine",
              cue: "Let knees travel smoothly forward over toes for maximum quad stretch."
            },
            {
              id: "barbell_squat",
              name: "Barbell Back Squat",
              equipment: "Free Weight",
              cue: "Use small heel plates if ankles are tight; brace core hard before each descent."
            },
            {
              id: "smith_squat",
              name: "Smith Machine Squat",
              equipment: "Machine",
              cue: "Place feet slightly forward of bar path for upright torso quad emphasis."
            }
          ]
        },
        {
          id: "hinge_rdl",
          muscle: "Hamstrings & Posterior",
          sets: 3,
          repMin: 8,
          repMax: 10,
          restSec: 120,
          note: "Strengthens posterior chain to improve posture and support upper-body pressing/rowing.",
          options: [
            {
              id: "db_rdl",
              name: "Dumbbell Romanian Deadlift (RDL)",
              equipment: "Free Weight",
              cue: "Soft knee bend; push hips straight back until hamstrings feel tight, stopping mid-shin."
            },
            {
              id: "bb_rdl",
              name: "Barbell Romanian Deadlift",
              equipment: "Free Weight",
              cue: "Keep bar shaving thighs/shins; drive hips forward to stand without hyperextending back."
            },
            {
              id: "trap_bar_dl",
              name: "Trap-Bar Deadlift",
              equipment: "Free Weight",
              cue: "Tall-lifter friendly leverage; push the floor away with flat back."
            }
          ]
        },
        {
          id: "quad_iso",
          muscle: "Quad Sweep",
          sets: 3,
          repMin: 12,
          repMax: 15,
          restSec: 90,
          note: "Fills out the thigh right above the knee.",
          options: [
            {
              id: "leg_extension",
              name: "Leg Extension Machine",
              equipment: "Machine",
              cue: "Pause 1 second at full lockout and lower smoothly for 2 seconds."
            },
            {
              id: "walking_lunges",
              name: "Dumbbell Walking Lunges",
              equipment: "Free Weight",
              cue: "Take controlled long strides; torso slightly upright for quad focus."
            },
            {
              id: "bulgarian_split",
              name: "Bulgarian Split Squats",
              equipment: "Free Weight",
              cue: "Back foot on bench; drop rear knee straight toward the floor."
            }
          ]
        },
        {
          id: "hamstring_curl",
          muscle: "Hamstrings (Knee Flexion)",
          sets: 3,
          repMin: 10,
          repMax: 15,
          restSec: 90,
          note: "Balances knee health and builds back-of-leg thickness.",
          options: [
            {
              id: "seated_leg_curl",
              name: "Seated Leg Curl Machine",
              equipment: "Machine",
              cue: "Lock thigh pad firmly down; seated position puts hamstrings in a stronger stretch."
            },
            {
              id: "lying_leg_curl",
              name: "Lying Leg Curl Machine",
              equipment: "Machine",
              cue: "Keep hips pressed into the pad as you curl heels toward glutes."
            },
            {
              id: "single_leg_rdl",
              name: "Single-Leg Dumbbell RDL",
              equipment: "Free Weight",
              cue: "Light hand support on rack for balance; slow stretch down."
            }
          ]
        },
        {
          id: "calves",
          muscle: "Calves",
          sets: 4,
          repMin: 12,
          repMax: 15,
          restSec: 75,
          note: "Pausing at the bottom prevents tendon bounce and helps long lower legs actually grow.",
          options: [
            {
              id: "standing_calf",
              name: "Standing / Seated Calf Raise Machine",
              equipment: "Machine",
              cue: "Pause 1–2 seconds in the deep bottom stretch on every single rep."
            },
            {
              id: "leg_press_calf",
              name: "Leg Press Calf Raises",
              equipment: "Machine",
              cue: "Balls of feet on bottom edge of sled; smooth full range of motion."
            },
            {
              id: "single_db_calf",
              name: "Single-Leg Dumbbell Calf Raise",
              equipment: "Free Weight",
              cue: "Stand on a step/plate holding a dumbbell; pause at bottom stretch."
            }
          ]
        },
        {
          id: "abs_core",
          muscle: "Core / Abs",
          sets: 3,
          repMin: 12,
          repMax: 15,
          restSec: 75,
          note: "Weighted ab work thickens the core wall for better posture and tighter waist stability.",
          options: [
            {
              id: "cable_crunch",
              name: "Kneeling Cable Rope Crunch",
              equipment: "Cable / Machine",
              cue: "Lock hips stationary and curl ribcage down toward pelvis—don't just sit back."
            },
            {
              id: "ab_crunch_machine",
              name: "Ab Crunch Machine",
              equipment: "Machine",
              cue: "Exhale hard as you crunch forward; control the return."
            },
            {
              id: "hanging_leg_raise",
              name: "Hanging Knee / Leg Raises",
              equipment: "Bodyweight",
              cue: "Curl pelvis upward at the top rather than just swinging legs."
            }
          ]
        }
      ]
    },

    upper_arms: {
      id: "upper_arms",
      shortName: "Upper & Arms",
      title: "Upper Frame & Arm Specialization",
      subtitle: "Second weekly volume for shoulders, upper chest, back, traps, and sleeve-popping arms.",
      duration: "55–65 min",
      focusTags: ["Shoulders", "Upper Chest", "Traps", "Biceps & Triceps"],
      exercises: [
        {
          id: "overhead_press",
          muscle: "Shoulders (Front & Side)",
          sets: 3,
          repMin: 8,
          repMax: 10,
          restSec: 120,
          note: "Heavy overhead pressing builds dense upper-shoulder thickness.",
          options: [
            {
              id: "seated_db_ohp",
              name: "Seated Dumbbell Shoulder Press",
              equipment: "Free Weight",
              cue: "Set bench upright (~80°); keep elbows angled ~30° forward of your torso."
            },
            {
              id: "machine_ohp",
              name: "Machine Shoulder Press",
              equipment: "Machine",
              cue: "Great for pushing safely close to failure without lower-back fatigue."
            },
            {
              id: "smith_ohp",
              name: "Smith Machine Shoulder Press",
              equipment: "Machine",
              cue: "Lower bar smoothly to chin/upper chest level."
            },
            {
              id: "barbell_ohp",
              name: "Standing Barbell Overhead Press",
              equipment: "Free Weight",
              cue: "Squeeze glutes and core tight; press straight overhead and push head slightly through."
            }
          ]
        },
        {
          id: "upper_chest_2",
          muscle: "Upper Chest (Collar Fill)",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 90,
          note: "Second weekly touchpoint for upper chest so shirt collars sit snug.",
          options: [
            {
              id: "low_high_cable_fly",
              name: "Low-to-High Cable Fly",
              equipment: "Cable / Machine",
              cue: "Scoop hands upward and inward toward upper-chest/chin height; squeeze 1 second."
            },
            {
              id: "incline_db_fly",
              name: "Incline Dumbbell Flyes",
              equipment: "Free Weight",
              cue: "30° bench; keep chest lifted and stretch wide with slight elbow bend."
            },
            {
              id: "incline_machine_2",
              name: "Incline Chest Press Machine",
              equipment: "Machine",
              cue: "Controlled reps, focusing on smooth chest contraction rather than max weight."
            }
          ]
        },
        {
          id: "back_width_2",
          muscle: "Lats & Bicep Assist",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 105,
          note: "Maintains 2x/week back frequency for faster V-taper progress.",
          options: [
            {
              id: "neutral_pulldown_2",
              name: "Neutral-Grip Lat Pulldown",
              equipment: "Cable / Machine",
              cue: "Palms facing each other; drive elbows straight down toward your pockets."
            },
            {
              id: "assisted_chinup",
              name: "Underhand / Assisted Chin-Ups",
              equipment: "Bodyweight / Machine",
              cue: "Shoulder-width supinated grip hits both lower lats and biceps hard."
            },
            {
              id: "single_arm_pulldown",
              name: "Single-Arm Cable Lat Pulldown",
              equipment: "Cable / Machine",
              cue: "Slightly lean toward working side to align with lat fibers."
            }
          ]
        },
        {
          id: "traps_shrugs",
          muscle: "Upper Traps (Yoke)",
          sets: 3,
          repMin: 12,
          repMax: 15,
          restSec: 75,
          note: "Thick traps frame the neck and make crew-neck shirts look noticeably fuller.",
          options: [
            {
              id: "db_shrugs",
              name: "Dumbbell Shrugs (Slight Forward Lean)",
              equipment: "Free Weight",
              cue: "Hinge ~10° forward, shrug straight up toward ears, pause 1–2 seconds at top."
            },
            {
              id: "smith_shrugs",
              name: "Smith Machine Shrugs",
              equipment: "Machine",
              cue: "Smooth heavy overload; avoid rolling shoulders in circles."
            },
            {
              id: "trap_bar_shrugs",
              name: "Trap-Bar Shrugs",
              equipment: "Free Weight",
              cue: "Neutral grip lets you load traps cleanly without bar scraping thighs."
            }
          ]
        },
        {
          id: "lateral_raise_2",
          muscle: "Side Delts (Width #2)",
          sets: 4,
          repMin: 12,
          repMax: 15,
          restSec: 60,
          note: "Side delts recover fast and respond best to 2–3 hits per week.",
          options: [
            {
              id: "cable_lateral_2",
              name: "Cable Lateral Raises",
              equipment: "Cable / Machine",
              cue: "Constant tension right from the bottom; avoid swinging torso."
            },
            {
              id: "db_lateral_2",
              name: "Dumbbell Lateral Raises",
              equipment: "Free Weight",
              cue: "Lead with elbows/pinkies slightly higher than thumbs only if shoulder feels good."
            },
            {
              id: "machine_lateral_2",
              name: "Lateral Raise Machine",
              equipment: "Machine",
              cue: "Great for controlled high-rep drop sets on the last set."
            }
          ]
        },
        {
          id: "bicep_preacher",
          muscle: "Biceps (Peak & Thickness)",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 90,
          note: "Locks upper arm on the pad so your back can't steal tension from your biceps.",
          options: [
            {
              id: "preacher_machine",
              name: "Preacher Curl Machine / EZ-Bar",
              equipment: "Machine / Free Weight",
              cue: "Control down to ~85–90% extension (don't snap bottom joint), curl smoothly."
            },
            {
              id: "single_db_preacher",
              name: "Single-Arm Dumbbell Preacher Curl",
              equipment: "Free Weight",
              cue: "Fixes left-right arm imbalances common with long limbs."
            },
            {
              id: "cable_bicep_curl",
              name: "Straight-Bar Cable Bicep Curl",
              equipment: "Cable / Machine",
              cue: "Elbows locked slightly ahead of ribs; constant tension."
            }
          ]
        },
        {
          id: "tricep_arm_2",
          muscle: "Triceps + Forearm Finisher",
          sets: 3,
          repMin: 10,
          repMax: 12,
          restSec: 75,
          note: "Finishes off arm day; optionally superset with reverse curls for thicker forearms.",
          options: [
            {
              id: "dip_machine",
              name: "Seated Tricep Dip Machine",
              equipment: "Machine",
              cue: "Keep torso upright and elbows tucked to keep load strictly on triceps."
            },
            {
              id: "oh_db_tricep_2",
              name: "Overhead Dumbbell Extension",
              equipment: "Free Weight",
              cue: "Deep stretch behind head; smooth lockout."
            },
            {
              id: "ez_close_grip",
              name: "Close-Grip Bench / Reverse Curls Superset",
              equipment: "Free Weight",
              cue: "Hands shoulder-width on bench; elbows tucked tight along ribs."
            }
          ]
        }
      ]
    }
  };

  // Weekday keys matching JS Date.getDay(): 0=Sun .. 6=Sat
  const WEEKDAYS = [
    { key: 1, short: "Mon", full: "Monday" },
    { key: 2, short: "Tue", full: "Tuesday" },
    { key: 3, short: "Wed", full: "Wednesday" },
    { key: 4, short: "Thu", full: "Thursday" },
    { key: 5, short: "Fri", full: "Friday" },
    { key: 6, short: "Sat", full: "Saturday" },
    { key: 0, short: "Sun", full: "Sunday" }
  ];

  const DEFAULT_SCHEDULE = {
    1: "push_width",
    2: "pull_thickness",
    3: "rest",
    4: "lower_core",
    5: "upper_arms",
    6: "rest",
    0: "rest"
  };

  const REST_DAY_TIPS = {
    3: {
      title: "Midweek Active Recovery",
      subtitle: "Your upper body grows during recovery—not just inside the gym.",
      checklist: [
        "Walk 7,000–10,000 steps to stay athletic without burning away your calorie surplus.",
        "Hit your 160 g protein target today even though you aren't lifting.",
        "Do 5 minutes of doorway chest stretches & shoulder wall slides to keep tall posture sharp."
      ]
    },
    6: {
      title: "Weekend Growth & Reload",
      subtitle: "Keep food consistent so Monday's pressing strength climbs.",
      checklist: [
        "Don't skip meals on weekends—under-eating Saturday/Sunday stalls lean bulks fast.",
        "Get 8 hours of sleep and drink 3L+ water with your 5g creatine.",
        "Optional: 15–20 min light incline walk or mobility."
      ]
    },
    0: {
      title: "Sunday Reset & Weigh-In",
      subtitle: "Check your weekly scale trend and prep easy high-protein meals for Monday.",
      checklist: [
        "Weigh yourself first thing in the morning after using the bathroom.",
        "Aim for +0.25 to +0.4 kg/week pace from your 83 kg baseline.",
        "Prep 2–3 grab-and-go protein options (eggs, Greek yogurt, chicken, or shakes)."
      ]
    }
  };

  const TALL_COACH_TIPS = [
    "Tall-frame rule #1: Side delts (lateral raises) and upper chest (30° incline) change how t-shirts fit faster than flat benching alone.",
    "Long arms mean greater range of motion—control the lowering phase for 2 seconds instead of swinging heavier weights with momentum.",
    "Triceps make up ~2/3 of upper-arm size. Never skip your overhead tricep extension—it stretches the big long head your pushdowns miss.",
    "At 6'0\" and 83 kg, aim for a patient +250–350 kcal lean surplus (+0.25–0.4 kg/wk). Dirty bulking adds waist size before arm size.",
    "Hit the top of your rep range cleanly across all sets (e.g., 3×10) before adding 2–2.5 kg. Small weekly jumps compound fast.",
    "If a bench or machine is busy at the gym, tap 'Swap Alternative' on any card—your choice is saved automatically for next week."
  ];

  global.GYM_DATA = {
    WORKOUT_PROGRAMS,
    WEEKDAYS,
    DEFAULT_SCHEDULE,
    REST_DAY_TIPS,
    TALL_COACH_TIPS,
    USER_PROFILE: {
      height: "6'0\" (183 cm)",
      startWeightKg: 83.0,
      proteinGoalG: 160
    }
  };
})(window);
