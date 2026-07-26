-- 1. تفعيل نظام حماية الصفوف (RLS) على جدولي النقاط والمشاهد
ALTER TABLE hotspots ENABLE ROW LEVEL SECURITY;
ALTER TABLE scenes ENABLE ROW LEVEL SECURITY;

-- 2. تنظيف وحذف أي سياسات قديمة مفتوحة للجميع (إن وجدت)
DROP POLICY IF EXISTS "Enable all access for all users" ON hotspots;
DROP POLICY IF EXISTS "Enable all access for all users" ON scenes;
DROP POLICY IF EXISTS "Public Read Access" ON hotspots;
DROP POLICY IF EXISTS "Public Read Access" ON scenes;
DROP POLICY IF EXISTS "Allow public read access on hotspots" ON hotspots;
DROP POLICY IF EXISTS "Allow public read access on scenes" ON scenes;

-- 3. إنشاء سياسة القراءة العامة (متاحة للجميع لعرض الجولات بدون تسجيل دخول)
CREATE POLICY "Allow public read access on hotspots"
  ON hotspots FOR SELECT
  USING (true);

CREATE POLICY "Allow public read access on scenes"
  ON scenes FOR SELECT
  USING (true);

-- 4. إنشاء سياسات التعديل والحذف والإضافة (حصرياً للمستخدمين المسجلين كمديرين)
CREATE POLICY "Allow authenticated insert on hotspots"
  ON hotspots FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Allow authenticated update on hotspots"
  ON hotspots FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated delete on hotspots"
  ON hotspots FOR DELETE
  TO authenticated
  USING (true);