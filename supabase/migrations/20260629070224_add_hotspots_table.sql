-- إضافة جدول الهوتسبوتس
CREATE TABLE IF NOT EXISTS public.hotspots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scene_id UUID NOT NULL REFERENCES public.scenes(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'info',
    
    -- موقع الهوتسبوت في الصورة 360
    position JSONB NOT NULL,        -- مثال: {"yaw": 45.5, "pitch": -10.2}
    
    -- بيانات إضافية (scale, rotation, blur, target_scene إلخ)
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- إنشاء Index عشان البحث يكون سريع
CREATE INDEX IF NOT EXISTS idx_hotspots_scene_id ON public.hotspots(scene_id);

-- تفعيل الـ Row Level Security
ALTER TABLE public.hotspots ENABLE ROW LEVEL SECURITY;

-- منح صلاحيات أساسية (للاختبار المحلي)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hotspots TO anon, authenticated, service_role;