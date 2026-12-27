// แก้ข้อความและค่าของงานได้ที่ไฟล์นี้
export const CONFIG = {
  brand: 'Buga Buga NLP Wonder Brain',
  camera: 'user',         // 'user' = กล้องหน้า, 'environment' = กล้องหลัง (หรือเปิดลิงก์ด้วย ?cam=back)
  autoShoot: true,        // ยกมือค้างแล้วนับถอยหลังถ่ายให้เอง
  countdown: 3,
  maxPeople: 2,           // คนที่ยกมือสั่งถ่ายได้พร้อมกัน ส่วนในภาพถ่ายได้มากกว่านี้ (ดู group.js)
  faceLight: .66,         // ความสว่างใบหน้าที่ต้องการ (0-1) ระบบปรับให้เองตามแสงจริง
  maxLight: 3,            // เพิ่มแสงได้มากสุดกี่เท่าเมื่อห้องมืด (ปรับทั้งภาพ มากไปห้องจะขาว)
  smoothSkin: .4,         // ผิวเนียน (0 = ไม่แต่ง, 1 = มากสุด)
  crisp: 1,               // ความคมของตัวคน (0 = ไม่เพิ่ม, 1.5 = คมมาก)
  vivid: 1.14,            // ความสดของสี (1 = เท่าเดิม)
  idleResetSeconds: 90,   // หน้าภาพกลับหน้าแรกเองเมื่อไม่มีใครแตะ (0 = ปิด)
  visionBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14',
  // lite = 5.8 MB โหลดเร็ว / full = 9.4 MB (เปลี่ยนคำว่า lite เป็น full ทั้งสองจุด)
  groupModel: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
  poseModel: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};

// ฉากให้เลือกก่อนถ่าย: เปลี่ยนรูปได้โดยวางไฟล์ใน assets แล้วแก้ชื่อ (แนะนำ 2000x1125 .webp)
// thumb = รูปเล็กในหน้าเลือก, center = จุดกึ่งกลางที่ใช้ครอป (0-1)
// logo = ตำแหน่งโลโก้ที่ฝังในรูป [ซ้าย, บน, กว้าง, สูง] เป็นสัดส่วน ไม่ต้องใส่ถ้ารูปไม่มีโลโก้
export const SCENES = [
  { id: 'crystal', name: 'ถ้ำคริสตัล', img: 'cave.webp', thumb: 'thumb-crystal.webp', center: .57, logo: [.462, 0, .238, .38] },
  { id: 'lava', name: 'ถ้ำลาวา', img: 'scene-lava.webp', thumb: 'thumb-lava.webp', center: .57, logo: [.462, 0, .238, .38] },
  { id: 'jungle', name: 'ถ้ำมรกต', img: 'scene-jungle.webp', thumb: 'thumb-jungle.webp', center: .57, logo: [.462, 0, .238, .38] },
  { id: 'candy', name: 'ถ้ำกุหลาบ', img: 'scene-candy.webp', thumb: 'thumb-candy.webp', center: .57, logo: [.462, 0, .238, .38] },
];

// ตำแหน่งตัวละคร เป็นสัดส่วนของภาพ: x = กึ่งกลาง, foot = ระดับเท้า, h = ความสูง, front = ยืนหน้าคน
export const CAST = {
  // แนวตั้ง: ยืนเรียงหน้ากรอบด้านล่าง / แนวนอน: ยืนบนกรอบสองข้าง จึงไม่บังหน้าใคร
  portrait: [
    { id: 'grey', x: .865, foot: .988, h: .225, front: true },
    { id: 'orange', x: .13, foot: .988, h: .175, front: true },
    { id: 'blue', x: .385, foot: .988, h: .16, front: true },
    { id: 'pink', x: .62, foot: .988, h: .16, front: true },
  ],
  landscape: [
    { id: 'grey', x: .925, foot: .655, h: .42, front: true },
    { id: 'orange', x: .073, foot: .635, h: .33, front: true },
    { id: 'blue', x: .078, foot: .975, h: .29, front: true },
    { id: 'pink', x: .925, foot: .975, h: .29, front: true },
  ],
  homeWide: [
    { id: 'grey', x: .885, foot: .86, h: .54 },
    { id: 'orange', x: .105, foot: .85, h: .41 },
    { id: 'blue', x: .235, foot: .975, h: .38, front: true },
    { id: 'pink', x: .765, foot: .975, h: .37, front: true },
  ],
  home: [
    { id: 'grey', x: .74, foot: .74, h: .35 },
    { id: 'orange', x: .25, foot: .72, h: .26 },
    { id: 'blue', x: .27, foot: .865, h: .24, front: true },
    { id: 'pink', x: .73, foot: .865, h: .23, front: true },
  ],
};
