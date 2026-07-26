import os

# المجلدات والامتدادات التي سيتم استبعادها لتقليل حجم الملف
EXCLUDE_DIRS = {'.git', 'node_modules', '.next', '__pycache__', 'venv', 'env', '.vscode', 'public'}
EXCLUDE_EXTS = {'.pyc', '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.mp4', '.pdf'}

OUTPUT_FILE = 'project_context.md'

def generate_context(root_dir):
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as out_file:
        out_file.write("# تفاصيل المشروع البرمجي\n\n")

        # 1. استخراج هيكل المشروع
        out_file.write("## 1. Directory Structure (هيكل المشروع)\n```text\n")
        for dirpath, dirnames, filenames in os.walk(root_dir):
            dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
            level = dirpath.replace(root_dir, '').count(os.sep)
            indent = ' ' * 4 * level
            out_file.write(f"{indent}{os.path.basename(dirpath)}/\n")
            subindent = ' ' * 4 * (level + 1)
            for f in filenames:
                if not any(f.endswith(ext) for ext in EXCLUDE_EXTS):
                    out_file.write(f"{subindent}{f}\n")
        out_file.write("```\n\n")

        # 2. استخراج الأكواد
        out_file.write("## 2. Source Code (الأكواد المصدرية)\n")
        for dirpath, dirnames, filenames in os.walk(root_dir):
            dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS]
            for filename in filenames:
                if any(filename.endswith(ext) for ext in EXCLUDE_EXTS):
                    continue

                filepath = os.path.join(dirpath, filename)
                try:
                    with open(filepath, 'r', encoding='utf-8') as f:
                        content = f.read()
                    
                    relative_path = os.path.relpath(filepath, root_dir)
                    out_file.write(f"### File: {relative_path}\n")
                    
                    # استنتاج لغة البرمجة للتنسيق
                    ext = filename.split('.')[-1] if '.' in filename else 'text'
                    out_file.write(f"```{ext}\n{content}\n```\n\n")
                except Exception as e:
                    pass

if __name__ == "__main__":
    print("جاري استخراج سياق المشروع...")
    generate_context('.')
    print(f"تم تجميع الأكواد بنجاح في ملف: {OUTPUT_FILE}")