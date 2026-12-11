import type { Message } from './fr';

/** The interface in Arabic. Loaded only for visitors who read it. */
export const ar: Readonly<Record<Message, string>> = {
  // ---- Intro and camera
  'A gesture-controlled orrery': 'نموذج للكواكب تحرّكه بيدك',
  'Explore the solar system, the Milky Way, the Earth and the Sun with your hand. Your video stays in your browser. You need a webcam and good light.':
    'استكشف النظام الشمسي ودرب التبانة والأرض والشمس بحركة يدك. يبقى الفيديو داخل متصفحك. تحتاج إلى كاميرا وإضاءة جيدة.',
  'Start camera': 'تشغيل الكاميرا',
  'Loading hand tracking…': 'جارٍ تحميل تتبّع اليد…',
  'Try again': 'إعادة المحاولة',
  'Use mouse and keyboard': 'استخدام الفأرة ولوحة المفاتيح',
  'Explore by touch': 'الاستكشاف باللمس',
  'What happens to my video?': 'ماذا يحدث للفيديو الخاص بي؟',
  'This browser can’t draw the 3D scene: WebGL is off or not available. Try a recent Chrome, Edge, Firefox or Safari, or turn on “hardware acceleration” in the browser’s settings.':
    'لا يستطيع هذا المتصفح عرض المشهد ثلاثي الأبعاد لأن WebGL معطّل أو غير متوفر. جرّب إصدارًا حديثًا من Chrome أو Edge أو Firefox أو Safari، أو فعّل «تسريع الأجهزة» في إعدادات المتصفح.',
  'Use the camera': 'استخدام الكاميرا',
  'Starting the camera…': 'جارٍ تشغيل الكاميرا…',
  'Turn off the camera': 'إيقاف الكاميرا',
  'The camera stopped. You can keep exploring, or turn it on again.':
    'توقفت الكاميرا. يمكنك متابعة الاستكشاف أو تشغيلها من جديد.',
  'Hand tracking could not be loaded. Check your connection and try again.':
    'تعذّر تحميل تتبّع اليد. تحقّق من اتصالك بالإنترنت وحاول مرة أخرى.',
  'The camera needs a secure page (https or localhost).':
    'لا تعمل الكاميرا إلا في صفحة آمنة (https أو localhost).',
  'Camera access was blocked. Allow it in the address bar, or use the mouse instead.':
    'الوصول إلى الكاميرا محظور. اسمح به من شريط العنوان، أو استخدم الفأرة.',
  'No camera was found on this device.': 'لم يُعثر على كاميرا في هذا الجهاز.',
  'The camera is being used by another app. Close it and try again.':
    'يستخدم تطبيق آخر الكاميرا. أغلقه وحاول مرة أخرى.',
  'The camera could not be started.': 'تعذّر تشغيل الكاميرا.',

  // ---- Language
  Language: 'اللغة',
  'Leave the class or close “Teach a gesture” first, then change the language.':
    'غادر الصف أو أغلق «علّم التطبيق حركة» أولًا، ثم غيّر اللغة.',

  'Country detected: {country}. The app is in the language used there.':
    'البلد المكتشف: {country}. لذلك يظهر التطبيق بالعربية.',

  // ---- Models
  'Interactive 3D model': 'نموذج ثلاثي الأبعاد تفاعلي',
  Models: 'النماذج',
  'Solar System': 'النظام الشمسي',
  'Milky Way': 'درب التبانة',
  'Earth Interior': 'باطن الأرض',
  'The Sun': 'الشمس',
  'Real planet positions for the date below, from NASA JPL orbital data. Sizes and distances not to scale.':
    'المواقع الحقيقية للكواكب في التاريخ المبيّن أدناه، وفق بيانات مختبر JPL التابع لناسا. الأحجام والمسافات ليست بمقياس حقيقي.',
  'Our home galaxy, about 100,000 light-years across. Not to scale.':
    'مجرتنا، ويبلغ قطرها نحو 100,000 سنة ضوئية. ليست بمقياس حقيقي.',
  'The layers of our planet. Open your hand to separate them.':
    'طبقات كوكبنا. افتح يدك لتفصل بينها.',
  'Inside our star. Open your hand to separate the layers.':
    'داخل نجمنا. افتح يدك لتفصل بين الطبقات.',

  // ---- Tour, readout and help
  'Guided tour': 'جولة إرشادية',
  'Stop tour · {step} of {total}': 'إيقاف الجولة · {step} من {total}',
  Classroom: 'الصف',
  'Share this view live with a class': 'مشاركة هذا العرض مباشرةً مع صف',
  Readout: 'المعلومات',
  'About this model': 'عن هذا النموذج',
  Gesture: 'الحركة',
  None: 'لا شيء',
  Open: 'يد مفتوحة',
  Fist: 'قبضة',
  Point: 'إشارة',
  Pinch: 'قرصة',
  Peace: 'علامة V',
  'Hand open': 'فتح اليد',
  Exploded: 'التباعد',
  'Point at a part to learn about it. Pinch it to pull it out.':
    'أشر إلى جزء لتتعرّف عليه، واقرصه لتسحبه.',
  'Tap a part to learn about it and pull it out. Drag to move, pinch to zoom, two fingers to turn.':
    'المس جزءًا لتتعرّف عليه وتسحبه. اسحب للتحريك، وباعد بين إصبعيك للتكبير، واستخدم إصبعين للتدوير.',
  'Click a part to learn about it and pull it out.': 'انقر على جزء لتتعرّف عليه وتسحبه.',
  Gestures: 'حركات اليد',
  'Open slowly': 'افتح يدك',
  expand: 'مباعدة الأجزاء',
  assemble: 'تجميع الأجزاء',
  'Tilt hand': 'أمِل يدك',
  rotate: 'تدوير',
  'Twist fist': 'أدِر قبضتك',
  'travel in time': 'تغيير التاريخ',
  inspect: 'استكشاف جزء',
  'pull a part out': 'سحب جزء',
  'Peace sign': 'علامة V',
  'next model': 'النموذج التالي',
  'Two hands': 'كلتا اليدين',
  zoom: 'تكبير وتصغير',
  'Teach a gesture…': 'علّم التطبيق حركة…',
  'Mouse and keys': 'الفأرة ولوحة المفاتيح',
  Touch: 'اللمس',
  Drag: 'السحب',
  'move the view': 'تحريك المشهد',
  'Two fingers': 'إصبعان',
  'zoom and turn': 'تكبير وتدوير',
  'Tap a part': 'لمس جزء',
  'pull it out': 'سحبه',
  'Tap it again': 'لمسه مرة أخرى',
  'put it back': 'إعادته إلى مكانه',
  'Right-drag, Ctrl + drag': 'السحب بالزر الأيمن أو مع Ctrl',
  'rotate and tilt': 'تدوير وإمالة',
  'Wheel, pinch, double-click': 'العجلة أو النقر المزدوج',
  'Click a part': 'النقر على جزء',
  'jump to a model': 'اختيار نموذج',
  'Arrows · Shift + arrows': 'الأسهم · Shift مع الأسهم',
  'pan · rotate': 'تحريك · تدوير',
  'guided tour': 'جولة إرشادية',
  // The marks keep the keys in the same right-to-left order as their descriptions.
  'M · C': 'M \u200f·\u200f C',
  'recitation · captions': 'التلاوة · الترجمة',
  'back to today': 'العودة إلى اليوم',
  'R · Esc': 'R \u200f·\u200f Esc',
  'reset view · put back': 'إعادة ضبط المشهد · إعادة الجزء',

  // ---- Recitation and captions
  Recitation: 'التلاوة',
  'Quran recitation': 'تلاوة القرآن',
  On: 'تعمل',
  Off: 'متوقفة',
  'Loading…': 'جارٍ التحميل…',
  'Captions (C)': 'نص الآيات (C)',
  'Caption language': 'لغة ترجمة الآيات',
  'The recitation could not be loaded. Check your connection.':
    'تعذّر تحميل التلاوة. تحقّق من اتصالك بالإنترنت.',

  // ---- Time and view controls
  'Model controls': 'أدوات النموذج',
  Explode: 'المباعدة',
  Play: 'تشغيل',
  Pause: 'إيقاف',
  Speed: 'السرعة',
  Date: 'التاريخ',
  Now: 'اليوم',
  'Back to today': 'العودة إلى اليوم',
  'Jump to an event': 'الانتقال إلى حدث',
  'Events…': 'أحداث…',
  '{n} days/s': '{n} يوم/ث',
  '{n} months/s': '{n} شهر/ث',
  '{n} years/s': '{n} سنة/ث',
  View: 'العرض',
  'Zoom in': 'تكبير',
  'Zoom out': 'تصغير',
  'Reset view': 'إعادة ضبط المشهد',
  OK: 'حسنًا',

  // ---- Events and eclipses
  'Apollo 11 lands on the Moon': 'هبوط أبولو 11 على القمر',
  'Apollo 11 lands on the Moon · 20 Jul 1969, 20:17 UT':
    'هبوط أبولو 11 على القمر · 20 يوليو 1969، 20:17 بالتوقيت العالمي',
  'Voyager 1 launches': 'إطلاق فوياجر 1',
  'Voyager 1 launches for Jupiter and Saturn · 5 Sep 1977':
    'إطلاق فوياجر 1 نحو المشتري وزحل · 5 سبتمبر 1977',
  'Mars at its closest in 60,000 years': 'المريخ في أقرب موقع منذ 60,000 سنة',
  'Mars at its closest to Earth in 60,000 years · 27 Aug 2003':
    'المريخ في أقرب موقع من الأرض منذ 60,000 سنة · 27 أغسطس 2003',
  'Jupiter and Saturn line up': 'اقتران المشتري وزحل',
  'Great conjunction: Jupiter and Saturn line up · 21 Dec 2020':
    'الاقتران العظيم بين المشتري وزحل · 21 ديسمبر 2020',
  'Next solar eclipse, {date}': 'كسوف الشمس القادم، {date}',
  'Next lunar eclipse, {date}': 'خسوف القمر القادم، {date}',
  'Total solar eclipse': 'كسوف كلي للشمس',
  'Annular solar eclipse': 'كسوف حلقي للشمس',
  'Partial solar eclipse': 'كسوف جزئي للشمس',
  'Solar eclipse': 'كسوف الشمس',
  'Total lunar eclipse': 'خسوف كلي للقمر',
  'Partial lunar eclipse': 'خسوف جزئي للقمر',
  'Penumbral lunar eclipse': 'خسوف شبه ظلي للقمر',
  'Lunar eclipse': 'خسوف القمر',

  // ---- Solar System
  Diameter: 'القطر',
  Distance: 'المسافة',
  Year: 'السنة',
  Day: 'اليوم',
  '{n} km': '{n} كم',
  Sun: 'الشمس',
  'Holds 99.86% of the mass of the Solar System. Its light takes about 8 minutes 20 seconds to reach Earth.':
    'تضم 99.86% من كتلة النظام الشمسي. يستغرق ضوؤها نحو 8 دقائق و20 ثانية ليصل إلى الأرض.',
  centre: 'في المركز',
  '230 million years around the galaxy': '230 مليون سنة حول المجرة',
  '25 days at the equator': '25 يومًا عند خط الاستواء',
  Mercury: 'عطارد',
  'The smallest planet and the closest to the Sun. One full day-and-night cycle lasts 176 Earth days.':
    'أصغر الكواكب وأقربها إلى الشمس. تدوم فيه دورة الليل والنهار الكاملة 176 يومًا أرضيًا.',
  '57.9 million km': '57.9 مليون كم',
  '88 days': '88 يومًا',
  '1,408 hours': '1,408 ساعات',
  Venus: 'الزهرة',
  'The hottest planet, about 465 °C at the surface, because its thick CO₂ atmosphere traps heat. It spins backwards.':
    'أشد الكواكب حرارة، نحو 465 درجة مئوية على السطح، لأن غلافها الكثيف من ثاني أكسيد الكربون يحبس الحرارة. وهي تدور في الاتجاه المعاكس.',
  '108.2 million km': '108.2 مليون كم',
  '225 days': '225 يومًا',
  '2,802 hours': '2,802 ساعة',
  Earth: 'الأرض',
  'The only world known to host life. About 71% of its surface is covered by ocean.':
    'العالم الوحيد المعروف بوجود الحياة فيه. تغطي المحيطات نحو 71% من سطحها.',
  '149.6 million km': '149.6 مليون كم',
  '365.25 days': '365.25 يومًا',
  '24 hours': '24 ساعة',
  Mars: 'المريخ',
  'Its red colour comes from iron oxide dust. Olympus Mons, about 22 km high, is the tallest volcano known.':
    'لونه الأحمر من غبار أكسيد الحديد. جبل أوليمبوس، بارتفاع نحو 22 كم، هو أعلى بركان معروف.',
  '227.9 million km': '227.9 مليون كم',
  '687 days': '687 يومًا',
  '24.7 hours': '24.7 ساعة',
  Jupiter: 'المشتري',
  'More than twice as massive as all other planets combined. The Great Red Spot is a storm wider than Earth.':
    'كتلته أكثر من ضعف كتلة الكواكب الأخرى مجتمعة. والبقعة الحمراء العظيمة عاصفة أوسع من الأرض.',
  '778.5 million km': '778.5 مليون كم',
  '11.9 years': '11.9 سنة',
  '9.9 hours': '9.9 ساعات',
  Saturn: 'زحل',
  'Its rings are mostly water ice. They stretch about 280,000 km across but are often only about 10 m thick.':
    'حلقاته في معظمها من جليد الماء. تمتد على نحو 280,000 كم، لكن سمكها غالبًا لا يتجاوز نحو 10 أمتار.',
  '1.43 billion km': '1.43 مليار كم',
  '29.5 years': '29.5 سنة',
  '10.7 hours': '10.7 ساعات',
  Uranus: 'أورانوس',
  'An ice giant that rolls around the Sun on its side, with an axial tilt of about 98°.':
    'عملاق جليدي يدور حول الشمس مائلًا على جانبه، إذ يميل محوره بنحو 98 درجة.',
  '2.87 billion km': '2.87 مليار كم',
  '84 years': '84 سنة',
  '17.2 hours': '17.2 ساعة',
  Neptune: 'نبتون',
  'The windiest planet. Its winds reach over 2,000 km/h, the fastest measured in the Solar System.':
    'أشد الكواكب رياحًا. تتجاوز سرعة رياحه 2,000 كم/س، وهي الأسرع المقاسة في النظام الشمسي.',
  '4.5 billion km': '4.5 مليار كم',
  '164.8 years': '164.8 سنة',
  '16.1 hours': '16.1 ساعة',
  Moon: 'القمر',
  'Earth’s only natural satellite. It always shows us the same face, and its pull drives the ocean tides.':
    'التابع الطبيعي الوحيد للأرض. يُرينا الوجه نفسه دائمًا، وجاذبيته تسبّب المد والجزر.',
  '384,400 km from Earth': '384,400 كم من الأرض',
  '27.3 days around Earth': '27.3 يومًا حول الأرض',
  '27.3 days (locked to its orbit)': '27.3 يومًا (متزامن مع مداره)',

  // ---- Milky Way
  Type: 'النوع',
  'major arm': 'ذراع رئيسية',
  'minor arm': 'ذراع ثانوية',
  'Distance from us': 'البعد عنا',
  'about 6,400 light-years': 'نحو 6,400 سنة ضوئية',
  'about 26,000 light-years': 'نحو 26,000 سنة ضوئية',
  'Scutum–Centaurus Arm': 'ذراع الترس–قنطورس',
  'One of the two major arms. It starts at the end of the central bar and is packed with young stars and star-forming clouds.':
    'إحدى الذراعين الرئيسيتين. تبدأ من طرف القضيب المركزي، وتزخر بالنجوم الفتية والسحب التي تولد فيها النجوم.',
  'Sagittarius Arm': 'ذراع الرامي',
  'A minor arm between the Sun and the centre. It holds bright nebulae such as the Lagoon and the Eagle.':
    'ذراع ثانوية بين الشمس والمركز. تضم سدمًا لامعة مثل سديم البحيرة وسديم النسر.',
  'Perseus Arm': 'ذراع حامل رأس الغول',
  'A major arm lying just beyond the Sun, rich in hot blue stars and glowing hydrogen clouds.':
    'ذراع رئيسية تقع بعد الشمس مباشرة، غنية بالنجوم الزرقاء الحارة وسحب الهيدروجين المتوهجة.',
  'Norma Arm': 'ذراع مربع النجار',
  'A minor arm that begins close to the central bar and winds out to the far edge of the disc.':
    'ذراع ثانوية تبدأ قرب القضيب المركزي وتلتف حتى الحافة البعيدة للقرص.',
  'Bulge and bar': 'الانتفاخ والقضيب',
  'A dense, bar-shaped crowd of old, reddish stars at the heart of the galaxy, surrounded by a thin disc of gas and stars.':
    'حشد كثيف على شكل قضيب من النجوم القديمة المائلة إلى الحمرة في قلب المجرة، يحيط به قرص رقيق من الغاز والنجوم.',
  'Bar length': 'طول القضيب',
  'about 27,000 light-years': 'نحو 27,000 سنة ضوئية',
  'Sagittarius A*': 'الرامي A*',
  'The supermassive black hole at the centre of the Milky Way. Its first image was released in 2022 by the Event Horizon Telescope.':
    'الثقب الأسود الهائل في مركز درب التبانة. نشر مشروع تلسكوب أفق الحدث أول صورة له عام 2022.',
  Mass: 'الكتلة',
  'about 4 million Suns': 'نحو 4 ملايين شمس',
  'Our Sun': 'شمسنا',
  'The Sun lives in the Orion Spur, a short bridge of stars between the Sagittarius and Perseus arms. One trip around the galaxy takes it about 230 million years.':
    'تقع الشمس في نتوء الجبار، وهو جسر قصير من النجوم بين ذراعي الرامي وحامل رأس الغول. وتكمل دورة حول المجرة في نحو 230 مليون سنة.',
  'Distance from centre': 'البعد عن المركز',
  'Orbital speed': 'السرعة المدارية',
  'about 230 km/s': 'نحو 230 كم/ث',
  'Globular clusters': 'العناقيد الكروية',
  'Tight balls of up to a million ancient stars orbiting in the halo around the disc. Many are over 12 billion years old.':
    'كرات متراصة تضم ما يصل إلى مليون نجم قديم، تدور في الهالة المحيطة بالقرص. يزيد عمر كثير منها على 12 مليار سنة.',
  'Known around the Milky Way': 'المعروف منها حول درب التبانة',
  'about 150': 'نحو 150',

  // ---- Earth and Sun interiors
  Extent: 'الامتداد',
  Temperature: 'الحرارة',
  Thickness: 'السُّمك',
  Radius: 'نصف القطر',
  State: 'الحالة',
  solid: 'صلبة',
  liquid: 'سائلة',
  Core: 'النواة',
  'Hydrogen fuses into helium here, turning about 4 million tonnes of matter into energy every second.':
    'هنا يندمج الهيدروجين ليصبح هيليوم، فيتحول نحو 4 ملايين طن من المادة إلى طاقة كل ثانية.',
  'inner 25% of the radius': 'أول 25% من نصف القطر',
  'about 15 million °C': 'نحو 15 مليون درجة مئوية',
  'Radiative zone': 'منطقة الإشعاع',
  'Energy moves outward as light, absorbed and re-emitted countless times. Crossing this zone can take more than 100,000 years.':
    'تنتقل الطاقة نحو الخارج على هيئة ضوء يُمتص ويُبعث مرات لا تُحصى. قد يستغرق عبور هذه المنطقة أكثر من 100,000 سنة.',
  '25% to 70% of the radius': 'من 25% إلى 70% من نصف القطر',
  '7 to 2 million °C': 'من 7 ملايين إلى مليوني درجة مئوية',
  'Convection zone (north)': 'منطقة الحمل (الشمال)',
  'Hot plasma rises, cools at the top and sinks again, like boiling soup. These currents carry energy to the surface.':
    'تصعد البلازما الساخنة، ثم تبرد في الأعلى وتهبط من جديد، كحساء يغلي. وتحمل هذه التيارات الطاقة إلى السطح.',
  'about 200,000 km': 'نحو 200,000 كم',
  '2 million °C to 5,700 °C': 'من مليوني درجة إلى 5,700 درجة مئوية',
  'Convection zone (south)': 'منطقة الحمل (الجنوب)',
  'The tops of the rising cells make the visible surface, the photosphere, look grainy. Each granule is about the size of a large country.':
    'قمم الخلايا الصاعدة تجعل السطح المرئي، أي الغلاف الضوئي، يبدو محببًا. وحجم كل حبيبة يقارب حجم دولة كبيرة.',
  'Granule size': 'حجم الحبيبة',
  'about 1,000 km across': 'نحو 1,000 كم عرضًا',
  'Granule lifetime': 'عمر الحبيبة',
  'about 10 minutes': 'نحو 10 دقائق',
  Corona: 'الإكليل',
  'The outer atmosphere, strangely hotter than the surface below. You can see it with the naked eye only during a total solar eclipse.':
    'الغلاف الخارجي، وهو على نحو غريب أشد حرارة من السطح تحته. لا يُرى بالعين المجردة إلا أثناء الكسوف الكلي للشمس.',
  'over 1 million °C': 'أكثر من مليون درجة مئوية',
  Reach: 'المدى',
  'millions of km into space': 'ملايين الكيلومترات في الفضاء',
  'Inner core': 'النواة الداخلية',
  'A solid ball of iron and nickel. It is about as hot as the surface of the Sun, but the crushing pressure keeps it solid.':
    'كرة صلبة من الحديد والنيكل. حرارتها تقارب حرارة سطح الشمس، لكن الضغط الهائل يبقيها صلبة.',
  'about 1,220 km': 'نحو 1,220 كم',
  'about 5,200 °C': 'نحو 5,200 درجة مئوية',
  'Outer core': 'النواة الخارجية',
  'Liquid iron and nickel. As it churns, it generates Earth’s magnetic field, which shields us from the solar wind.':
    'حديد ونيكل سائلان. تولّد حركتهما المجال المغناطيسي للأرض، الذي يحمينا من الرياح الشمسية.',
  'about 2,260 km': 'نحو 2,260 كم',
  '4,000 to 5,500 °C': 'من 4,000 إلى 5,500 درجة مئوية',
  Mantle: 'الوشاح',
  'Hot rock that flows extremely slowly, a few centimetres a year. This churning moves the tectonic plates and feeds volcanic hotspots such as Hawaii and Iceland.':
    'صخور ساخنة تتدفق ببطء شديد، بضعة سنتيمترات في السنة. تحرّك هذه التيارات الصفائح التكتونية وتغذي البؤر البركانية مثل هاواي وآيسلندا.',
  'about 2,900 km': 'نحو 2,900 كم',
  'Share of volume': 'نسبتها من الحجم',
  'about 84%': 'نحو 84%',
  'Crust (north)': 'القشرة (الشمال)',
  'The thin rocky skin we live on. Compared with the whole planet, it is thinner than the skin of an apple.':
    'القشرة الصخرية الرقيقة التي نعيش عليها. وهي بالنسبة إلى الكوكب كله أرق من قشرة التفاحة.',
  'Under oceans': 'تحت المحيطات',
  '5 to 10 km thick': 'سمكها من 5 إلى 10 كم',
  'Under continents': 'تحت القارات',
  '30 to 70 km thick': 'سمكها من 30 إلى 70 كم',
  'Crust (south)': 'القشرة (الجنوب)',
  'The crust is broken into about 15 large tectonic plates that drift a few centimetres a year, about as fast as fingernails grow.':
    'تنقسم القشرة إلى نحو 15 صفيحة تكتونية كبيرة تنجرف بضعة سنتيمترات في السنة، أي بسرعة نمو الأظافر تقريبًا.',
  'Major plates': 'الصفائح الكبرى',
  'about 15': 'نحو 15',

  // ---- Teach a gesture
  'Teach a gesture': 'علّم التطبيق حركة',
  'Next model': 'النموذج التالي',
  'Previous model': 'النموذج السابق',
  'Play or pause time': 'تشغيل الزمن أو إيقافه',
  'Show or hide labels': 'إظهار الأسماء أو إخفاؤها',
  'Start or stop the tour': 'بدء الجولة أو إيقافها',
  'Reset the view': 'إعادة ضبط المشهد',
  'Recitation on or off': 'تشغيل التلاوة أو إيقافها',
  '✋ Hand found': '✋ اليد ظاهرة',
  'Looking for your hand…': 'جارٍ البحث عن يدك…',
  'I couldn’t see your hand well. Try again in better light.':
    'لم تظهر يدك بوضوح. حاول مرة أخرى في إضاءة أفضل.',
  '✓ Recognised!': '✓ تم التعرّف!',
  '“{name}” → {action}': '«{name}» ← {action}',
  Back: 'رجوع',
  Close: 'إغلاق',
  'Your camera is off. The app needs to see your hand to learn it.':
    'الكاميرا متوقفة. يحتاج التطبيق إلى رؤية يدك ليتعلّم الحركة.',
  'Turn on the camera': 'تشغيل الكاميرا',
  'Your video stays on this device.': 'يبقى الفيديو على هذا الجهاز.',
  'What “{name}” does': 'ماذا تفعل «{name}»',
  'Delete {name}': 'حذف {name}',
  'Teach a new gesture': 'علّم التطبيق حركة جديدة',
  'Teach your first gesture': 'علّم التطبيق حركتك الأولى',
  'About 20 seconds': 'نحو 20 ثانية',
  'Your gestures': 'حركاتك',
  'Make up your own hand sign and choose what it does. The app learns it from a few seconds of video, right here in your browser.':
    'ابتكر حركة خاصة بيدك واختر ما تفعله. يتعلّمها التطبيق من بضع ثوانٍ من الفيديو، هنا داخل متصفحك.',
  'What should it do?': 'ماذا تفعل هذه الحركة؟',
  'Pick what happens when you show your sign.': 'اختر ما يحدث عندما تؤدي حركتك.',
  'Name it, e.g. Thumbs up': 'سمِّها، مثلًا: إبهام لأعلى',
  'Name of your gesture': 'اسم حركتك',
  'My sign {n}': 'حركتي {n}',
  'Show your sign': 'أرِنا حركتك',
  'Hold it, and turn your hand a little so it learns every angle.':
    'ثبّت الحركة وأدِر يدك قليلًا ليتعلّمها التطبيق من كل زاوية.',
  'Got it. Record again if you like, or go on.': 'تم. يمكنك إعادة التسجيل أو المتابعة.',
  'Hold your sign where the camera can see it, then press Record.':
    'أدِّ الحركة أمام الكاميرا، ثم اضغط على «تسجيل».',
  'Now do anything else': 'الآن افعل أي شيء آخر',
  'Move your hand naturally for 3 seconds: wave, relax, show other signs. This teaches the app what to ignore.':
    'حرّك يدك بشكل طبيعي لمدة 3 ثوانٍ: لوّح بها، أرخِها، أدِّ حركات أخرى. هكذا يتعلّم التطبيق ما يجب تجاهله.',
  '● Recording': '● جارٍ التسجيل',
  Record: 'تسجيل',
  'Record again': 'إعادة التسجيل',
  Next: 'التالي',
  'Learning your sign': 'جارٍ تعلّم حركتك',
  'Looking at the shape of your hand…': 'جارٍ فحص شكل يدك…',
  'Comparing it with your other movements…': 'جارٍ مقارنتها بحركاتك الأخرى…',
  'Testing itself on moments it hasn’t seen…': 'جارٍ الاختبار على لحظات لم يرها من قبل…',
  '✓ Passed its test: {right} out of {total}': '✓ نجح في الاختبار: {right} من {total}',
  'It got {right} out of {total} in its test. Record again, moving your hand more.':
    'نتيجة الاختبار: {right} من {total}. أعد التسجيل مع تحريك يدك أكثر.',
  '“{name}” looks like the app’s own {like}. Both may react: a more different sign works better.':
    '«{name}» تشبه حركة موجودة في التطبيق: {like}. قد تستجيب الحركتان معًا، والأفضل اختيار حركة مختلفة أكثر.',
  'open hand (spreads the model apart)': 'اليد المفتوحة (تباعد أجزاء النموذج)',
  'fist (puts the model together)': 'القبضة (تجمع أجزاء النموذج)',
  'pointing finger (shows a part)': 'الإشارة بالإصبع (تعرض جزءًا)',
  'pinch (grabs a part)': 'القرصة (تمسك جزءًا)',
  'peace sign (next model)': 'علامة V (النموذج التالي)',
  'Try it!': 'جرّبها!',
  'Show your sign. The bar fills when the app recognises it.':
    'أدِّ حركتك. يمتلئ الشريط عندما يتعرّف عليها التطبيق.',
  Save: 'حفظ',
  'Use {name}': 'استخدام: {name}',
  other: 'أخرى',
  'It learned from most of your recording and was tested on the last part, which it had never seen. Two methods learned side by side; the better one was picked.':
    'تعلّم التطبيق من معظم تسجيلك، ثم اختُبر على الجزء الأخير الذي لم يره من قبل. تعلّمت طريقتان جنبًا إلى جنب، واختيرت الأفضل.',
  Method: 'الطريقة',
  Correct: 'الصحيح',
  Learning: 'مدة التعلّم',
  'Per check': 'لكل فحص',
  'Quick match (k-nearest neighbours)': 'مطابقة سريعة (أقرب الجيران k)',
  'Neural network': 'شبكة عصبية',
  'What you showed (rows) and what it saw (columns)': 'ما أدّيته (الصفوف) وما رآه التطبيق (الأعمدة)',
  'Gestures loaded: {n}': 'عدد الحركات المحمّلة: {n}',
  'That file isn’t a Palmorrery gesture file.': 'هذا الملف ليس ملف حركات من Palmorrery.',
  'Save to a file': 'حفظ في ملف',
  'Load from a file': 'تحميل من ملف',
  'Delete all': 'حذف الكل',
  'Downloads your gestures as a small file (.json), to keep a copy or use them on another device. It holds hand positions, never pictures.':
    'ينزّل حركاتك في ملف صغير (.json) للاحتفاظ بنسخة منها أو لاستخدامها على جهاز آخر. يحتوي على مواضع اليد فقط، ولا يحتوي على صور أبدًا.',
  'Opens a gesture file you saved from Palmorrery (palmorrery-gestures.json). It replaces the gestures you have now.':
    'يفتح ملف حركات حفظته من Palmorrery (palmorrery-gestures.json). تحل الحركات التي فيه محل حركاتك الحالية.',
  'Removes every gesture you taught, from this browser. To keep a copy, save them to a file first.':
    'يحذف من هذا المتصفح كل الحركات التي علّمتها للتطبيق. للاحتفاظ بنسخة منها، احفظها في ملف أولًا.',
  'Delete all the gestures you taught the app?': 'هل تريد حذف كل الحركات التي علّمتها للتطبيق؟',
  'All your gestures were deleted.': 'حُذفت كل حركاتك.',
  '“{name}” is ready. Hold it for half a second: {action}.':
    '«{name}» جاهزة. ثبّتها نصف ثانية: {action}.',
  'Saved.': 'تم الحفظ.',
  'It works now, but this browser couldn’t keep it for next time.':
    'تعمل الحركة الآن، لكن المتصفح لم يتمكن من حفظها للمرة القادمة.',
  '“{name}” now does: {action}.': 'أصبحت «{name}» تفعل: {action}.',
  '“{name}” was deleted: it does nothing any more.': 'حُذفت «{name}» ولم تعد تفعل شيئًا.',

  // ---- Classroom
  Class: 'الصف',
  Teacher: 'المعلّم',
  Student: 'طالب',
  'Connecting…': 'جارٍ الاتصال…',
  'Following the teacher': 'تتابع عرض المعلّم',
  'Waiting for the teacher to start…': 'في انتظار بدء الدرس…',
  'Connection lost, reconnecting…': 'انقطع الاتصال، جارٍ إعادة الاتصال…',
  'The class has ended': 'انتهى الدرس',
  'Hide this panel (the class goes on)': 'إخفاء هذه اللوحة (يستمر الدرس)',
  'Hide (the class goes on)': 'إخفاء (يستمر الدرس)',
  'Open the class panel': 'فتح لوحة الصف',
  'Raise hand': 'رفع اليد',
  '✋ Raise hand': '✋ رفع اليد',
  'Hand raised': 'رُفعت اليد',
  'End class': 'إنهاء الدرس',
  Leave: 'مغادرة',
  '{n} watching': 'المشاهدون: {n}',
  'Start a class': 'بدء درس',
  'Class code': 'رمز الصف',
  'Your name': 'اسمك',
  Join: 'انضمام',
  'That code doesn’t look right: it has 6 letters and digits.':
    'يبدو أن الرمز غير صحيح: يتكون من 6 أحرف وأرقام.',
  'Show this view on everyone’s screen: students follow what you do, live. Only the view is shared, never your camera.':
    'اعرض هذا المشهد على شاشات الجميع: يتابع الطلاب ما تفعله مباشرةً. يُشارَك المشهد فقط، ولا تُشارَك الكاميرا أبدًا.',
  'Opening a room…': 'جارٍ فتح غرفة…',
  'Give control': 'منح التحكم',
  'Take back': 'استعادة التحكم',
  '{name} raised a hand': 'طلب الكلمة: {name}',
  '{name} is driving everyone’s view': 'التحكم في عرض الجميع الآن: {name}',
  '{name} is now driving the view': 'انتقل التحكم في العرض إلى: {name}',
  'Copy link': 'نسخ الرابط',
  Copied: 'تم النسخ',
  'QR code for {link}': 'رمز QR للرابط {link}',
  'Your class': 'صفك',
  'Students scan the code, open the link, or press Classroom and type the code.':
    'يمسح الطلاب الرمز، أو يفتحون الرابط، أو يضغطون على «الصف» ويكتبون الرمز.',
  'Could not open a room. Check your connection and try again.':
    'تعذّر فتح غرفة. تحقّق من اتصالك بالإنترنت وحاول مرة أخرى.',
  'You are driving': 'التحكم معك',
  'You are driving: everyone sees your view': 'التحكم معك: يرى الجميع ما تعرضه',
  'The teacher gave you control: everyone sees what you do.':
    'منحك المعلّم التحكم: يرى الجميع ما تفعله.',
  'Could not reach the classroom service. Check your connection.':
    'تعذّر الوصول إلى خدمة الصف. تحقّق من اتصالك بالإنترنت.',

  // ---- Privacy
  Privacy: 'الخصوصية',
  'Your video never leaves this device.': 'لا يغادر الفيديو هذا الجهاز أبدًا.',
  'Your hand is found inside your browser. No picture or video is sent, saved or recorded.':
    'يتم التعرّف على يدك داخل متصفحك. لا تُرسل أي صورة أو فيديو ولا تُحفظ ولا تُسجَّل.',
  'Gestures you teach': 'الحركات التي تعلّمها للتطبيق',
  'are kept in this browser as hand positions, not pictures. Delete them any time in “Teach a gesture”.':
    'تُحفظ في هذا المتصفح كمواضع لليد لا كصور. يمكنك حذفها في أي وقت من «علّم التطبيق حركة».',
  'No account, no ads, no tracking.': 'لا حساب ولا إعلانات ولا تتبّع.',
  'Your languages and camera angles are remembered in this browser only. The site is hosted by GitHub, which sees your IP address, as any web host does.':
    'تُحفظ لغاتك وزوايا العرض في هذا المتصفح فقط. يستضيف GitHub الموقع، ويرى عنوان IP الخاص بك كأي مستضيف.',
  'is off until you turn it on. Then the verses and audio come from alquran.cloud and islamic.network.':
    'متوقفة حتى تشغّلها. عندها تأتي الآيات والصوت من alquran.cloud و islamic.network.',
  'shares the 3D view, your pointer and your name, never your camera. It connects browsers directly, so the people in a class can technically see each other’s IP address. PeerJS and Google servers help them find each other, and PeerJS may relay the encrypted data.':
    'يشارك المشهد ثلاثي الأبعاد ومؤشرك واسمك، ولا يشارك الكاميرا أبدًا. تتصل المتصفحات ببعضها مباشرة، لذلك يمكن تقنيًا لأفراد الصف رؤية عناوين IP لبعضهم. تساعدهم خوادم PeerJS وGoogle على الاتصال، وقد تنقل PeerJS البيانات المشفّرة.',
  'Got it': 'فهمت',
};
