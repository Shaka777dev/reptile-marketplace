import type { Scene } from "@/config/scenes";
import type { Lang } from "@/lib/i18n";

type Pair = [string, string];
type Act = { tab: string; h1: string; tour: string; price: number };
type Words = "tryIt" | "applyNow" | "each" | "sees" | "opSees" | "list" | "places" | "dayTotal" | "you" | "isPaid" | "booked" | "chatEnd" | "viaStripe" | "viaQr" | "photoNote" | "pricing" | "login" | "apply" | "wa" | "other" | "sub" | "free" | "try" | "day" | "left" | "full" | "guests" | "less" | "more" | "pay" | "fee" | "fullMsg" | "again"
  | "chatH" | "chatP" | "now" | "withUs" | "times" | "got" | "gotNote" | "stepH" | "payH" | "payP" | "priceH" | "sales" | "starter" | "pro" | "sDetail" | "pDetail" | "best" | "zero" | "more2" | "ops" | "formH" | "formP" | "terms" | "privacy" | "opTerms" | "home" | "contact" | "cookies";
export type Copy = Record<Words, string> & {
  acts: Record<Scene, Act>; days: string[]; chat: [string, string, 0 | 1][]; rows: Pair[]; steps: Pair[];
  f: Record<"name" | "phone" | "email" | "hint" | "message" | "send" | "sending", string>;
};

/** Homepage words, English and Thai side by side. Have a native speaker review the Thai before changing it. */
export const COPY: Record<Lang, Copy> = {
    en: {
        tryIt: "Try a booking", applyNow: "Apply online", each: "{price} per person", sees: "What your customer sees", opSees: "What you see", list: "Guest list, {day}", places: "{n} of 12 places taken", dayTotal: "Paid for {day}", you: "You, just now", isPaid: "Paid",
        booked: "Booked for {day}, {n} guests. The confirmation goes out by email.", chatEnd: "2 hours 46 minutes, and no booking.", viaStripe: "Through your own Stripe account", viaQr: "Straight to your bank account, by QR code",
        photoNote: "Example tour, price and photo. No real payment.",
        pricing: "Pricing", login: "Operator login", apply: "Get your booking page", wa: "WhatsApp us",
        other: "Something else? Ask us", acts: {
            island: { tab: "Islands", h1: "Every seat paid before the boat leaves", tour: "Krabi islands by longtail boat", price: 2500 },
            temple: { tab: "Temples", h1: "Every traveller paid before the temple opens", tour: "Bangkok temples by river", price: 1900 },
            elephants: { tab: "Elephants", h1: "Every visitor paid before feeding time", tour: "Elephant day visit", price: 2200 },
            market: { tab: "Markets", h1: "Every guest paid before the market wakes up", tour: "Floating market and street food", price: 1300 },
            trek: { tab: "Jungle", h1: "Every hiker paid before the boots are on", tour: "Jungle trek and waterfall", price: 1800 },
            show: { tab: "Shows", h1: "Every ringside seat paid before the bell", tour: "Muay Thai night", price: 1500 },
            cooking: { tab: "Cooking", h1: "Every cook paid before the wok is hot", tour: "Thai cooking class", price: 1200 },
            raft: { tab: "Rafting", h1: "Every place paid before the raft sets off", tour: "Bamboo rafting on the river", price: 1700 },
            zip: { tab: "Zipline", h1: "Every harness paid before the first jump", tour: "Canopy zipline", price: 2000 },
            atv: { tab: "ATV", h1: "Every rider paid before the engines start", tour: "Jungle ATV ride", price: 1600 },
            dive: { tab: "Diving", h1: "Every diver paid before the tanks are full", tour: "Two fun dives", price: 3500 },
        },
        sub: "Your own booking page for whatever you run, on the water, in the jungle or in the kitchen. Tourists pick a day and pay by card, Apple Pay or PromptPay. The money goes straight to your account.",
        free: "No monthly fee on Starter. You pay {rate}% when a customer pays you.",
        try: "What do you run?", day: "Day", days: ["Friday", "Saturday", "Sunday"], left: "{n} left", full: "Full",
        guests: "Guests", less: "One guest fewer", more: "One guest more", pay: "Pay {amount}",
        fee: "Our {rate}% fee is {fee}, on your monthly invoice. Stripe's card fee is separate.",
        fullMsg: "This day is full, so it closes by itself. Nobody can overbook it.", again: "Start again",
        chatH: "One booking used to take all evening",
        chatP: "Same customer, same trip. First a typical chat, then what reaches you when they book on your page.",
        now: "In chat", withUs: "On your booking page", times: "Example conversation",
        chat: [["19:02", "Hi, is Saturday still available? 4 people", 0], ["19:40", "Let me check and get back to you", 1], ["20:15", "Yes, 4 people OK", 1], ["20:16", "Great! Can I pay by card?", 0], ["20:31", "Sorry, bank transfer or cash only", 1], ["20:33", "I don't have a Thai bank account", 0], ["20:50", "OK, pay cash in the morning", 1], ["21:48", "We'll think about it, thanks", 0]],
        got: "New booking, paid", rows: [["Guest", "Anna, 4 people"], ["Tour", "{tour}"], ["Day", "Saturday"], ["Paid by card", "{total}"], ["Places left", "0, day closed"]],
        gotNote: "Anna has her confirmation by email. Your guest list is up to date.",
        stepH: "From application to first booking",
        steps: [["Apply online", "It takes about 3 minutes. You need a valid tourism licence and insurance."], ["We set up your page", "Your logo, colours, tours, photos and prices."], ["Connect your payments", "Your own Stripe account for cards, and your PromptPay number."], ["Share one link", "Put it on Facebook, Google Maps, LINE and WhatsApp."]],
        payH: "They pay the way they pay at home", payP: "The money goes straight to you. We never hold it.",
        priceH: "What would it cost you?", sales: "Your online sales in a month", starter: "Starter", pro: "Pro",
        sDetail: "{rate}% per paid booking, no monthly fee", pDetail: "{rate}% per paid booking, plus {fee} a month", best: "Cheaper for you",
        zero: "No bookings that month? Starter costs nothing.", more2: "See full pricing",
        ops: "Book with our operators", formH: "Ask us anything", formP: "Want to see it with your own tours first? Send a message and we'll get back to you.",
        f: { name: "Name", phone: "Phone", email: "Email", hint: "Phone or email, whichever you prefer.", message: "Message", send: "Send message", sending: "Sending…" },
        terms: "Booking terms", privacy: "Privacy", opTerms: "Operator terms", home: "Home", contact: "Contact", cookies: "Cookie settings",
    },
    th: {
        tryIt: "ลองจอง", applyNow: "สมัครออนไลน์", each: "คนละ {price}", sees: "หน้าที่ลูกค้าเห็น", opSees: "หน้าที่ร้านเห็น", list: "รายชื่อลูกค้า วัน{day}", places: "จองแล้ว {n} จาก 12 ที่", dayTotal: "รับเงินแล้ว วัน{day}", you: "คุณ เมื่อสักครู่", isPaid: "จ่ายแล้ว",
        booked: "จองแล้ว วัน{day} {n} คน ระบบส่งอีเมลยืนยันให้ลูกค้า", chatEnd: "2 ชั่วโมง 46 นาที แต่ยังไม่ได้การจอง", viaStripe: "ผ่านบัญชี Stripe ของร้านเอง", viaQr: "เข้าบัญชีธนาคารโดยตรง ด้วย QR",
        photoNote: "ทัวร์ ราคา และรูปเป็นตัวอย่าง ไม่มีการจ่ายเงินจริง",
        pricing: "ราคา", login: "เข้าสู่ระบบ", apply: "สมัครหน้าจองของคุณ", wa: "ทัก WhatsApp",
        other: "กิจกรรมอื่น? สอบถามเราได้", acts: {
            island: { tab: "เกาะ", h1: "รับเงินครบทุกที่นั่ง ก่อนเรือออก", tour: "เที่ยวเกาะกระบี่ด้วยเรือหางยาว", price: 2500 },
            temple: { tab: "วัด", h1: "รับเงินครบทุกคน ก่อนวัดเปิด", tour: "เที่ยววัดริมแม่น้ำ กรุงเทพฯ", price: 1900 },
            elephants: { tab: "ช้าง", h1: "รับเงินครบทุกคน ก่อนถึงเวลาป้อนช้าง", tour: "เยี่ยมช้าง เต็มวัน", price: 2200 },
            market: { tab: "ตลาดน้ำ", h1: "รับเงินครบทุกคน ก่อนตลาดเปิด", tour: "ตลาดน้ำและสตรีทฟู้ด", price: 1300 },
            trek: { tab: "เดินป่า", h1: "รับเงินครบทุกคน ก่อนออกเดินป่า", tour: "เดินป่าและน้ำตก", price: 1800 },
            show: { tab: "โชว์", h1: "รับเงินครบทุกที่นั่ง ก่อนระฆังยกแรก", tour: "มวยไทยรอบค่ำ", price: 1500 },
            cooking: { tab: "ทำอาหาร", h1: "รับเงินครบทุกคน ก่อนกระทะร้อน", tour: "คลาสทำอาหารไทย", price: 1200 },
            raft: { tab: "ล่องแพ", h1: "รับเงินครบทุกที่นั่ง ก่อนแพออก", tour: "ล่องแพไม้ไผ่", price: 1700 },
            zip: { tab: "ซิปไลน์", h1: "รับเงินครบทุกคน ก่อนโหนสลิง", tour: "ซิปไลน์กลางป่า", price: 2000 },
            atv: { tab: "ATV", h1: "รับเงินครบทุกคน ก่อนสตาร์ตเครื่อง", tour: "ขับ ATV ลุยป่า", price: 1600 },
            dive: { tab: "ดำน้ำลึก", h1: "รับเงินครบทุกคน ก่อนลงดำน้ำ", tour: "ดำน้ำลึก 2 ไดฟ์", price: 3500 },
        },
        sub: "หน้าจองของร้านคุณเอง จะพาเที่ยวทะเล เข้าป่า หรือสอนทำอาหารก็ได้ ลูกค้าเลือกวันแล้วจ่ายด้วยบัตร Apple Pay หรือพร้อมเพย์ เงินเข้าบัญชีร้านโดยตรง",
        free: "แพ็กเกจ Starter ไม่มีค่ารายเดือน จ่ายเพียง {rate}% เมื่อลูกค้าจ่ายเงินให้คุณแล้ว",
        try: "คุณทำทัวร์แบบไหน", day: "วัน", days: ["ศุกร์", "เสาร์", "อาทิตย์"], left: "ว่าง {n}", full: "เต็ม",
        guests: "จำนวนคน", less: "ลดหนึ่งคน", more: "เพิ่มหนึ่งคน", pay: "จ่าย {amount}",
        fee: "ค่าบริการของเรา {rate}% คือ {fee} รวมในใบแจ้งหนี้รายเดือน ค่าธรรมเนียมบัตรของ Stripe คิดแยก",
        fullMsg: "วันนี้เต็มแล้ว ระบบปิดรับจองวันนี้ให้เอง ไม่มีจองเกิน", again: "เริ่มใหม่",
        chatH: "เมื่อก่อน จองครั้งเดียวคุยกันทั้งคืน",
        chatP: "ลูกค้าคนเดียวกัน ทริปเดียวกัน เริ่มจากแชทที่เจอบ่อย แล้วดูสิ่งที่คุณได้รับเมื่อลูกค้าจองผ่านหน้าของคุณ",
        now: "ในแชท", withUs: "บนหน้าจองของคุณ", times: "บทสนทนาตัวอย่าง",
        chat: [["19:02", "สวัสดีค่ะ วันเสาร์ยังว่างไหม 4 คน", 0], ["19:40", "ขอเช็กก่อนนะครับ", 1], ["20:15", "ว่างครับ 4 ที่ได้", 1], ["20:16", "ดีเลย จ่ายด้วยบัตรได้ไหม", 0], ["20:31", "ขอโทษครับ รับแค่โอนกับเงินสด", 1], ["20:33", "ไม่มีบัญชีธนาคารไทยค่ะ", 0], ["20:50", "งั้นจ่ายเงินสดตอนเช้าก็ได้ครับ", 1], ["21:48", "ขอคิดดูก่อนนะคะ ขอบคุณค่ะ", 0]],
        got: "มีการจองใหม่ จ่ายแล้ว", rows: [["ลูกค้า", "Anna 4 คน"], ["ทัวร์", "{tour}"], ["วัน", "เสาร์"], ["จ่ายด้วยบัตร", "{total}"], ["ที่ว่างเหลือ", "0 ปิดรับจองแล้ว"]],
        gotNote: "Anna ได้รับอีเมลยืนยันแล้ว และรายชื่อลูกค้าของคุณอัปเดตแล้ว",
        stepH: "จากสมัคร จนถึงการจองครั้งแรก",
        steps: [["สมัครออนไลน์", "ใช้เวลาประมาณ 3 นาที ต้องมีใบอนุญาตนำเที่ยวและประกันที่ยังไม่หมดอายุ"], ["เราจัดหน้าให้คุณ", "โลโก้ สี ทัวร์ รูป และราคาของร้าน"], ["เชื่อมต่อการรับเงิน", "บัญชี Stripe ของร้านสำหรับบัตร และเบอร์พร้อมเพย์"], ["แชร์ลิงก์เดียว", "ใส่ใน Facebook, Google Maps, LINE และ WhatsApp"]],
        payH: "ลูกค้าจ่ายแบบที่คุ้นเคย", payP: "เงินเข้าร้านโดยตรง เราไม่ถือเงินของคุณ",
        priceH: "คุณจะจ่ายเท่าไร", sales: "ยอดขายออนไลน์ต่อเดือน", starter: "Starter", pro: "Pro",
        sDetail: "{rate}% ต่อการจองที่จ่ายแล้ว ไม่มีค่ารายเดือน", pDetail: "{rate}% ต่อการจองที่จ่ายแล้ว บวก {fee} ต่อเดือน", best: "ถูกกว่าสำหรับคุณ",
        zero: "เดือนไหนไม่มีการจอง Starter ไม่เสียเงิน", more2: "ดูราคาทั้งหมด",
        ops: "จองกับร้านของเรา", formH: "สอบถามเราได้เลย", formP: "อยากเห็นหน้าจองกับทัวร์ของคุณก่อนไหม ส่งข้อความมา แล้วเราจะติดต่อกลับ",
        f: { name: "ชื่อ", phone: "โทรศัพท์", email: "อีเมล", hint: "ใส่เบอร์โทรหรืออีเมลอย่างใดอย่างหนึ่ง", message: "ข้อความ", send: "ส่งข้อความ", sending: "กำลังส่ง…" },
        terms: "เงื่อนไขการจอง", privacy: "ความเป็นส่วนตัว", opTerms: "เงื่อนไขสำหรับร้าน", home: "หน้าแรก", contact: "ติดต่อเรา", cookies: "ตั้งค่าคุกกี้",
    },
};

export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ""));
export const baht = (n: number) => "฿" + Math.round(n).toLocaleString("en-US");
