// Serveur local de Parolier pour ordinateur : il sert l'interface (dossier www,
// copie de app/assets/www) et enregistre les données dans un fichier JSON.
package main

import (
	"embed"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
)

// Version affichée dans les réglages ; remplacée au build par -ldflags.
var Version = "dev"

//go:embed www
var assets embed.FS

const (
	dataFile   = "parolier.json"
	backupFile = "parolier.bak.json"
	maxBody    = 64 << 20
)

// desktopJS expose à l'interface le même pont que l'appli Android (window.Android),
// avec des requêtes synchrones vers ce serveur.
const desktopJS = `(function () {
  function req(method, url, body) {
    var x = new XMLHttpRequest();
    x.open(method, url, false);
    x.setRequestHeader('X-Parolier', '1');
    if (body != null) x.setRequestHeader('Content-Type', 'application/json; charset=utf-8');
    x.send(body == null ? null : body);
    return x;
  }
  window.ParolierDesktop = {
    loadData: function () { var x = req('GET', '/api/data'); return x.status === 200 ? x.responseText : null; },
    loadBackup: function () { var x = req('GET', '/api/backup'); return x.status === 200 ? x.responseText : null; },
    saveData: function (json) { try { return req('POST', '/api/data', json).status === 200; } catch (e) { return false; } },
    isSystemDark: function () { return !window.matchMedia || window.matchMedia('(prefers-color-scheme: dark)').matches; },
    setBars: function () {},
    keepScreenOn: function () {},
    version: function () { return '%VERSION%'; }
  };
})();
`

var mimeTypes = map[string]string{
	".html": "text/html; charset=utf-8",
	".js":   "text/javascript; charset=utf-8",
	".css":  "text/css; charset=utf-8",
	".txt":  "text/plain; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".png":  "image/png",
	".svg":  "image/svg+xml",
}

type store struct {
	dir      string
	mu       sync.Mutex
	backedUp bool
}

func (s *store) read(name string) ([]byte, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return os.ReadFile(filepath.Join(s.dir, name))
}

func (s *store) write(data []byte) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if err := os.MkdirAll(s.dir, 0o755); err != nil {
		return err
	}
	target := filepath.Join(s.dir, dataFile)
	// Une copie de sécurité par session, avant la première écriture.
	if !s.backedUp {
		if old, err := os.ReadFile(target); err == nil {
			_ = os.WriteFile(filepath.Join(s.dir, backupFile), old, 0o644)
		}
		s.backedUp = true
	}
	tmp := target + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return err
	}
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, target)
}

// newHandler construit le routeur. host est l'adresse d'écoute (127.0.0.1:port) :
// les requêtes adressées à un autre nom sont refusées (protection DNS rebinding).
func newHandler(s *store, host string) http.Handler {
	www, err := fs.Sub(assets, "www")
	if err != nil {
		panic(err)
	}
	mux := http.NewServeMux()

	api := func(name string) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			// En-tête personnalisé : un site web ouvert dans un navigateur ne peut pas
			// l'envoyer vers ce serveur sans autorisation CORS (que l'on ne donne jamais).
			if r.Header.Get("X-Parolier") != "1" {
				http.Error(w, "interdit", http.StatusForbidden)
				return
			}
			switch r.Method {
			case http.MethodGet:
				data, err := s.read(name)
				if errors.Is(err, fs.ErrNotExist) {
					w.WriteHeader(http.StatusNoContent)
					return
				}
				if err != nil {
					http.Error(w, err.Error(), http.StatusInternalServerError)
					return
				}
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.Write(data)
			case http.MethodPost:
				if name != dataFile {
					http.Error(w, "lecture seule", http.StatusMethodNotAllowed)
					return
				}
				body, err := io.ReadAll(io.LimitReader(r.Body, maxBody+1))
				if err != nil || len(body) > maxBody || !json.Valid(body) {
					http.Error(w, "données invalides", http.StatusBadRequest)
					return
				}
				if err := s.write(body); err != nil {
					http.Error(w, err.Error(), http.StatusInternalServerError)
					return
				}
				w.WriteHeader(http.StatusOK)
			default:
				http.Error(w, "méthode", http.StatusMethodNotAllowed)
			}
		}
	}
	mux.HandleFunc("/api/data", api(dataFile))
	mux.HandleFunc("/api/backup", api(backupFile))

	mux.HandleFunc("/desktop.js", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", mimeTypes[".js"])
		io.WriteString(w, strings.Replace(desktopJS, "%VERSION%", Version, 1))
	})

	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		p := path.Clean(r.URL.Path)
		if p == "/" {
			p = "/index.html"
		}
		data, err := fs.ReadFile(www, strings.TrimPrefix(p, "/"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		if p == "/index.html" {
			data = []byte(strings.Replace(string(data), `<script src="lexique.js"></script>`,
				`<script src="desktop.js"></script>`+"\n  "+`<script src="lexique.js"></script>`, 1))
		}
		if t, ok := mimeTypes[path.Ext(p)]; ok {
			w.Header().Set("Content-Type", t)
		}
		w.Header().Set("Cache-Control", "no-store")
		w.Write(data)
	})

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Host != host {
			http.Error(w, "hôte refusé", http.StatusForbidden)
			return
		}
		mux.ServeHTTP(w, r)
	})
}

// start lance le serveur sur un port libre de 127.0.0.1 et renvoie son adresse.
func start(s *store) (string, error) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return "", err
	}
	addr := ln.Addr().String()
	go http.Serve(ln, newHandler(s, addr))
	return addr, nil
}
