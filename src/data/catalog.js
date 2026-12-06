// ---------- Catégories ----------
export const CATEGORIES = {
  iphone:   { label: 'iPhone', icon: '📱', hint: "De l'iPhone 2G à l'iPhone 18 Pro" },
  android:  { label: 'Android', icon: '🤖', hint: 'Samsung, Google, OnePlus, Xiaomi…' },
  computer: { label: 'Ordinateur', icon: '💻', hint: 'Laptop ou desktop, monté ou préassemblé' },
  ipod:     { label: 'iPod', icon: '🎵', hint: 'Classic, mini, nano, shuffle, touch' },
  mp3:      { label: 'Baladeur MP3', icon: '🎧', hint: 'Walkman, Zune, Creative, iRiver…' },
  console:  { label: 'Console', icon: '🎮', hint: 'Salon ou portable, toutes générations' },
  other:    { label: 'Autre chose', icon: '✨', hint: 'Un objet hors tech, montré seulement en brocante' },
}

// Catégories qui comptent dans la collection (tout sauf « Autre chose »)
export const TECH = ['iphone', 'android', 'computer', 'ipod', 'mp3', 'console']
export const isTech = (d) => d.category !== 'other'

export const OTHER_TYPES = ['Vinyle', 'Cassette', 'CD', 'Livre', 'BD / Manga', 'Jeu de société', 'Jouet', 'Figurine', 'Carte à collectionner', 'Montre', 'Appareil photo argentique', 'Vêtement', 'Objet vintage', 'Affiche', 'Autre']

// ---------- État ----------
export const CONDITIONS = [
  { value: 'scelle', label: 'Neuf scellé' },
  { value: 'comme_neuf', label: 'Comme neuf' },
  { value: 'tres_bon', label: 'Très bon état' },
  { value: 'bon', label: 'Bon état' },
  { value: 'use', label: 'Usé' },
  { value: 'pieces', label: 'Pour pièces' },
]
export const conditionLabel = (v) => CONDITIONS.find((c) => c.value === v)?.label ?? v

// ---------- Ce qui marche / ce qui ne marche pas ----------
export const COMPONENTS = {
  iphone: ['Écran', 'Tactile', 'Face ID / Touch ID', 'Bouton Home', 'Boutons latéraux', 'Haut-parleur', 'Écouteur interne', 'Micro', 'Caméra arrière', 'Caméra avant', 'Wi-Fi', 'Bluetooth', 'Réseau cellulaire', 'Port de charge', 'Prise jack', 'Vibreur'],
  android: ['Écran', 'Tactile', 'Capteur d\'empreinte', 'Boutons', 'Haut-parleur', 'Micro', 'Caméra arrière', 'Caméra avant', 'Wi-Fi', 'Bluetooth', 'Réseau cellulaire', 'Port de charge', 'Prise jack', 'Vibreur'],
  ipod: ['Écran', 'Molette / boutons', 'Tactile', 'Disque dur / stockage', 'Prise jack', 'Port de charge', 'Haut-parleur', 'Wi-Fi'],
  mp3: ['Écran', 'Boutons', 'Stockage', 'Prise jack', 'Port de charge', 'Radio FM'],
  console: ['Allumage', 'Image / sortie vidéo', 'Son', 'Lecteur (disque / cartouche)', 'Manettes', 'Ports manettes', 'Wi-Fi / réseau', 'Ventilation', 'Écran (portable)', 'Batterie (portable)'],
  other: [],
  computer: ['Allumage', 'Écran', 'Clavier', 'Trackpad / souris', 'Ports USB', 'Wi-Fi', 'Bluetooth', 'Son', 'Webcam', 'Stockage', 'Ventilation', 'Batterie (laptop)'],
}

// ---------- Android ----------
const S = (list) => list.split('|')
export const ANDROID_BRANDS = {
  Samsung: S('Galaxy (i7500)|Galaxy S|Galaxy S II|Galaxy S III|Galaxy S4|Galaxy S5|Galaxy S6|Galaxy S6 Edge|Galaxy S7|Galaxy S7 Edge|Galaxy S8|Galaxy S8+|Galaxy S9|Galaxy S9+|Galaxy S10e|Galaxy S10|Galaxy S10+|Galaxy S20|Galaxy S20+|Galaxy S20 Ultra|Galaxy S20 FE|Galaxy S21|Galaxy S21+|Galaxy S21 Ultra|Galaxy S21 FE|Galaxy S22|Galaxy S22+|Galaxy S22 Ultra|Galaxy S23|Galaxy S23+|Galaxy S23 Ultra|Galaxy S23 FE|Galaxy S24|Galaxy S24+|Galaxy S24 Ultra|Galaxy S24 FE|Galaxy S25|Galaxy S25+|Galaxy S25 Ultra|Galaxy S25 Edge|Galaxy S26|Galaxy S26+|Galaxy S26 Ultra|Galaxy Note|Galaxy Note II|Galaxy Note 3|Galaxy Note 4|Galaxy Note Edge|Galaxy Note 5|Galaxy Note 7|Galaxy Note FE|Galaxy Note 8|Galaxy Note 9|Galaxy Note 10|Galaxy Note 10+|Galaxy Note 20|Galaxy Note 20 Ultra|Galaxy Fold|Galaxy Z Fold2|Galaxy Z Fold3|Galaxy Z Fold4|Galaxy Z Fold5|Galaxy Z Fold6|Galaxy Z Fold7|Galaxy Z Flip|Galaxy Z Flip3|Galaxy Z Flip4|Galaxy Z Flip5|Galaxy Z Flip6|Galaxy Z Flip7|Galaxy Ace|Galaxy Mini|Galaxy Y|Galaxy A3|Galaxy A5|Galaxy A50|Galaxy A51|Galaxy A52|Galaxy A53|Galaxy A54|Galaxy A55|Galaxy A56'),
  Google: S('Nexus One|Nexus S|Galaxy Nexus|Nexus 4|Nexus 5|Nexus 6|Nexus 5X|Nexus 6P|Pixel|Pixel XL|Pixel 2|Pixel 2 XL|Pixel 3|Pixel 3 XL|Pixel 3a|Pixel 3a XL|Pixel 4|Pixel 4 XL|Pixel 4a|Pixel 4a 5G|Pixel 5|Pixel 5a|Pixel 6|Pixel 6 Pro|Pixel 6a|Pixel 7|Pixel 7 Pro|Pixel 7a|Pixel Fold|Pixel 8|Pixel 8 Pro|Pixel 8a|Pixel 9|Pixel 9 Pro|Pixel 9 Pro XL|Pixel 9 Pro Fold|Pixel 9a|Pixel 10|Pixel 10 Pro|Pixel 10 Pro XL|Pixel 10 Pro Fold'),
  OnePlus: S('One|2|X|3|3T|5|5T|6|6T|7|7 Pro|7T|7T Pro|8|8 Pro|8T|9|9 Pro|10 Pro|10T|11|12|13|Nord|Nord 2|Nord 3|Open'),
  Xiaomi: S('Mi 1|Mi 2|Mi 3|Mi 4|Mi 5|Mi 6|Mi 8|Mi 9|Mi 10|Mi 11|12|13|14|15|Mi Mix|Mi Mix 2|Mi Mix 3|Redmi Note 4|Redmi Note 7|Redmi Note 8|Redmi Note 9|Redmi Note 10|Redmi Note 11|Redmi Note 12|Redmi Note 13|Redmi Note 14|Poco F1|Poco F2 Pro|Poco F3|Poco F5|Poco F6'),
  HTC: S('Dream (T-Mobile G1)|Magic|Hero|Legend|Desire|Desire HD|Desire S|Wildfire|Sensation|One X|One S|One V|One (M7)|One (M8)|One M9|10|U11|U12+|Evo 4G|ChaCha'),
  Motorola: S('Milestone|Droid|Defy|Atrix|Razr (2011)|Razr (2019)|razr 40|razr 50|razr 60|Moto X|Moto G|Moto E|Moto Z|Edge'),
  Sony: S('Xperia X10|Xperia X10 mini|Xperia Arc|Xperia Play|Xperia S|Xperia Z|Xperia Z1|Xperia Z2|Xperia Z3|Xperia Z3 Compact|Xperia Z5|Xperia XZ|Xperia XZ1|Xperia XZ2|Xperia XZ3|Xperia 1|Xperia 5|Xperia 10|Xperia 1 II|Xperia 1 III|Xperia 1 IV|Xperia 1 V|Xperia 1 VI|Xperia 1 VII'),
  LG: S('Optimus One|Optimus 2X|Optimus G|G2|G3|G4|G5|G6|G7 ThinQ|G8 ThinQ|V10|V20|V30|V40|V50|Velvet|Wing'),
  Huawei: S('Ascend P1|Ascend P6|P8|P9|P10|P20|P20 Pro|P30|P30 Pro|P40 Pro|Mate 8|Mate 9|Mate 10|Mate 20 Pro|Mate 30 Pro|Mate X'),
  Nokia: S('X|X2|3|5|6|7 Plus|8|8 Sirocco|9 PureView|7.2|8.3|X20|G50'),
  Nothing: S('Phone (1)|Phone (2)|Phone (2a)|Phone (3)|Phone (3a)'),
  Fairphone: S('Fairphone 2|Fairphone 3|Fairphone 4|Fairphone 5'),
  Oppo: S('Find 7|Find X|Find X2 Pro|Find X3 Pro|Find X5 Pro|Find X6 Pro|Find X7|Find X8|Find N|Reno'),
  Asus: S('PadFone|ZenFone 2|ZenFone 5|ZenFone 8|ZenFone 9|ZenFone 10|ROG Phone|ROG Phone 2|ROG Phone 5|ROG Phone 8'),
  BlackBerry: S('Priv|DTEK50|DTEK60|KEYone|Key2'),
  Essential: S('PH-1'),
}

// Surcouche logicielle de chaque marque (suggestions)
export const ANDROID_SKINS = {
  Samsung: ['TouchWiz', 'Samsung Experience', 'One UI'],
  Google: ['Android stock', 'Pixel UI'],
  OnePlus: ['OxygenOS', 'HydrogenOS', 'Cyanogen OS'],
  Xiaomi: ['MIUI', 'HyperOS'],
  HTC: ['HTC Sense'],
  Motorola: ['MotoBlur', 'My UX', 'Android stock'],
  Sony: ['Timescape', 'Xperia UI'],
  LG: ['Optimus UI', 'LG UX'],
  Huawei: ['EMUI', 'HarmonyOS'],
  Nokia: ['Android One'],
  Nothing: ['Nothing OS'],
  Oppo: ['ColorOS'],
  Asus: ['ZenUI', 'ROG UI'],
}

export const ANDROID_VERSIONS = [
  '1.0', '1.1', '1.5 Cupcake', '1.6 Donut', '2.0 Eclair', '2.1 Eclair', '2.2 Froyo', '2.3 Gingerbread',
  '3.x Honeycomb', '4.0 Ice Cream Sandwich', '4.1 Jelly Bean', '4.2 Jelly Bean', '4.3 Jelly Bean', '4.4 KitKat',
  '5.0 Lollipop', '5.1 Lollipop', '6.0 Marshmallow', '7.0 Nougat', '7.1 Nougat', '8.0 Oreo', '8.1 Oreo', '9 Pie',
  '10', '11', '12', '12L', '13', '14', '15', '16',
]

// ---------- Consoles ----------
export const CONSOLE_BRANDS = {
  Nintendo: S('NES|Super Nintendo (SNES)|Nintendo 64|GameCube|Wii|Wii mini|Wii U|Switch|Switch OLED|Switch Lite|Switch 2|Virtual Boy|Game Boy|Game Boy Pocket|Game Boy Light|Game Boy Color|Game Boy Advance|Game Boy Advance SP|Game Boy Micro|DS|DS Lite|DSi|DSi XL|3DS|3DS XL|2DS|New 3DS|New 3DS XL|New 2DS XL|NES Classic Mini|SNES Classic Mini|Game & Watch'),
  Sony: S('PlayStation|PSone|PlayStation 2|PlayStation 2 Slim|PlayStation 3|PlayStation 3 Slim|PlayStation 3 Super Slim|PlayStation 4|PlayStation 4 Slim|PlayStation 4 Pro|PlayStation 5|PlayStation 5 Digital|PlayStation 5 Slim|PlayStation 5 Pro|PSP-1000|PSP-2000|PSP-3000|PSP Go|PSP Street (E1000)|PS Vita (1000)|PS Vita (2000)|PlayStation Portal|PlayStation Classic'),
  Microsoft: S('Xbox|Xbox 360|Xbox 360 S|Xbox 360 E|Xbox One|Xbox One S|Xbox One S All-Digital|Xbox One X|Xbox Series S|Xbox Series X'),
  Sega: S('SG-1000|Master System|Mega Drive|Mega Drive II|Mega-CD|32X|Saturn|Dreamcast|Game Gear|Nomad|Mega Drive Mini'),
  Atari: S('2600|5200|7800|Lynx|Jaguar|Jaguar CD'),
  NEC: S('PC Engine|PC Engine CoreGrafx|PC Engine Duo|PC Engine GT|SuperGrafx'),
  SNK: S('Neo Geo AES|Neo Geo CD|Neo Geo Pocket|Neo Geo Pocket Color'),
  Valve: S('Steam Deck LCD|Steam Deck OLED'),
  Autre: S('Panasonic 3DO|Philips CD-i|Bandai WonderSwan|Nokia N-Gage|Ouya|Analogue Pocket|Ayaneo|ROG Ally|Legion Go'),
}
export const CONSOLE_REGIONS = ['PAL (Europe)', 'NTSC-U (Amérique)', 'NTSC-J (Japon)', 'NTSC-C (Chine)', 'Dézonée / région libre']
export const CONSOLE_MODS = ['D\'origine', 'Puce de modification', 'Firmware custom (CFW)', 'Hack logiciel', 'Modifiée matériel (écran, coque…)']

// ---------- Baladeurs MP3 (autres marques) ----------
export const MP3_BRANDS = ['Sony (Walkman)', 'Microsoft (Zune)', 'Creative (Zen, Nomad)', 'iRiver', 'SanDisk (Sansa, Clip)', 'Archos', 'Cowon', 'Samsung (YP)', 'Philips (GoGear)', 'Rio', 'Toshiba (Gigabeat)', 'FiiO', 'Astell&Kern', 'Hiby', 'Shanling']

// ---------- Ordinateurs ----------
export const COMPUTER_BRANDS = ['Apple', 'Dell', 'HP', 'Lenovo', 'IBM', 'Compaq', 'Asus', 'Acer', 'MSI', 'Toshiba', 'Sony (VAIO)', 'Samsung', 'Microsoft (Surface)', 'Razer', 'Alienware', 'Framework', 'Packard Bell', 'Gateway', 'Commodore', 'Atari', 'Amstrad', 'Thomson']
export const COMPUTER_OS = ['Windows', 'macOS / Mac OS X', 'Mac OS classique', 'Linux', 'ChromeOS', 'MS-DOS', 'FreeBSD', 'Autre']
export const RAM_TYPES = ['DDR', 'DDR2', 'DDR3', 'DDR4', 'DDR5', 'LPDDR', 'SDRAM', 'Mémoire unifiée (Apple)']
export const STORAGE_TYPES = ['SSD NVMe', 'SSD SATA', 'Disque dur (HDD)', 'eMMC', 'Fusion Drive']

// ---------- Visibilité d'un appareil ----------
export const VISIBILITY = {
  grenier:  { icon: '📦', label: 'Au grenier', hint: 'Personne ne le voit' },
  garage:   { icon: '🏠', label: 'Au garage', hint: 'Tes amis seulement' },
  brocante: { icon: '🛍️', label: 'En brocante', hint: 'Toute la communauté' },
}
