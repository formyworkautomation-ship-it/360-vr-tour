-- 1. إضافة الفهارس لتسريع الاستعلامات وتفادي مشاكل الأداء عند الحذف
CREATE INDEX idx_scenes_tour_id ON public.scenes(tour_id);
CREATE INDEX idx_hotspots_scene_id ON public.hotspots(scene_id);
CREATE INDEX idx_hotspots_target_scene_id ON public.hotspots(target_scene_id);

-- 2. إضافة قيد لضمان إدخال أنواع الهوتسبوت الصحيحة فقط (يمنع البيانات العشوائية)
ALTER TABLE public.hotspots 
ADD CONSTRAINT chk_hotspot_type CHECK (type IN ('arrow', 'info', '3d-blur'));

-- 3. تفعيل الحماية (RLS) كممارسة هندسية أساسية
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hotspots ENABLE ROW LEVEL SECURITY;