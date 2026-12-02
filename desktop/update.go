// Mises à jour automatiques : lecture de version.json sur GitHub, téléchargement
// de la nouvelle version (empreinte SHA-256 vérifiée), puis remplacement de l'exe.
package main

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// Seules ces adresses peuvent servir de source de mise à jour.
var updatePrefixes = []string{
	"https://raw.githubusercontent.com/XDK-Vito/Parolier/",
	"https://github.com/XDK-Vito/Parolier/",
}

// Clé PUBLIQUE Ed25519 des mises à jour XDK (même clé que XDK Studio Chansons et le XDK Hub ; la clé secrète
// n'est jamais dans le logiciel). L'empreinte SHA-256 publiée dans version.json vient du même GitHub que l'exe :
// elle prouve seulement que le fichier n'est pas abîmé, pas que c'est la TEAM XDK qui l'a publié. La signature,
// elle, ne peut être faite qu'avec la clé secrète : un compte GitHub piraté ne suffit donc pas à faire installer
// un faux exe.
const updateCleMAJ = "Yd7sUAGFhIqolwttt8q8SXkWCl8KVfW8hZ5KKx+zOlk="

// signatureValable vérifie que (version, empreinte SHA-256) est bien signé par la clé des mises à jour XDK.
func signatureValable(version, sha256hex, signatureB64 string) bool {
	pub, err := base64.StdEncoding.DecodeString(updateCleMAJ)
	if err != nil || len(pub) != ed25519.PublicKeySize {
		return false
	}
	sig, err := base64.StdEncoding.DecodeString(strings.TrimSpace(signatureB64))
	if err != nil || len(sig) != ed25519.SignatureSize {
		return false
	}
	msg := []byte("parolier|windows|" + version + "|" + strings.ToLower(sha256hex))
	return ed25519.Verify(ed25519.PublicKey(pub), msg, sig)
}

// installUpdate remplace l'exe en cours par le fichier téléchargé et relance
// l'appli ; défini dans main_windows.go (indisponible ailleurs).
var installUpdate = func(newFile string) error {
	return errors.New("mise à jour automatique disponible seulement sous Windows")
}

var httpClient = &http.Client{Timeout: 10 * time.Minute}

func updateURLAllowed(u string) bool {
	for _, p := range updatePrefixes {
		if strings.HasPrefix(u, p) {
			return true
		}
	}
	return false
}

type updater struct {
	mu      sync.Mutex
	State   string `json:"state"` // idle, downloading, ready, error
	Percent int    `json:"percent"`
	Error   string `json:"error,omitempty"`
	file    string
}

func (u *updater) set(f func()) {
	u.mu.Lock()
	f()
	u.mu.Unlock()
}

func (u *updater) download(url, sum, sig, version string) {
	u.set(func() { u.State, u.Percent, u.Error = "downloading", 0, "" })
	fail := func(err error) { u.set(func() { u.State, u.Error = "error", err.Error() }) }

	if !signatureValable(version, sum, sig) {
		fail(errors.New("mise à jour refusée : signature XDK absente ou fausse"))
		return
	}

	exe, err := os.Executable()
	if err != nil {
		fail(err)
		return
	}
	target := filepath.Join(filepath.Dir(exe), "Parolier.new.exe")
	req, _ := http.NewRequest(http.MethodGet, url, nil)
	req.Header.Set("Cache-Control", "no-cache")
	resp, err := httpClient.Do(req)
	if err != nil {
		fail(err)
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		fail(fmt.Errorf("HTTP %d", resp.StatusCode))
		return
	}
	f, err := os.Create(target)
	if err != nil {
		fail(fmt.Errorf("dossier de Parolier non modifiable : %w", err))
		return
	}
	h := sha256.New()
	total := resp.ContentLength
	var done int64
	buf := make([]byte, 64<<10)
	for {
		n, rerr := resp.Body.Read(buf)
		if n > 0 {
			if _, werr := f.Write(buf[:n]); werr != nil {
				f.Close()
				os.Remove(target)
				fail(werr)
				return
			}
			h.Write(buf[:n])
			done += int64(n)
			if total > 0 {
				pct := int(done * 100 / total)
				u.set(func() { u.Percent = pct })
			}
		}
		if rerr == io.EOF {
			break
		}
		if rerr != nil {
			f.Close()
			os.Remove(target)
			fail(rerr)
			return
		}
	}
	f.Close()
	if !strings.EqualFold(hex.EncodeToString(h.Sum(nil)), sum) {
		os.Remove(target)
		fail(errors.New("fichier corrompu (empreinte différente)"))
		return
	}
	u.set(func() { u.State, u.Percent, u.file = "ready", 100, target })
}

func registerUpdateRoutes(mux *http.ServeMux, guard func(http.HandlerFunc) http.HandlerFunc) {
	u := &updater{State: "idle"}

	mux.HandleFunc("/api/update/check", guard(func(w http.ResponseWriter, r *http.Request) {
		url := r.URL.Query().Get("url")
		if !updateURLAllowed(url) {
			http.Error(w, "adresse refusée", http.StatusForbidden)
			return
		}
		c := &http.Client{Timeout: 15 * time.Second}
		req, _ := http.NewRequest(http.MethodGet, url, nil)
		req.Header.Set("Cache-Control", "no-cache")
		resp, err := c.Do(req)
		if err != nil {
			http.Error(w, err.Error(), http.StatusBadGateway)
			return
		}
		defer resp.Body.Close()
		body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
		if err != nil || resp.StatusCode != http.StatusOK || !json.Valid(body) {
			http.Error(w, "version.json indisponible", http.StatusBadGateway)
			return
		}
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Write(body)
	}))

	mux.HandleFunc("/api/update/download", guard(func(w http.ResponseWriter, r *http.Request) {
		var in struct{ URL, SHA256, Sig, Version string }
		if r.Method != http.MethodPost || json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&in) != nil ||
			!updateURLAllowed(in.URL) || len(in.SHA256) != 64 || in.Sig == "" || in.Version == "" {
			http.Error(w, "requête refusée", http.StatusBadRequest)
			return
		}
		u.mu.Lock()
		busy := u.State == "downloading"
		u.mu.Unlock()
		if !busy {
			go u.download(in.URL, in.SHA256, in.Sig, in.Version)
		}
		w.WriteHeader(http.StatusAccepted)
	}))

	mux.HandleFunc("/api/update/status", guard(func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		b, _ := json.Marshal(u)
		u.mu.Unlock()
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Write(b)
	}))

	mux.HandleFunc("/api/update/install", guard(func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		file, ready := u.file, u.State == "ready"
		u.mu.Unlock()
		if r.Method != http.MethodPost || !ready {
			http.Error(w, "aucune mise à jour prête", http.StatusConflict)
			return
		}
		if err := installUpdate(file); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusOK)
		if fl, ok := w.(http.Flusher); ok {
			fl.Flush()
		}
		// La nouvelle version est lancée : on ferme celle-ci.
		go func() {
			time.Sleep(400 * time.Millisecond)
			os.Exit(0)
		}()
	}))
}
