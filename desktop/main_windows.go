package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

var (
	user32           = syscall.NewLazyDLL("user32.dll")
	shell32          = syscall.NewLazyDLL("shell32.dll")
	procMessageBox   = user32.NewProc("MessageBoxW")
	procMetrics      = user32.NewProc("GetSystemMetrics")
	procShellExecute = shell32.NewProc("ShellExecuteW")
)

const webview2Download = "https://go.microsoft.com/fwlink/p/?LinkId=2124703"

func messageBox(title, text string, flags uintptr) int {
	t, _ := syscall.UTF16PtrFromString(title)
	m, _ := syscall.UTF16PtrFromString(text)
	r, _, _ := procMessageBox.Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), flags)
	return int(r)
}

func openURL(u string) {
	verb, _ := syscall.UTF16PtrFromString("open")
	target, _ := syscall.UTF16PtrFromString(u)
	procShellExecute.Call(0, uintptr(unsafe.Pointer(verb)), uintptr(unsafe.Pointer(target)), 0, 0, 1)
}

func screen() (int, int) {
	w, _, _ := procMetrics.Call(0) // SM_CXSCREEN
	h, _, _ := procMetrics.Call(1) // SM_CYSCREEN
	return int(w), int(h)
}

func init() {
	installUpdate = func(newFile string) error {
		exe, err := os.Executable()
		if err != nil {
			return err
		}
		old := exe + ".old"
		os.Remove(old)
		// Windows permet de renommer un exe en cours d'exécution, pas de l'écraser.
		if err := os.Rename(exe, old); err != nil {
			return err
		}
		if err := os.Rename(newFile, exe); err != nil {
			os.Rename(old, exe)
			return err
		}
		return exec.Command(exe).Start()
	}
}

// cleanOldVersion supprime l'ancien exe laissé par une mise à jour.
func cleanOldVersion() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	for i := 0; i < 10; i++ {
		if err := os.Remove(exe + ".old"); err == nil || os.IsNotExist(err) {
			break
		}
		time.Sleep(time.Second) // l'ancienne version est peut-être encore en train de se fermer
	}
	os.Remove(filepath.Join(filepath.Dir(exe), "Parolier.new.exe"))
}

func main() {
	go cleanOldVersion()
	base := os.Getenv("APPDATA")
	if base == "" {
		base, _ = os.UserConfigDir()
	}
	dir := filepath.Join(base, "Parolier")
	_ = os.MkdirAll(dir, 0o755)

	addr, err := start(&store{dir: dir})
	if err != nil {
		messageBox("Parolier", "Impossible de démarrer Parolier :\n"+err.Error(), 0x10)
		os.Exit(1)
	}

	sw, sh := screen()
	width, height := 1120, 820
	if sw > 0 && width > sw-40 {
		width = sw - 40
	}
	if sh > 0 && height > sh-80 {
		height = sh - 80
	}

	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus: true,
		DataPath:  filepath.Join(dir, "webview"),
		WindowOptions: webview2.WindowOptions{
			Title:  "Parolier",
			Width:  uint(width),
			Height: uint(height),
			IconId: 1,
			Center: true,
		},
	})
	if w == nil {
		// Le moteur WebView2 (Microsoft Edge) est absent : rare sur Windows 10/11 à jour.
		if messageBox("Parolier",
			"Parolier a besoin du composant Microsoft Edge WebView2, qui n'est pas installé sur cet ordinateur.\n\n"+
				"Veux-tu ouvrir la page de téléchargement de Microsoft ? (gratuit, une minute)",
			0x04|0x30) == 6 { // MB_YESNO | MB_ICONWARNING ; IDYES
			openURL(webview2Download)
		}
		os.Exit(1)
	}
	defer w.Destroy()
	w.SetSize(760, 560, webview2.HintMin)
	w.Navigate("http://" + addr + "/index.html")
	w.Run()
}
