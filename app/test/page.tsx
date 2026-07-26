"use client";

import { useEffect, useState } from "react";
import { createClient } from "../../utils/supabase/client";

export default function TestPage() {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    async function fetchTours() {
      // جلب البيانات من جدول الجولات
      const { data: tours, error: fetchError } = await supabase
        .from("tours")
        .select("*");

      if (fetchError) {
        setError(fetchError.message);
      } else {
        setData(tours);
      }
    }

    fetchTours();
  }, []);

  return (
    <div style={{ padding: "40px", direction: "rtl", fontFamily: "Arial" }}>
      <h1>اختبار الاتصال بالخادم المحلي</h1>
      <hr style={{ margin: "20px 0" }} />

      {error && (
        <div
          style={{ color: "white", backgroundColor: "red", padding: "10px" }}
        >
          حدث خطأ في الاتصال: {error}
        </div>
      )}

      {!error && !data && <p>جاري الاتصال بقاعدة البيانات لجلب البيانات...</p>}

      {data && (
        <div
          style={{
            backgroundColor: "#f4f4f4",
            padding: "20px",
            borderRadius: "5px",
          }}
        >
          <h3 style={{ color: "green" }}>✓ تم الاتصال وجلب البيانات بنجاح:</h3>
          <pre style={{ direction: "ltr", textAlign: "left", color: "black" }}>
            {JSON.stringify(data, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
