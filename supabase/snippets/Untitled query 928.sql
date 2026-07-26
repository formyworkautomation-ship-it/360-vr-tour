-- تعطيل قيود الأمان المحلية المعيقة لبيئة التحرير على الجداول الثلاثة
ALTER TABLE public.tours DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenes DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotspots DISABLE ROW LEVEL SECURITY;

-- منح كافة الصلاحيات (قراءة، إضافة، تعديل، حذف) للمفتاح العام المستخدم في المحرر
GRANT ALL ON TABLE public.tours TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.scenes TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.hotspots TO anon, authenticated, service_role;

-- إزالة قيد أنواع النقاط التفاعلية القديم لتمكين الأيقونات المخصصة ومضلعات التشويش
ALTER TABLE public.hotspots DROP CONSTRAINT IF EXISTS chk_hotspot_type;