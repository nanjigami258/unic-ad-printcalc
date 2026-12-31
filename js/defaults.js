/* Starting rate tables. Every number here is a SAMPLE: edit them on the Rates screen.
   Each table: columns (for the grid and CSV) + rows. Every priced row uses the field "rate". */
(function (g) {
const PE = g.PE = g.PE || {};
const T = (title, note, cols, rows) => ({ title, note, cols, rows: rows.map(r => Object.fromEntries(cols.map((c, i) => [c[0], r[i] ?? '']))) });
// column: [field, label, type]   type: text | num | sel:a|b
PE.TABLES = {
  papers: T('Paper & board', 'Rate per kg. Sizes are parent sheets in inches, separated by ;', [
    ['id', 'Code', 'text'], ['name', 'Material', 'text'], ['kind', 'Kind', 'sel:board|paper|kraft|kappa'], ['gsm', 'GSM', 'num'], ['bf', 'BF', 'num'], ['caliper', 'Thickness mm', 'num'], ['sizes', 'Sheet sizes (in)', 'text'], ['rate', '₹ / kg', 'num'], ['updated', 'Updated', 'date']], [
    ['DGB300', 'Duplex grey back 300', 'board', 300, '', 0.40, '23x36;25x36;28x40;31.5x41.5', 48],
    ['DGB350', 'Duplex grey back 350', 'board', 350, '', 0.47, '23x36;25x36;28x40;31.5x41.5', 48],
    ['DWB300', 'Duplex white back 300', 'board', 300, '', 0.39, '23x36;25x36;28x40', 58],
    ['FBB250', 'FBB 250', 'board', 250, '', 0.36, '20x30;23x36;25x36;28x40', 82],
    ['FBB300', 'FBB 300', 'board', 300, '', 0.42, '20x30;23x36;25x36;28x40', 82],
    ['FBB350', 'FBB 350', 'board', 350, '', 0.50, '20x30;23x36;25x36;28x40', 82],
    ['FBB400', 'FBB 400', 'board', 400, '', 0.58, '23x36;25x36;28x40', 84],
    ['ACD300', 'Art card 300', 'board', 300, '', 0.29, '20x30;23x36;25x36', 95],
    ['ACD250', 'Art card 250', 'board', 250, '', 0.24, '20x30;23x36;25x36', 95],
    ['ART130', 'Art paper 130', 'paper', 130, '', 0.10, '20x30;23x36;25x36', 88],
    ['ART170', 'Art paper 170', 'paper', 170, '', 0.135, '20x30;23x36;25x36', 88],
    ['MAP70', 'Maplitho 70', 'paper', 70, '', 0.09, '20x30;23x36;25x36;30x40', 78],
    ['MAP80', 'Maplitho 80', 'paper', 80, '', 0.10, '20x30;23x36;25x36;30x40', 78],
    ['MAP120', 'Maplitho 120', 'paper', 120, '', 0.15, '20x30;23x36;25x36', 80],
    ['CRW70', 'Cream wove 70', 'paper', 70, '', 0.10, '20x30;23x36;30x40', 68],
    ['KRF100', 'Kraft 100 / 16 BF', 'kraft', 100, 16, 0.15, '23x36;28x40', 34],
    ['KRF120', 'Kraft 120 / 18 BF', 'kraft', 120, 18, 0.18, '23x36;28x40', 36],
    ['KRF150', 'Kraft 150 / 20 BF', 'kraft', 150, 20, 0.22, '23x36;28x40', 38],
    ['KRF180', 'Virgin kraft 180 / 24 BF', 'kraft', 180, 24, 0.26, '23x36;28x40', 52],
    ['KAP15', 'Kappa board 1.5 mm', 'kappa', 950, '', 1.5, '25x30;28x40;31x43', 42],
    ['KAP20', 'Kappa board 2 mm', 'kappa', 1250, '', 2, '25x30;28x40;31x43', 42],
    ['KAP30', 'Kappa board 3 mm', 'kappa', 1900, '', 3, '25x30;28x40;31x43', 42]]),
  flutes: T('Corrugation flutes', 'Take-up is the extra length of fluting paper. Combine letters for 5 and 7 ply, for example EB.', [
    ['id', 'Flute', 'text'], ['name', 'Name', 'text'], ['takeup', 'Take-up factor', 'num'], ['height', 'Height mm', 'num']], [
    ['E', 'E flute (micro)', 1.25, 1.5], ['B', 'B flute', 1.35, 2.8], ['C', 'C flute', 1.43, 3.8]]),
  presses: T('Printing presses', 'Sizes in inches. Printing is per 1,000 impressions, per pass. Leave plate rate 0 for digital.', [
    ['id', 'Code', 'text'], ['name', 'Machine', 'text'], ['units', 'Colours per pass', 'num'], ['minW', 'Min long', 'num'], ['minH', 'Min short', 'num'], ['maxW', 'Max long', 'num'], ['maxH', 'Max short', 'num'], ['plate', '₹ / plate', 'num'], ['makeready', '₹ make-ready / pass', 'num'], ['rate', '₹ / 1,000 impr.', 'num'], ['min', '₹ min / pass', 'num'], ['setup', 'Setup sheets / pass', 'num'], ['waste', 'Running waste %', 'num'], ['updated', 'Updated', 'date']], [
    ['O4L', '4-colour offset 28×40', 4, 20, 14, 40, 28, 450, 800, 900, 1800, 150, 2],
    ['O4S', '4-colour offset 20×28', 4, 14, 10, 29, 20.5, 250, 500, 600, 1200, 120, 2],
    ['O2', '2-colour offset 25×36', 2, 18, 12, 36, 25, 300, 400, 450, 800, 80, 2],
    ['O1', '1-colour offset 23×36', 1, 18, 12, 36, 23, 300, 200, 250, 400, 40, 1.5],
    ['DIG', 'Digital 13×19', 4, 11, 8, 19, 13, 0, 0, 9000, 150, 4, 1]]),
  inks: T('Special inks', 'Extra charge per special plate, on top of the press rate.', [
    ['id', 'Code', 'text'], ['name', 'Ink', 'text'], ['rate', '₹ / plate', 'num'], ['updated', 'Updated', 'date']], [
    ['spot', 'Pantone / spot colour', 600], ['metal', 'Metallic gold / silver', 1200]]),
  processes: T('Finishing, post-press & binding', 'Calculated cost is never lower than the minimum. New rows in the Finish, Post-press and Add-on groups appear on the estimate form.', [
    ['id', 'Code', 'text'], ['name', 'Process', 'text'], ['group', 'Group', 'sel:Finish|Post-press|Binding|Add-on'], ['basis', 'Charged per', 'sel:100 sq in of sheet|sq in per piece|1,000 sheets|1,000 pcs|piece|section|inch per piece|job'], ['rate', 'Rate ₹', 'num'], ['min', 'Min ₹', 'num'], ['updated', 'Updated', 'date']], [
    ['glossLam', 'Gloss lamination', 'Finish', '100 sq in of sheet', 0.45, 800],
    ['mattLam', 'Matte lamination', 'Finish', '100 sq in of sheet', 0.55, 900],
    ['velvetLam', 'Velvet lamination', 'Finish', '100 sq in of sheet', 1.4, 2000],
    ['aqueous', 'Aqueous coating', 'Finish', '100 sq in of sheet', 0.12, 500],
    ['floodUV', 'Flood UV', 'Finish', '100 sq in of sheet', 0.22, 500],
    ['spotUV', 'Spot UV', 'Finish', '100 sq in of sheet', 0.5, 1500],
    ['dripoff', 'Drip-off', 'Finish', '100 sq in of sheet', 0.4, 1500],
    ['foil', 'Foil stamping', 'Finish', 'sq in per piece', 0.06, 1500],
    ['emboss', 'Embossing / debossing', 'Finish', '1,000 sheets', 500, 1000],
    ['diecut', 'Die-cutting (punching)', 'Post-press', '1,000 sheets', 450, 700],
    ['crease', 'Creasing / scoring', 'Post-press', '1,000 pcs', 150, 300],
    ['sidePaste', 'Side pasting', 'Post-press', '1,000 pcs', 180, 400],
    ['lockPaste', 'Crash-lock pasting', 'Post-press', '1,000 pcs', 450, 900],
    ['handPaste', 'Manual pasting', 'Post-press', '1,000 pcs', 700, 500],
    ['stitch', 'Stitching (pins)', 'Post-press', '1,000 pcs', 400, 400],
    ['slot', 'Slotting & creasing (RSC)', 'Post-press', '1,000 pcs', 500, 500],
    ['fluteLam', 'Litho sheet to flute pasting', 'Post-press', '100 sq in of sheet', 0.15, 600],
    ['film', 'Window film (PET)', 'Binding', 'sq in per piece', 0.012, 200],
    ['window', 'Window patching', 'Binding', '1,000 pcs', 350, 700],
    ['rigidMake', 'Rigid box making', 'Binding', 'piece', 14, 2000],
    ['flexo', 'Flexo printing, per colour', 'Binding', '1,000 pcs', 350, 500],
    ['fold', 'Folding, per section', 'Binding', '1,000 pcs', 90, 200],
    ['saddle', 'Center pin / saddle stitch', 'Binding', 'piece', 0.6, 500],
    ['gather', 'Gathering', 'Binding', 'section', 0.08, 200],
    ['perfect', 'Perfect binding', 'Binding', 'piece', 4, 1500],
    ['sew', 'Section sewing', 'Binding', 'section', 0.6, 1000],
    ['case', 'Hardcase making', 'Binding', 'piece', 28, 3000],
    ['wiroPunch', 'Wiro punching & closing', 'Binding', 'piece', 3, 600],
    ['hook', 'Calendar hanger hook', 'Binding', 'piece', 1.2, 0],
    ['standee', 'Table calendar standee making', 'Binding', 'piece', 6, 800],
    ['pad', 'Pad / glue binding', 'Binding', 'piece', 3, 400],
    ['number', 'Numbering', 'Add-on', '1,000 pcs', 120, 300],
    ['perf', 'Perforation', 'Add-on', '1,000 pcs', 100, 250],
    ['round', 'Round cornering', 'Add-on', 'piece', 0.5, 300],
    ['elastic', 'Elastic band', 'Add-on', 'piece', 5, 0],
    ['ribbon', 'Ribbon bookmark', 'Add-on', 'piece', 2, 0],
    ['penloop', 'Pen loop', 'Add-on', 'piece', 4, 0],
    ['shrink', 'Shrink wrapping', 'Add-on', 'piece', 1.5, 300],
    ['poly', 'Individual polybag', 'Add-on', 'piece', 0.8, 0]]),
  wires: T('Wiro sizes', 'The smallest wire that holds the book thickness is chosen.', [
    ['id', 'Diameter', 'text'], ['max', 'Holds up to mm', 'num'], ['rate', '₹ / inch of edge', 'num'], ['updated', 'Updated', 'date']], [
    ['1/4"', 4.5, 0.35], ['5/16"', 6, 0.42], ['3/8"', 7.5, 0.5], ['1/2"', 10.5, 0.7], ['5/8"', 13, 1], ['3/4"', 16, 1.3], ['1"', 22, 1.9]]),
  tooling: T('Tooling (one-time)', 'Dies, blocks and stereos.', [
    ['id', 'Code', 'text'], ['name', 'Tool', 'text'], ['unit', 'Charged per', 'text'], ['rate', 'Rate ₹', 'num'], ['min', 'Min ₹', 'num'], ['updated', 'Updated', 'date']], [
    ['blade', 'Die blade and creasing rule', 'inch', 4.5, 1200], ['base', 'Wooden die base', 'sq in', 0.8, 0], ['block', 'Brass block (foil / emboss)', 'sq in', 14, 600], ['stereo', 'Flexo stereo', 'sq in', 5, 500]]),
  general: T('Corrugation, packing & overheads', 'Used on every new estimate.', [
    ['id', 'Code', 'text'], ['name', 'Item', 'text'], ['unit', 'Unit', 'text'], ['rate', 'Value', 'num'], ['updated', 'Updated', 'date']], [
    ['corrMake', 'Corrugation making', '₹ / kg of board', 6], ['gum', 'Gum / adhesive', '₹ / kg of board', 1.5], ['corrWaste', 'Corrugation waste', '%', 5], ['cutWaste', 'Waste on unprinted sheets', '%', 2],
    ['cartonBox', 'Master carton', '₹ each', 45], ['handling', 'Labour & handling', '% of cost', 3], ['freightKg', 'Freight', '₹ / kg', 0], ['overhead', 'Overheads', '% of cost', 8], ['margin', 'Profit', '%', 20], ['stale', 'Warn when a paper rate is older than', 'days', 30]]),
  gst: T('GST by HSN', 'Check each rate with your accountant before invoicing.', [
    ['id', 'HSN', 'text'], ['name', 'Goods', 'text'], ['rate', 'GST %', 'num'], ['updated', 'Updated', 'date']], [
    ['4819', 'Cartons and boxes', 5], ['4911', 'Brochures, catalogues, printed matter', 18], ['4901', 'Printed books', 0], ['4910', 'Calendars', 18], ['4820', 'Diaries, registers, bill books', 18], ['4821', 'Labels', 18]])
};
PE.defaultMasters = () => JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(PE.TABLES).map(([k, t]) => [k, t.rows]))));

PE.PRODUCTS = { carton: 'Mono-carton', corrugated: 'Corrugated box', rigid: 'Rigid box', book: 'Book / diary / calendar', flat: 'Flat print / label' };
PE.STYLES = { rte: 'Reverse tuck end (RTE)', ste: 'Straight tuck end (STE)', crash: 'Auto-lock / crash-lock bottom', snap: 'Snap-lock (1-2-3 bottom)', topbottom: 'Top-bottom, two piece', sleeve: 'Sleeve and tray', mailer: 'Mailer / roll-end tuck front', pillow: 'Pillow box', gable: 'Gable top', hang: 'Hang-tab carton', rsc: 'Regular slotted (RSC / FEFCO 0201)' };
PE.BINDINGS = { saddle: 'Center pin / saddle stitch', perfect: 'Perfect binding (softcover)', hard: 'Section sewn + hardcase', wiro: 'Wiro / spiral / twin-loop', pad: 'Pad / glue binding', fold: 'Folding only (no binding)' };

const base = { name: '', client: '', phone: '', note: '', unit: 'mm', quantities: [1000, 3000, 5000], sel: 1, flatMode: 'auto', flatW: 250, flatH: 200, bladeIn: 0, bleed: 3, gripper: 12, side: 5, grain: 'any', cuts: true, sheet: 'auto', press: 'auto', workTurn: false, cf: 4, cb: 0, spot: 0, metal: 0, fin: {}, dl: { glue: 15, tuck: 18, dust: 0.55, chamfer: 8, allow: true, thumb: false, thumbR: 9, window: false, winShape: 'round', winW: 40, winH: 50, winX: 0, winY: 0, hang: false, perf: false, perfAt: 30, dims: true }, extras: [], perCarton: 250, freight: 0, tooling: 'separate', marginMode: 'markup', overrides: {}, terms: '' };
PE.newJob = (type = 'carton', keep = {}) => {
  const j = JSON.parse(JSON.stringify(base)); j.type = type;
  const on = (...ids) => ids.forEach(i => j.fin[i] = { on: true, n: 1 });
  if (type === 'carton') { Object.assign(j, { L: 80, W: 40, H: 150, style: 'rte', paper: 'FBB300', hsn: '4819' }); on('glossLam', 'diecut', 'sidePaste'); }
  if (type === 'corrugated') { Object.assign(j, { L: 300, W: 200, H: 200, style: 'rsc', paper: 'KRF150', hsn: '4819', ply: 3, flutes: 'B', pTop: 'KRF150', pFlute: 'KRF100', pLiner: 'KRF120', cprint: 'flexo', flexC: 1, flexArea: 60, reels: '36;40;44;48;54;60', perCarton: 0 }); j.dl.glue = 35; on('slot', 'stitch'); }
  if (type === 'rigid') { Object.assign(j, { L: 200, W: 150, H: 50, lidH: 30, style: 'topbottom', paper: 'ART130', board: 'KAP15', hsn: '4819', perCarton: 50 }); on('mattLam'); }
  if (type === 'book') { Object.assign(j, { fw: 148, fh: 210, hsn: '4901', paper: 'ACD250', pages: 96, textPaper: 'MAP70', tcf: 1, tcb: 1, bind: 'perfect', board: 'KAP20', endPaper: 'MAP120', insPages: 0, insPaper: 'ART130', icf: 4, icb: 4, panels: 3, folds: 2, bindEdge: 'long', hook: false, standee: false, flap: 0, perCarton: 40 }); on('mattLam', 'crease'); }
  if (type === 'flat') Object.assign(j, { fw: 210, fh: 297, paper: 'ART130', hsn: '4911', perCarton: 1000 });
  for (const k of ['name', 'client', 'phone', 'note', 'unit', 'quantities', 'sel', 'marginMode', 'tooling', 'terms']) if (keep[k] !== undefined) j[k] = keep[k];
  return j;
};
})(globalThis);
