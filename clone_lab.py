import sys
import subprocess


def main():
    subprocess.run([sys.executable, "scripts/optimize_lab.py"], check=True)


if __name__ == "__main__":
    main()
