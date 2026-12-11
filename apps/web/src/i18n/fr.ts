/**
 * The interface in French, and the list of every message: the English text is the key.
 * `Message` comes from here, so text that isn't listed, or a language that misses some, is a
 * type error. Loaded only for French visitors.
 */
export const fr = {
  // ---- Intro and camera
  'A gesture-controlled orrery': 'Un planétaire que l’on pilote de la main',
  'Explore the solar system, the Milky Way, the Earth and the Sun with your hand. Your video stays in your browser. You need a webcam and good light.':
    'Explorez le système solaire, la Voie lactée, la Terre et le Soleil avec votre main. Votre vidéo reste dans votre navigateur. Il vous faut une webcam et un bon éclairage.',
  'Start camera': 'Activer la caméra',
  'Loading hand tracking…': 'Chargement du suivi de la main…',
  'Try again': 'Réessayer',
  'Use mouse and keyboard': 'Utiliser la souris et le clavier',
  'Explore by touch': 'Explorer au toucher',
  'What happens to my video?': 'Que devient ma vidéo ?',
  'This browser can’t draw the 3D scene: WebGL is off or not available. Try a recent Chrome, Edge, Firefox or Safari, or turn on “hardware acceleration” in the browser’s settings.':
    'Ce navigateur ne peut pas afficher la scène 3D : WebGL est désactivé ou indisponible. Essayez une version récente de Chrome, Edge, Firefox ou Safari, ou activez « l’accélération matérielle » dans les réglages du navigateur.',
  'Use the camera': 'Utiliser la caméra',
  'Starting the camera…': 'Démarrage de la caméra…',
  'Turn off the camera': 'Éteindre la caméra',
  'The camera stopped. You can keep exploring, or turn it on again.':
    'La caméra s’est arrêtée. Vous pouvez continuer à explorer, ou la rallumer.',
  'Hand tracking could not be loaded. Check your connection and try again.':
    'Le suivi de la main n’a pas pu être chargé. Vérifiez votre connexion et réessayez.',
  'The camera needs a secure page (https or localhost).':
    'La caméra ne fonctionne que sur une page sécurisée (https ou localhost).',
  'Camera access was blocked. Allow it in the address bar, or use the mouse instead.':
    'L’accès à la caméra a été bloqué. Autorisez-le dans la barre d’adresse, ou utilisez la souris.',
  'No camera was found on this device.': 'Aucune caméra n’a été trouvée sur cet appareil.',
  'The camera is being used by another app. Close it and try again.':
    'La caméra est utilisée par une autre application. Fermez-la et réessayez.',
  'The camera could not be started.': 'La caméra n’a pas pu démarrer.',

  // ---- Language
  Language: 'Langue',
  'Leave the class or close “Teach a gesture” first, then change the language.':
    'Quittez d’abord la classe ou fermez « Créer un geste », puis changez de langue.',

  'Country detected: {country}. The app is in the language used there.':
    'Pays détecté : {country}. L’application s’affiche donc en français.',

  // ---- Models
  'Interactive 3D model': 'Modèle 3D interactif',
  Models: 'Modèles',
  'Solar System': 'Système solaire',
  'Milky Way': 'Voie lactée',
  'Earth Interior': 'Intérieur de la Terre',
  'The Sun': 'Le Soleil',
  'Real planet positions for the date below, from NASA JPL orbital data. Sizes and distances not to scale.':
    'Positions réelles des planètes à la date ci-dessous, d’après les données orbitales du JPL de la NASA. Tailles et distances non à l’échelle.',
  'Our home galaxy, about 100,000 light-years across. Not to scale.':
    'Notre galaxie, large d’environ 100 000 années-lumière. Non à l’échelle.',
  'The layers of our planet. Open your hand to separate them.':
    'Les couches de notre planète. Ouvrez la main pour les séparer.',
  'Inside our star. Open your hand to separate the layers.':
    'L’intérieur de notre étoile. Ouvrez la main pour séparer les couches.',

  // ---- Tour, readout and help
  'Guided tour': 'Visite guidée',
  'Stop tour · {step} of {total}': 'Arrêter la visite · {step} sur {total}',
  Classroom: 'Classe',
  'Share this view live with a class': 'Partager cette vue en direct avec une classe',
  Readout: 'Informations',
  'About this model': 'À propos de ce modèle',
  Gesture: 'Geste',
  None: 'Aucun',
  Open: 'Main ouverte',
  Fist: 'Poing',
  Point: 'Pointer',
  Pinch: 'Pincer',
  Peace: 'V de la paix',
  'Hand open': 'Ouverture',
  Exploded: 'Écartement',
  'Point at a part to learn about it. Pinch it to pull it out.':
    'Pointez un élément pour le découvrir. Pincez-le pour l’extraire.',
  'Tap a part to learn about it and pull it out. Drag to move, pinch to zoom, two fingers to turn.':
    'Touchez un élément pour le découvrir et l’extraire. Glissez pour vous déplacer, pincez pour zoomer, tournez avec deux doigts.',
  'Click a part to learn about it and pull it out.':
    'Cliquez sur un élément pour le découvrir et l’extraire.',
  Gestures: 'Gestes',
  'Open slowly': 'Ouvrir',
  expand: 'écarter',
  assemble: 'rassembler',
  'Tilt hand': 'Incliner',
  rotate: 'tourner',
  'Twist fist': 'Poing tourné',
  'travel in time': 'changer la date',
  inspect: 'découvrir',
  'pull a part out': 'extraire un élément',
  'Peace sign': 'Signe V',
  'next model': 'modèle suivant',
  'Two hands': 'Deux mains',
  zoom: 'zoomer',
  'Teach a gesture…': 'Créer un geste…',
  'Mouse and keys': 'Souris et clavier',
  Touch: 'Écran tactile',
  Drag: 'Glisser',
  'move the view': 'déplacer la vue',
  'Two fingers': 'Deux doigts',
  'zoom and turn': 'zoomer et tourner',
  'Tap a part': 'Toucher un élément',
  'pull it out': 'l’extraire',
  'Tap it again': 'Le toucher encore',
  'put it back': 'le remettre',
  'Right-drag, Ctrl + drag': 'Clic droit ou Ctrl + glisser',
  'rotate and tilt': 'tourner et incliner',
  'Wheel, pinch, double-click': 'Molette, pincer, double-clic',
  'Click a part': 'Cliquer sur un élément',
  'jump to a model': 'aller à un modèle',
  'Arrows · Shift + arrows': 'Flèches · Maj + flèches',
  'pan · rotate': 'déplacer · tourner',
  'guided tour': 'visite guidée',
  'M · C': 'M · C',
  'recitation · captions': 'récitation · sous-titres',
  'back to today': 'revenir à aujourd’hui',
  'R · Esc': 'R · Échap',
  'reset view · put back': 'vue de départ · remettre',

  // ---- Recitation and captions
  Recitation: 'Récitation',
  'Quran recitation': 'Récitation du Coran',
  On: 'Activée',
  Off: 'Désactivée',
  'Loading…': 'Chargement…',
  'Captions (C)': 'Sous-titres (C)',
  'Caption language': 'Langue des sous-titres',
  'The recitation could not be loaded. Check your connection.':
    'La récitation n’a pas pu être chargée. Vérifiez votre connexion.',

  // ---- Time and view controls
  'Model controls': 'Commandes du modèle',
  Explode: 'Écarter',
  Play: 'Lecture',
  Pause: 'Pause',
  Speed: 'Vitesse',
  Date: 'Date',
  Now: 'Auj.',
  'Back to today': 'Revenir à aujourd’hui',
  'Jump to an event': 'Aller à un événement',
  'Events…': 'Dates…',
  '{n} days/s': '{n} jours/s',
  '{n} months/s': '{n} mois/s',
  '{n} years/s': '{n} ans/s',
  View: 'Vue',
  'Zoom in': 'Zoom avant',
  'Zoom out': 'Zoom arrière',
  'Reset view': 'Revenir à la vue de départ',
  OK: 'OK',

  // ---- Events and eclipses
  'Apollo 11 lands on the Moon': 'Apollo 11 se pose sur la Lune',
  'Apollo 11 lands on the Moon · 20 Jul 1969, 20:17 UT':
    'Apollo 11 se pose sur la Lune · 20 juil. 1969, 20 h 17 TU',
  'Voyager 1 launches': 'Lancement de Voyager 1',
  'Voyager 1 launches for Jupiter and Saturn · 5 Sep 1977':
    'Voyager 1 part vers Jupiter et Saturne · 5 sept. 1977',
  'Mars at its closest in 60,000 years': 'Mars au plus près depuis 60 000 ans',
  'Mars at its closest to Earth in 60,000 years · 27 Aug 2003':
    'Mars au plus près de la Terre depuis 60 000 ans · 27 août 2003',
  'Jupiter and Saturn line up': 'Jupiter et Saturne s’alignent',
  'Great conjunction: Jupiter and Saturn line up · 21 Dec 2020':
    'Grande conjonction : Jupiter et Saturne s’alignent · 21 déc. 2020',
  'Next solar eclipse, {date}': 'Prochaine éclipse de Soleil, {date}',
  'Next lunar eclipse, {date}': 'Prochaine éclipse de Lune, {date}',
  'Total solar eclipse': 'Éclipse totale de Soleil',
  'Annular solar eclipse': 'Éclipse annulaire de Soleil',
  'Partial solar eclipse': 'Éclipse partielle de Soleil',
  'Solar eclipse': 'Éclipse de Soleil',
  'Total lunar eclipse': 'Éclipse totale de Lune',
  'Partial lunar eclipse': 'Éclipse partielle de Lune',
  'Penumbral lunar eclipse': 'Éclipse de Lune par la pénombre',
  'Lunar eclipse': 'Éclipse de Lune',

  // ---- Solar System
  Diameter: 'Diamètre',
  Distance: 'Distance',
  Year: 'Année',
  Day: 'Jour',
  '{n} km': '{n} km',
  Sun: 'Soleil',
  'Holds 99.86% of the mass of the Solar System. Its light takes about 8 minutes 20 seconds to reach Earth.':
    'Il contient 99,86 % de la masse du système solaire. Sa lumière met environ 8 minutes 20 secondes à atteindre la Terre.',
  centre: 'au centre',
  '230 million years around the galaxy': '230 millions d’années autour de la galaxie',
  '25 days at the equator': '25 jours à l’équateur',
  Mercury: 'Mercure',
  'The smallest planet and the closest to the Sun. One full day-and-night cycle lasts 176 Earth days.':
    'La plus petite planète et la plus proche du Soleil. Un cycle complet jour-nuit y dure 176 jours terrestres.',
  '57.9 million km': '57,9 millions de km',
  '88 days': '88 jours',
  '1,408 hours': '1 408 heures',
  Venus: 'Vénus',
  'The hottest planet, about 465 °C at the surface, because its thick CO₂ atmosphere traps heat. It spins backwards.':
    'La planète la plus chaude, environ 465 °C en surface, car son épaisse atmosphère de CO₂ retient la chaleur. Elle tourne à l’envers.',
  '108.2 million km': '108,2 millions de km',
  '225 days': '225 jours',
  '2,802 hours': '2 802 heures',
  Earth: 'Terre',
  'The only world known to host life. About 71% of its surface is covered by ocean.':
    'Le seul monde connu pour abriter la vie. Environ 71 % de sa surface est couverte d’océans.',
  '149.6 million km': '149,6 millions de km',
  '365.25 days': '365,25 jours',
  '24 hours': '24 heures',
  Mars: 'Mars',
  'Its red colour comes from iron oxide dust. Olympus Mons, about 22 km high, is the tallest volcano known.':
    'Sa couleur rouge vient de la poussière d’oxyde de fer. Olympus Mons, haut d’environ 22 km, est le plus grand volcan connu.',
  '227.9 million km': '227,9 millions de km',
  '687 days': '687 jours',
  '24.7 hours': '24,7 heures',
  Jupiter: 'Jupiter',
  'More than twice as massive as all other planets combined. The Great Red Spot is a storm wider than Earth.':
    'Plus de deux fois plus massive que toutes les autres planètes réunies. La Grande Tache rouge est une tempête plus large que la Terre.',
  '778.5 million km': '778,5 millions de km',
  '11.9 years': '11,9 ans',
  '9.9 hours': '9,9 heures',
  Saturn: 'Saturne',
  'Its rings are mostly water ice. They stretch about 280,000 km across but are often only about 10 m thick.':
    'Ses anneaux sont surtout faits de glace d’eau. Ils s’étendent sur environ 280 000 km mais n’ont souvent que 10 m d’épaisseur environ.',
  '1.43 billion km': '1,43 milliard de km',
  '29.5 years': '29,5 ans',
  '10.7 hours': '10,7 heures',
  Uranus: 'Uranus',
  'An ice giant that rolls around the Sun on its side, with an axial tilt of about 98°.':
    'Une géante de glace qui roule couchée autour du Soleil, avec un axe incliné d’environ 98°.',
  '2.87 billion km': '2,87 milliards de km',
  '84 years': '84 ans',
  '17.2 hours': '17,2 heures',
  Neptune: 'Neptune',
  'The windiest planet. Its winds reach over 2,000 km/h, the fastest measured in the Solar System.':
    'La planète la plus venteuse. Ses vents dépassent 2 000 km/h, les plus rapides mesurés dans le système solaire.',
  '4.5 billion km': '4,5 milliards de km',
  '164.8 years': '164,8 ans',
  '16.1 hours': '16,1 heures',
  Moon: 'Lune',
  'Earth’s only natural satellite. It always shows us the same face, and its pull drives the ocean tides.':
    'Le seul satellite naturel de la Terre. Elle nous montre toujours la même face, et son attraction crée les marées.',
  '384,400 km from Earth': '384 400 km de la Terre',
  '27.3 days around Earth': '27,3 jours autour de la Terre',
  '27.3 days (locked to its orbit)': '27,3 jours (calée sur son orbite)',

  // ---- Milky Way
  Type: 'Type',
  'major arm': 'bras majeur',
  'minor arm': 'bras mineur',
  'Distance from us': 'Distance de nous',
  'about 6,400 light-years': 'environ 6 400 années-lumière',
  'about 26,000 light-years': 'environ 26 000 années-lumière',
  'Scutum–Centaurus Arm': 'Bras Écu-Centaure',
  'One of the two major arms. It starts at the end of the central bar and is packed with young stars and star-forming clouds.':
    'L’un des deux bras majeurs. Il part du bout de la barre centrale et regorge d’étoiles jeunes et de nuages où naissent des étoiles.',
  'Sagittarius Arm': 'Bras du Sagittaire',
  'A minor arm between the Sun and the centre. It holds bright nebulae such as the Lagoon and the Eagle.':
    'Un bras mineur entre le Soleil et le centre. Il abrite des nébuleuses brillantes comme celles de la Lagune et de l’Aigle.',
  'Perseus Arm': 'Bras de Persée',
  'A major arm lying just beyond the Sun, rich in hot blue stars and glowing hydrogen clouds.':
    'Un bras majeur situé juste au-delà du Soleil, riche en étoiles bleues très chaudes et en nuages d’hydrogène lumineux.',
  'Norma Arm': 'Bras de la Règle',
  'A minor arm that begins close to the central bar and winds out to the far edge of the disc.':
    'Un bras mineur qui commence près de la barre centrale et s’enroule jusqu’au bord du disque.',
  'Bulge and bar': 'Bulbe et barre',
  'A dense, bar-shaped crowd of old, reddish stars at the heart of the galaxy, surrounded by a thin disc of gas and stars.':
    'Une foule dense de vieilles étoiles rougeâtres, en forme de barre, au cœur de la galaxie, entourée d’un mince disque de gaz et d’étoiles.',
  'Bar length': 'Longueur de la barre',
  'about 27,000 light-years': 'environ 27 000 années-lumière',
  'Sagittarius A*': 'Sagittarius A*',
  'The supermassive black hole at the centre of the Milky Way. Its first image was released in 2022 by the Event Horizon Telescope.':
    'Le trou noir supermassif au centre de la Voie lactée. Sa première image a été publiée en 2022 par l’Event Horizon Telescope.',
  Mass: 'Masse',
  'about 4 million Suns': 'environ 4 millions de Soleils',
  'Our Sun': 'Notre Soleil',
  'The Sun lives in the Orion Spur, a short bridge of stars between the Sagittarius and Perseus arms. One trip around the galaxy takes it about 230 million years.':
    'Le Soleil se trouve dans l’éperon d’Orion, un petit pont d’étoiles entre les bras du Sagittaire et de Persée. Il fait le tour de la galaxie en 230 millions d’années environ.',
  'Distance from centre': 'Distance du centre',
  'Orbital speed': 'Vitesse orbitale',
  'about 230 km/s': 'environ 230 km/s',
  'Globular clusters': 'Amas globulaires',
  'Tight balls of up to a million ancient stars orbiting in the halo around the disc. Many are over 12 billion years old.':
    'Des boules serrées comptant jusqu’à un million d’étoiles très anciennes, en orbite dans le halo autour du disque. Beaucoup ont plus de 12 milliards d’années.',
  'Known around the Milky Way': 'Connus autour de la Voie lactée',
  'about 150': 'environ 150',

  // ---- Earth and Sun interiors
  Extent: 'Étendue',
  Temperature: 'Température',
  Thickness: 'Épaisseur',
  Radius: 'Rayon',
  State: 'État',
  solid: 'solide',
  liquid: 'liquide',
  Core: 'Noyau',
  'Hydrogen fuses into helium here, turning about 4 million tonnes of matter into energy every second.':
    'Ici, l’hydrogène fusionne en hélium et transforme environ 4 millions de tonnes de matière en énergie chaque seconde.',
  'inner 25% of the radius': 'les premiers 25 % du rayon',
  'about 15 million °C': 'environ 15 millions de °C',
  'Radiative zone': 'Zone radiative',
  'Energy moves outward as light, absorbed and re-emitted countless times. Crossing this zone can take more than 100,000 years.':
    'L’énergie avance vers l’extérieur sous forme de lumière, absorbée et réémise d’innombrables fois. La traversée peut prendre plus de 100 000 ans.',
  '25% to 70% of the radius': 'de 25 % à 70 % du rayon',
  '7 to 2 million °C': 'de 7 à 2 millions de °C',
  'Convection zone (north)': 'Zone convective (nord)',
  'Hot plasma rises, cools at the top and sinks again, like boiling soup. These currents carry energy to the surface.':
    'Le plasma chaud monte, refroidit en haut puis redescend, comme une soupe qui bout. Ces courants portent l’énergie jusqu’à la surface.',
  'about 200,000 km': 'environ 200 000 km',
  '2 million °C to 5,700 °C': 'de 2 millions de °C à 5 700 °C',
  'Convection zone (south)': 'Zone convective (sud)',
  'The tops of the rising cells make the visible surface, the photosphere, look grainy. Each granule is about the size of a large country.':
    'Le sommet des colonnes montantes donne à la surface visible, la photosphère, un aspect granuleux. Chaque granule a la taille d’un grand pays.',
  'Granule size': 'Taille d’un granule',
  'about 1,000 km across': 'environ 1 000 km de large',
  'Granule lifetime': 'Durée d’un granule',
  'about 10 minutes': 'environ 10 minutes',
  Corona: 'Couronne',
  'The outer atmosphere, strangely hotter than the surface below. You can see it with the naked eye only during a total solar eclipse.':
    'L’atmosphère externe, étrangement plus chaude que la surface en dessous. On ne la voit à l’œil nu que pendant une éclipse totale de Soleil.',
  'over 1 million °C': 'plus de 1 million de °C',
  Reach: 'Portée',
  'millions of km into space': 'des millions de km dans l’espace',
  'Inner core': 'Noyau interne',
  'A solid ball of iron and nickel. It is about as hot as the surface of the Sun, but the crushing pressure keeps it solid.':
    'Une boule solide de fer et de nickel. Elle est à peu près aussi chaude que la surface du Soleil, mais l’énorme pression la garde solide.',
  'about 1,220 km': 'environ 1 220 km',
  'about 5,200 °C': 'environ 5 200 °C',
  'Outer core': 'Noyau externe',
  'Liquid iron and nickel. As it churns, it generates Earth’s magnetic field, which shields us from the solar wind.':
    'Du fer et du nickel liquides. Leurs mouvements créent le champ magnétique terrestre, qui nous protège du vent solaire.',
  'about 2,260 km': 'environ 2 260 km',
  '4,000 to 5,500 °C': 'de 4 000 à 5 500 °C',
  Mantle: 'Manteau',
  'Hot rock that flows extremely slowly, a few centimetres a year. This churning moves the tectonic plates and feeds volcanic hotspots such as Hawaii and Iceland.':
    'De la roche chaude qui s’écoule très lentement, de quelques centimètres par an. Ce mouvement déplace les plaques tectoniques et alimente des points chauds volcaniques comme Hawaï et l’Islande.',
  'about 2,900 km': 'environ 2 900 km',
  'Share of volume': 'Part du volume',
  'about 84%': 'environ 84 %',
  'Crust (north)': 'Croûte (nord)',
  'The thin rocky skin we live on. Compared with the whole planet, it is thinner than the skin of an apple.':
    'La fine peau rocheuse sur laquelle nous vivons. À l’échelle de la planète, elle est plus fine que la peau d’une pomme.',
  'Under oceans': 'Sous les océans',
  '5 to 10 km thick': '5 à 10 km d’épaisseur',
  'Under continents': 'Sous les continents',
  '30 to 70 km thick': '30 à 70 km d’épaisseur',
  'Crust (south)': 'Croûte (sud)',
  'The crust is broken into about 15 large tectonic plates that drift a few centimetres a year, about as fast as fingernails grow.':
    'La croûte est divisée en environ 15 grandes plaques tectoniques qui dérivent de quelques centimètres par an, à peu près à la vitesse où poussent les ongles.',
  'Major plates': 'Grandes plaques',
  'about 15': 'environ 15',

  // ---- Teach a gesture
  'Teach a gesture': 'Créer un geste',
  'Next model': 'Modèle suivant',
  'Previous model': 'Modèle précédent',
  'Play or pause time': 'Lancer ou arrêter le temps',
  'Show or hide labels': 'Afficher ou masquer les noms',
  'Start or stop the tour': 'Lancer ou arrêter la visite',
  'Reset the view': 'Revenir à la vue de départ',
  'Recitation on or off': 'Activer ou couper la récitation',
  '✋ Hand found': '✋ Main détectée',
  'Looking for your hand…': 'Recherche de votre main…',
  'I couldn’t see your hand well. Try again in better light.':
    'Je n’ai pas bien vu votre main. Réessayez avec plus de lumière.',
  '✓ Recognised!': '✓ Reconnu !',
  '“{name}” → {action}': '« {name} » → {action}',
  Back: 'Retour',
  Close: 'Fermer',
  'Your camera is off. The app needs to see your hand to learn it.':
    'Votre caméra est éteinte. L’application doit voir votre main pour apprendre.',
  'Turn on the camera': 'Allumer la caméra',
  'Your video stays on this device.': 'Votre vidéo reste sur cet appareil.',
  'What “{name}” does': 'Ce que fait « {name} »',
  'Delete {name}': 'Supprimer {name}',
  'Teach a new gesture': 'Créer un nouveau geste',
  'Teach your first gesture': 'Créer votre premier geste',
  'About 20 seconds': 'Environ 20 secondes',
  'Your gestures': 'Vos gestes',
  'Make up your own hand sign and choose what it does. The app learns it from a few seconds of video, right here in your browser.':
    'Inventez un signe de la main et choisissez ce qu’il fait. L’application l’apprend en quelques secondes de vidéo, ici même dans votre navigateur.',
  'What should it do?': 'Que doit-il faire ?',
  'Pick what happens when you show your sign.':
    'Choisissez ce qui se passe quand vous montrez votre signe.',
  'Name it, e.g. Thumbs up': 'Nommez-le, par ex. Pouce levé',
  'Name of your gesture': 'Nom de votre geste',
  'My sign {n}': 'Mon signe {n}',
  'Show your sign': 'Montrez votre signe',
  'Hold it, and turn your hand a little so it learns every angle.':
    'Gardez-le, et tournez un peu la main pour que l’application apprenne tous les angles.',
  'Got it. Record again if you like, or go on.':
    'C’est bon. Recommencez si vous voulez, ou continuez.',
  'Hold your sign where the camera can see it, then press Record.':
    'Faites votre signe devant la caméra, puis appuyez sur Enregistrer.',
  'Now do anything else': 'Faites maintenant autre chose',
  'Move your hand naturally for 3 seconds: wave, relax, show other signs. This teaches the app what to ignore.':
    'Bougez la main naturellement pendant 3 secondes : saluez, détendez-la, montrez d’autres signes. L’application apprend ainsi ce qu’elle doit ignorer.',
  '● Recording': '● Enregistrement',
  Record: 'Enregistrer',
  'Record again': 'Recommencer',
  Next: 'Suivant',
  'Learning your sign': 'Apprentissage de votre signe',
  'Looking at the shape of your hand…': 'Observation de la forme de votre main…',
  'Comparing it with your other movements…': 'Comparaison avec vos autres mouvements…',
  'Testing itself on moments it hasn’t seen…': 'Test sur des moments jamais vus…',
  '✓ Passed its test: {right} out of {total}': '✓ Test réussi : {right} sur {total}',
  'It got {right} out of {total} in its test. Record again, moving your hand more.':
    'Résultat du test : {right} sur {total}. Recommencez en bougeant davantage la main.',
  '“{name}” looks like the app’s own {like}. Both may react: a more different sign works better.':
    '« {name} » ressemble à un geste de l’application : {like}. Les deux peuvent réagir ; un signe plus différent marche mieux.',
  'open hand (spreads the model apart)': 'main ouverte (écarte le modèle)',
  'fist (puts the model together)': 'poing (rassemble le modèle)',
  'pointing finger (shows a part)': 'doigt pointé (montre un élément)',
  'pinch (grabs a part)': 'pincement (saisit un élément)',
  'peace sign (next model)': 'signe V (modèle suivant)',
  'Try it!': 'Essayez !',
  'Show your sign. The bar fills when the app recognises it.':
    'Montrez votre signe. La barre se remplit quand l’application le reconnaît.',
  Save: 'Garder',
  'Use {name}': 'Utiliser : {name}',
  other: 'autre',
  'It learned from most of your recording and was tested on the last part, which it had never seen. Two methods learned side by side; the better one was picked.':
    'L’application a appris avec la plus grande partie de votre enregistrement, puis a été testée sur la fin, qu’elle n’avait jamais vue. Deux méthodes ont appris côte à côte ; la meilleure a été choisie.',
  Method: 'Méthode',
  Correct: 'Réussite',
  Learning: 'Apprentissage',
  'Per check': 'Par essai',
  'Quick match (k-nearest neighbours)': 'Comparaison rapide (k plus proches voisins)',
  'Neural network': 'Réseau de neurones',
  'What you showed (rows) and what it saw (columns)':
    'Ce que vous avez montré (lignes) et ce que l’application a vu (colonnes)',
  'Gestures loaded: {n}': 'Gestes chargés : {n}',
  'That file isn’t a Palmorrery gesture file.':
    'Ce fichier n’est pas un fichier de gestes Palmorrery.',
  'Save to a file': 'Enregistrer dans un fichier',
  'Load from a file': 'Charger un fichier',
  'Delete all': 'Tout supprimer',
  'Downloads your gestures as a small file (.json), to keep a copy or use them on another device. It holds hand positions, never pictures.':
    'Télécharge vos gestes dans un petit fichier (.json), pour en garder une copie ou les utiliser sur un autre appareil. Il contient des positions de la main, jamais d’images.',
  'Opens a gesture file you saved from Palmorrery (palmorrery-gestures.json). It replaces the gestures you have now.':
    'Ouvre un fichier de gestes enregistré depuis Palmorrery (palmorrery-gestures.json). Il remplace vos gestes actuels.',
  'Removes every gesture you taught, from this browser. To keep a copy, save them to a file first.':
    'Supprime de ce navigateur tous les gestes que vous avez créés. Pour en garder une copie, enregistrez-les d’abord dans un fichier.',
  'Delete all the gestures you taught the app?': 'Supprimer tous les gestes que vous avez créés ?',
  'All your gestures were deleted.': 'Tous vos gestes ont été supprimés.',
  '“{name}” is ready. Hold it for half a second: {action}.':
    '« {name} » est prêt. Gardez-le une demi-seconde : {action}.',
  'Saved.': 'C’est gardé.',
  'It works now, but this browser couldn’t keep it for next time.':
    'Il fonctionne, mais ce navigateur n’a pas pu le garder pour la prochaine fois.',
  '“{name}” now does: {action}.': '« {name} » fait maintenant : {action}.',
  '“{name}” was deleted: it does nothing any more.':
    '« {name} » a été supprimé : il ne fait plus rien.',

  // ---- Classroom
  Class: 'Classe',
  Teacher: 'Enseignant',
  Student: 'Élève',
  'Connecting…': 'Connexion…',
  'Following the teacher': 'Vous suivez l’enseignant',
  'Waiting for the teacher to start…': 'En attente du début du cours…',
  'Connection lost, reconnecting…': 'Connexion perdue, nouvelle tentative…',
  'The class has ended': 'Le cours est terminé',
  'Hide this panel (the class goes on)': 'Masquer ce panneau (le cours continue)',
  'Hide (the class goes on)': 'Masquer (le cours continue)',
  'Open the class panel': 'Ouvrir le panneau de la classe',
  'Raise hand': 'Lever la main',
  '✋ Raise hand': '✋ Lever la main',
  'Hand raised': 'Main levée',
  'End class': 'Terminer',
  Leave: 'Quitter',
  '{n} watching': 'Spectateurs : {n}',
  'Start a class': 'Démarrer une classe',
  'Class code': 'Code de la classe',
  'Your name': 'Votre nom',
  Join: 'Rejoindre',
  'That code doesn’t look right: it has 6 letters and digits.':
    'Ce code semble incorrect : il contient 6 lettres et chiffres.',
  'Show this view on everyone’s screen: students follow what you do, live. Only the view is shared, never your camera.':
    'Affichez cette vue sur tous les écrans : les élèves suivent ce que vous faites, en direct. Seule la vue est partagée, jamais votre caméra.',
  'Opening a room…': 'Ouverture d’une salle…',
  'Give control': 'Donner la main',
  'Take back': 'Reprendre',
  '{name} raised a hand': '{name} lève la main',
  '{name} is driving everyone’s view': '{name} dirige la vue de tout le monde',
  '{name} is now driving the view': '{name} dirige maintenant la vue',
  'Copy link': 'Copier le lien',
  Copied: 'Copié',
  'QR code for {link}': 'Code QR pour {link}',
  'Your class': 'Votre classe',
  'Students scan the code, open the link, or press Classroom and type the code.':
    'Les élèves scannent le code, ouvrent le lien, ou appuient sur Classe et tapent le code.',
  'Could not open a room. Check your connection and try again.':
    'Impossible d’ouvrir une salle. Vérifiez votre connexion et réessayez.',
  'You are driving': 'Vous dirigez',
  'You are driving: everyone sees your view': 'Vous dirigez : tout le monde voit votre vue',
  'The teacher gave you control: everyone sees what you do.':
    'L’enseignant vous a donné la main : tout le monde voit ce que vous faites.',
  'Could not reach the classroom service. Check your connection.':
    'Le service de classe est injoignable. Vérifiez votre connexion.',

  // ---- Privacy
  Privacy: 'Confidentialité',
  'Your video never leaves this device.': 'Votre vidéo ne quitte jamais cet appareil.',
  'Your hand is found inside your browser. No picture or video is sent, saved or recorded.':
    'Votre main est détectée dans votre navigateur. Aucune image ni vidéo n’est envoyée, gardée ou enregistrée.',
  'Gestures you teach': 'Les gestes que vous créez',
  'are kept in this browser as hand positions, not pictures. Delete them any time in “Teach a gesture”.':
    'sont gardés dans ce navigateur sous forme de positions de la main, pas d’images. Supprimez-les quand vous voulez dans « Créer un geste ».',
  'No account, no ads, no tracking.': 'Pas de compte, pas de publicité, pas de pistage.',
  'Your languages and camera angles are remembered in this browser only. The site is hosted by GitHub, which sees your IP address, as any web host does.':
    'Vos langues et vos angles de vue sont gardés dans ce navigateur uniquement. Le site est hébergé par GitHub, qui voit votre adresse IP, comme tout hébergeur.',
  'is off until you turn it on. Then the verses and audio come from alquran.cloud and islamic.network.':
    ': désactivée tant que vous ne l’activez pas. Les versets et l’audio viennent alors de alquran.cloud et islamic.network.',
  'shares the 3D view, your pointer and your name, never your camera. It connects browsers directly, so the people in a class can technically see each other’s IP address. PeerJS and Google servers help them find each other, and PeerJS may relay the encrypted data.':
    ': partage la vue 3D, votre pointeur et votre nom, jamais votre caméra. Les navigateurs sont reliés directement : les membres d’une classe peuvent donc techniquement voir l’adresse IP des autres. Des serveurs de PeerJS et de Google les aident à se trouver, et PeerJS peut relayer les données chiffrées.',
  'Got it': 'Compris',
};

/** Every text the interface can show, in English. */
export type Message = keyof typeof fr;
