// หลัง login จะพากลับไปหน้าที่ผู้ใช้ตั้งใจเปิด (?redirect=/proposals?status=...) · ค่านี้มาจาก URL = ใครก็แต่งได้
//
// open redirect: ลิงก์ https://ของเรา/login?redirect=https://ของปลอม ดูน่าเชื่อเพราะโดเมนแรกเป็นของเราจริง
// ผู้ใช้ login สำเร็จแล้วถูกส่งไปหน้าปลอมที่หน้าตาเหมือนเดิม ขอให้ "login อีกครั้ง" แล้วเก็บรหัสผ่าน
//
// TanStack Router กันให้แค่บางส่วน: บล็อก `javascript:` และ `//evil` แต่ `https://evil.example` ถือเป็น
// "ลิงก์ภายนอก" ที่ตั้งใจ → reload ไปเลย · router ไม่รู้ว่าค่านี้มาจากผู้ใช้ หน้าที่ตรวจจึงเป็นของเรา

const ORIGIN = 'http://app.invalid'

/** ปลายทางที่ปลอดภัย: path ในแอปนี้เท่านั้น · อย่างอื่นทั้งหมดได้ fallback */
export function safeRedirect(target: unknown, fallback = '/'): string {
  if (typeof target !== 'string' || !target.startsWith('/')) return fallback
  let url: URL
  try {
    // ให้ parser ของเบราว์เซอร์ตัดสิน ไม่เขียน regex เอง: มันตัด tab/ขึ้นบรรทัดทิ้ง และอ่าน `\` เป็น `/`
    // "/\\evil.example" กับ "/\t/evil.example" จึงกลายเป็น //evil.example (ลิงก์ไปโดเมนอื่น) ทั้งที่ขึ้นต้นด้วย "/" ตัวเดียว
    url = new URL(target, ORIGIN)
  } catch {
    return fallback
  }
  if (url.origin !== ORIGIN) return fallback
  // origin ผ่านแล้วก็ยังไม่พอ: "/..//evil.example" → parser ตัด ".." ออกเหลือ pathname "//evil.example"
  // ซึ่งเป็น origin เดิมตอน parse แต่พอส่งต่อเป็นข้อความ "//evil.example" เบราว์เซอร์อ่านเป็นโดเมนอื่น
  // (test เจอตอนเขียน ดู notes วัน 4 หัวข้อ "เรื่องที่ไม่คาดคิด")
  if (url.pathname.startsWith('//')) return fallback
  // กลับมาหน้า login เองไม่มีประโยชน์ และ login แล้ว beforeLoad ของหน้านั้นจะ redirect ซ้ำ
  if (url.pathname === '/login') return fallback
  return url.pathname + url.search + url.hash
}
