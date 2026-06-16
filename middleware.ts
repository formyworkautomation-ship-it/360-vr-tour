import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  // حماية مسارات API التي تقوم بتعديل البيانات فقط
  if (request.nextUrl.pathname.startsWith("/api/")) {
    // إذا كان الطلب يحاول التعديل (POST, DELETE, PUT, PATCH)
    if (["POST", "DELETE", "PUT", "PATCH"].includes(request.method)) {
      // التحقق الأول: السماح بالمرور تلقائياً إذا كنا في بيئة التطوير المحلية
      if (process.env.NODE_ENV === "development") {
        return NextResponse.next();
      }

      // التحقق الثاني: في بيئة الإنتاج (Production)
      // يتم حظر الطلب فوراً وإرجاع خطأ 401 Unauthorized
      // TODO: في المستقبل سيتم استبدال هذا الشرط بالتحقق من (Supabase Session Token)
      return NextResponse.json(
        {
          success: false,
          error: "غير مصرح: واجهة برمجة التطبيقات (API) محمية في بيئة الإنتاج.",
        },
        { status: 401 },
      );
    }
  }

  // السماح بمرور باقي الطلبات (مثل GET لجلب البيانات والأيقونات)
  return NextResponse.next();
}

// تحسين الأداء: توجيه Next.js لتشغيل هذا الحارس فقط على مسارات الـ API
export const config = {
  matcher: "/api/:path*",
};
