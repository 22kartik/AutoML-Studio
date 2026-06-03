import subprocess
import sys
import os
import time
import signal

def kill_port(port):
    if os.name == 'nt': # Windows
        try:
            output = subprocess.check_output(f"netstat -ano | findstr :{port}", shell=True).decode()
            for line in output.splitlines():
                if "LISTENING" in line:
                    pid = line.strip().split()[-1]
                    print(f"🧹 Cleaning up port {port} (PID {pid})...")
                    subprocess.run(f"taskkill /F /PID {pid}", shell=True, check=False)
        except Exception:
            pass

def run_all():
    print("Starting AutoML System...")
    
    kill_port(8003)
    kill_port(5173)
    
    root_dir = os.path.dirname(os.path.abspath(__file__))
    backend_dir = os.path.join(root_dir, "backend")
    frontend_dir = os.path.join(root_dir, "frontend")

    # 1. Start Backend
    print("Starting Backend (FastAPI) on port 8003...")
    backend_process = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", "8003"],
        cwd=root_dir,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )

    # 2. Start Frontend
    print("Starting Frontend (Vite) on port 5173...")
    frontend_process = subprocess.Popen(
        ["npm", "run", "dev", "--", "--host", "127.0.0.1"],
        cwd=frontend_dir,
        shell=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1
    )

    def signal_handler(sig, frame):
        print("\nShutting down servers...")
        backend_process.terminate()
        frontend_process.terminate()
        sys.exit(0)

    signal.signal(signal.SIGINT, signal_handler)

    print("\nBoth servers are starting up!")
    print("Frontend: http://127.0.0.1:5173")
    print("Backend API: http://127.0.0.1:8003")
    print("\nKeep this window open. Press Ctrl+C to stop both servers.\n")

    # Simple monitoring of outputs
    while True:
        # Check if processes are still running
        if backend_process.poll() is not None:
            print("Backend crashed! Check the logs.")
            break
        if frontend_process.poll() is not None:
            print("Frontend crashed! Check the logs.")
            break
            
        # Optional: Peek at some output
        line = backend_process.stdout.readline()
        if line and "ERROR" in line.upper():
            print(f"[Backend] {line.strip()}")
        
        line = frontend_process.stdout.readline()
        if line and "ERROR" in line.upper():
            print(f"[Frontend] {line.strip()}")
            
        time.sleep(0.1)

if __name__ == "__main__":
    run_all()
