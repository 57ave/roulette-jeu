@echo off
:: Lancer le frontend dans un terminal séparé
start cmd /k "cd /d jeu && npm run dev"

:: Lancer le backend dans un terminal séparé
start cmd /k "cd /d backend && node index.js"
