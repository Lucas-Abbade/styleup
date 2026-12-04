@echo off
setlocal
cd /d "%~dp0"

title StyleUp - Inicializador

echo ========================================================
echo   StyleUp - Inicializando Backend e Frontend
echo ========================================================
echo.

if not exist ".env" if exist ".env.example" copy /Y ".env.example" ".env" >nul
if not exist "frontend\.env.local" if exist "frontend\.env.example" copy /Y "frontend\.env.example" "frontend\.env.local" >nul

if exist "backend\.venv\Scripts\python.exe" goto VENV_OK
echo [1/4] Criando ambiente virtual Python em backend\.venv...
python -m venv "backend\.venv"
if errorlevel 1 goto ERRO_PYTHON
echo [2/4] Instalando dependencias do backend...
"backend\.venv\Scripts\python.exe" -m pip install -r "backend\requirements.txt"
goto CHECK_NODE

:VENV_OK
echo [1/4] Ambiente virtual do backend encontrado.

:CHECK_NODE
if exist "frontend\node_modules" goto NODE_OK
echo [2/4] Instalando dependencias do frontend...
pushd "frontend"
call npm.cmd install
popd
goto START_SERVERS

:NODE_OK
echo [2/4] Dependencias do frontend encontradas.

:START_SERVERS
echo [3/4] Reiniciando portas 8000 e 5173 (caso haja processos antigos)...
for /f "tokens=5" %%p in ('netstat -aon ^| findstr ":8000 " ^| findstr "LISTENING"') do taskkill /F /PID %%p >nul 2>nul
for /f "tokens=5" %%p in ('netstat -aon ^| findstr ":5173 " ^| findstr "LISTENING"') do taskkill /F /PID %%p >nul 2>nul

echo [4/4] Iniciando Backend FastAPI (8000) e Frontend Vite (5173)...
start "StyleUp - Backend" /D "%~dp0backend" cmd /k ".venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000 --env-file ..\.env"
start "StyleUp - Frontend" /D "%~dp0frontend" cmd /k "npm.cmd run dev"

echo.
echo Aguardando o servidor iniciar para abrir o navegador...
timeout /t 3 /nobreak >nul
start "" "http://localhost:5173"

echo.
echo ========================================================
echo   Servidores iniciados em duas janelas separadas:
echo   - Frontend: http://localhost:5173
echo   - Backend:  http://localhost:8000/docs
echo ========================================================
echo.
pause
exit /b 0

:ERRO_PYTHON
echo [ERRO] Falha ao criar o ambiente virtual Python. Verifique se o Python esta instalado.
pause
exit /b 1
