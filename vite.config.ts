import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
// ใช้ defineConfig ของ vitest/config เพื่อให้ใส่ key `test` ได้ในไฟล์เดียว
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // สัปดาห์ 3 วัน 1: `pnpm build:profile` = build จริง (production) ที่ยังวัดด้วย React Profiler ได้
  // build ปกติ React ตัด Profiler ออก (onRender ไม่ถูกเรียก, DevTools ไม่มีเวลาให้ดู) ส่วน dev server ช้ากว่าของจริงหลายเท่า
  // เพราะมีการตรวจของ dev mode และ StrictMode render ซ้ำ · ตัวเลขที่จะเขียนใน README ต้องมาจาก build นี้
  const profiling = mode === 'profiling'
  return {
    plugins: [
      // ต้องอยู่ก่อน react() · สร้าง src/routeTree.gen.ts จากไฟล์ใน src/routes/ และแยกโค้ดของแต่ละ route ออกเป็น chunk
      tanstackRouter({ target: 'react', autoCodeSplitting: true, quoteStyle: 'single', semicolons: false }),
      react(),
      profiling && devtoolsHookStub(),
    ],
    // สัปดาห์ 3 วัน 2: dist/.vite/manifest.json บอกว่า chunk ไหน import อะไร · .size-limit.js ใช้หาว่าแต่ละหน้าโหลดไฟล์ไหนบ้าง
    build: { manifest: true },
    ...(profiling && {
      // react-dom/profiling = react-dom/client ฉบับ production ที่เปิดตัวจับเวลาของ Profiler ไว้
      resolve: { alias: [{ find: /^react-dom\/client$/, replacement: 'react-dom/profiling' }] },
      // ไม่ย่อโค้ด: ชื่อ component ใน Profiler จะเป็น ProposalRow ไม่ใช่ a, b, c (ขนาดไฟล์ของ build นี้จึงไม่ใช่ขนาดจริง)
      build: { manifest: true, outDir: 'dist-profiling', minify: false },
      // ไม่มี backend จริง → เปิด MSW ใน build นี้ด้วย (main.tsx อ่านค่านี้)
      define: { 'import.meta.env.VITE_ENABLE_MOCKS': JSON.stringify('true') },
    }),
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // สัปดาห์ 3 วัน 3: รัน test ในเขตเวลาที่อยู่หลัง UTC · ไทย (+7) และ CI (UTC) ไม่เห็นบั๊กที่แปลงวันที่ด้วยเขตเวลาของเครื่อง
      // เช่น new Date('2026-12-01') ในแอลเอคือ 30 พ.ย. 16:00 · ถ้าโค้ดลืมระบุ timeZone, test จะล้มที่นี่ก่อนผู้ใช้เจอ
      env: { TZ: 'America/Los_Angeles' },
      // สร้างข้อมูล 50,000 แถวครั้งแรกใช้เวลาพอสมควร
      testTimeout: 20_000,
    },
  }
})

/**
 * React รายงานทุก commit ให้ `window.__REACT_DEVTOOLS_GLOBAL_HOOK__` (ถ้ามีตอน react-dom โหลด)
 * ตอน dev, React Refresh สร้างตัวนี้ให้ · ใน build ไม่มีใครสร้าง ถ้าไม่ได้ติดตั้ง React DevTools
 * → ใส่ตัวเปล่าไว้ก่อน script ของแอป เพื่อให้ docs/notes/scripts/record-renders.js ใช้ได้ (??= : มี DevTools แล้วใช้ของ DevTools)
 */
function devtoolsHookStub(): Plugin {
  const stub = `window.__REACT_DEVTOOLS_GLOBAL_HOOK__ ??= {
  renderers: new Map(), supportsFiber: true,
  inject(r) { const id = this.renderers.size + 1; this.renderers.set(id, r); return id },
  onScheduleFiberRoot() {}, onCommitFiberRoot() {}, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {},
}`
  return {
    name: 'devtools-hook-stub',
    transformIndexHtml: () => [{ tag: 'script', children: stub, injectTo: 'head-prepend' }],
  }
}
