/**
 * Help texts shown by every "?" button. Plain text only (rendered as text, never as HTML).
 * The team must never see the overheads percentage, so no text here mentions it.
 */
export interface HelpEntry {
  title: string;
  text: string;
}

export const HELP: Record<string, HelpEntry> = {
  cgstin: {
    title: 'Customer GSTIN',
    text: 'Ask the customer for it if they want to claim GST credit. The first two digits are their state code, so typing it sets the state for you. Leave it blank for people who are not GST registered.',
  },
  pos: {
    title: 'Place of supply',
    text: 'Where the customer is. If it is the same state as your GSTIN, the bill shows CGST and SGST. If it is a different state, it shows IGST. Your GSTIN starts with 27, so Karnataka customers are billed IGST.',
  },
  hsn: {
    title: 'HSN or SAC',
    text: "3926 is for printed plastic items you sell: keychains, stands, parts. 9989 is for printing as a service on the customer's design. 998898 is job work on material the customer gives you. All three are usually 18%. Check with your CA for anything unusual.",
  },
  pp: {
    title: 'Pieces on one plate',
    text: 'In Bambu Studio, right-click the part and choose Fill bed with copies, or add copies and press Arrange. Count what fits on one plate.',
  },
  time: {
    title: 'Print time',
    text: 'Press Slice plate. The total time is at the bottom right of the preview. Copy the hours and minutes as shown.',
  },
  prep: {
    title: 'Warm-up time',
    text: 'The time Bambu Studio counts for heating, levelling and calibration before printing starts. 5 to 8 minutes is normal on the H2D. It is used when the last plate is only partly full.',
  },
  grams: {
    title: 'Grams on plate',
    text: 'After slicing, open the filament table in the preview. Model is grams used by the parts and supports. Put Model here.',
  },
  waste: {
    title: 'Waste grams',
    text: 'In the same table, add Flushed and Tower for this filament. That is the waste from colour changes. One colour per nozzle means close to zero.',
  },
  spool: {
    title: 'Spool price and size',
    text: 'What you paid for one spool, including GST, and how much filament it holds. Most are 1000 g; some are 250 g, 500 g, 750 g or 3 kg. The rate per kg is worked out for you.',
  },
  setup: {
    title: 'Setup and slicing',
    text: 'Time to talk to the customer, fix the file, slice and load filament. Counted once per job. 10 to 20 minutes is typical.',
  },
  handle: {
    title: 'Plate change',
    text: 'Removing the plate, taking parts off, wiping it and starting the next one. 3 to 5 minutes per plate.',
  },
  post: {
    title: 'Finishing',
    text: 'Removing supports and brim, sanding and cleaning each piece. Time 5 pieces with a stopwatch and divide.',
  },
  pack: {
    title: 'Check and pack',
    text: 'Quality check, fitting add-ons, bagging and labelling each piece.',
  },
  design: {
    title: 'Design',
    text: "Hours to model, change or repair the customer's file. Charged at the design rate under Settings. Put 0 if the file is print-ready.",
  },
  pkg: {
    title: 'Packaging per piece',
    text: "Bag, box, sticker or tissue per piece. Put 0 if the customer doesn't need packaging.",
  },
  del: {
    title: 'Delivery',
    text: 'Courier or Porter charge for the whole order. Put 0 for pickup or free delivery.',
  },
  mode: {
    title: 'Price to quote',
    text: 'Fair price covers every cost, nothing more. If you expect the customer to bargain, quote with room: the price goes up by that much so you can come back down to fair. My own price lets you type any price per piece, including 0 for a free item.',
  },
  manual: {
    title: 'My own price',
    text: 'Any price per piece you want to charge, including 0 for a free sample or a gift. The totals and the bill use this price.',
  },
  disc: {
    title: 'Discount',
    text: 'Taken off the order before GST, as the law requires. A % applies to the whole item; ₹ is a fixed amount off. The colour chip warns you when a discount goes below cost.',
  },
  addon: {
    title: 'Add-ons',
    text: 'Anything bought in and fitted to each piece: NFC tags, magnets, key rings, heat-set inserts, chains. Put the price of one and how many go on each piece.',
  },
  printer: {
    title: 'Printer cost',
    text: "What you paid for the H2D with AMS, including GST if you can't claim it back. Indian sellers list the H2D AMS Combo between about ₹2.16 and ₹2.6 lakh.",
  },
  resale: {
    title: 'Resale value',
    text: "What the printer will sell for when you replace it. 20% is a safe guess. This part isn't charged to jobs.",
  },
  life: {
    title: 'Working life',
    text: 'How many print hours you expect before replacing it. With hotends, plates and belts replaced as they wear, 10,000 hours (about 4 years at 8 hours a day) is reasonable.',
  },
  maint: {
    title: 'Repairs and parts',
    text: 'Spare parts spread over print hours: a pair of H2D hotends is about ₹2,500 to ₹4,000, a PEI plate about ₹5,000, plus grease, belts, fans and AMS parts. About ₹6 an hour.',
  },
  tariff: {
    title: 'Electricity rate',
    text: 'BESCOM LT-3 commercial: ₹7.10 energy charge + 56 paise true-up (May 2026 to April 2027) + about 20 paise fuel adjustment, plus 9% tax = about ₹8.60 a unit. The monthly fixed charge is part of rent and overheads. An LT-5 industrial connection is about ₹5.20 + the same extras, so about ₹6.50.',
  },
  fail: {
    title: 'Reprint allowance',
    text: 'Extra filament, power and machine time to cover prints that fail and need reprinting. Bambu printers fail rarely; 2 to 4% is normal. Raise it for TPU, PC and tall thin parts.',
  },
  labour: {
    title: 'Labour rate',
    text: "What one hour of your staff's time costs. Bengaluru's minimum for skilled workers is about ₹18,500 to ₹19,650 a month. At ₹22,000 a month and 208 working hours, that is about ₹106; ₹120 adds PF and leave.",
  },
  drate: {
    title: 'Design rate',
    text: 'Charged for 3D design and file repair hours. Freelance CAD work in Bengaluru is commonly ₹400 to ₹800 an hour.',
  },
  gst: {
    title: 'GST rate',
    text: '18% applies to printed plastic goods (HSN 3926) and printing services (SAC 9989) after the September 2025 GST changes.',
  },
  gstin: {
    title: 'Your GSTIN',
    text: 'Printed on every document. The first two digits set your state. Your current GSTIN is registered in Maharashtra (27). If you print and sell from BTM, Bengaluru, ask your CA about a Karnataka registration and put that GSTIN here.',
  },
  upi: {
    title: 'UPI ID',
    text: 'Your UPI ID from the bank or a UPI app. The code on the PDF fills in the amount and document number so the payment is easy to match.',
  },
  invno: {
    title: 'Tax invoice numbers',
    text: 'Tax invoice numbers must run in order with no gaps or repeats. Make tax invoices from one phone or computer only, and let the team send quotations and proformas.',
  },
  rcm: {
    title: 'Reverse charge',
    text: 'Reverse charge means the buyer pays the GST to the government instead of you. It applies only to services the government lists, such as goods transport and legal services. Printing and printed goods are not on that list, so this should normally be No. If it says Yes, you should not charge GST on the bill.',
  },
  oh: {
    title: 'Handling and overheads',
    text: "Shop rent, internet, software, admin and sales time, which the other lines don't count.",
  },
  fil: {
    title: 'Filament',
    text: 'Filament used by the parts, plus waste from colour changes, at the rate per kg you paid.',
  },
  power: {
    title: 'Electricity',
    text: "Print hours × the printer's average watts for this material × your electricity rate.",
  },
  machine: {
    title: 'Machine time',
    text: 'Print hours × (printer cost less resale value ÷ working life, plus repairs and parts per hour).',
  },
  reprint: {
    title: 'Reprint allowance',
    text: 'Your reprint allowance % of filament, power and machine time.',
  },
  lab: {
    title: 'Labour',
    text: 'Setup, plate changes, finishing and packing minutes × the labour rate.',
  },
  watts: {
    title: 'Average watts',
    text: "PLA 197 W, PETG 150 W and PC 395 W are Bambu Lab's measured H2D averages. The others are estimates for heated-chamber materials. A plate uses the highest figure among its filaments.",
  },
  round: {
    title: 'Rounding',
    text: 'The fair price per piece is rounded up to this step, so prices are easy to say and never fall below cost. Exact paise turns rounding off.',
  },
  valid: {
    title: 'Quote validity',
    text: 'How many days a quotation stays open. It sets the Valid until date on the PDF and the last line of the WhatsApp text.',
  },
  due: {
    title: 'Invoice due date',
    text: 'How many days the customer has to pay a proforma or tax invoice. It sets the Due date on the PDF.',
  },
  /* ---- fields the brief has no text for (written in the same plain style) ---- */
  cname: {
    title: 'Customer or contact name',
    text: 'The person you deal with. It prints under Bill to, and on its own when there is no company name. Use English letters so it prints on the PDF.',
  },
  company: {
    title: 'Company',
    text: 'The business name for the bill. When it is filled in, it prints in capitals as the buyer and the contact name goes on the line below.',
  },
  phone: {
    title: 'Phone',
    text: "Printed under the buyer's address on the PDF. Use the number the customer answers for order updates.",
  },
  email: {
    title: 'Email',
    text: "Printed under the buyer's address. Useful when the customer's accounts team wants the invoice by mail.",
  },
  addr: {
    title: 'Address',
    text: 'The billing address, printed under Bill to. Write it in English letters; Kannada or Hindi script prints blank.',
  },
  iname: {
    title: 'Item name',
    text: 'What the customer is buying, as it should read on the quote and the bill. Add the size or colours if they matter.',
  },
  spec: {
    title: 'Nozzle and layer',
    text: 'The nozzle and layer height you sliced with. It prints under the item when Print details is on, so the customer knows what finish to expect.',
  },
  notes: {
    title: 'Notes under the item',
    text: 'A short line printed under the item name: size, finish, colours or what is fitted. Leave it blank if the name says it all.',
  },
  fbrand: {
    title: 'Brand',
    text: 'The filament maker. Pick from your list to fill this in, or type any brand you bought.',
  },
  fname: {
    title: 'Filament name',
    text: 'The product name on the spool, like PLA Basic or PETG HF. It prints with the item when Print details is on.',
  },
  material: {
    title: 'Material',
    text: 'Sets how much power the printer draws for this plate. A plate with several materials uses the highest figure.',
  },
  colour: {
    title: 'Colour on the drawing',
    text: 'Only used for the plate drawing, so you can check the layout at a glance. It does not change the price.',
  },
  tiers: {
    title: 'Your own quantities',
    text: "Type the quantities customers ask about, separated by spaces or commas. Whole numbers from 1 to 100000 count; anything else is ignored. The job's quantity and pieces per plate are always added.",
  },
  doctype: {
    title: 'Document',
    text: 'A quotation is a price offer. A proforma invoice asks for an advance and is not a tax invoice. A tax invoice is the GST bill; make tax invoices from one phone or computer only.',
  },
  docno: {
    title: 'Document number',
    text: 'Suggested from your counter for this document type and financial year. Keep it, and the counter moves on once the PDF is made. Type your own and the counter stays where it is.',
  },
  pdate: {
    title: 'Date',
    text: 'The date printed on the document. The financial year in the suggested number follows this date.',
  },
  until: {
    title: 'Valid until or due date',
    text: 'Valid until for quotations, due date for invoices. It is set from Quote valid for and Invoice due in under Settings, and you can change it here.',
  },
  copylabel: {
    title: 'Copy label',
    text: 'The small label at the top right of the PDF. Use Original for recipient on the copy you send. Quotations usually have no label.',
  },
  o_bd: {
    title: 'Cost breakdown',
    text: 'Adds every cost line for each item after the terms. Useful for corporate buyers who ask how the price was built.',
  },
  o_spec: {
    title: 'Print details',
    text: 'Prints the filaments, nozzle and layer, plates and print hours under each item.',
  },
  o_hsn: {
    title: 'HSN and SAC summary',
    text: 'A small table of taxable value and tax for each HSN or SAC code. Tax invoices usually carry it.',
  },
  o_words: {
    title: 'Amount in words',
    text: 'Writes the grand total in words, in lakh and crore, as Indian invoices usually do.',
  },
  o_bank: {
    title: 'Bank details',
    text: 'Prints your bank name, account and IFSC from Settings so the customer can pay by NEFT.',
  },
  o_qr: {
    title: 'Scan-to-pay code',
    text: 'A UPI code with the amount and document number filled in. It is left out when the total is zero.',
  },
  o_sign: {
    title: 'Signature',
    text: 'Prints For Neon Visuals with the signature and Authorised Signatory.',
  },
  o_terms: {
    title: 'Terms',
    text: 'Prints the payment terms and your quotation terms from Settings at the end of the document.',
  },
  o_disc: {
    title: 'Discount as a line',
    text: 'Shows each item at its full amount with one Less: discount line below. Off, the items show their amounts after discount.',
  },
  o_msme: {
    title: 'MSME number',
    text: 'Prints your Udyam number under the tagline. Some buyers pay MSME suppliers faster.',
  },
  bname: {
    title: 'Brand name',
    text: 'The name in large letters at the top of every PDF and in the WhatsApp text.',
  },
  legal: {
    title: 'Legal name',
    text: 'Your registered business name, printed under From (seller). It should match your GST registration.',
  },
  prop: {
    title: 'Proprietor line',
    text: "The line under the legal name, usually the proprietor's name.",
  },
  tag: {
    title: 'Tagline',
    text: 'The short line under the brand name at the top of every PDF.',
  },
  baddr: {
    title: 'Your address',
    text: 'Your registered address, printed under From (seller). It should match your GST registration.',
  },
  pan: {
    title: 'PAN',
    text: 'Printed next to your GSTIN on every document.',
  },
  msme: {
    title: 'MSME number',
    text: 'Your Udyam registration number. It prints under the tagline when MSME number is on in the PDF options.',
  },
  line: {
    title: 'Product line',
    text: 'The words on the left of the navy footer of every PDF.',
  },
  contact: {
    title: 'Email and phones',
    text: 'Printed on the right of the PDF footer so customers can reach you.',
  },
  bank: {
    title: 'Bank details',
    text: 'Printed under Payment details for NEFT and bank transfers. Check every character: a wrong account number or IFSC sends money to the wrong place.',
  },
  prefix: {
    title: 'Number prefix',
    text: 'Printed before the financial year in every number of this type. NV/ gives numbers like NV/26-27/0014.',
  },
  nextno: {
    title: 'Next number',
    text: 'The number the next PDF of this type gets in this financial year. Change it only to match numbers you already used elsewhere.',
  },
  pay: {
    title: 'Payment terms',
    text: 'Printed under Payment terms on every PDF when Terms is on.',
  },
  terms: {
    title: 'Quotation terms',
    text: 'One per line. They print as bullet points on quotations, and as Other terms on invoices, when Terms is on.',
  },
  paste: {
    title: 'Paste settings',
    text: 'Paste the whole text a teammate sent with Copy settings, then press Load pasted settings. Your PIN and document numbers stay as they are.',
  },
  pin: {
    title: 'Owner PIN',
    text: 'For the owner only. Owner view stays on until this browser tab or app is closed.',
  },
  newpin: {
    title: 'New PIN',
    text: 'Type a new PIN and press Change PIN. Keep it to yourself.',
  },
  signout: {
    title: 'Signing out',
    text: 'The quote desk then asks for the email and password again, and it no longer opens offline on this device until someone signs in. Saved quotes and settings stay on the device.',
  },
  qty: {
    title: 'Quantity',
    text: 'How many pieces the customer wants. Larger orders share setup and plate handling across more pieces, so the price per piece drops.',
  },
};

/** Owner-only help (only rendered inside Owner view). */
export const OWNER_HELP: HelpEntry = {
  title: 'Handling and overheads (%)',
  text: 'Added on top of the full cost of every job and shown to the team only as Handling and overheads. It is your margin. Team members never see this percentage.',
};
