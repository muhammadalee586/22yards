import os
from pathlib import Path
import subprocess
import sys

BASE_DIR = Path(__file__).resolve().parent


def main() -> None:
    database_url = os.environ.get('DATABASE_URL', '').strip()
    if not database_url:
        print('DATABASE_URL not set; skipping migrate and seed_sample_data.')
        return

    for command in (
        [sys.executable, 'manage.py', 'migrate', '--noinput'],
        [sys.executable, 'manage.py', 'seed_sample_data'],
    ):
        subprocess.run(command, cwd=BASE_DIR, check=True)


if __name__ == '__main__':
    main()
