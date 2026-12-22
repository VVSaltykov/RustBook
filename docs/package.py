"""Refresh the standalone demo archive served from RustBook."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
example = root / 'example'
services = (root / 'compose.yaml').read_text().split('  taskbook:\n',1)[1].split('  postgres:\n',1)[0]
compose = ('name: taskbook-demo\nservices:\n  taskbook:\n' + services.replace('    profiles: [app]\n','')
           + 'volumes:\n  taskdata:\nnetworks:\n  tasks:\n')
guide = """# Taskbook
Распакуйте архив. Из директории с compose.yaml запустите
docker compose up -d --build
Дождитесь ответа http://127.0.0.1:9090/ready и откройте http://127.0.0.1:9090.
Для теста HTTP из этой папки выполните node tests/taskbook.mjs (Node 22+).
Остановка с сохранением данных — docker compose down.
В этом архиве только учебное приложение с отдельной базой, профиль app уже включён.
В командах из полной книги можно опустить --profile app. Не запускайте две копии на одном порту.
Используйте учебные логины и пароли. Для локального обучения, не для публичного сервера.
"""
files={'compose.yaml':compose, 'README.md':guide, 'tests/taskbook.mjs':(root/'tests/taskbook.mjs').read_text()}
for item in ['Cargo.toml','Cargo.lock','Dockerfile','build.rs','.dockerignore','src/*.rs','public/*.html','migrations/*.sql']:
    for path in sorted(example.glob(item)):
        files[str(path.relative_to(root))]=path.read_text()
with ZipFile(root/'dist/Taskbook.zip','w') as archive:
    for name,value in files.items():
        archive.writestr(ZipInfo('Taskbook/'+name),value,compress_type=ZIP_DEFLATED)
