import os
import re

def universal_master_automator():
    # استثناء المجلدات الثقيلة لأي بيئة عمل (Node, Python, React, etc.)
    exclude_dirs = {
        '.git', '__pycache__', 'node_modules', '.next', 'test-results', 
        'playwright-report', '.venv', 'venv', 'env', 'dist', 'build', '.expo'
    }

    # 1. تحديث خريطة ملفات المشروع
    with open("PROJECT_LOG.md", "w", encoding="utf-8") as f:
        f.write("# Universal Project Reference Log\n\n## Structure\n")
        for root, dirs, files in os.walk("."):
            dirs[:] = [d for d in dirs if d not in exclude_dirs]
            level = root.replace(".", "").count(os.sep)
            f.write(f"{'  ' * level}- {os.path.basename(root)}/\n")
            for file in files:
                f.write(f"{'  ' * (level + 1)}- {file}\n")

    # 2. قراءة قاعدة البيانات بشكل عام (SQL أو Python Models)
    schema_content = "# Database Schema Reference\n\n"
    found_db = False
    
    for root, dirs, files in os.walk("."):
        dirs[:] = [d for d in dirs if d not in exclude_dirs]
        for file in files:
            # البحث عن ملفات SQL أياً كان مكانها
            if file.endswith(".sql"):
                found_db = True
                sql_path = os.path.join(root, file)
                with open(sql_path, "r", encoding="utf-8") as f:
                    content = f.read()
                    tables = re.findall(r"create table\s+(?:public\.)?([a-zA-Z0-9_]+)", content, re.IGNORECASE)
                    schema_content += f"## Source (SQL): {sql_path}\n"
                    if tables:
                        for t in tables:
                            schema_content += f"- Table: {t}\n"
                    else:
                        schema_content += "- لم يتم التعرف على جداول صريحة.\n"
                    schema_content += "\n"
                    
            # البحث عن ملفات Python Models (للمشاريع الأخرى)
            elif file.endswith(("_models.py", "models.py")):
                found_db = True
                py_path = os.path.join(root, file)
                with open(py_path, "r", encoding="utf-8") as f:
                    content = f.read()
                    # استخراج الكلاسات التي تمثل جداول
                    classes = re.findall(r"class\s+([a-zA-Z0-9_]+)\(.*\):", content)
                    schema_content += f"## Source (Python Models): {py_path}\n"
                    if classes:
                        for c in classes:
                            schema_content += f"- Model: {c}\n"
                    else:
                        schema_content += "- لم يتم التعرف على فئات (Classes) صريحة.\n"
                    schema_content += "\n"

    if not found_db:
        schema_content += "لم يتم العثور على أي ملفات قاعدة بيانات (SQL أو Models) في هذا المشروع.\n"

    with open("DB_SCHEMA.md", "w", encoding="utf-8") as f:
        f.write(schema_content)
        
    print("تمت المزامنة الشاملة بنجاح! السجل جاهز للعمل على هذا المشروع.")

if __name__ == "__main__":
    universal_master_automator()