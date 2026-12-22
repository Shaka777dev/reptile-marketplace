/** The kinds of activity shown on the homepage, in the order of the picker. */
export const SCENES = ["island", "temple", "elephants", "market", "trek", "show", "cooking", "raft", "zip", "atv", "dive"] as const;
export type Scene = (typeof SCENES)[number];
export type Photo = Scene | "boat";

/**
 * Licensed photos (see the "Thailand Tourism Image Licence Register" sheet for sources).
 * The zipline and ATV photos were not taken in Thailand, so never caption them with a Thai place.
 */
export const photo = (p: Photo) => `/images/photos/${p}.webp`;

/** Which part of each photo to keep when it is cropped. */
export const FOCUS: Record<Photo, string> = {
  island: "60% 60%", boat: "50% 70%", temple: "50% 40%", elephants: "76% 60%", market: "45% 70%", trek: "62% 50%",
  show: "28% 45%", cooking: "50% 50%", raft: "60% 100%", zip: "46% 62%", atv: "57% 62%", dive: "50% 70%",
};

/** What each photo shows, for people who can't see it. */
export const ALT: Record<Photo, [en: string, th: string]> = {
  island: ["Longtail boats on the beach below limestone cliffs at Railay", "เรือหางยาวจอดริมหาดใต้หน้าผาหินปูนที่ไร่เลย์"],
  boat: ["A longtail boat on the sand at Railay", "เรือหางยาวบนหาดทรายที่ไร่เลย์"],
  temple: ["Wat Arun seen across the river", "วัดอรุณมองจากอีกฝั่งแม่น้ำ"],
  elephants: ["Three elephants resting at the edge of a forest", "ช้างสามเชือกพักอยู่ริมป่า"],
  market: ["A tray of fresh mangosteens at a floating market", "มังคุดสดในตลาดน้ำ"],
  trek: ["Two waterfalls dropping into a jungle pool", "น้ำตกสองสายไหลลงแอ่งน้ำกลางป่า"],
  show: ["A Muay Thai fighter kicking in the ring", "นักมวยไทยเตะบนเวที"],
  cooking: ["A plate of pad thai with prawns and lime", "ผัดไทยกุ้งสดกับมะนาว"],
  raft: ["Two bamboo rafts on a quiet river", "แพไม้ไผ่สองลำบนแม่น้ำ"],
  zip: ["A person on a zipline between tall trees", "คนโหนซิปไลน์ระหว่างต้นไม้สูง"],
  atv: ["A blue ATV parked in the forest", "รถ ATV สีน้ำเงินจอดในป่า"],
  dive: ["A coral reef just below the surface", "แนวปะการังใต้ผิวน้ำ"],
};

/** The colour block each photo stands on. */
export const GROUND: Record<Photo, string> = {
  island: "bg-marigold", boat: "bg-marigold", temple: "bg-lotus", elephants: "bg-leaf", market: "bg-lotus", trek: "bg-leaf",
  show: "bg-papaya", cooking: "bg-marigold", raft: "bg-sky", zip: "bg-leaf", atv: "bg-papaya", dive: "bg-sky",
};
