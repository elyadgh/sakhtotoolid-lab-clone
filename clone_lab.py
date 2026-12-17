import os
import sys
import subprocess

mode = os.environ.get("RUN_MODE", "optimize")
if mode == "inspect":
    subprocess.run([sys.executable, "scripts/inspect_dom.py"], check=True)
elif mode == "optimize":
    subprocess.run([sys.executable, "scripts/optimize_lab.py"], check=True)
else:
    print("Unknown mode:", mode)
