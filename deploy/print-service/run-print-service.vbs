Dim fso, dirPath, shell
Set fso = CreateObject("Scripting.FileSystemObject")
dirPath = fso.GetParentFolderName(WScript.ScriptFullName)
Set shell = CreateObject("WScript.Shell")
shell.Run "cmd.exe /c ""set NO_PAUSE=1&& call """ & dirPath & "\start.bat""""" , 0, False
