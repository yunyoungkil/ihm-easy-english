# 콘솔 창 없이 자식 프로그램을 띄우는 실행기: 바탕화면 아이콘이 pythonw로 이 파일을 열면 node가 검은 명령 창 없이 돈다(2026-12-15).
# CREATE_NO_WINDOW(0x08000000)만 쓴다. DETACHED_PROCESS는 콘솔이 없어져 자식 콘솔 프로그램마다 새 창이 생긴다(12/15 실측).
import os
import subprocess
import sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
subprocess.Popen(sys.argv[1:], cwd=root, creationflags=0x08000000, close_fds=True,
                 stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
