@echo off
chcp 65001 >nul
setlocal
rem 경북 초특 면접 인출노트: 더블클릭하면 최신 내용을 받고(git pull) 서버를 켠 뒤 브라우저를 열어요.
rem 최신판을 받지 못해도(인터넷 끊김·권한 문제 등) 지금 있는 판으로 그대로 열어요.
cd /d "%~dp0"
title 경북 초특 면접 인출노트

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js가 설치되어 있지 않아요.
  echo  https://nodejs.org 에서 LTS 버전을 설치한 뒤 이 파일을 다시 눌러 주세요.
  echo.
  pause
  exit /b 1
)

if exist ".git" (
  where git >nul 2>nul
  if not errorlevel 1 (
    echo  최신 내용을 확인하고 있어요...
    set GIT_TERMINAL_PROMPT=0
    git pull --ff-only
    if errorlevel 1 (
      echo.
      echo  최신 내용을 받지 못했어요. 지금 있는 판으로 열어요.
      echo  ^(인터넷 연결, GitHub 로그인, 폴더 쓰기 권한을 확인해 보세요^)
    )
  ) else (
    echo  git이 없어서 업데이트는 건너뛰고 열어요.
  )
) else (
  echo  git으로 받은 폴더가 아니라서 업데이트는 건너뛰고 열어요.
)

echo.
node tools\serve.mjs --open
echo.
echo  서버가 멈췄어요. 이 창을 닫아도 돼요.
pause
