// ---------- iPhone ----------
// iosMin / iosMax : versions majeures compatibles (null = jusqu'à la dernière)
export const IPHONES = [
  ['iPhone (2G)', 2007, 1, 3], ['iPhone 3G', 2008, 2, 4], ['iPhone 3GS', 2009, 3, 6],
  ['iPhone 4', 2010, 4, 7], ['iPhone 4S', 2011, 5, 9], ['iPhone 5', 2012, 6, 10],
  ['iPhone 5c', 2013, 7, 10], ['iPhone 5s', 2013, 7, 12], ['iPhone 6', 2014, 8, 12],
  ['iPhone 6 Plus', 2014, 8, 12], ['iPhone 6s', 2015, 9, 15], ['iPhone 6s Plus', 2015, 9, 15],
  ['iPhone SE (1re gén.)', 2016, 9, 15], ['iPhone 7', 2016, 10, 15], ['iPhone 7 Plus', 2016, 10, 15],
  ['iPhone 8', 2017, 11, 16], ['iPhone 8 Plus', 2017, 11, 16], ['iPhone X', 2017, 11, 16],
  ['iPhone XR', 2018, 12, 18], ['iPhone XS', 2018, 12, 18], ['iPhone XS Max', 2018, 12, 18],
  ['iPhone 11', 2019, 13, null], ['iPhone 11 Pro', 2019, 13, null], ['iPhone 11 Pro Max', 2019, 13, null],
  ['iPhone SE (2e gén.)', 2020, 13, null], ['iPhone 12 mini', 2020, 14, null], ['iPhone 12', 2020, 14, null],
  ['iPhone 12 Pro', 2020, 14, null], ['iPhone 12 Pro Max', 2020, 14, null],
  ['iPhone 13 mini', 2021, 15, null], ['iPhone 13', 2021, 15, null], ['iPhone 13 Pro', 2021, 15, null],
  ['iPhone 13 Pro Max', 2021, 15, null], ['iPhone SE (3e gén.)', 2022, 15, null],
  ['iPhone 14', 2022, 16, null], ['iPhone 14 Plus', 2022, 16, null], ['iPhone 14 Pro', 2022, 16, null],
  ['iPhone 14 Pro Max', 2022, 16, null], ['iPhone 15', 2023, 17, null], ['iPhone 15 Plus', 2023, 17, null],
  ['iPhone 15 Pro', 2023, 17, null], ['iPhone 15 Pro Max', 2023, 17, null],
  ['iPhone 16', 2024, 18, null], ['iPhone 16 Plus', 2024, 18, null], ['iPhone 16 Pro', 2024, 18, null],
  ['iPhone 16 Pro Max', 2024, 18, null], ['iPhone 16e', 2025, 18, null],
  ['iPhone 17', 2025, 26, null], ['iPhone Air', 2025, 26, null], ['iPhone 17 Pro', 2025, 26, null],
  ['iPhone 17 Pro Max', 2025, 26, null], ['iPhone 17e', 2026, 26, null],
  ['iPhone 18 Pro', 2026, 27, null], ['iPhone 18 Pro Max', 2026, 27, null],
].map(([name, year, iosMin, iosMax]) => ({ name, year, iosMin, iosMax }))

export const IPHONE_STORAGE = ['4 Go', '8 Go', '16 Go', '32 Go', '64 Go', '128 Go', '256 Go', '512 Go', '1 To', '2 To']

// ---------- iOS : versions majeures et versions exactes suggérées ----------
// La liste sert de suggestions : on peut taper toute version exacte qui commence par la majeure.
export const IOS_MAJORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 26, 27]

export const iosLabel = (major) => (major <= 3 ? `iPhone OS ${major}` : `iOS ${major}`)

const range = (prefix, from, to) => Array.from({ length: to - from + 1 }, (_, i) => `${prefix}.${from + i}`)

export const IOS_VERSIONS = {
  1: ['1.0', '1.0.1', '1.0.2', '1.1', '1.1.1', '1.1.2', '1.1.3', '1.1.4', '1.1.5'],
  2: ['2.0', '2.0.1', '2.0.2', '2.1', '2.1.1', '2.2', '2.2.1'],
  3: ['3.0', '3.0.1', '3.1', '3.1.2', '3.1.3'],
  4: ['4.0', '4.0.1', '4.0.2', '4.1', '4.2.1', '4.3', ...range('4.3', 1, 5)],
  5: ['5.0', '5.0.1', '5.1', '5.1.1'],
  6: ['6.0', '6.0.1', '6.0.2', '6.1', ...range('6.1', 1, 6)],
  7: ['7.0', ...range('7.0', 1, 6), '7.1', '7.1.1', '7.1.2'],
  8: ['8.0', '8.0.1', '8.0.2', '8.1', '8.1.1', '8.1.2', '8.1.3', '8.2', '8.3', '8.4', '8.4.1'],
  9: ['9.0', '9.0.1', '9.0.2', '9.1', '9.2', '9.2.1', '9.3', ...range('9.3', 1, 6)],
  10: ['10.0.1', '10.0.2', '10.0.3', '10.1', '10.1.1', '10.2', '10.2.1', '10.3', ...range('10.3', 1, 4)],
  11: ['11.0', '11.0.1', '11.0.2', '11.0.3', '11.1', '11.1.1', '11.1.2', '11.2', '11.2.1', '11.2.2', '11.2.5', '11.2.6', '11.3', '11.3.1', '11.4', '11.4.1'],
  12: ['12.0', '12.0.1', '12.1', ...range('12.1', 1, 4), '12.2', '12.3', '12.3.1', '12.3.2', '12.4', ...range('12.4', 1, 9), '12.5', ...range('12.5', 1, 7)],
  13: ['13.0', '13.1', '13.1.1', '13.1.2', '13.1.3', '13.2', '13.2.2', '13.2.3', '13.3', '13.3.1', '13.4', '13.4.1', '13.5', '13.5.1', '13.6', '13.6.1', '13.7'],
  14: ['14.0', '14.0.1', '14.1', '14.2', '14.2.1', '14.3', '14.4', '14.4.1', '14.4.2', '14.5', '14.5.1', '14.6', '14.7', '14.7.1', '14.8', '14.8.1'],
  15: ['15.0', '15.0.1', '15.0.2', '15.1', '15.1.1', '15.2', '15.2.1', '15.3', '15.3.1', '15.4', '15.4.1', '15.5', '15.6', '15.6.1', '15.7', ...range('15.7', 1, 9), '15.8', ...range('15.8', 1, 4)],
  16: ['16.0', '16.0.2', '16.0.3', '16.1', '16.1.1', '16.1.2', '16.2', '16.3', '16.3.1', '16.4', '16.4.1', '16.5', '16.5.1', '16.6', '16.6.1', '16.7', ...range('16.7', 1, 12)],
  17: ['17.0', ...range('17.0', 1, 3), '17.1', '17.1.1', '17.1.2', '17.2', '17.2.1', '17.3', '17.3.1', '17.4', '17.4.1', '17.5', '17.5.1', '17.6', '17.6.1', '17.7', ...range('17.7', 1, 2)],
  18: ['18.0', '18.0.1', '18.1', '18.1.1', '18.2', '18.2.1', '18.3', '18.3.1', '18.3.2', '18.4', '18.4.1', '18.5', '18.6', '18.6.1', '18.6.2', '18.7'],
  26: ['26.0', '26.0.1', '26.1', '26.2', '26.3', '26.4', '26.5'],
  27: ['27.0', '27.1'],
}

// ---------- iPod ----------
export const IPODS = [
  ['iPod (1re gén.)', 2001, ['5 Go', '10 Go'], 'Classique'],
  ['iPod (2e gén.)', 2002, ['10 Go', '20 Go'], 'Classique'],
  ['iPod (3e gén.)', 2003, ['10 Go', '15 Go', '20 Go', '30 Go', '40 Go'], 'Classique'],
  ['iPod (4e gén.)', 2004, ['20 Go', '40 Go'], 'Classique'],
  ['iPod photo', 2004, ['20 Go', '30 Go', '40 Go', '60 Go'], 'Classique'],
  ['iPod U2 Special Edition', 2004, ['20 Go', '30 Go'], 'Classique'],
  ['iPod video (5e gén.)', 2005, ['30 Go', '60 Go', '80 Go'], 'Classique'],
  ['iPod classic (6e gén.)', 2007, ['80 Go', '160 Go'], 'Classique'],
  ['iPod classic (6.5e gén.)', 2008, ['120 Go'], 'Classique'],
  ['iPod classic (7e gén.)', 2009, ['160 Go'], 'Classique'],
  ['iPod mini (1re gén.)', 2004, ['4 Go'], 'mini'],
  ['iPod mini (2e gén.)', 2005, ['4 Go', '6 Go'], 'mini'],
  ['iPod nano (1re gén.)', 2005, ['1 Go', '2 Go', '4 Go'], 'nano'],
  ['iPod nano (2e gén.)', 2006, ['2 Go', '4 Go', '8 Go'], 'nano'],
  ['iPod nano (3e gén.)', 2007, ['4 Go', '8 Go'], 'nano'],
  ['iPod nano (4e gén.)', 2008, ['4 Go', '8 Go', '16 Go'], 'nano'],
  ['iPod nano (5e gén.)', 2009, ['8 Go', '16 Go'], 'nano'],
  ['iPod nano (6e gén.)', 2010, ['8 Go', '16 Go'], 'nano'],
  ['iPod nano (7e gén.)', 2012, ['16 Go'], 'nano'],
  ['iPod shuffle (1re gén.)', 2005, ['512 Mo', '1 Go'], 'shuffle'],
  ['iPod shuffle (2e gén.)', 2006, ['1 Go', '2 Go'], 'shuffle'],
  ['iPod shuffle (3e gén.)', 2009, ['2 Go', '4 Go'], 'shuffle'],
  ['iPod shuffle (4e gén.)', 2010, ['2 Go'], 'shuffle'],
  ['iPod touch (1re gén.)', 2007, ['8 Go', '16 Go', '32 Go'], 'touch'],
  ['iPod touch (2e gén.)', 2008, ['8 Go', '16 Go', '32 Go'], 'touch'],
  ['iPod touch (3e gén.)', 2009, ['32 Go', '64 Go'], 'touch'],
  ['iPod touch (4e gén.)', 2010, ['8 Go', '16 Go', '32 Go', '64 Go'], 'touch'],
  ['iPod touch (5e gén.)', 2012, ['16 Go', '32 Go', '64 Go'], 'touch'],
  ['iPod touch (6e gén.)', 2015, ['16 Go', '32 Go', '64 Go', '128 Go'], 'touch'],
  ['iPod touch (7e gén.)', 2019, ['32 Go', '128 Go', '256 Go'], 'touch'],
].map(([name, year, storage, family]) => ({ name, year, storage, family }))
