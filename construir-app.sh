#!/usr/bin/env bash
# Constrói a app Festa para Ubuntu/Linux (AppImage + .deb).
# Uso: ./construir-app.sh   (ou duplo clique → "Executar")
set -e
cd "$(dirname "$0")"

if ! command -v npm >/dev/null 2>&1; then
  echo "ERRO: npm não encontrado. Instala o Node.js 20+ (ex.: sudo apt install nodejs npm, ou via nvm)."
  exit 1
fi

if pgrep -f "Festa.*AppImage|/opt/Festa/festa" >/dev/null 2>&1; then
  echo "AVISO: a Festa parece estar aberta. Fecha-a antes de continuar."
fi

echo "== [1/2] A instalar dependências =="
npm install --no-audit --no-fund

echo "== [2/2] A construir a app =="
if ! npm run app; then
  echo
  echo "ERRO: a construção falhou. Vê as mensagens acima."
  exit 1
fi

echo
echo "Pronto! Ficheiros em apps/desktop/release:"
ls -1 apps/desktop/release/*.AppImage apps/desktop/release/*.deb 2>/dev/null || true
echo
echo "AppImage: chmod +x Festa-*.AppImage && ./Festa-*.AppImage"
echo "   (se pedir FUSE: sudo apt install libfuse2t64   — ou libfuse2 no Ubuntu 22.04)"
echo ".deb:     sudo apt install ./apps/desktop/release/Festa-*_amd64.deb"

command -v xdg-open >/dev/null 2>&1 && xdg-open apps/desktop/release >/dev/null 2>&1 &
exit 0
