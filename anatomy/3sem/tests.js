/* Embryology: Dermatology  (UWorld Cases) - 1 cases, ONE bank, English + Uzbek (uz)
   Register:  QBank.register("<subject>", "<topic>", EMBRYOLOGY_DERM);
   photo -> question image | img -> ARRAY of explanation images | explanation: [[img:N]] marks where img[N] is shown
   uz -> { q, a, explanation }  (a[] keeps the SAME order as the English a[]; correct is shared) */
window.TEST_QUESTIONS = {
  img1rasm: [
    {
      photo: "./assets/image1.png",
      q: "1?",
      a: [
        "Nervus medianus",
        "Nervus ulnaris",
        "Nervus radialis",
        "Nervus musculocutaneus",
        "Nervus interosseus anterior",
      ],
      correct: 1,
      explanation:
        "The <b>nervus ulnaris (C8–T1)</b> passes posterior to the medial epicondyle of the humerus and enters the anterior forearm between the two heads of the <b>musculus flexor carpi ulnaris</b>. It innervates this muscle, the medial half of the <b>musculus flexor digitorum profundus</b>, and most intrinsic muscles of the hand. Injury may cause ulnar clawing and sensory loss in the medial 1.5 digits.",
      uz: {
        q: "1?",
        a: [
          "O'rta nerv",
          "Tirsak nervi",
          "Bilak nervi",
          "Mushak-teri nervi",
          "Oldingi suyaklararo nerv",
        ],
        explanation:
          "<b>Nervus ulnaris</b> yelka suyagining medial epikondilidan orqada o'tib, bilakning oldingi sohasiga <b>musculus flexor carpi ulnaris</b> mushagining ikki boshchasi orasidan kiradi. U shu mushakni, <b>musculus flexor digitorum profundus</b> mushagining medial yarmini va qo'l panjasining ko'pchilik ichki mushaklarini innervatsiya qiladi. Shikastlanganda 4–5-barmoqlarda tirnoqsimon deformatsiya va qo'l panjasining medial 1,5 barmog'ida sezuvchanlik pasayishi kuzatilishi mumkin.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "2?",
      a: [
        "Caput ulnare musculi pronatoris teretis",
        "Caput radiale musculi pronatoris teretis",
        "Caput humerale musculi pronatoris teretis",
        "Caput longum musculi tricipitis brachii",
        "Caput mediale musculi tricipitis brachii",
      ],
      correct: 2,
      explanation:
        "The <b>caput humerale musculi pronatoris teretis</b> originates from the medial epicondyle of the humerus. Together with the ulnar head, it forms the <b>musculus pronator teres</b>, which inserts on the lateral surface of the radius. The muscle pronates the forearm and assists with elbow flexion. The <b>nervus medianus</b> passes between its two heads.",
      uz: {
        q: "2?",
        a: [
          "Pronator teres mushagining tirsak suyagiga birikuvchi boshchasi",
          "Pronator teres mushagining radial boshchasi",
          "Pronator teres mushagining yelka suyagiga birikuvchi boshchasi",
          "Uch boshli yelka mushagining uzun boshchasi",
          "Uch boshli yelka mushagining medial boshchasi",
        ],
        explanation:
          "<b>Caput humerale musculi pronatoris teretis</b> yelka suyagining medial epikondilidan boshlanadi. U ulnar boshcha bilan birgalikda <b>musculus pronator teres</b> mushagini hosil qiladi. Mushak radius suyagining lateral yuzasiga birikib, bilakni pronatsiya qiladi va tirsak bo'g'imini bukishda yordam beradi. <b>Nervus medianus</b> ushbu mushakning ikki boshchasi orasidan o'tadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "3?",
      a: [
        "Musculus flexor carpi radialis",
        "Musculus flexor digitorum superficialis",
        "Musculus palmaris longus",
        "Musculus flexor carpi ulnaris",
        "Musculus extensor carpi ulnaris",
      ],
      correct: 3,
      explanation:
        "The <b>musculus flexor carpi ulnaris</b> has humeral and ulnar heads. It inserts on the pisiform bone, with ligamentous extensions to the hook of the hamate and the base of the fifth metacarpal. It is innervated by the <b>nervus ulnaris</b> and flexes and adducts the wrist.",
      uz: {
        q: "3?",
        a: [
          "Bilakni bukuvchi radial mushak",
          "Barmoqlarni yuzaki bukuvchi mushak",
          "Uzun kaft mushagi",
          "Bilakni bukuvchi tirsak mushagi",
          "Bilakni yozuvchi tirsak mushagi",
        ],
        explanation:
          "<b>Musculus flexor carpi ulnaris</b> yelka va tirsak boshchalaridan tashkil topgan. U no'xatsimon suyakga birikadi, shuningdek boylamlar orqali ilmoqsimon suyakning ilmoqchasiga va beshinchi kaft suyagining asosiga tutashadi. <b>Nervus ulnaris</b> tomonidan innervatsiya qilinadi. Bilak-kaft bo'g'imini bukadi va qo'l panjasini tirsak tomonga yaqinlashtiradi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "4?",
      a: [
        "Arteria radialis",
        "Arteria ulnaris",
        "Arteria brachialis",
        "Arteria interossea anterior",
        "Arteria interossea posterior",
      ],
      correct: 1,
      explanation:
        "The <b>arteria ulnaris</b> is the larger terminal branch of the <b>arteria brachialis</b>. It descends through the anterior forearm and enters the hand superficial to the <b>retinaculum flexorum</b>, lateral to the pisiform bone. It is the principal contributor to the <b>arcus palmaris superficialis</b> and gives rise to the <b>arteria interossea communis</b>.",
      uz: {
        q: "4?",
        a: [
          "Bilakning radial arteriyasi",
          "Bilakning ulnar arteriyasi",
          "Yelka arteriyasi",
          "Oldingi suyaklararo arteriya",
          "Orqa suyaklararo arteriya",
        ],
        explanation:
          "<b>Arteria ulnaris</b> <b>arteria brachialis</b>ning ikkita oxirgi shoxidan kattarog'idir. U bilakning oldingi yuzasi bo'ylab pastga tushib, no'xatsimon suyakning lateral tomonidan, <b>retinaculum flexorum</b>ning yuzasidan qo'l panjasiga kiradi. U yuzaki kaft arterial yoyining asosiy qismini hosil qiladi va undan <b>arteria interossea communis</b> ajraladi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "5?",
      a: [
        "Branch of the radial artery",
        "Branch of the brachial artery",
        "Branch of the ulnar artery",
        "Branch of the axillary artery",
        "Branch of the posterior interosseous artery",
      ],
      correct: 2,
      explanation:
        "The <b>arteria interossea communis</b> usually arises from the <b>arteria ulnaris</b>. It quickly divides into the <b>arteria interossea anterior</b> and <b>arteria interossea posterior</b>, which supply the deep anterior and posterior compartments of the forearm.",
      uz: {
        q: "5?",
        a: [
          "Radial arteriyaning shoxi",
          "Yelka arteriyasining shoxi",
          "Ulnar arteriyaning shoxi",
          "Qo'ltiq arteriyasining shoxi",
          "Orqa suyaklararo arteriyaning shoxi",
        ],
        explanation:
          "<b>Arteria interossea communis</b> odatda <b>arteria ulnaris</b>dan ajraladi. U tezda <b>arteria interossea anterior</b> va <b>arteria interossea posterior</b>ga bo'linadi. Ushbu arteriyalar bilakning oldingi va orqa chuqur mushak qavatlarini qon bilan ta'minlaydi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "6?",
      a: [
        "Musculus flexor digitorum profundus",
        "Musculus flexor digitorum superficialis",
        "Musculus flexor pollicis longus",
        "Musculus pronator quadratus",
        "Musculus brachioradialis",
      ],
      correct: 1,
      explanation:
        "The <b>musculus flexor digitorum superficialis</b> is an intermediate-layer muscle of the anterior forearm. Its four tendons pass into the hand and split around the tendons of the <b>musculus flexor digitorum profundus</b>. It inserts on the middle phalanges and flexes the proximal interphalangeal joints of digits 2–5. It is innervated by the <b>nervus medianus</b>.",
      uz: {
        q: "6?",
        a: [
          "Barmoqlarni chuqur bukuvchi mushak",
          "Barmoqlarni yuzaki bukuvchi mushak",
          "Bosh barmoqni uzun bukuvchi mushak",
          "To'rtburchak pronator mushak",
          "Yelka-bilak mushagi",
        ],
        explanation:
          "<b>Musculus flexor digitorum superficialis</b> bilak oldingi mushaklarining oraliq qavatida joylashadi. Uning to'rtta payi qo'l panjasiga o'tib, <b>musculus flexor digitorum profundus</b> paylarini o'rab o'tish uchun ikkiga ajraladi. Mushak 2–5-barmoqlarning o'rta falangalariga birikib, proksimal interfalangeal bo'g'imlarni bukadi. <b>Nervus medianus</b> tomonidan innervatsiya qilinadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "7?",
      a: [
        "Arteria interossea posterior",
        "Arteria radialis",
        "Arteria ulnaris",
        "Arteria interossea anterior",
        "Arteria interossea communis",
      ],
      correct: 3,
      explanation:
        "The <b>arteria interossea anterior</b> arises from the <b>arteria interossea communis</b>. It descends along the anterior surface of the <b>membrana interossea antebrachii</b>, accompanying the <b>nervus interosseus anterior</b> between the <b>musculus flexor digitorum profundus</b> and <b>musculus flexor pollicis longus</b>. It supplies the deep anterior forearm muscles.",
      uz: {
        q: "7?",
        a: [
          "Orqa suyaklararo arteriya",
          "Radial arteriya",
          "Ulnar arteriya",
          "Oldingi suyaklararo arteriya",
          "Umumiy suyaklararo arteriya",
        ],
        explanation:
          "<b>Arteria interossea anterior</b> <b>arteria interossea communis</b>dan boshlanadi. U <b>membrana interossea antebrachii</b>ning oldingi yuzasi bo'ylab, <b>musculus flexor digitorum profundus</b> va <b>musculus flexor pollicis longus</b> orasidan <b>nervus interosseus anterior</b> bilan birga pastga tushadi. Bilakning oldingi chuqur mushaklarini qon bilan ta'minlaydi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "8?",
      a: [
        "Musculus flexor digitorum superficialis",
        "Musculus flexor pollicis longus",
        "Musculus flexor digitorum profundus",
        "Musculus flexor carpi ulnaris",
        "Musculus pronator teres",
      ],
      correct: 2,
      explanation:
        "The <b>musculus flexor digitorum profundus</b> is a deep muscle of the anterior forearm. Its tendons insert on the bases of the distal phalanges of digits 2–5, allowing flexion at the distal interphalangeal joints. Its lateral half is innervated by the <b>nervus interosseus anterior</b>, while its medial half is supplied by the <b>nervus ulnaris</b>.",
      uz: {
        q: "8?",
        a: [
          "Barmoqlarni yuzaki bukuvchi mushak",
          "Bosh barmoqni uzun bukuvchi mushak",
          "Barmoqlarni chuqur bukuvchi mushak",
          "Bilakni bukuvchi tirsak mushagi",
          "Yumaloq pronator mushak",
        ],
        explanation:
          "<b>Musculus flexor digitorum profundus</b> bilakning oldingi chuqur qavatida joylashadi. Uning paylari 2–5-barmoqlarning distal falangalari asosiga birikadi va distal interfalangeal bo'g'imlarni bukish imkonini beradi. Mushakning lateral yarmi <b>nervus interosseus anterior</b>, medial yarmi esa <b>nervus ulnaris</b> tomonidan innervatsiya qilinadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "9?",
      a: [
        "Interosseous membrane between the radius and ulna",
        "Ligament between the forearm and humerus",
        "Fibrous plate in the palm",
        "Capsule of the elbow joint",
        "Ligament between the radius and carpal bones",
      ],
      correct: 0,
      explanation:
        "The <b>membrana interossea antebrachii</b> is a dense fibrous sheet connecting the interosseous borders of the radius and ulna. It provides attachment for deep forearm muscles and helps transfer forces between the two bones. Its openings allow passage of interosseous vessels.",
      uz: {
        q: "9?",
        a: [
          "Radius va ulna orasidagi suyaklararo parda",
          "Bilak va yelka suyaklari orasidagi boylam",
          "Kaftdagi fibroz plastinka",
          "Tirsak bo'g'imining kapsulasi",
          "Radius va kaft usti suyaklari orasidagi boylam",
        ],
        explanation:
          "<b>Membrana interossea antebrachii</b> radius va ulna suyaklarining suyaklararo qirralarini birlashtirib turuvchi zich fibroz pardadir. U bilakning chuqur mushaklari uchun birikish joyi bo'lib xizmat qiladi va ikki suyak orasida kuchlarning uzatilishiga yordam beradi. Uning teshiklari orqali suyaklararo qon tomirlari o'tadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "10?",
      a: [
        "Musculus pronator teres",
        "Musculus supinator",
        "Musculus pronator quadratus",
        "Musculus flexor carpi radialis",
        "Musculus brachioradialis",
      ],
      correct: 2,
      explanation:
        "The <b>musculus pronator quadratus</b> is a deep, square-shaped muscle in the distal anterior forearm. It originates from the distal anterior ulna and inserts on the distal anterior radius. It is innervated by the <b>nervus interosseus anterior</b> and is the primary pronator of the forearm.",
      uz: {
        q: "10?",
        a: [
          "Yumaloq pronator mushak",
          "Supinator mushagi",
          "To'rtburchak pronator mushak",
          "Bilakni bukuvchi radial mushak",
          "Yelka-bilak mushagi",
        ],
        explanation:
          "<b>Musculus pronator quadratus</b> bilakning distal oldingi qismida joylashgan chuqur, to'rtburchak shakldagi mushakdir. U ulna suyagining distal oldingi yuzasidan boshlanib, radiusning distal oldingi yuzasiga birikadi. <b>Nervus interosseus anterior</b> tomonidan innervatsiya qilinadi va bilakni pronatsiya qiluvchi asosiy mushaklardan biridir.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "11?",
      a: [
        "Tendo musculi flexoris carpi radialis",
        "Tendo musculi palmaris longi",
        "Tendo musculi flexoris carpi ulnaris",
        "Tendo musculi extensoris carpi ulnaris",
        "Tendo musculi flexoris digitorum superficialis",
      ],
      correct: 2,
      explanation:
        "The <b>tendo musculi flexoris carpi ulnaris</b> attaches primarily to the pisiform bone. Through the <b>ligamentum pisohamatum</b> and <b>ligamentum pisometacarpale</b>, its insertion is extended to the hook of the hamate and the base of the fifth metacarpal. The muscle flexes and adducts the wrist.",
      uz: {
        q: "11?",
        a: [
          "Bilakni bukuvchi radial mushak payi",
          "Uzun kaft mushagi payi",
          "Bilakni bukuvchi tirsak mushagi payi",
          "Bilakni yozuvchi tirsak mushagi payi",
          "Barmoqlarni yuzaki bukuvchi mushak payi",
        ],
        explanation:
          "<b>Tendo musculi flexoris carpi ulnaris</b> asosan no'xatsimon suyakga birikadi. <b>Ligamentum pisohamatum</b> va <b>ligamentum pisometacarpale</b> orqali uning birikishi ilmoqsimon suyakning ilmoqchasi va beshinchi kaft suyagining asosigacha davom etadi. Mushak bilak-kaft bo'g'imini bukadi va qo'l panjasini tirsak tomonga yaqinlashtiradi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "12?",
      a: [
        "Arcus palmaris superficialis",
        "Arcus palmaris profundus",
        "Arcus carpeus dorsalis",
        "Arcus carpeus palmaris",
        "Arteria recurrens radialis",
      ],
      correct: 1,
      explanation:
        "The <b>arcus palmaris profundus</b> is formed mainly by the <b>arteria radialis</b> and is usually completed by the deep palmar branch of the <b>arteria ulnaris</b>. It lies deep to the long flexor tendons and gives rise to the <b>arteriae metacarpeae palmares</b>.",
      uz: {
        q: "12?",
        a: [
          "Yuzaki kaft arterial yoyi",
          "Chuqur kaft arterial yoyi",
          "Orqa bilak-kaft arterial yoyi",
          "Oldingi bilak-kaft arterial yoyi",
          "Radial qaytuvchi arteriya",
        ],
        explanation:
          "<b>Arcus palmaris profundus</b> asosan <b>arteria radialis</b> hisobiga hosil bo'ladi va odatda <b>arteria ulnaris</b>ning chuqur kaft shoxi bilan to'ldiriladi. U barmoqlarni bukuvchi uzun paylardan chuqurroqda joylashadi va kaftning metakarpal arteriyalarini beradi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "13?",
      a: [
        "Arcus palmaris profundus",
        "Arcus carpeus dorsalis",
        "Arcus palmaris superficialis",
        "Arcus carpeus palmaris",
        "Arteria interossea anterior",
      ],
      correct: 2,
      explanation:
        "The <b>arcus palmaris superficialis</b> is formed mainly by the <b>arteria ulnaris</b> and is usually completed by the superficial palmar branch of the <b>arteria radialis</b>. It lies deep to the palmar aponeurosis and gives rise to the common palmar digital arteries.",
      uz: {
        q: "13?",
        a: [
          "Chuqur kaft arterial yoyi",
          "Orqa bilak-kaft arterial yoyi",
          "Yuzaki kaft arterial yoyi",
          "Oldingi bilak-kaft arterial yoyi",
          "Oldingi suyaklararo arteriya",
        ],
        explanation:
          "<b>Arcus palmaris superficialis</b> asosan <b>arteria ulnaris</b> hisobiga hosil bo'ladi va odatda <b>arteria radialis</b>ning yuzaki kaft shoxi bilan to'ldiriladi. U kaft aponevrozining chuqur tomonida joylashadi va umumiy kaft barmoq arteriyalarini beradi. Ushbu arteriyalar keyinchalik xususiy kaft barmoq arteriyalariga bo'linadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "14?",
      a: [
        "Ramus palmaris superficialis arteriae radialis",
        "Ramus palmaris profundus arteriae radialis",
        "Ramus palmaris superficialis arteriae ulnaris",
        "Ramus palmaris profundus arteriae ulnaris",
        "Arteria interossea communis",
      ],
      correct: 0,
      explanation:
        "The <b>ramus palmaris superficialis arteriae radialis</b> passes toward the palm through the thenar region. It commonly anastomoses with the <b>arteria ulnaris</b> to complete the <b>arcus palmaris superficialis</b>. The main trunk of the radial artery contributes primarily to the deep palmar arch.",
      uz: {
        q: "14?",
        a: [
          "Radial arteriyaning yuzaki kaft shoxi",
          "Radial arteriyaning chuqur kaft shoxi",
          "Ulnar arteriyaning yuzaki kaft shoxi",
          "Ulnar arteriyaning chuqur kaft shoxi",
          "Umumiy suyaklararo arteriya",
        ],
        explanation:
          "<b>Ramus palmaris superficialis arteriae radialis</b> bosh barmoq asosidagi mushaklar sohasi orqali kaftga yo'naladi. U ko'pincha <b>arteria ulnaris</b> bilan anastomoz hosil qilib, yuzaki kaft arterial yoyini to'ldiradi. Radial arteriyaning asosiy poyasi esa chuqur kaft arterial yoyining hosil bo'lishida qatnashadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "15?",
      a: [
        "Tendo musculi flexoris carpi ulnaris",
        "Tendo musculi palmaris longi",
        "Tendo musculi flexoris carpi radialis",
        "Tendo musculi brachioradialis",
        "Tendo musculi extensoris carpi radialis longi",
      ],
      correct: 2,
      explanation:
        "The <b>tendo musculi flexoris carpi radialis</b> passes through its own compartment in the <b>retinaculum flexorum</b> and inserts mainly on the bases of the second and third metacarpal bones. The muscle is innervated by the <b>nervus medianus</b> and flexes and abducts the wrist.",
      uz: {
        q: "15?",
        a: [
          "Bilakni bukuvchi tirsak mushagi payi",
          "Uzun kaft mushagi payi",
          "Bilakni bukuvchi radial mushak payi",
          "Yelka-bilak mushagi payi",
          "Bilakni yozuvchi uzun radial mushak payi",
        ],
        explanation:
          "<b>Tendo musculi flexoris carpi radialis</b> <b>retinaculum flexorum</b> ichidagi alohida kanaldan o'tib, asosan ikkinchi va uchinchi kaft suyaklarining asosiga birikadi. Mushak <b>nervus medianus</b> tomonidan innervatsiya qilinadi. Bilak-kaft bo'g'imini bukadi va qo'l panjasini radial tomonga og'diradi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "16?",
      a: [
        "Musculus flexor digitorum profundus",
        "Musculus flexor pollicis longus",
        "Musculus flexor digitorum superficialis",
        "Musculus abductor pollicis longus",
        "Musculus extensor pollicis longus",
      ],
      correct: 1,
      explanation:
        "The <b>musculus flexor pollicis longus</b> originates from the anterior surface of the radius and the interosseous membrane. Its tendon inserts on the base of the distal phalanx of the thumb. It flexes the thumb, especially at the interphalangeal joint, and is innervated by the <b>nervus interosseus anterior</b>.",
      uz: {
        q: "16?",
        a: [
          "Barmoqlarni chuqur bukuvchi mushak",
          "Bosh barmoqni uzun bukuvchi mushak",
          "Barmoqlarni yuzaki bukuvchi mushak",
          "Bosh barmoqni uzoqlashtiruvchi uzun mushak",
          "Bosh barmoqni yozuvchi uzun mushak",
        ],
        explanation:
          "<b>Musculus flexor pollicis longus</b> radius suyagining oldingi yuzasi va suyaklararo pardadan boshlanadi. Uning payi bosh barmoqning distal falangasi asosiga birikadi. Mushak bosh barmoqni, ayniqsa interfalangeal bo'g'imda bukadi va <b>nervus interosseus anterior</b> tomonidan innervatsiya qilinadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "17?",
      a: [
        "Tendo musculi flexoris carpi radialis",
        "Tendo musculi extensoris carpi ulnaris",
        "Tendo musculi brachioradialis",
        "Tendo musculi palmaris longi",
        "Tendo musculi flexoris carpi ulnaris",
      ],
      correct: 2,
      explanation:
        "The <b>tendo musculi brachioradialis</b> inserts on the lateral surface of the distal radius near the radial styloid process. Although the <b>musculus brachioradialis</b> is innervated by the <b>nervus radialis</b>, it acts as an elbow flexor, particularly when the forearm is in the neutral position.",
      uz: {
        q: "17?",
        a: [
          "Bilakni bukuvchi radial mushak payi",
          "Bilakni yozuvchi tirsak mushagi payi",
          "Yelka-bilak mushagi payi",
          "Uzun kaft mushagi payi",
          "Bilakni bukuvchi tirsak mushagi payi",
        ],
        explanation:
          "<b>Tendo musculi brachioradialis</b> radius suyagining distal lateral yuzasiga, bigizsimon o'simta yaqiniga birikadi. <b>Musculus brachioradialis</b> <b>nervus radialis</b> tomonidan innervatsiya qilinsa-da, tirsak bo'g'imini bukadi. Ayniqsa bilak neytral holatda turganda faol ishlaydi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "18?",
      a: [
        "Rami arteriae ulnaris",
        "Rami arteriae radialis",
        "Rami perforantes arteriae interosseae anterioris",
        "Rami arteriae interosseae posterioris",
        "Rami arteriae interosseae communis",
      ],
      correct: 2,
      explanation:
        "The <b>rami perforantes arteriae interosseae anterioris</b> pass through the <b>membrana interossea antebrachii</b> to communicate with vessels on the posterior side of the forearm. These branches contribute to collateral blood supply between the anterior and posterior compartments.",
      uz: {
        q: "18?",
        a: [
          "Ulnar arteriyaning shoxlari",
          "Radial arteriyaning shoxlari",
          "Oldingi suyaklararo arteriyaning teshib o'tuvchi shoxlari",
          "Orqa suyaklararo arteriyaning shoxlari",
          "Umumiy suyaklararo arteriyaning shoxlari",
        ],
        explanation:
          "<b>Rami perforantes arteriae interosseae anterioris</b> <b>membrana interossea antebrachii</b>ni teshib o'tib, bilakning orqa tomonidagi qon tomirlari bilan tutashadi. Bu shoxlar bilakning oldingi va orqa mushak qavatlari orasida qo'shimcha qon aylanish yo'llarini hosil qilishga yordam beradi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "19?",
      a: [
        "Musculus supinator",
        "Musculus pronator quadratus",
        "Musculus pronator teres",
        "Musculus flexor carpi radialis",
        "Musculus brachioradialis",
      ],
      correct: 2,
      explanation:
        "The <b>musculus pronator teres</b> is a superficial muscle of the anterior forearm with humeral and ulnar heads. It inserts on the lateral surface of the radius and pronates the forearm, while also assisting with elbow flexion. The <b>nervus medianus</b> passes between its two heads.",
      uz: {
        q: "19?",
        a: [
          "Supinator mushagi",
          "To'rtburchak pronator mushak",
          "Yumaloq pronator mushak",
          "Bilakni bukuvchi radial mushak",
          "Yelka-bilak mushagi",
        ],
        explanation:
          "<b>Musculus pronator teres</b> bilakning oldingi yuzasidagi yuzaki mushak bo'lib, yelka va tirsak boshchalaridan tashkil topadi. U radius suyagining lateral yuzasiga birikadi va bilakni pronatsiya qiladi. Bundan tashqari, tirsak bo'g'imini bukishda ham yordam beradi. <b>Nervus medianus</b> mushakning ikki boshchasi orasidan o'tadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "20?",
      a: [
        "Arteria interossea anterior",
        "Arteria interossea posterior",
        "Arteria radialis",
        "Arteria ulnaris",
        "Arteria interossea communis",
      ],
      correct: 1,
      explanation:
        "The <b>arteria interossea posterior</b> usually arises from the <b>arteria interossea communis</b>. It passes into the posterior compartment of the forearm and descends with the <b>nervus interosseus posterior</b>, supplying the extensor muscles. It also participates in arterial anastomoses around the wrist.",
      uz: {
        q: "20?",
        a: [
          "Oldingi suyaklararo arteriya",
          "Orqa suyaklararo arteriya",
          "Radial arteriya",
          "Ulnar arteriya",
          "Umumiy suyaklararo arteriya",
        ],
        explanation:
          "<b>Arteria interossea posterior</b> odatda <b>arteria interossea communis</b>dan boshlanadi. U bilakning orqa mushaklar qavatiga o'tib, <b>nervus interosseus posterior</b> bilan birga pastga tushadi va yozuvchi mushaklarni qon bilan ta'minlaydi. Shuningdek, bilak-kaft sohasidagi arterial anastomozlarda qatnashadi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "21?",
      a: [
        "Ramus recurrens nervi mediani",
        "Ramus superficialis nervi ulnaris",
        "Ramus superficialis nervi radialis",
        "Ramus profundus nervi radialis",
        "Nervus interosseus anterior",
      ],
      correct: 2,
      explanation:
        "The <b>ramus superficialis nervi radialis</b> is primarily sensory. It travels deep to the <b>musculus brachioradialis</b> and becomes superficial near the distal radius. It supplies sensation to the dorsolateral hand and the proximal dorsal surfaces of the lateral 2.5 digits, excluding their distal nail-bed regions.",
      uz: {
        q: "21?",
        a: [
          "O'rta nervning qaytuvchi shoxi",
          "Tirsak nervining yuzaki shoxi",
          "Bilak nervining yuzaki shoxi",
          "Bilak nervining chuqur shoxi",
          "Oldingi suyaklararo nerv",
        ],
        explanation:
          "<b>Ramus superficialis nervi radialis</b> asosan sezuvchi nerv shoxidir. U bilakda <b>musculus brachioradialis</b> mushagining chuqur tomonidan o'tib, radiusning distal qismiga yaqin yuzaga chiqadi. Qo'l panjasining orqa-lateral yuzasi hamda lateral 2,5 barmoqning proksimal dorsal qismlarini sezgi bilan ta'minlaydi. Barmoqlarning distal tirnoq sohasi terisini esa innervatsiya qilmaydi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "22?",
      a: [
        "Arteria ulnaris",
        "Arteria brachialis",
        "Arteria radialis",
        "Arteria interossea anterior",
        "Arteria interossea posterior",
      ],
      correct: 2,
      explanation:
        "The <b>arteria radialis</b> is the smaller lateral terminal branch of the <b>arteria brachialis</b>. It descends along the lateral forearm, passes through the anatomical snuffbox, and enters the palm to form the main part of the <b>arcus palmaris profundus</b>. Its pulse can be palpated near the distal radius, lateral to the tendon of the <b>musculus flexor carpi radialis</b>.",
      uz: {
        q: "22?",
        a: [
          "Ulnar arteriya",
          "Yelka arteriyasi",
          "Radial arteriya",
          "Oldingi suyaklararo arteriya",
          "Orqa suyaklararo arteriya",
        ],
        explanation:
          "<b>Arteria radialis</b> <b>arteria brachialis</b>ning lateral tomonda joylashgan kichikroq oxirgi shoxidir. U bilakning lateral yuzasi bo'ylab pastga tushib, anatomik snuffbox orqali kaftga kiradi va chuqur kaft arterial yoyining asosiy qismini hosil qiladi. Uning pulsini radiusning distal qismida, <b>musculus flexor carpi radialis</b> payining lateral tomonidan paypaslash mumkin.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "23?",
      a: [
        "Musculus pronator teres",
        "Musculus pronator quadratus",
        "Musculus supinator",
        "Musculus brachioradialis",
        "Musculus flexor pollicis longus",
      ],
      correct: 2,
      explanation:
        "The <b>musculus supinator</b> is a deep muscle of the proximal posterior forearm. It wraps around the proximal radius and is innervated by the deep branch of the <b>nervus radialis</b>. It supinates the forearm by rotating the radius laterally around the ulna.",
      uz: {
        q: "23?",
        a: [
          "Yumaloq pronator mushak",
          "To'rtburchak pronator mushak",
          "Supinator mushagi",
          "Yelka-bilak mushagi",
          "Bosh barmoqni uzun bukuvchi mushak",
        ],
        explanation:
          "<b>Musculus supinator</b> bilakning proksimal orqa qismida joylashgan chuqur mushakdir. U radius suyagining proksimal qismini o'rab turadi va <b>nervus radialis</b>ning chuqur shoxi tomonidan innervatsiya qilinadi. Radiusni ulna atrofida lateral tomonga aylantirib, bilakni supinatsiya qiladi.",
      },
    },
    {
      photo: "./assets/image1.png",
      q: "24?",
      a: [
        "Arteria axillaris",
        "Arteria radialis",
        "Arteria ulnaris",
        "Arteria brachialis",
        "Arteria profunda brachii",
      ],
      correct: 3,
      explanation:
        "The <b>arteria brachialis</b> is the continuation of the <b>arteria axillaris</b> distal to the inferior border of the <b>musculus teres major</b>. It descends through the arm and terminates in the cubital fossa by dividing into the <b>arteria radialis</b> and <b>arteria ulnaris</b>. It is an important artery for measuring blood pressure.",
      uz: {
        q: "24?",
        a: [
          "Qo'ltiq arteriyasi",
          "Radial arteriya",
          "Ulnar arteriya",
          "Yelka arteriyasi",
          "Yelkaning chuqur arteriyasi",
        ],
        explanation:
          "<b>Arteria brachialis</b> <b>musculus teres major</b> mushagining pastki chetidan keyin <b>arteria axillaris</b>ning davomi hisoblanadi. U yelka bo'ylab pastga tushib, tirsak chuqurchasida <b>arteria radialis</b> va <b>arteria ulnaris</b>ga bo'linadi. Ushbu arteriya arterial qon bosimini o'lchashda muhim anatomik tuzilma hisoblanadi.",
      },
    },
  ],
  img2rasm: [
    {
      photo: "./assets/image2.png",
      q: "1?",
      a: [
        "Arteriae digitales palmares propriae",
        "Arteriae digitales palmares communes",
        "Arteriae metacarpeae palmares",
        "Arteriae digitales dorsales",
        "Arteria princeps pollicis",
      ],
      correct: 1,
      explanation:
        "The <b>arteriae digitales palmares communes</b> arise from the <b>arcus palmaris superficialis</b>. They run toward the interdigital spaces and divide into proper palmar digital arteries, which supply the adjacent sides of the fingers.",
      uz: {
        q: "1?",
        a: [
          "Xususiy kaft barmoq arteriyalari",
          "Umumiy kaft barmoq arteriyalari",
          "Kaft metakarpal arteriyalari",
          "Orqa barmoq arteriyalari",
          "Bosh barmoqning asosiy arteriyasi",
        ],
        explanation:
          "<b>Arteriae digitales palmares communes</b> <b>arcus palmaris superficialis</b>dan boshlanadi. Ular barmoqlar orasidagi sohalarga yo'nalib, xususiy kaft barmoq arteriyalariga bo'linadi. Bu arteriyalar qo'shni barmoqlarning bir-biriga qaragan yon yuzalarini qon bilan ta'minlaydi.",
      },
    },
    {
      photo: "./assets/image2.png",
      q: "2?",
      a: [
        "Ramus palmaris superficialis arteriae radialis",
        "Ramus palmaris profundus arteriae ulnaris",
        "Arteria interossea anterior",
        "Ramus carpeus dorsalis arteriae radialis",
        "Arteria princeps pollicis",
      ],
      correct: 0,
      explanation:
        "The <b>ramus palmaris superficialis arteriae radialis</b> passes toward the palm near the thenar region. It may anastomose with the <b>arteria ulnaris</b> and contribute to the formation of the <b>arcus palmaris superficialis</b>.",
      uz: {
        q: "2?",
        a: [
          "Radial arteriyaning yuzaki kaft shoxi",
          "Ulnar arteriyaning chuqur kaft shoxi",
          "Oldingi suyaklararo arteriya",
          "Radial arteriyaning orqa bilak shoxi",
          "Bosh barmoqning asosiy arteriyasi",
        ],
        explanation:
          "<b>Ramus palmaris superficialis arteriae radialis</b> bosh barmoq asosidagi mushaklar sohasi yaqinidan kaftga yo'naladi. U <b>arteria ulnaris</b> bilan anastomoz hosil qilib, <b>arcus palmaris superficialis</b>ning shakllanishida qatnashishi mumkin.",
      },
    },
    {
      photo: "./assets/image2.png",
      q: "3?",
      a: [
        "Arteria ulnaris",
        "Arteria brachialis",
        "Arteria radialis",
        "Arteria interossea communis",
        "Arteria interossea posterior",
      ],
      correct: 2,
      explanation:
        "The <b>arteria radialis</b> is the smaller terminal branch of the <b>arteria brachialis</b>. It travels along the lateral side of the forearm, passes through the anatomical snuffbox, and contributes mainly to the formation of the <b>arcus palmaris profundus</b>.",
      uz: {
        q: "3?",
        a: [
          "Ulnar arteriya",
          "Yelka arteriyasi",
          "Radial arteriya",
          "Umumiy suyaklararo arteriya",
          "Orqa suyaklararo arteriya",
        ],
        explanation:
          "<b>Arteria radialis</b> <b>arteria brachialis</b>ning kichikroq oxirgi shoxidir. U bilakning lateral tomoni bo'ylab pastga tushib, anatomik snuffbox orqali kaftga o'tadi va asosan <b>arcus palmaris profundus</b>ni hosil qilishda qatnashadi.",
      },
    },
    {
      photo: "./assets/image2.png",
      q: "4?",
      a: [
        "Arteria radialis",
        "Arteria interossea anterior",
        "Arteria brachialis",
        "Arteria ulnaris",
        "Arteria interossea posterior",
      ],
      correct: 3,
      explanation:
        "The <b>arteria ulnaris</b> is the larger terminal branch of the <b>arteria brachialis</b>. It enters the hand superficial to the <b>retinaculum flexorum</b>, near the pisiform bone, and forms the main contribution to the <b>arcus palmaris superficialis</b>.",
      uz: {
        q: "4?",
        a: [
          "Radial arteriya",
          "Oldingi suyaklararo arteriya",
          "Yelka arteriyasi",
          "Ulnar arteriya",
          "Orqa suyaklararo arteriya",
        ],
        explanation:
          "<b>Arteria ulnaris</b> <b>arteria brachialis</b>ning kattaroq oxirgi shoxidir. U <b>retinaculum flexorum</b>ning yuzaki tomonidan, no'xatsimon suyak yaqinidan qo'l panjasiga kiradi va <b>arcus palmaris superficialis</b>ning asosiy qismini hosil qiladi.",
      },
    },
    {
      photo: "./assets/image2.png",
      q: "5?",
      a: [
        "Arcus palmaris profundus",
        "Arcus carpeus dorsalis",
        "Arcus palmaris superficialis",
        "Arcus carpeus palmaris",
        "Arcus venosus palmaris",
      ],
      correct: 2,
      explanation:
        "The <b>arcus palmaris superficialis</b> is formed mainly by the <b>arteria ulnaris</b> and is usually completed by the superficial palmar branch of the <b>arteria radialis</b>. It lies deep to the palmar aponeurosis and gives rise to the common palmar digital arteries.",
      uz: {
        q: "5?",
        a: [
          "Chuqur kaft arterial yoyi",
          "Orqa bilak-kaft arterial yoyi",
          "Yuzaki kaft arterial yoyi",
          "Oldingi bilak-kaft arterial yoyi",
          "Kaftning venoz yoyi",
        ],
        explanation:
          "<b>Arcus palmaris superficialis</b> asosan <b>arteria ulnaris</b> hisobiga hosil bo'ladi va odatda <b>arteria radialis</b>ning yuzaki kaft shoxi bilan to'ldiriladi. U kaft aponevrozining chuqur tomonida joylashadi va umumiy kaft barmoq arteriyalarini beradi.",
      },
    },
  ],
  img3rasm: [
    {
      q: "1?",
      photo: "./assets/image3.png",
      a: [
        "Rete venosum dorsale manus",
        "Arcus venosus palmaris",
        "Vena cephalica",
        "Vena basilica",
        "Vena mediana cubiti",
      ],
      correct: 0,
    },
    {
      q: "2?",
      photo: "./assets/image3.png",
      a: [
        "Vena basilica",
        "Vena cephalica",
        "Vena mediana antebrachii",
        "Vena radialis",
        "Vena ulnaris",
      ],
      correct: 0,
    },
    {
      q: "3?",
      photo: "./assets/image3.png",
      a: [
        "Vena cephalica",
        "Vena basilica",
        "Vena mediana antebrachii",
        "Vena radialis",
        "Vena ulnaris",
      ],
      correct: 0,
    },
  ],
  img4rasm: [
    {
      q: "6?",
      photo: "./assets/image4.png",
      a: [
        "Arteria collateralis radialis",
        "Arteria collateralis ulnaris superior",
        "Arteria collateralis ulnaris inferior",
        "Arteria brachialis",
        "Arteria profunda brachii",
      ],
      correct: 0,
    },
    {
      q: "7?",
      photo: "./assets/image4.png",
      a: [
        "Arteria recurrens radialis",
        "Arteria collateralis ulnaris superior",
        "Arteria radialis",
        "Arteria ulnaris",
        "Arteria interossea",
      ],
      correct: 0,
    },
    {
      q: "8?",
      photo: "./assets/image4.png",
      a: [
        "Arteria radialis",
        "Arteria ulnaris",
        "Arteria brachialis",
        "Arteria interossea communis",
        "Arteria mediana",
      ],
      correct: 0,
    },
    {
      q: "9?",
      photo: "./assets/image4.png",
      a: [
        "Arteria ulnaris",
        "Arteria radialis",
        "Arteria brachialis",
        "Arteria interossea",
        "Arteria collateralis",
      ],
      correct: 0,
    },
    {
      q: "10?",
      photo: "./assets/image4.png",
      a: [
        "Arteria interossea communis",
        "Arteria recurrens radialis",
        "Arteria collateralis radialis",
        "Arteria brachialis",
        "Arteria profunda brachii",
      ],
      correct: 0,
    },
    {
      q: "11?",
      photo: "./assets/image4.png",
      a: [
        "Arteria collateralis ulnaris superior",
        "Arteria collateralis radialis",
        "Arteria collateralis ulnaris inferior",
        "Arteria brachialis",
        "Arteria profunda brachii",
      ],
      correct: 0,
    },
  ],
  img5rasm: [
    {
      q: "1?",
      photo: "./assets/image5.png",
      a: [
        "Vena subclavia",
        "Vena axillaris",
        "Vena jugularis interna",
        "Vena brachiocephalica",
        "Vena cava superior",
      ],
      correct: 0,
    },
    {
      q: "2?",
      photo: "./assets/image5.png",
      a: [
        "Vena axillaris",
        "Vena subclavia",
        "Vena cephalica",
        "Vena basilica",
        "Vena brachialis",
      ],
      correct: 0,
    },
    {
      q: "3?",
      photo: "./assets/image5.png",
      a: [
        "Vena cephalica",
        "Vena axillaris",
        "Vena subclavia",
        "Vena basilica",
        "Vena brachialis",
      ],
      correct: 0,
    },
    {
      q: "4?",
      photo: "./assets/image5.png",
      a: [
        "Vena brachialis",
        "Vena cephalica",
        "Vena axillaris",
        "Vena subclavia",
        "Vena basilica",
      ],
      correct: 0,
    },
  ],
  img6rasm: [
    {
      q: "1?",
      photo: "./assets/image6.png",
      a: [
        "Musculus digastricus",
        "Musculus mylohyoideus",
        "Musculus stylohyoideus",
        "Musculus geniohyoideus",
        "Musculus hyoglossus",
      ],
      correct: 0,
    },
    {
      q: "2?",
      photo: "./assets/image6.png",
      a: [
        "Processus mastoideus",
        "Processus styloideus",
        "Processus zygomaticus",
        "Processus coronoideus",
        "Processus condylaris",
      ],
      correct: 0,
    },
    {
      q: "3?",
      photo: "./assets/image6.png",
      a: [
        "Processus styloideus",
        "Processus mastoideus",
        "Processus zygomaticus",
        "Processus coronoideus",
        "Processus condylaris",
      ],
      correct: 0,
    },
    {
      q: "4?",
      photo: "./assets/image6.png",
      a: [
        "Musculus hyoglossus",
        "Musculus mylohyoideus",
        "Musculus digastricus",
        "Musculus stylohyoideus",
        "Musculus geniohyoideus",
      ],
      correct: 0,
    },
    {
      q: "5?",
      photo: "./assets/image6.png",
      a: [
        "Musculus mylohyoideus",
        "Musculus hyoglossus",
        "Musculus digastricus",
        "Musculus stylohyoideus",
        "Musculus geniohyoideus",
      ],
      correct: 0,
    },
  ],
  img7rasm: [
    {
      q: "1?",
      photo: "./assets/image7.png",
      a: [
        "Musculus sternothyroideus",
        "Musculus sternocleidomastoideus",
        "Musculus sternohyoideus",
        "Musculus omohyoideus",
        "Musculus thyrohyoideus",
      ],
      correct: 0,
    },
    {
      q: "2?",
      photo: "./assets/image7.png",
      a: [
        "Thyrohyoid membrane",
        "Cartilago thyroidea",
        "Cartilago cricoidea",
        "Epiglottis",
        "Cartilago arytenoidea",
      ],
      correct: 0,
    },
    {
      q: "3?",
      photo: "./assets/image7.png",
      a: [
        "Os hyoideum",
        "Cartilago thyroidea",
        "Cartilago cricoidea",
        "Epiglottis",
        "Cartilago arytenoidea",
      ],
      correct: 0,
    },
    {
      q: "4?",
      photo: "./assets/image7.png",
      a: [
        "Cartilago thyroidea",
        "Os hyoideum",
        "Cartilago cricoidea",
        "Glandula thyroidea",
        "Larynx",
      ],
      correct: 0,
    },
    {
      q: "5?",
      photo: "./assets/image7.png",
      a: [
        "Cartilago cricoidea",
        "Cartilago thyroidea",
        "Os hyoideum",
        "Trachea",
        "Epiglottis",
      ],
      correct: 0,
    },
    {
      q: "6?",
      photo: "./assets/image7.png",
      a: [
        "Glandula thyroidea",
        "Cartilago thyroidea",
        "Cartilago cricoidea",
        "Trachea",
        "Larynx",
      ],
      correct: 0,
    },
  ],
};

if (window.QBank && window.TEST_QUESTIONS) {
  Object.keys(window.TEST_QUESTIONS).forEach((key) => {
    // subjectId must match GLOBAL_QBANK — adjust if needed
    if (Array.isArray(window.TEST_QUESTIONS[key])) {
      QBank.register("anatomy", key, window.TEST_QUESTIONS[key]);
    }
  });
}
