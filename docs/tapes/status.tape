# Records `npm run status` with demo data. Run from the repo root: vhs docs/tapes/status.tape
Output docs/media/status.gif

Set Shell zsh
Set FontSize 18
Set Width 1200
Set Height 420
Set Padding 28
Set Theme "Catppuccin Mocha"
Set TypingSpeed 45ms
Set WindowBar Colorful

Hide
Type "export PERMIT_RENEWER_DEMO=1 PS1='$ ' && clear"
Enter
Show

Type "npm run status"
Sleep 300ms
Enter
Sleep 2.5s
Screenshot docs/media/status.png
Sleep 2s
