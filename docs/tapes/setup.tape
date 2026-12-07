# Records the setup walkthrough with a fake account (demo mode: nothing is
# contacted or deployed). Run from the repo root: vhs docs/tapes/setup.tape
Output docs/media/setup.gif
Output docs/media/setup.mp4

Set Shell zsh
Set FontSize 18
Set Width 1200
Set Height 960
Set Padding 28
Set Theme "Catppuccin Mocha"
Set TypingSpeed 45ms
Set WindowBar Colorful

Hide
Type "export PERMIT_RENEWER_DEMO=1 PS1='$ ' && clear"
Enter
Show

Type "npm run setup"
Sleep 400ms
Enter
Sleep 2.5s

Type "https://vppermits.com/maple-court/tenant/login"
Sleep 300ms
Enter
Type "jane@example.com"
Sleep 300ms
Enter
Type "correct-horse-battery"
Sleep 300ms
Enter
Sleep 2.5s

Type "1"
Sleep 500ms
Enter
Sleep 2s

Enter
Sleep 800ms
Enter
Sleep 3s
Screenshot docs/media/setup-qr.png
Sleep 1s
Enter
Sleep 4s
Sleep 3s
