// Configuration data. Every entry says where it comes from:
//   basis "file"  = stated in a MERALCO document (see SOURCES)
//   basis "mixed" = the service is in a MERALCO document, the wiring detail is engineering inference
//   basis "field" = common field practice, not found in the MERALCO documents reviewed

export const PRIMARIES = [
  { id: '34.5', ll: 34500, ln: 19920, label: '34.5 kV' },
  { id: '13.8', ll: 13800, ln: 7970, label: '13.8 kV' },
  { id: '13.2', ll: 13200, ln: 7620, label: '13.2 kV' },
];

export const POLE_KVA = [25, 37.5, 50, 75, 100, 167];

// type: single2 | single3 | wye | cdelta | odelta
// ll / ln = service voltage, rll / rln = transformer nameplate voltage
export const CONFIGS = [
  {
    id: '1p2w', chip: '230 V 1Ø 2W', type: 'single2', pots: 1, ll: 230, ln: 115, rll: 240, rln: 120,
    building: 'house', basis: 'mixed',
    title: '230 V, single phase, 2-wire',
    what: 'One pot, two hot wires. It suits houses and small loads. Appliances run straight across the two wires at 230 V. No neutral is delivered to the customer.',
    watch: 'Neither wire is a neutral, so both must be switched and protected. This model grounds the winding mid-point at the pole, which puts each wire about 115 V from ground. The MERALCO files do not state the grounding point.',
    winding: '240/120 V winding, used end to end',
    source: 'Service: Service Application Process deck, Annex 1. Winding: Electrical Design Standards, single-phase units.',
  },
  {
    id: '1p3w', chip: '230 V 1Ø 3W', type: 'single3', pots: 1, ll: 230, ln: 115, rll: 240, rln: 120,
    building: 'house', basis: 'mixed',
    title: '230 V, single phase, 3-wire',
    what: 'One pot with the mid-point of the winding brought out as a neutral. Two voltages come from one can: 230 V across the hot wires and 115 V from either hot wire to neutral.',
    watch: 'If the neutral opens, the two 115 V halves are no longer held equal. The lightly loaded side can rise well above 115 V.',
    winding: '240/120 V winding, mid-point brought out as neutral',
    source: 'Service: Service Application Process deck, Annex 1. Winding: Electrical Design Standards, single-phase units.',
  },
  {
    id: '230y', chip: '230 V wye', type: 'wye', pots: 3, ll: 230, ln: 133, rll: 240, rln: 139,
    building: 'shop', basis: 'mixed', padKva: [75, 112.5, 150, 225, 300, 500, 750, 1000], maxKva: 1000,
    title: '230 V, three phase, 4-wire (wye)',
    what: 'Three pots in grounded wye. Any two hot wires read 230 V, so ordinary 230 V loads connect line to line and share the three phases.',
    watch: 'Hot to neutral is only about 133 V. A 230 V appliance connected line to neutral here will be badly under-voltaged.',
    winding: '139/277 V winding, halves in parallel for 139 V',
    source: 'Service and 1,000 kVA limit: Service Application Process deck, Annex 1. 240Y/139 V units, 75 to 1,000 kVA: Electrical Design Standards.',
  },
  {
    id: '400y', chip: '400Y/230 V', type: 'wye', pots: 3, ll: 400, ln: 230, rll: 416, rln: 240,
    building: 'midrise', basis: 'mixed', padKva: [500, 750, 1000], maxKva: 1000,
    title: '400/230 V, three phase, 4-wire (grounded wye)',
    what: 'Three pots in grounded wye. Motors, lifts and chillers use 400 V line to line, while 230 V loads connect from any hot wire to neutral.',
    watch: '230 V loads now use the neutral. Keep the three phases balanced, because the neutral carries the difference plus harmonics from electronics.',
    winding: '240/120 V winding, used at 240 V',
    source: 'Service and 1,000 kVA limit: Service Application Process deck, Annex 1. 416Y/240 V units, 500 to 1,000 kVA: Electrical Design Standards.',
  },
  {
    id: '460y', chip: '460Y/265 V', type: 'wye', pots: 3, ll: 460, ln: 265, rll: 480, rln: 277,
    building: 'plant', basis: 'mixed', padKva: [500, 750, 1000, 1500, 2000], maxKva: 2000,
    title: '460/265 V, three phase, 4-wire (grounded wye)',
    what: 'Three pots in grounded wye for factories and large buildings. The higher voltage means less current and smaller cables for the same power.',
    watch: 'There is no 230 V here. 230 V loads need their own step-down transformer inside the building.',
    winding: '139/277 V winding, halves in series for 277 V',
    source: 'Service and 2,000 kVA limit: Service Application Process deck, Annex 1. 480Y/277 V units, 500 to 2,000 kVA: Electrical Design Standards.',
  },
  {
    id: '230d', chip: '230 V closed delta', type: 'cdelta', pots: 3, ll: 230, ln: 115, rll: 240, rln: 120,
    building: 'shop', basis: 'field',
    title: '230 V closed delta, 4-wire',
    what: 'Three pots connected end to end in a triangle. One pot, the lighting pot, has its mid-point grounded, so the bank also gives 115 V.',
    watch: 'Leg b is the high leg: about 199 V to neutral. Never connect a 115 V load to it. The primary star point is left floating, so each pot needs two high-voltage bushings. Floating it stops the bank from feeding ground faults on the line. It does not make an open line safe: with one phase open, the bank can push a dangerous voltage back onto that wire.',
    winding: '240/120 V winding, lighting pot mid-point grounded',
    source: 'Common field practice. The MERALCO deck lists "230 V, three phase, 4-wire" without naming wye or delta, so confirm the connection with MERALCO.',
  },
  {
    id: '230v', chip: '230 V open delta', type: 'odelta', pots: 2, ll: 230, ln: 115, rll: 240, rln: 120,
    building: 'shop', basis: 'field',
    title: '230 V open delta, 4-wire',
    what: 'A closed delta with one pot missing. Two pots still give full three-phase 230 V, because the open side is the sum of the other two. The bank uses two line phases and the neutral.',
    watch: 'Two pots carry only 57.7% of what three would, not 66.7%. Leg b is still the high leg at about 199 V to neutral. The primary neutral must be connected here, because it carries as much current as the two phase wires.',
    winding: '240/120 V winding, lighting pot mid-point grounded',
    source: 'Common field practice for small three-phase loads or a bank that lost one pot. Not found in the MERALCO documents reviewed.',
  },
];

export const BASIS = {
  file: { label: 'In MERALCO files' },
  mixed: { label: 'Service in MERALCO files, pot wiring inferred' },
  field: { label: 'Field practice, not in the files' },
};

export const GLOSSARY = [
  ['Pot, can', 'Field names for a single-phase pole-mounted transformer.'],
  ['Bank', 'Two or three single-phase pots wired together to supply three-phase power.'],
  ['kVA', 'How much load a transformer can carry. Volts times amperes, divided by 1,000.'],
  ['Primary, high side', 'The distribution line side. MERALCO uses 34.5 kV, with 13.8 kV in portions of Cavite and Bulacan. 13.2 kV also appears in its standards.'],
  ['Secondary, low side', 'The customer side: 230, 400 or 460 V.'],
  ['Wye (Y)', 'Each winding runs from a hot wire to a shared neutral. Line voltage is 1.73 times the voltage to neutral.'],
  ['Delta (Δ)', 'Windings run from hot wire to hot wire in a triangle. Winding voltage equals line voltage.'],
  ['Open delta', 'A delta with one winding left out. Still three phase, but only 57.7% of the three-pot capacity.'],
  ['High leg', 'In a 4-wire delta, the hot wire opposite the grounded mid-point. It reads 1.73 times the other two to neutral. The US code puts it on phase B and marks it orange, so this app does too. Always confirm with a meter.'],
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

export const SOURCES = [
  { t: 'MERALCO, Service Application Process (Power Up Forum deck), Annexes 1, 2, 4 and 5', n: 'File: MERALCO Manual.pdf in the DER Rules folder. Service voltages, wire counts and kVA limits.' },
  { t: 'MERALCO, Electrical Design Standards (Power Up Forum deck)', n: 'Padmount and vault transformer types, nameplate voltages and kVA ranges. It gives no pole-pot sizes or bank wiring.', u: 'https://meralcomain.s3-ap-southeast-1.amazonaws.com/documents/presentation/2017-09/meralco-power-up-forum_electrical-design-standards.pdf' },
  { t: 'Hubbell (Chance), cutout installation manual P700-1128', n: 'Cutout parts, mounting and how the tube is closed.', u: 'https://hubbellcdn.com/installationmanuals/P700-1128.pdf' },
  { t: 'ERMCO, Single Phase Pole Instruction Manual', n: 'Lifting by the lugs, and the order: neutral, then low voltage, then high voltage.', u: 'https://www.ermco-eci.com/wp-content/uploads/2021/11/11-04-21-Single-Phase-Pole-Instruction-Manual.pdf' },
  { t: 'Wisconsin Public Service, transformer framing standards', n: 'Stirrups, hot-line clamps, cutout and arrester brackets, bank brackets. A US utility example: no MERALCO pole construction drawing was found.', u: 'https://www.wisconsinpublicservice.com/joint-use-management/ju-standards/transformer-framing.pdf' },
  { t: 'Carr and others, The Wye-Delta Center Tapped Transformer Bank (IEEE Rural Electric Power Conference, 2018)', n: 'Floating and grounded star points, and backfeed.', u: 'https://site.ieee.org/repc-2018/files/2018/05/B-6-Carr-The-Wye-Delta-Center-Tapped-Transformer-Bank.pdf' },
];

export const LESSONS = [
  { cfg: '1p2w', view: 'whole', side: 'low', want: ['L1', 'L2'], t: 'Start with one can', d: 'A house is fed by one pot and two wires. Put the tester on L1 and L2.', done: '230 V. Both wires are hot, and the appliance sits between them.' },
  { cfg: '1p2w', view: 'pots', side: 'high', want: ['A', 'G'], t: 'Look at the high side', d: 'The top bushing connects to one phase of the line. Measure A to G.', done: 'About 19.9 kV. One pot on a 34.5 kV line only sees the phase-to-neutral voltage.' },
  { cfg: '1p3w', view: 'whole', side: 'low', want: ['L1', 'N'], t: 'Bring out the mid-point', d: 'Now the middle of the winding comes out as a neutral. Measure L1 to N.', done: '115 V, exactly half the winding.' },
  { cfg: '230y', view: 'pots', side: 'low', want: ['a', 'N'], t: 'Three pots in wye', d: 'Each pot connects one hot wire to the shared neutral. Measure a to N.', done: '133 V, straight across one pot.' },
  { cfg: '230y', view: 'whole', side: 'low', want: ['a', 'b'], t: 'Phase to phase', d: 'Same bank. Now measure a to b.', done: '230 V, not 266 V. The wires peak at different times, so you get 1.73 times, not double.' },
  { cfg: '400y', view: 'building', side: 'low', want: ['b', 'N'], t: 'Step up to 400Y/230', d: 'Same wye shape with a higher winding voltage. Measure b to N.', done: '230 V to neutral. The building gets 400 V for motors and 230 V for outlets from one bank.' },
  { cfg: '230d', view: 'pots', side: 'low', want: ['b', 'N'], t: 'Find the high leg', d: 'In a 4-wire delta, only one pot has a grounded mid-point. Measure b to N.', done: '199 V. This is the high leg. A 115 V load here would burn out.' },
  { cfg: '230v', view: 'pots', side: 'low', want: ['b', 'c'], t: 'Take one pot away', d: 'No pot sits between b and c in an open delta. Measure b to c anyway.', done: 'Still 230 V. The other two pots add up across the gap.' },
];
