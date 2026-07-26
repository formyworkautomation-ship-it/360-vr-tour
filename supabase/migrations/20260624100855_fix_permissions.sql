-- تعطيل نظام حماية الأسطر مؤقتاً لتسهيل الاختبار المحلي
ALTER TABLE public.tours DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenes DISABLE ROW LEVEL SECURITY;

-- منح صلاحيات القراءة الكاملة للمتصفح (المستخدم العام والمسجل)
GRANT SELECT ON public.tours TO anon, authenticated;
GRANT SELECT ON public.scenes TO anon, authenticated;