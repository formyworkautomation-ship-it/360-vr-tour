import os
import zipfile
from datetime import datetime

def create_project_snapshot():
    # تحديد المسار الحالي واسم مجلد الحفظ
    current_dir = os.getcwd()
    backup_folder = os.path.join(current_dir, "_snapshots")
    
    if not os.path.exists(backup_folder):
        os.makedirs(backup_folder)

    # إنشاء اسم الملف بناءً على الوقت والتاريخ
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    zip_filename = os.path.join(backup_folder, f"snapshot_{timestamp}.zip")

    # المجلدات الممنوع نسخها (لتخفيف الحجم وتسريع العملية)
    ignored_folders = {'node_modules', '.next', '.git', '_snapshots'}

    print(f"بدأ إنشاء اللقطة الهندسية: {zip_filename}")
    
    with zipfile.ZipFile(zip_filename, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(current_dir):
            # استبعاد المجلدات غير المطلوبة
            dirs[:] = [d for d in dirs if d not in ignored_folders]
            
            for file in files:
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, current_dir)
                zipf.write(file_path, arcname)

    print(f"تم الحفظ بنجاح! مسار اللقطة: {zip_filename}")

if __name__ == "__main__":
    create_project_snapshot()