// =========================================================
// Barème de référence : [prix d'occasion en bon état (€), rareté de base /100]
// Ordres de grandeur du marché de l'occasion français, à ajuster avec le temps.
// =========================================================

export const IPHONE_VALUES = {
  'iPhone (2G)': [250, 80], 'iPhone 3G': [40, 45], 'iPhone 3GS': [45, 45], 'iPhone 4': [35, 35],
  'iPhone 4S': [30, 30], 'iPhone 5': [30, 25], 'iPhone 5c': [35, 30], 'iPhone 5s': [35, 25],
  'iPhone 6': [40, 15], 'iPhone 6 Plus': [55, 18], 'iPhone 6s': [50, 12], 'iPhone 6s Plus': [65, 15],
  'iPhone SE (1re gén.)': [60, 25], 'iPhone 7': [60, 10], 'iPhone 7 Plus': [90, 12], 'iPhone 8': [80, 10],
  'iPhone 8 Plus': [110, 12], 'iPhone X': [130, 12], 'iPhone XR': [120, 8], 'iPhone XS': [150, 10],
  'iPhone XS Max': [180, 12], 'iPhone 11': [200, 6], 'iPhone 11 Pro': [240, 8], 'iPhone 11 Pro Max': [280, 9],
  'iPhone SE (2e gén.)': [110, 6], 'iPhone 12 mini': [200, 10], 'iPhone 12': [260, 6], 'iPhone 12 Pro': [320, 7],
  'iPhone 12 Pro Max': [380, 8], 'iPhone 13 mini': [300, 10], 'iPhone 13': [350, 5], 'iPhone 13 Pro': [450, 6],
  'iPhone 13 Pro Max': [520, 7], 'iPhone SE (3e gén.)': [180, 8], 'iPhone 14': [420, 5], 'iPhone 14 Plus': [450, 7],
  'iPhone 14 Pro': [550, 6], 'iPhone 14 Pro Max': [620, 6], 'iPhone 15': [520, 4], 'iPhone 15 Plus': [560, 6],
  'iPhone 15 Pro': [680, 5], 'iPhone 15 Pro Max': [780, 5], 'iPhone 16': [650, 4], 'iPhone 16 Plus': [700, 5],
  'iPhone 16 Pro': [850, 4], 'iPhone 16 Pro Max': [950, 4], 'iPhone 16e': [450, 6], 'iPhone 17': [800, 3],
  'iPhone Air': [850, 6], 'iPhone 17 Pro': [1050, 3], 'iPhone 17 Pro Max': [1200, 3], 'iPhone 17e': [550, 4],
  'iPhone 18 Pro': [1250, 2], 'iPhone 18 Pro Max': [1400, 2],
}

export const IPOD_VALUES = {
  'iPod (1re gén.)': [300, 75], 'iPod (2e gén.)': [200, 65], 'iPod (3e gén.)': [120, 55], 'iPod (4e gén.)': [90, 45],
  'iPod photo': [100, 50], 'iPod U2 Special Edition': [250, 80], 'iPod video (5e gén.)': [110, 40],
  'iPod classic (6e gén.)': [120, 30], 'iPod classic (6.5e gén.)': [130, 35], 'iPod classic (7e gén.)': [180, 40],
  'iPod mini (1re gén.)': [60, 40], 'iPod mini (2e gén.)': [60, 40],
  'iPod nano (1re gén.)': [30, 25], 'iPod nano (2e gén.)': [35, 30], 'iPod nano (3e gén.)': [40, 30],
  'iPod nano (4e gén.)': [40, 25], 'iPod nano (5e gén.)': [40, 30], 'iPod nano (6e gén.)': [50, 30], 'iPod nano (7e gén.)': [70, 30],
  'iPod shuffle (1re gén.)': [30, 30], 'iPod shuffle (2e gén.)': [25, 20], 'iPod shuffle (3e gén.)': [30, 35], 'iPod shuffle (4e gén.)': [30, 20],
  'iPod touch (1re gén.)': [70, 45], 'iPod touch (2e gén.)': [50, 35], 'iPod touch (3e gén.)': [50, 40], 'iPod touch (4e gén.)': [45, 25],
  'iPod touch (5e gén.)': [60, 20], 'iPod touch (6e gén.)': [80, 20], 'iPod touch (7e gén.)': [140, 25],
}

// [prix, rareté, année]
export const CONSOLE_VALUES = {
  'NES': [80, 30, 1986], 'Super Nintendo (SNES)': [110, 30, 1992], 'Nintendo 64': [100, 30, 1997],
  'GameCube': [120, 35, 2002], 'Wii': [40, 8, 2006], 'Wii mini': [70, 45, 2013], 'Wii U': [120, 25, 2012],
  'Switch': [170, 5, 2017], 'Switch OLED': [230, 6, 2021], 'Switch Lite': [120, 6, 2019], 'Switch 2': [380, 4, 2025],
  'Virtual Boy': [250, 75, 1995], 'Game Boy': [70, 25, 1990], 'Game Boy Pocket': [60, 30, 1996],
  'Game Boy Light': [200, 80, 1998], 'Game Boy Color': [70, 20, 1998], 'Game Boy Advance': [70, 20, 2001],
  'Game Boy Advance SP': [90, 20, 2003], 'Game Boy Micro': [150, 60, 2005], 'DS': [50, 20, 2005],
  'DS Lite': [50, 10, 2006], 'DSi': [55, 15, 2009], 'DSi XL': [70, 25, 2010], '3DS': [110, 15, 2011],
  '3DS XL': [140, 15, 2012], '2DS': [80, 15, 2013], 'New 3DS': [180, 40, 2015], 'New 3DS XL': [190, 25, 2015],
  'New 2DS XL': [140, 20, 2017], 'NES Classic Mini': [60, 15, 2016], 'SNES Classic Mini': [70, 15, 2017], 'Game & Watch': [80, 45, 1985],
  'PlayStation': [50, 15, 1995], 'PSone': [50, 20, 2000], 'PlayStation 2': [70, 8, 2000], 'PlayStation 2 Slim': [70, 8, 2004],
  'PlayStation 3': [100, 20, 2007], 'PlayStation 3 Slim': [80, 8, 2009], 'PlayStation 3 Super Slim': [80, 10, 2012],
  'PlayStation 4': [120, 5, 2013], 'PlayStation 4 Slim': [140, 5, 2016], 'PlayStation 4 Pro': [180, 8, 2016],
  'PlayStation 5': [350, 4, 2020], 'PlayStation 5 Digital': [300, 5, 2020], 'PlayStation 5 Slim': [380, 4, 2023],
  'PlayStation 5 Pro': [600, 6, 2024], 'PSP-1000': [70, 20, 2005], 'PSP-2000': [70, 15, 2007], 'PSP-3000': [80, 15, 2008],
  'PSP Go': [120, 45, 2009], 'PSP Street (E1000)': [60, 30, 2011], 'PS Vita (1000)': [160, 30, 2012],
  'PS Vita (2000)': [180, 35, 2014], 'PlayStation Portal': [170, 10, 2023], 'PlayStation Classic': [50, 15, 2018],
  'Xbox': [80, 25, 2002], 'Xbox 360': [60, 8, 2005], 'Xbox 360 S': [70, 8, 2010], 'Xbox 360 E': [70, 10, 2013],
  'Xbox One': [90, 5, 2013], 'Xbox One S': [110, 5, 2016], 'Xbox One S All-Digital': [100, 15, 2019], 'Xbox One X': [170, 10, 2017],
  'Xbox Series S': [200, 4, 2020], 'Xbox Series X': [330, 4, 2020],
  'SG-1000': [150, 75, 1983], 'Master System': [60, 25, 1987], 'Mega Drive': [70, 20, 1990], 'Mega Drive II': [60, 20, 1993],
  'Mega-CD': [150, 50, 1993], '32X': [120, 55, 1994], 'Saturn': [130, 40, 1995], 'Dreamcast': [140, 35, 1999],
  'Game Gear': [80, 35, 1991], 'Nomad': [250, 75, 1995], 'Mega Drive Mini': [60, 15, 2019],
  '2600': [80, 35, 1980], '5200': [120, 65, 1982], '7800': [100, 55, 1987], 'Lynx': [100, 55, 1990],
  'Jaguar': [200, 65, 1994], 'Jaguar CD': [400, 85, 1995],
  'PC Engine': [150, 55, 1987], 'PC Engine CoreGrafx': [150, 60, 1989], 'PC Engine Duo': [350, 70, 1991],
  'PC Engine GT': [400, 80, 1990], 'SuperGrafx': [450, 85, 1989],
  'Neo Geo AES': [450, 75, 1990], 'Neo Geo CD': [300, 70, 1994], 'Neo Geo Pocket': [120, 70, 1998], 'Neo Geo Pocket Color': [150, 60, 1999],
  'Steam Deck LCD': [300, 6, 2022], 'Steam Deck OLED': [450, 6, 2023],
  'Panasonic 3DO': [250, 70, 1994], 'Philips CD-i': [150, 60, 1991], 'Bandai WonderSwan': [80, 65, 1999],
  'Nokia N-Gage': [70, 50, 2003], 'Ouya': [50, 50, 2013], 'Analogue Pocket': [250, 30, 2021],
  'Ayaneo': [400, 40, 2021], 'ROG Ally': [400, 8, 2023], 'Legion Go': [450, 10, 2023],
}

// Android : modèles devenus des pièces de collection
export const ANDROID_ICONS = {
  'Dream (T-Mobile G1)': [150, 80], 'Nexus One': [90, 65], 'Galaxy (i7500)': [90, 70], 'Hero': [50, 55],
  'Galaxy S': [40, 40], 'Galaxy S II': [40, 35], 'Galaxy Note': [45, 45], 'Galaxy Note 7': [250, 90],
  'Galaxy Fold': [400, 55], 'Xperia Play': [90, 60], 'One (M7)': [50, 40], 'Galaxy Nexus': [50, 45],
  'Nexus S': [50, 50], 'Milestone': [50, 50], 'Droid': [50, 50], 'Mi Mix': [120, 55], 'PH-1': [120, 60],
  'Priv': [80, 50], 'Wing': [150, 55], 'Mate X': [400, 60], 'Phone (1)': [180, 25],
}
