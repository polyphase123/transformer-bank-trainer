// Content. Wiring itself lives in wiring.js. "service" says where the service voltage comes from.

// Winding prefix = first letter of the MERALCO company number (deck pages 12 and 13).
export const PRIMARIES = [
  { id: '34.5', kind: 'wye', ll: 34500, ln: 19920, label: '34.5 kV', prefix: 'W' },
  { id: '13.2', kind: 'wye', ll: 13200, ln: 7620, label: '13.2 kV', prefix: 'Z' },
  { id: '13.8', kind: 'delta', ll: 13800, ln: null, label: '13.8 kV delta', prefix: 'T' },
  { id: '8.3', kind: 'wye', ll: 8300, ln: 4800, label: '8.3 kV', prefix: 'Y' },
  { id: '6.24', kind: 'wye', ll: 6240, ln: 3600, label: '6.24 kV', prefix: 'X' },
  { id: '4.16', kind: 'wye', ll: 4160, ln: 2400, label: '4.16 kV', prefix: 'M' },
  { id: '4.8', kind: 'delta', ll: 4800, ln: null, label: '4.8 kV delta', prefix: 'Y' },
];

export const POLE_KVA = [15, 25, 37.5, 50, 75, 100, 167];

const ANNEX = 'Service voltage: Service Application Process deck, Annex 1.', LNOTE = ' The deck letters the two service wires a and b. This app calls them L1 and L2.';
// type: single | wye | odelta | cdelta.  wires = what goes to the customer.  ground = the leg that is grounded, if any
// link: par = halves in parallel, ser = halves in series.  ll / ln = service voltage, rll / rln = nameplate voltage
export const CONFIGS = [
  {
    id: '1p2w', chip: '230 V 1Ø 2W', type: 'single', wires: ['L1', 'L2'], ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'house',
    title: '230 V, single phase, 2-wire',
    what: 'One pot, two hot wires. It suits houses and small loads. Appliances run straight across the two wires at 230 V. No neutral goes to the customer.',
    watch: 'Neither wire is a neutral, so both must be switched and protected. The winding mid-point is grounded at the pole, which puts each wire about 115 V from ground.',
    winding: '240/120 V', service: ANNEX + LNOTE,
  },
  {
    id: '1p2g', chip: '230 V 1Ø, one leg grounded', type: 'single', wires: ['L1', 'L2'], ground: 'L1', ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'house',
    title: '230 V, single phase, one leg grounded',
    what: 'One end of the winding is grounded instead of the middle. One service wire is insulated and the other is a bare, grounded phase conductor.',
    watch: 'The full 230 V stands between the insulated wire and ground, twice the usual 115 V. X2 is not used. Any strap from X2 to the tank must come off, or it shorts half the winding.',
    winding: '240/120 V, mid-point not used', service: 'Deck section "Connection for L-G Secondary System". It does not say where this system is used.' + LNOTE,
  },
  {
    id: '1p3w', chip: '230 V 1Ø 3W', type: 'single', wires: ['L1', 'L2', 'N'], ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'house',
    title: '230 V, single phase, 3-wire',
    what: 'One pot with the mid-point of the winding brought out as a neutral. Two voltages come from one can: 230 V across the hot wires and 115 V from either hot wire to neutral.',
    watch: 'If the neutral opens, the two 115 V halves are no longer held equal. The lightly loaded side can rise well above 115 V.',
    winding: '240/120 V', service: ANNEX + LNOTE,
  },
  {
    id: '230y', chip: '230 V wye', type: 'wye', link: 'par', wires: ['a', 'b', 'c', 'N'], ll: 230, ln: 133, rll: 240, rln: 139, suffix: 'B', building: 'shop',
    padKva: [75, 112.5, 150, 225, 300, 500, 750, 1000], maxKva: 1000,
    title: '230 V, three phase, 4-wire (wye)',
    what: 'Three pots in grounded wye, each with its two 139 V halves in parallel. Any two hot wires read 230 V, so ordinary 230 V loads connect line to line and share the three phases.',
    watch: 'Hot to neutral is only about 133 V. A 230 V appliance connected line to neutral here will be badly under-voltaged.',
    winding: '139/277 V, halves in parallel', service: 'Service and 1,000 kVA limit: Service Application Process deck, Annex 1. 240Y/139 V padmounts, 75 to 1,000 kVA: Electrical Design Standards.',
  },
  {
    id: '400y', chip: '400Y/230 V', type: 'wye', link: 'ser', wires: ['a', 'b', 'c', 'N'], ll: 400, ln: 230, rll: 416, rln: 240, suffix: 'A', building: 'midrise',
    padKva: [500, 750, 1000], maxKva: 1000,
    title: '400/230 V, three phase, 4-wire (grounded wye)',
    what: 'Three pots in grounded wye, each with its two 120 V halves in series. Motors, lifts and chillers use 400 V line to line, while 230 V loads connect from any hot wire to neutral.',
    watch: '230 V loads now use the neutral. Keep the three phases balanced, because the neutral carries the difference plus harmonics from electronics.',
    winding: '120/240 V, halves in series', service: 'Service and 1,000 kVA limit: Service Application Process deck, Annex 1. 416Y/240 V padmounts, 500 to 1,000 kVA: Electrical Design Standards.',
    gap: 'No MERALCO file shows a pole bank at this voltage. The wiring is inferred from the 460 V bank, using 120/240 V windings.',
  },
  {
    id: '460y', chip: '460Y/265 V', type: 'wye', link: 'ser', wires: ['a', 'b', 'c', 'N'], ll: 460, ln: 265, rll: 480, rln: 277, suffix: 'B', building: 'plant',
    padKva: [500, 750, 1000, 1500, 2000], maxKva: 2000,
    title: '460/265 V, three phase, 4-wire (grounded wye)',
    what: 'Three pots in grounded wye, each with its two 139 V halves in series. The higher voltage means less current and smaller cables for the same power.',
    watch: 'There is no 230 V here. 230 V loads need their own step-down transformer inside the building.',
    winding: '139/277 V, halves in series', service: 'Service and 2,000 kVA limit: Service Application Process deck, Annex 1. 480Y/277 V padmounts, 500 to 2,000 kVA: Electrical Design Standards.',
  },
  {
    id: '230v', chip: '230 V open delta', type: 'odelta', wires: ['a', 'b', 'c', 'N'], ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'shop',
    title: '230 V open delta, 4-wire',
    what: 'Two pots give full three-phase 230 V, because the open side is the sum of the other two. The main pot has its mid-point grounded, so the bank also gives 115 V.',
    watch: 'Two pots carry only 57.7% of what three would, not 66.7%. Leg c is the high leg: about 199 V to neutral. Never connect a 115 V load to it.',
    wyeNote: 'The primary neutral must be connected here, because it carries as much current as the two phase wires.',
    winding: '240/120 V, main pot mid-point grounded', service: 'Annex 1 lists "230 V, three phase, 4-wire" without naming wye or delta.',
  },
  {
    id: '230d', chip: '230 V closed delta', type: 'cdelta', wires: ['a', 'b', 'c', 'N'], ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'shop',
    title: '230 V closed delta, 4-wire',
    what: 'Three pots connected end to end in a triangle. The main pot has its mid-point grounded, so the bank also gives 115 V.',
    watch: 'Leg c is the high leg: about 199 V to neutral. Never connect a 115 V load to it.',
    wyeNote: 'The primary star point is left floating, so each pot needs two high-voltage bushings. With one line phase open, the bank can push a dangerous voltage back onto that wire.',
    winding: '240/120 V, main pot mid-point grounded', service: 'Annex 1 lists "230 V, three phase, 4-wire" without naming wye or delta.',
  },
  {
    id: '230vg', chip: '230 V open delta, corner grounded', type: 'odelta', wires: ['a', 'b', 'c'], ground: 'a', ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'shop',
    title: '230 V open delta, 3-wire, corner grounded',
    what: 'Two pots, with leg a grounded instead of a winding mid-point. The service is two insulated wires and one bare, grounded phase conductor.',
    watch: 'Legs b and c each stand 230 V above ground. No 115 V is available and no X2 is used. Any X2 to tank strap must come off.',
    winding: '240/120 V, mid-points not used', service: 'Deck section "Connection for L-G Secondary System". It does not say where this system is used.',
  },
  {
    id: '230dg', chip: '230 V closed delta, corner grounded', type: 'cdelta', wires: ['a', 'b', 'c'], ground: 'a', ll: 230, ln: 115, rll: 240, rln: 120, suffix: 'A', building: 'shop',
    title: '230 V closed delta, 3-wire, corner grounded',
    what: 'Three pots in a triangle, with leg a grounded instead of a winding mid-point. The service is two insulated wires and one bare, grounded phase conductor.',
    watch: 'Legs b and c each stand 230 V above ground. No 115 V is available and no X2 is used. Any X2 to tank strap must come off.',
    wyeNote: 'The primary star point is left floating. With one line phase open, the bank can push a dangerous voltage back onto that wire.',
    winding: '240/120 V, mid-points not used', service: 'Deck section "Connection for L-G Secondary System". It does not say where this system is used.',
  },
];

export const GLOSSARY = [
  ['Pot, can', 'Field names for a single-phase pole-mounted transformer.'],
  ['Bank', 'Two or three single-phase pots wired together to supply three-phase power.'],
  ['kVA', 'How much load a transformer can carry. Volts times amperes, divided by 1,000.'],
  ['Primary, high side', 'The distribution line side. MERALCO uses 34.5 kV, with 13.8 kV in portions of Cavite and Bulacan. Its training deck also covers 13.2, 8.3, 6.24, 4.8 and 4.16 kV lines.'],
  ['Secondary, low side', 'The customer side: 230, 400 or 460 V.'],
  ['Wye (Y)', 'Each winding runs from a hot wire to a shared neutral. Line voltage is 1.73 times the voltage to neutral.'],
  ['Delta (Δ)', 'Windings run from hot wire to hot wire in a triangle. Winding voltage equals line voltage.'],
  ['Open delta', 'A delta with one winding left out. Still three phase, but only 57.7% of the three-pot capacity.'],
  ['High leg, bastard voltage', 'In a 4-wire delta, the hot wire opposite the grounded mid-point. It reads 1.73 times the other two to neutral. MERALCO’s deck draws it on leg c. US practice puts it on b. Always confirm with a meter.'],
  ['H1, H2', 'The high-side terminals. Facing the low side, H1 is on the left.'],
  ['X1, X2, X3, X4', 'The low-side terminals. With three bushings, X2 is the mid-point. With four, the halves are X1 to X2 and X3 to X4.'],
  ['Subtractive, additive', 'Which side X1 sits on. Subtractive: same side as H1. Additive: diagonally across. The usual rule is additive only for pots of 200 kVA or less with a winding of 8.66 kV or less. The deck also shows a small 7.62 kV pot that is subtractive, so always read the nameplate.'],
  ['Polarity test', 'Join H1 to the low-side bushing next to it. Put 120 or 240 V AC on the HIGH side only, then measure between the other high and low bushings. More than the applied voltage is additive. Less is subtractive.'],
  ['Main and wing pots', 'The main pot has its mid-point grounded and feeds 115 V loads. The others are wings.'],
  ['120/240 and 240/120', '120/240 V has two separate halves that can go in series or parallel. 240/120 V is one winding with a mid-point tap, so it cannot be put in parallel.'],
  ['Dual voltage pot', 'A pot marked 120/240 x 139/277 can be set to either rating by a link inside the tank. Check the setting before hanging it.'],
  ['Company number', 'The first letter gives the high side: W 20 kV, T 13.2 or 13.8 kV, Z 7.62 kV, Y 4.8 kV, X 3.6 kV, M 2.4 kV. The last letter gives the low side: A 120/240 or 240/120 V, B 139/277 V, C 240/480 V, D dual voltage.'],
  ['Tap changer', 'Trims the voltage ratio by a few percent. De-energize the pot before turning it.'],
  ['X2 strap', 'A strap that ties the X2 bushing to the tank. It must come off wherever X2 is not the grounded point.'],
  ['Corner grounded', 'A delta with one leg tied to ground instead of a winding mid-point.'],
  ['Backfeed', 'Voltage pushed back through a transformer onto a line that is switched open. An open cutout does not mean a dead wire. Test and ground first.'],
  ['Neutral (N)', 'The return wire, tied to ground at the transformer.'],
  ['Ground (G)', 'The wire down the pole to a ground rod. It holds metal parts near earth voltage.'],
  ['Fuse cutout', 'The hinged fuse above each pot. It drops open when the fuse blows, so crews can see it from the street.'],
  ['Fuse link', 'The thin replaceable element inside the fuse tube. It melts on overload or short circuit and lets the tube drop.'],
  ['Stirrup', 'A loop fixed to the line. Clamps go on the loop so arcing and wear never damage the conductor.'],
  ['Hot-line clamp', 'A screw clamp put on or taken off a live line with a hot stick.'],
  ['Hot stick', 'An insulated pole used to work on live parts from a distance.'],
  ['Hanger bracket', 'The steel that carries the pot on the pole or bank frame.'],
  ['Loadbreak elbow', 'The insulated plug that connects underground cable to a padmount.'],
  ['Lightning arrester, surge arrester', 'Passes lightning surges to ground before they reach the winding.'],
  ['Padmount', 'A three-phase transformer in a locked steel cabinet at ground level, fed by underground cable.'],
  ['Vault type', 'A single-phase deadfront unit installed in a customer-built room. MERALCO lists 167 to 333 kVA.'],
  ['Nominal and nameplate', 'Nominal is the service voltage the customer is promised, such as 230 V. Nameplate is what the transformer is built for, such as 240 V, which leaves room for voltage drop.'],
];

const WPS = 'https://www.wisconsinpublicservice.com/joint-use-management/ju-standards/transformer-framing.pdf';
export const SOURCES = [
  { t: 'Refresher Course on Distribution Transformers (72 slides)', n: 'The connection diagrams, polarity rules, common errors and the table of connections MERALCO uses on each line voltage. All page numbers on the wiring sheet refer to it. It is a training deck with no date or approval on it, so MERALCO’s current construction standard comes first.', u: 'https://www.scribd.com/presentation/381601755/Transformer-Connections-Refresher' },
  { t: 'MERALCO, Service Application Process (Power Up Forum deck), Annexes 1, 2, 4 and 5', n: 'Service voltages, wire counts, kVA limits, and 27 kV surge arresters ahead of the fuse on 34.5 kV customer connections.' },
  { t: 'MERALCO, Electrical Design Standards (Power Up Forum deck)', n: 'Padmount and vault transformer types, nameplate voltages and kVA ranges.', u: 'https://meralcomain.s3-ap-southeast-1.amazonaws.com/documents/presentation/2017-09/meralco-power-up-forum_electrical-design-standards.pdf' },
  { t: 'Wisconsin Public Service and We Energies, transformer standards T115, T130, T155, T160 and T165', n: 'Tank grounding, removing the X2 strap, a second check on polarity and bank connections, stirrups, brackets and arresters. US practice, used only where the MERALCO files are silent.', u: WPS },
  { t: 'Hubbell (Chance), cutout installation manual P700-1128', n: 'Cutout parts, mounting and how the tube is closed.', u: 'https://hubbellcdn.com/installationmanuals/P700-1128.pdf' },
  { t: 'ERMCO, Single Phase Pole Instruction Manual', n: 'Lifting by the lugs, and the order: neutral, then low voltage, then high voltage.', u: 'https://www.ermco-eci.com/wp-content/uploads/2021/11/11-04-21-Single-Phase-Pole-Instruction-Manual.pdf' },
  { t: 'Carr and others, The Wye-Delta Center Tapped Transformer Bank (IEEE Rural Electric Power Conference, 2018)', n: 'Floating and grounded star points, and backfeed.', u: 'https://site.ieee.org/repc-2018/files/2018/05/B-6-Carr-The-Wye-Delta-Center-Tapped-Transformer-Bank.pdf' },
];

export const LESSONS = [
  { cfg: '1p2w', view: 'whole', side: 'low', want: ['L1', 'L2'], t: 'Start with one can', d: 'A house is fed by one pot and two wires. Put the tester on L1 and L2.', done: '230 V. Both wires are hot, and the appliance sits between them.' },
  { cfg: '1p2w', view: 'pots', side: 'high', want: ['A', 'G'], t: 'Look at the high side', d: 'The top bushing connects to one phase of the line. Measure A to G.', done: 'About 19.9 kV. One pot on a 34.5 kV line only sees the phase-to-neutral voltage.' },
  { cfg: '1p3w', view: 'whole', side: 'low', want: ['L1', 'N'], t: 'Bring out the mid-point', d: 'Now the middle of the winding comes out as a neutral. Measure L1 to N.', done: '115 V, exactly half the winding.' },
  { cfg: '230y', view: 'pots', side: 'low', want: ['a', 'N'], t: 'Three pots in wye', d: 'Each pot connects one hot wire to the shared neutral. Measure a to N.', done: '133 V, straight across one pot.' },
  { cfg: '230y', view: 'whole', side: 'low', want: ['a', 'b'], t: 'Phase to phase', d: 'Same bank. Now measure a to b.', done: '230 V, not 266 V. The wires peak at different times, so you get 1.73 times, not double.' },
  { cfg: '400y', view: 'building', side: 'low', want: ['b', 'N'], t: 'Step up to 400Y/230', d: 'Same wye shape with a higher winding voltage. Measure b to N.', done: '230 V to neutral. The building gets 400 V for motors and 230 V for outlets from one bank.' },
  { cfg: '230d', pri: '13.2', view: 'pots', side: 'low', want: ['c', 'N'], t: 'Find the high leg', d: 'In a 4-wire delta, only one pot has a grounded mid-point. Measure c to N.', done: '199 V. This is the high leg. A 115 V load here would burn out.' },
  { cfg: '230v', view: 'pots', side: 'low', want: ['c', 'a'], t: 'Take one pot away', d: 'No pot sits between c and a in an open delta. Measure c to a anyway.', done: 'Still 230 V. The other two pots add up across the gap.' },
  { cfg: '230v', fault: 'x1x1', view: 'pots', side: 'low', want: ['c', 'a'], t: 'Spot a wrong connection', d: 'Same bank, but the second pot was joined X1 to X1. Legs a to b and b to c still look right. Measure c to a.', done: '398 V instead of 230 V. The second pot is backwards. This is why every pair is measured before load goes on.' },
  { cfg: '1p2g', view: 'pots', side: 'low', want: ['L2', 'G'], t: 'One leg grounded', d: 'Some services ground one end of the winding. Measure L2 to G.', done: 'The full 230 V to ground, not 115 V.' },
];
