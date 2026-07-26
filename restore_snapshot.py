import os
import shutil
import zipfile
import glob

def restore_latest_snapshot():
    # تحديد المسار الحالي ومجلد اللقطات
    current_dir = os.getcwd()
    backup_folder = os.path.join(current_dir, "_snapshots")
    
    if not os.path.exists(backup_folder):
        print("خطأ: مجلد اللقطات _snapshots غير موجود.")
        return

    # العثور على أحدث ملف مضغوط في المجلد
    list_of_files = glob.glob(os.path.join(backup_folder, '*.zip'))
    if not list_of_files:
        print("خطأ: لا توجد لقطات محفوظة للاسترجاع.")
        return
    
    # اختيار الملف الأحدث بناءً على وقت الإنشاء
    latest_file = max(list_of_files, key=os.path.getctime)
    print(f"جاري استرجاع اللقطة الأحدث: {os.path.basename(latest_file)}")

    # المجلدات والملفات الممنوع حذفها أثناء التنظيف
    ignored_items = {'node_modules', '.next', '.git', '_snapshots', 'take_snapshot.py', 'restore_snapshot.py'}

    # الخطوة 1: التنظيف الجراحي الآلي
    print("جاري تنظيف بيئة العمل من الأكواد الحالية...")
    for item in os.listdir(current_dir):
        if item in ignored_items:
            continue
        
        item_path = os.path.join(current_dir, item)
        try:
            if os.path.isfile(item_path):
                os.remove(item_path)
            elif os.path.isdir(item_path):
                shutil.rmtree(item_path)
        except Exception as e:
            print(f"فشل في حذف {item}: {e}")

    # الخطوة 2: فك الضغط والاستبدال
    print("جاري فك الضغط واستعادة الملفات المستقرة...")
    try:
        with zipfile.ZipFile(latest_file, 'r') as zip_ref:
            zip_ref.extractall(current_dir)
        print("تم الاسترجاع بنجاح! بيئة العمل عادت لنقطة الاستقرار ويمكنك استئناف العمل الآن.")
    except Exception as e:
        print(f"حدث خطأ أثناء فك الضغط: {e}")

if __name__ == "__main__":
    restore_latest_snapshot()